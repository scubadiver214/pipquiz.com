using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.RateLimiting;
using Npgsql;
using PipQuiz.Api.Auth;
using PipQuiz.Api.Children;
using PipQuiz.Api.Pip.Script;

namespace PipQuiz.Api.Pip;

public static partial class PipEndpoints
{
    public static WebApplication MapPipEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/pip/children/{id:guid}").RequireAuthorization();

        group.MapGet("/preferences", GetPreferences);
        group.MapPut("/preferences", PutPreferences)
            .RequireRateLimiting(PipServiceCollectionExtensions.RateLimitPolicy);
        group.MapPost("/assistance", RecordAssistance)
            .RequireRateLimiting(PipServiceCollectionExtensions.RateLimitPolicy);
        group.MapDelete("/assistance/{sessionId:guid}", DeleteAssistance);
        group.MapPost("/dismiss", Dismiss);
        group.MapGet("/conversations", ListConversations);
        group.MapGet("/conversations/{conversationId:guid}", GetConversation);
        group.MapDelete("/conversations/{conversationId:guid}", DeleteConversation);
        group.MapDelete("/conversations", DeleteAllConversations);
        group.MapPost("/conversations", StartConversation)
            .RequireRateLimiting(PipServiceCollectionExtensions.RateLimitPolicy);
        group.MapPost("/conversations/{conversationId:guid}/messages", PostMessage)
            .RequireRateLimiting(PipServiceCollectionExtensions.RateLimitPolicy);
        group.MapGet("/events", ListEvents);
        group.MapPost("/events/{eventId:guid}/consume", ConsumeEvent);

        return app;
    }

    private static async Task<IResult> GetPreferences(
        HttpContext http, Guid id, NpgsqlDataSource source, TimeProvider time, CancellationToken ct)
    {
        var (child, error) = await RequireChild(source, http.HouseholdId(), id, ct);
        if (error is not null)
        {
            return error;
        }

        var row = await PipStore.GetOrCreatePreferences(source, child!.Id, Utc(time), ct);
        http.Response.Headers.CacheControl = "no-store";
        await PipStore.LoadPreferredHelp(source, row, Utc(time), ct);
        return Results.Ok(ToPreferences(row));
    }

    private static async Task<IResult> PutPreferences(
        HttpContext http,
        Guid id,
        PutPipPreferencesRequest? body,
        HouseholdStore households,
        IPasswordHasher<Household> hasher,
        NpgsqlDataSource source,
        TimeProvider time,
        CancellationToken ct)
    {
        var (child, error) = await RequireChild(source, http.HouseholdId(), id, ct);
        if (error is not null)
        {
            return error;
        }

        if (body is null
            || body.Enabled is null
            || body.RandomAppearances is null
            || body.GameRecommendations is null
            || body.AchievementCelebrations is null
            || body.PersistHistory is null
            || body.Animations is not ("full" or "reduced")
            || body.Frequency is not ("low" or "normal" or "high")
            || body.Preset is not (null or "quiet" or "coach" or "friendly" or "custom")
            || body.RetentionDays is not (null or 7 or 30 or 90))
        {
            return Problem(400, "Invalid settings", "Choose a valid value for each Pip setting.");
        }

        var now = Utc(time);
        var current = await PipStore.GetOrCreatePreferences(source, child!.Id, now, ct);
        var settings = body.Complete(current);
        if (settings.FreeText != true && (settings.AiConversations == true || settings.Microphone == true))
            return Problem(400, "Invalid settings", "Allow typed messages first.");
        if ((settings.FreeText == true && !current.FreeText)
            || (settings.Microphone == true && !current.Microphone)
            || (settings.AiConversations == true && !current.AiConversations))
        {
            var parent = await households.GetById(http.HouseholdId(), ct);
            if (parent is null) return Results.Unauthorized();
            if (parent.EmailVerifiedAt is null)
                return Problem(403, "Email confirmation needed", "Confirm your email in Account before enabling this permission.");
            // Check the existing credential as the parent dashboard does. New-password
            // requirements apply only when a password is created or changed.
            if (string.IsNullOrEmpty(body.ParentPassword))
                return Problem(403, "Parent password needed", "Enter your current PipQuiz password.");
            if (body.ParentPassword.Length > 1024 ||
                hasher.VerifyHashedPassword(parent, parent.PasswordHash, body.ParentPassword) == PasswordVerificationResult.Failed)
                return Problem(403, "Password did not match", "That password doesn’t match this PipQuiz account. Try again.");
        }

        var row = await PipStore.UpdatePreferences(source, current, settings, now, ct);
        if (row is null) return Problem(409, "Settings changed", "Reload your settings and try again.");
        await PipStore.LoadPreferredHelp(source, row, now, ct);
        return Results.Ok(ToPreferences(row));
    }

    private static async Task<IResult> Dismiss(
        HttpContext http, Guid id, NpgsqlDataSource source, TimeProvider time, CancellationToken ct)
    {
        var (child, error) = await RequireChild(source, http.HouseholdId(), id, ct);
        if (error is not null)
        {
            return error;
        }

        var active = await http.ActiveChildAsync(source, ct);
        if (active is null || active.Id != child!.Id)
        {
            return PickWhoIsPlaying();
        }

        var now = Utc(time);
        var prefs = await PipStore.GetOrCreatePreferences(source, child.Id, now, ct);
        var until = now.Add(PipLimits.DismissHold(prefs.Frequency));
        await PipStore.SetDismissedUntil(source, child.Id, until, now, ct);
        return Results.NoContent();
    }

    private static async Task<IResult> ListConversations(
        HttpContext http,
        Guid id,
        DateTimeOffset? from,
        DateTimeOffset? to,
        Play.PlayCatalog catalog,
        TimeProvider time,
        NpgsqlDataSource source,
        CancellationToken ct)
    {
        var (child, error) = await RequireChild(source, http.HouseholdId(), id, ct);
        if (error is not null)
        {
            return error;
        }

        if (from is null != to is null)
        {
            return Problem(StatusCodes.Status400BadRequest, "Invalid dates", "Send both a start and an end.");
        }

        if (from is not null && to is not null)
        {
            if (from >= to)
            {
                return Problem(StatusCodes.Status400BadRequest, "Invalid dates", "The start has to be before the end.");
            }

            if ((to.Value - from.Value).TotalDays > PipLimits.MaxRangeDays)
            {
                return Problem(StatusCodes.Status400BadRequest, "Invalid dates", "Pick a range of a year or less.");
            }
        }

        var rows = await PipStore.ListConversations(
            source, child!.Id, from?.UtcDateTime, to?.UtcDateTime, Utc(time), ct);
        var assistance = await PipAssistance.List(source, id, from?.UtcDateTime, to?.UtcDateTime, ct);
        foreach (var item in assistance)
            item.Title = catalog.Find(item.ActivityId, child.AgeBand, item.Level)?.Title ?? item.ActivityId;
        http.Response.Headers.CacheControl = "no-store";
        return Results.Ok(new PipConversationListResponse(rows.Select(ToSummary).ToList(), assistance));
    }

    private static async Task<IResult> GetConversation(
        HttpContext http, Guid id, Guid conversationId, NpgsqlDataSource source, TimeProvider time, CancellationToken ct)
    {
        var (child, error) = await RequireChild(source, http.HouseholdId(), id, ct);
        if (error is not null)
        {
            return error;
        }

        var row = await PipStore.GetConversation(source, child!.Id, conversationId, Utc(time), ct);
        if (row is null)
        {
            return MissingConversation();
        }

        var messages = await PipStore.ListMessages(source, row.Id, ct);
        http.Response.Headers.CacheControl = "no-store";
        return Results.Ok(new PipConversationDetail(
            row.Id,
            row.Trigger,
            row.Status,
            AsUtc(row.StartedAt),
            row.EndedAt is DateTime ended ? AsUtc(ended) : null,
            messages.Select(ToTranscript).ToList()));
    }

    private static async Task<IResult> DeleteConversation(
        HttpContext http, Guid id, Guid conversationId, NpgsqlDataSource source, CancellationToken ct)
    {
        var (child, error) = await RequireChild(source, http.HouseholdId(), id, ct);
        if (error is not null)
        {
            return error;
        }

        var deleted = await PipStore.DeleteConversation(source, child!.Id, conversationId, ct);
        return deleted ? Results.NoContent() : MissingConversation();
    }

    private static async Task<IResult> DeleteAllConversations(
        HttpContext http, Guid id, NpgsqlDataSource source, CancellationToken ct)
    {
        var (child, error) = await RequireChild(source, http.HouseholdId(), id, ct);
        if (error is not null)
        {
            return error;
        }

        await PipStore.DeleteAllConversations(source, child!.Id, ct);
        return Results.NoContent();
    }

    private static async Task<IResult> StartConversation(
        HttpContext http,
        Guid id,
        StartPipConversationRequest? body,
        NpgsqlDataSource source,
        TimeProvider time,
        IPipReplySource replies,
        PipChatSessions sessions,
        CancellationToken ct)
    {
        var gate = await GateLive(http, source, id, time, ct);
        if (gate.Error is not null)
        {
            return gate.Error;
        }

        if (body?.Trigger is null || !PipLimits.Triggers.Contains(body.Trigger))
        {
            return Problem(StatusCodes.Status400BadRequest, "Invalid chat", "That is not a way Pip starts a chat.");
        }

        var child = gate.Child!;
        var prefs = gate.Preferences!;
        if (!PipDialogue.CanStart(body.Trigger, prefs, child.CalmMode, Utc(time)))
            return Problem(StatusCodes.Status403Forbidden, "Pip is quiet", "Ask Pip to chat when you are ready.");

        var lineId = replies.Choose(new PipReplyRequest(
            body.Trigger,
            PipProgressSnapshot.ForChild(child.DisplayName, child.AgeBand),
            prefs.RecentStarterIds ?? [],
            null,
            null,
            0,
            prefs.GameRecommendations));
        var line = PipCatalog.Find(lineId) ?? PipCatalog.Find(PipCatalog.GoodbyeId)!;
        line = PipDialogue.ApplyPreferences(line, prefs);
        var rendered = PipCatalog.Render(line.Body, child.DisplayName);
        var conversationId = Guid.NewGuid();
        var messageId = Guid.NewGuid();
        var recent = Remember(prefs.RecentStarterIds, line.Id);
        var now = Utc(time);
        await PipStore.EndOpenAndMaybeInsert(
            source,
            child.Id,
            conversationId,
            body.Trigger,
            messageId,
            rendered,
            recent,
            prefs.PersistHistory,
            now,
            ct);

        sessions.Start(child.Id, conversationId, prefs.PersistHistory);
        http.Response.Headers.CacheControl = "no-store";
        return Results.Created(
            $"/api/pip/children/{child.Id}/conversations/{conversationId}",
            Turn(conversationId, messageId, rendered, line, done: line.QuickReplyIds.Count == 0));
    }

    private static async Task<IResult> PostMessage(
        HttpContext http,
        Guid id,
        Guid conversationId,
        PipMessageRequest? body,
        NpgsqlDataSource source,
        TimeProvider time,
        PipDialogue dialogue,
        PipChatSessions sessions,
        CancellationToken ct)
    {
        var gate = await GateLive(http, source, id, time, ct);
        if (gate.Error is not null)
        {
            return gate.Error;
        }

        var parsed = ParseMessage(body);
        if (parsed.Error is not null)
        {
            return parsed.Error;
        }

        var child = gate.Child!;
        var prefs = gate.Preferences!;
        if (parsed.Text is not null && !prefs.FreeText)
            return Problem(StatusCodes.Status403Forbidden, "Typing is off", "Choose a reply instead.");

        var chat = sessions.Find(id, conversationId);
        if (chat is null ? !prefs.PersistHistory : chat.Persisted != prefs.PersistHistory)
            return MissingConversation();
        // Persisted conversations can survive a server restart, ephemeral chats cannot.
        chat ??= new PipChatSessions.Chat(true);
        if (!await chat.Gate.WaitAsync(0, ct))
            return Problem(StatusCodes.Status409Conflict, "Wait for Pip", "Pip is still answering.");
        try
        {
            var now = Utc(time);
            if (prefs.PersistHistory)
            {
                var conversation = await PipStore.GetConversation(source, child.Id, conversationId, now, ct);
                if (conversation is null) return MissingConversation();
                if (conversation.Status != "open")
                    return Problem(StatusCodes.Status409Conflict, "Chat finished", "This chat is finished.");
                chat.Lines = await PipStore.CountPipMessages(source, conversationId, ct);
            }
            if (chat.Lines >= PipLimits.MaxPipLines)
                return Problem(StatusCodes.Status409Conflict, "Chat finished", "This chat is finished.");

            var progress = parsed.Text is null
                ? PipProgressSnapshot.ForChild(child.DisplayName, child.AgeBand)
                : await PipProgressSnapshot.Load(source, id, child.DisplayName, child.AgeBand, now, ct);
            var reply = await dialogue.Answer(prefs, progress, parsed.QuickReplyId, parsed.Text, chat.Lines, chat.Topic, ct);
            if (parsed.Text is not null && prefs.AiConversations)
            {
                // A parent can revoke access or remove this profile while a provider call is in flight.
                var current = await GateLive(http, source, id, time, ct);
                if (current.Error is not null) return current.Error;
                if (current.Preferences!.UpdatedAt != prefs.UpdatedAt ||
                    !current.Preferences.AiConversations || !current.Preferences.FreeText)
                    return Problem(StatusCodes.Status409Conflict, "Settings changed", "Please open a new chat.");
            }
            var line = parsed.QuickReplyId is "later" or "quiet"
                ? reply.Line with { Intent = "dismissal" }
                : reply.Line;
            var rendered = PipCatalog.Render(line.Body, child.DisplayName);
            var done = line.QuickReplyIds.Count == 0 || chat.Lines + 1 >= PipLimits.MaxPipLines;
            var messageId = Guid.NewGuid();
            if (prefs.PersistHistory && !await PipStore.AppendTurn(
                source, child.Id, prefs.UpdatedAt, conversationId, Guid.NewGuid(), reply.Stored, messageId, rendered,
                done, now, Utc(time).AddMilliseconds(1), ct))
                return MissingConversation();

            chat.Topic = reply.Topic;
            chat.Lines = done ? PipLimits.MaxPipLines : chat.Lines + 1;
            if (line.Intent == "dismissal")
                await PipStore.SetDismissedUntil(source, id, now.Add(PipLimits.DismissHold(prefs.Frequency)), now, ct);
            http.Response.Headers.CacheControl = "no-store";
            return Results.Ok(Turn(conversationId, messageId, rendered, line, done));
        }
        finally
        {
            chat.Gate.Release();
        }
    }

    private static async Task<IResult> ListEvents(
        HttpContext http, Guid id, NpgsqlDataSource source, TimeProvider time, CancellationToken ct)
    {
        var (child, error) = await RequireChild(source, http.HouseholdId(), id, ct);
        if (error is not null)
        {
            return error;
        }

        var active = await http.ActiveChildAsync(source, ct);
        if (active is null || active.Id != child!.Id)
        {
            return PickWhoIsPlaying();
        }

        var prefs = await PipStore.GetOrCreatePreferences(source, child.Id, Utc(time), ct);
        http.Response.Headers.CacheControl = "no-store";
        if (!prefs.AchievementCelebrations)
        {
            return Results.Ok(Array.Empty<PipEventResponse>());
        }

        var rows = await PipStore.ListUnconsumed(source, child.Id, ct);
        return Results.Ok(rows.Select(row => new PipEventResponse(
            row.Id, row.Kind, row.ActivityId, AsUtc(row.CreatedAt))).ToList());
    }

    private static async Task<IResult> ConsumeEvent(
        HttpContext http, Guid id, Guid eventId, NpgsqlDataSource source, TimeProvider time, CancellationToken ct)
    {
        var (child, error) = await RequireChild(source, http.HouseholdId(), id, ct);
        if (error is not null)
        {
            return error;
        }

        var active = await http.ActiveChildAsync(source, ct);
        if (active is null || active.Id != child!.Id)
        {
            return PickWhoIsPlaying();
        }

        var consumed = await PipStore.ConsumeEvent(source, child.Id, eventId, Utc(time), ct);
        return consumed ? Results.NoContent() : Results.Problem(
            detail: "No celebration with that id.",
            statusCode: StatusCodes.Status404NotFound,
            title: "No such celebration");
    }

    private static async Task<(Child? Child, PipPreferencesRow? Preferences, IResult? Error)> GateLive(
        HttpContext http, NpgsqlDataSource source, Guid id, TimeProvider time, CancellationToken ct)
    {
        var (child, error) = await RequireChild(source, http.HouseholdId(), id, ct);
        if (error is not null)
        {
            return (null, null, error);
        }

        var active = await http.ActiveChildAsync(source, ct);
        if (active is null || active.Id != child!.Id)
        {
            return (null, null, PickWhoIsPlaying());
        }

        var prefs = await PipStore.GetOrCreatePreferences(source, child.Id, Utc(time), ct);
        if (!prefs.Enabled)
        {
            return (null, null, Problem(StatusCodes.Status403Forbidden, "Pip is off", "Pip is turned off for this child."));
        }

        return (child, prefs, null);
    }

    private static (string? QuickReplyId, string? Text, IResult? Error) ParseMessage(PipMessageRequest? body)
    {
        var hasReply = !string.IsNullOrWhiteSpace(body?.QuickReplyId);
        var hasText = body?.Text is not null;
        if (hasReply == hasText)
        {
            return (null, null, Problem(
                StatusCodes.Status400BadRequest,
                "Invalid reply",
                "Send a reply or a short note, not both."));
        }

        if (hasReply)
        {
            if (!PipCatalog.Replies.ContainsKey(body!.QuickReplyId!))
            {
                return (null, null, Problem(StatusCodes.Status400BadRequest, "Invalid reply", "That is not one of the replies."));
            }

            return (body.QuickReplyId, null, null);
        }

        var text = body!.Text!.Trim();
        if (text.Length == 0)
        {
            return (null, null, Problem(StatusCodes.Status400BadRequest, "Invalid reply", "Say something first."));
        }

        if (text.Length > PipLimits.MessageMaxChars)
        {
            return (null, null, Problem(
                StatusCodes.Status400BadRequest,
                "Invalid reply",
                "Say that in 280 characters or less."));
        }

        return (null, text, null);
    }

    private static async Task<(Child? Child, IResult? Error)> RequireChild(
        NpgsqlDataSource source, Guid householdId, Guid childId, CancellationToken ct)
    {
        var child = await ChildStore.GetForHousehold(source, householdId, childId, ct);
        if (child is not null)
        {
            return (child, null);
        }

        var exists = await ChildStore.ExistsAnywhere(source, childId, ct);
        if (exists)
        {
            return (null, Problem(
                StatusCodes.Status403Forbidden,
                "Not your child",
                "That child profile belongs to another account."));
        }

        return (null, Problem(StatusCodes.Status404NotFound, "No such child", "No child profile with that id."));
    }

    private static string[] Remember(string[]? recent, string id)
    {
        var list = (recent ?? []).Where(item => item != id).ToList();
        list.Add(id);
        if (list.Count > PipLimits.RecentStarterMemory)
        {
            list = list[^PipLimits.RecentStarterMemory..];
        }

        return list.ToArray();
    }

    private static PipTurnResponse Turn(Guid conversationId, Guid messageId, string body, PipLine line, bool done)
    {
        var replies = line.QuickReplyIds
            .Select(id => PipCatalog.Replies[id])
            .Select(reply => new PipQuickReplyResponse(reply.Id, reply.Label))
            .ToList();
        PipActionResponse? action = line.ActionHref is null
            ? null
            : new PipActionResponse(line.ActionHref, line.ActionLabel!);
        var response = PipEducation.Describe(line);
        return new PipTurnResponse(conversationId, new PipSaidResponse(messageId, body), done ? [] : replies,
            action, done, response.Animation, response.Intent, response.Lesson);
    }

    private static PipPreferencesResponse ToPreferences(PipPreferencesRow row) => new(
        row.Enabled,
        row.RandomAppearances,
        row.GameRecommendations,
        row.AchievementCelebrations,
        row.PersistHistory,
        row.Animations,
        row.Frequency,
        row.DismissedUntil is DateTime until ? AsUtc(until) : null,
        row.RecentStarterIds ?? [],
        row.Preset,
        row.EducationalHints,
        row.InstructionalAnimations,
        row.FriendlyCheckIns,
        row.BreakReminders,
        row.Sound,
        row.Narration,
        row.Microphone,
        row.FreeText,
        row.AiConversations,
        row.RetentionDays,
        row.PreferredHelp,
        row.PreferredHelpByActivity);

    private static PipConversationSummary ToSummary(PipConversationRow row) => new(
        row.Id,
        row.Trigger,
        row.Status,
        AsUtc(row.StartedAt),
        row.EndedAt is DateTime ended ? AsUtc(ended) : null);

    private static PipTranscriptMessage ToTranscript(PipMessageRow row) =>
        new(row.Id, row.Sender, row.Body, AsUtc(row.CreatedAt));

    private static IResult PickWhoIsPlaying() =>
        Problem(StatusCodes.Status409Conflict, "Pick who is playing", "Pick who is playing.");

    private static IResult MissingConversation() =>
        Problem(StatusCodes.Status404NotFound, "No such chat", "No chat with that id.");

    private static IResult Problem(int status, string title, string detail) =>
        Results.Problem(detail: detail, statusCode: status, title: title);

    private static DateTime Utc(TimeProvider time) => time.GetUtcNow().UtcDateTime;

    private static DateTimeOffset AsUtc(DateTime value) =>
        new(DateTime.SpecifyKind(value, DateTimeKind.Utc));
}

public sealed record PutPipPreferencesRequest(
    bool? Enabled,
    bool? RandomAppearances,
    bool? GameRecommendations,
    bool? AchievementCelebrations,
    bool? PersistHistory,
    string? Animations,
    string? Frequency,
    string? Preset = null,
    bool? EducationalHints = null,
    bool? InstructionalAnimations = null,
    bool? FriendlyCheckIns = null,
    bool? BreakReminders = null,
    bool? Sound = null,
    bool? Narration = null,
    bool? Microphone = null,
    bool? FreeText = null,
    bool? AiConversations = null,
    int? RetentionDays = null,
    string? ParentPassword = null)
{
    // Older clients omit the new controls. A preset changes only help and scheduling,
    // never permissions, retention or the child's motion and audio choices.
    internal PutPipPreferencesRequest Complete(PipPreferencesRow current)
    {
        var values = this with
        {
            ParentPassword = null,
            Preset = Preset ?? current.Preset,
            EducationalHints = EducationalHints ?? current.EducationalHints,
            InstructionalAnimations = InstructionalAnimations ?? current.InstructionalAnimations,
            FriendlyCheckIns = FriendlyCheckIns ?? current.FriendlyCheckIns,
            BreakReminders = BreakReminders ?? current.BreakReminders,
            Sound = Sound ?? current.Sound,
            Narration = Narration ?? current.Narration,
            Microphone = Microphone ?? (FreeText != false && current.Microphone),
            FreeText = FreeText ?? current.FreeText,
            AiConversations = AiConversations ?? (FreeText != false && current.AiConversations),
            RetentionDays = RetentionDays ?? current.RetentionDays,
        };
        if (Preset is "quiet" or "coach" or "friendly" && Preset != current.Preset)
            return values with
            {
                RandomAppearances = Preset != "quiet",
                FriendlyCheckIns = Preset == "friendly",
                BreakReminders = Preset != "quiet",
                Frequency = Preset == "friendly" ? "normal" : "low",
            };

        if (values.RandomAppearances != current.RandomAppearances || values.FriendlyCheckIns != current.FriendlyCheckIns
            || values.AchievementCelebrations != current.AchievementCelebrations
            || values.BreakReminders != current.BreakReminders || values.Frequency != current.Frequency
            || values.EducationalHints != current.EducationalHints || values.InstructionalAnimations != current.InstructionalAnimations)
            return values with { Preset = "custom" };
        return values;
    }
}

public sealed record StartPipConversationRequest(string? Trigger);

public sealed record PipMessageRequest(string? QuickReplyId, string? Text);

public sealed record PipPreferencesResponse(
    bool Enabled,
    bool RandomAppearances,
    bool GameRecommendations,
    bool AchievementCelebrations,
    bool PersistHistory,
    string Animations,
    string Frequency,
    DateTimeOffset? DismissedUntil,
    IReadOnlyList<string> RecentStarterIds,
    string Preset,
    bool EducationalHints,
    bool InstructionalAnimations,
    bool FriendlyCheckIns,
    bool BreakReminders,
    bool Sound,
    bool Narration,
    bool Microphone,
    bool FreeText,
    bool AiConversations,
    int RetentionDays,
    string? PreferredHelp,
    IReadOnlyDictionary<string, string> PreferredHelpByActivity);

public sealed record PipConversationListResponse(
    IReadOnlyList<PipConversationSummary> Conversations,
    IReadOnlyList<PipAssistanceSummary> Assistance);

public sealed record PipConversationSummary(
    Guid Id,
    string Trigger,
    string Status,
    DateTimeOffset StartedAt,
    DateTimeOffset? EndedAt);

public sealed record PipConversationDetail(
    Guid Id,
    string Trigger,
    string Status,
    DateTimeOffset StartedAt,
    DateTimeOffset? EndedAt,
    IReadOnlyList<PipTranscriptMessage> Messages);

public sealed record PipTranscriptMessage(Guid Id, string Sender, string Body, DateTimeOffset CreatedAt);

public sealed record PipTurnResponse(
    Guid ConversationId,
    PipSaidResponse Message,
    IReadOnlyList<PipQuickReplyResponse> QuickReplies,
    PipActionResponse? Action,
    bool Done,
    string Animation,
    string Intent,
    PipVisualization? InstructionalVisualization);

public sealed record PipSaidResponse(Guid Id, string Body);

public sealed record PipQuickReplyResponse(string Id, string Label);

public sealed record PipActionResponse(string Href, string Label);

public sealed record PipEventResponse(Guid Id, string Kind, string? ActivityId, DateTimeOffset CreatedAt);
