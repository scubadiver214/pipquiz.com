using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Dapper;
using Microsoft.AspNetCore.Identity;
using Npgsql;
using PipQuiz.Api.Auth;
using PipQuiz.Api.Pip;
using PipQuiz.Api.Tests.Auth;
using PipQuiz.Api.Tests.Children;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Pip;

[Collection(PipQuizDbCollection.Name)]
public sealed class PipLearningTests : IDisposable
{
    private readonly PipQuizDbFixture db;
    private readonly TestClock clock = new(DateTimeOffset.UtcNow);
    private readonly PipQuizApiFactory factory;
    private readonly HttpClient client;
    private readonly HttpClient parent;
    private const string FirstItem = "math-sprout-1-1";
    private Guid childId;
    private string Path => $"/api/pip/children/{childId}";

    public PipLearningTests(PipQuizDbFixture fixture)
    {
        db = fixture;
        factory = new PipQuizApiFactory(db.ConnectionString, clock: clock);
        parent = factory.CreateClient();
        client = factory.CreateClientWithIp("10.9.6.1");
    }

    public void Dispose() => factory.Dispose();

    private async Task Register()
    {
        var (email, _) = await AuthTestHelpers.RegisterVerified(factory, db.ConnectionString, client, "10.9.6.2", prefix: "pip-learning");
        (await AuthTestHelpers.Login(parent, email, AuthTestHelpers.ValidPassword)).EnsureSuccessStatusCode();
        childId = await PipTestHelpers.AddAndSelect(client, "Alex", "sprout");
    }

    private async Task<Guid> Play(string activityId = "math")
    {
        var result = await client.PostAsJsonAsync("/api/play/sessions", new { activityId, level = 1 });
        result.EnsureSuccessStatusCode();
        return (await result.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("sessionId").GetGuid();
    }

    private async Task Solve(Guid session, int seq, object response)
    {
        var result = await client.PostAsJsonAsync($"/api/play/sessions/{session}/attempts", new { seq, response });
        result.EnsureSuccessStatusCode();
        Assert.True((await result.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("correct").GetBoolean());
    }

    private async Task<PipPreferencesResponse> Preferences() =>
        (await client.GetFromJsonAsync<PipPreferencesResponse>(Path + "/preferences"))!;

    private async Task<PipConversationListResponse> History(string range = "") =>
        (await parent.GetFromJsonAsync<PipConversationListResponse>(Path + "/conversations" + range))!;

    private Task<HttpResponseMessage> Save(PutPipPreferencesRequest values) =>
        parent.PutAsJsonAsync(Path + "/preferences", values);

    private static readonly PutPipPreferencesRequest Settings = new(true, true, true, true, true, "full", "low");

    private async Task<HttpStatusCode> Help(Guid sessionId, string stage, string kind = "visual", string itemId = FirstItem)
    {
        var response = await client.PostAsJsonAsync(Path + "/assistance", new { sessionId, itemId, stage, kind });
        return response.StatusCode;
    }

    [Fact]
    public async Task Presets_are_safe_by_default_and_cannot_grant_permissions()
    {
        await Register();
        var initial = await Preferences();
        Assert.Equal("coach", initial.Preset);
        Assert.Equal("low", initial.Frequency);
        Assert.True(initial.Enabled && initial.RandomAppearances);
        Assert.Equal("full", initial.Animations);
        Assert.True(initial.EducationalHints && initial.InstructionalAnimations);
        Assert.True(initial.Sound && initial.Narration);
        Assert.False(initial.FriendlyCheckIns || initial.FreeText || initial.AiConversations || initial.Microphone);
        Assert.Equal(30, initial.RetentionDays);

        (await Save(Settings with { Sound = false, Narration = false })).EnsureSuccessStatusCode();
        var muted = await Preferences();
        Assert.False(muted.Sound || muted.Narration);

        var quiet = Settings with { Preset = "quiet" };
        (await Save(quiet)).EnsureSuccessStatusCode();
        var prefs = await Preferences();
        Assert.False(prefs.RandomAppearances || prefs.FriendlyCheckIns || prefs.BreakReminders);
        Assert.False(prefs.Sound || prefs.Narration);
        (await Save(Settings with { Preset = "friendly" })).EnsureSuccessStatusCode();
        prefs = await Preferences();
        Assert.True(prefs.RandomAppearances && prefs.FriendlyCheckIns);
        Assert.False(prefs.FreeText || prefs.Microphone || prefs.AiConversations);
        (await Save(Settings with { EducationalHints = false })).EnsureSuccessStatusCode();
        Assert.Equal("custom", (await Preferences()).Preset);
        (await Save(Settings with { Preset = "coach", InstructionalAnimations = false })).EnsureSuccessStatusCode();
        prefs = await Preferences();
        Assert.Equal("coach", prefs.Preset);
        Assert.False(prefs.EducationalHints || prefs.InstructionalAnimations);
        Assert.Equal(HttpStatusCode.BadRequest, (await Save(Settings with { RetentionDays = 1000 })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Save(Settings with { Preset = "anything" })).StatusCode);
    }

    [Fact]
    public async Task Confirmation_only_asks_for_email_verification_when_it_is_missing()
    {
        await Register();
        var typing = Settings with { FreeText = true };
        using var conn = new NpgsqlConnection(db.ConnectionString);
        await conn.ExecuteAsync("""
            UPDATE households SET email_verified_at = NULL
            WHERE id = (SELECT household_id FROM children WHERE id = @childId)
            """, new { childId });
        var response = await Save(typing);
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.False((await Preferences()).FreeText);
        Assert.Equal("Confirm your email in Account before enabling this permission.",
            (await response.Content.ReadFromJsonAsync<ProblemDetails>())!.Detail);
    }

    [Fact]
    public async Task A_verified_parent_with_a_legacy_password_can_switch_and_confirm_typing()
    {
        var (email, id) = await AuthTestHelpers.RegisterVerified(factory, db.ConnectionString, client, "10.9.6.2");
        childId = await PipTestHelpers.AddAndSelect(client, "Alex", "sprout");
        // Simulate an existing credential from before the current new-password policy.
        const string existing = "old pass!";
        using var conn = new NpgsqlConnection(db.ConnectionString);
        var hash = new PasswordHasher<Household>().HashPassword(new Household(), existing);
        await conn.ExecuteAsync("UPDATE households SET password_hash = @hash WHERE id = @id", new { hash, id });
        (await AuthTestHelpers.Login(client, email, existing)).EnsureSuccessStatusCode();
        (await ChildTestHelpers.SelectChild(client, childId)).EnsureSuccessStatusCode();
        (await client.PostAsJsonAsync("/api/auth/parent", new { password = existing })).EnsureSuccessStatusCode();
        (await client.PutAsJsonAsync(Path + "/preferences", Settings with { FreeText = true })).EnsureSuccessStatusCode();
        Assert.True((await Preferences()).FreeText);
        (await client.PutAsJsonAsync(Path + "/preferences", Settings with { Frequency = "normal" })).EnsureSuccessStatusCode();
        Assert.True((await Preferences()).FreeText);
    }

    [Fact]
    public async Task Sensitive_permissions_require_the_parent_and_revocation_is_immediate()
    {
        await Register();
        var typing = Settings with { FreeText = true };
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PutAsJsonAsync(Path + "/preferences", typing)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Save(Settings with { Microphone = true })).StatusCode);
        (await Save(typing)).EnsureSuccessStatusCode();
        Assert.True((await Preferences()).FreeText);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PutAsJsonAsync(Path + "/preferences", typing with { Microphone = true })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PutAsJsonAsync(Path + "/preferences", typing with { AiConversations = true })).StatusCode);
        (await Save(typing with { Microphone = true, AiConversations = true })).EnsureSuccessStatusCode();
        (await Save(Settings)).EnsureSuccessStatusCode(); // An old client omits all of these fields.
        var prefs = await Preferences();
        Assert.True(prefs.FreeText && prefs.Microphone && prefs.AiConversations);
        (await Save(Settings with { FreeText = false })).EnsureSuccessStatusCode();
        prefs = await Preferences();
        Assert.False(prefs.FreeText || prefs.Microphone || prefs.AiConversations);
        var response = await client.PostAsJsonAsync(Path + "/conversations", new { trigger = "manual" });
        var chat = await response.Content.ReadFromJsonAsync<PipTurnResponse>();
        var blocked = await client.PostAsJsonAsync(Path + $"/conversations/{chat!.ConversationId}/messages", new { text = "Hi" });
        Assert.Equal(HttpStatusCode.Forbidden, blocked.StatusCode);
    }

    [Fact]
    public async Task Only_a_correct_play_turn_can_record_success_and_deletion_forgets_it()
    {
        await Register();
        var session = await Play();
        Assert.Equal(HttpStatusCode.Conflict, await Help(session, "accepted", itemId: "math-sprout-1-2"));
        Assert.Equal(HttpStatusCode.BadRequest, await Help(session, "accepted", kind: "anything"));
        Assert.Equal(HttpStatusCode.NoContent, await Help(session, "offered"));
        Assert.Equal(HttpStatusCode.NoContent, await Help(session, "accepted"));
        Assert.Equal(HttpStatusCode.NoContent, await Help(session, "accepted"));
        Assert.Equal(HttpStatusCode.Conflict, await Help(session, "solved"));
        var url = $"/api/play/sessions/{session}/attempts";
        (await client.PostAsJsonAsync(url, new { seq = 1, response = new { choiceId = "a" } })).EnsureSuccessStatusCode();
        Assert.Null(Assert.Single((await History()).Assistance).SolvedAt);
        Assert.Null((await Preferences()).PreferredHelp);
        Assert.Empty((await Preferences()).PreferredHelpByActivity);
        (await client.PostAsJsonAsync(url, new { seq = 2, response = new { choiceId = "b" } })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.NoContent, await Help(session, "solved"));
        Assert.Equal(HttpStatusCode.Conflict, await Help(session, "accepted", kind: "clue"));
        var row = Assert.Single((await History()).Assistance);
        Assert.Equal("Pirate Math", row.Title);
        Assert.Equal("visual", row.Kind);
        Assert.NotNull(row.OfferedAt);
        Assert.NotNull(row.AcceptedAt);
        Assert.NotNull(row.SolvedAt);
        Assert.Equal("visual", (await Preferences()).PreferredHelp);
        Assert.Empty((await History("?from=2000-01-01&to=2000-01-02")).Assistance);
        (await parent.DeleteAsync(Path + "/conversations")).EnsureSuccessStatusCode();
        Assert.Empty((await History()).Assistance);
        Assert.Null((await Preferences()).PreferredHelp);
        Assert.Empty((await Preferences()).PreferredHelpByActivity);
    }

    [Fact]
    public async Task Help_suggestions_rank_retained_outcomes_within_each_activity_and_respect_opt_outs()
    {
        await Register();
        var math = await Play();
        Assert.Equal(HttpStatusCode.NoContent, await Help(math, "accepted"));
        await Solve(math, 1, new { choiceId = "b" });
        clock.Now = clock.Now.AddMinutes(1);
        Assert.Equal(HttpStatusCode.NoContent, await Help(math, "accepted", "clue", "math-sprout-1-2"));
        await Solve(math, 2, new { choiceId = "a" });
        Assert.Equal("clue", (await Preferences()).PreferredHelpByActivity["math"]); // More recent of two ties.
        Assert.Equal(HttpStatusCode.NoContent, await Help(math, "accepted", "clue", "math-sprout-1-3"));
        var focus = await Play("focus");
        Assert.Equal(HttpStatusCode.NoContent, await Help(focus, "accepted", "clue", "focus-sprout-1-1"));
        await Solve(focus, 1, new { index = 7 });

        var prefs = await Preferences();
        Assert.Equal("visual", prefs.PreferredHelp); // The profile-wide value remains for older clients.
        Assert.Equal("visual", prefs.PreferredHelpByActivity["math"]);
        Assert.Equal("clue", prefs.PreferredHelpByActivity["focus"]);
        var save = await Save(Settings with { InstructionalAnimations = false });
        save.EnsureSuccessStatusCode();
        var updated = await save.Content.ReadFromJsonAsync<PipPreferencesResponse>();
        Assert.Equal("clue", updated!.PreferredHelpByActivity["math"]);
        (await Save(Settings with { PersistHistory = false })).EnsureSuccessStatusCode();
        Assert.Empty((await Preferences()).PreferredHelpByActivity);
        (await Save(Settings with { EducationalHints = false })).EnsureSuccessStatusCode();
        Assert.Empty((await Preferences()).PreferredHelpByActivity);
        (await Save(Settings with { EducationalHints = true, RetentionDays = 7 })).EnsureSuccessStatusCode();
        clock.Now = clock.Now.AddDays(7);
        Assert.Empty((await Preferences()).PreferredHelpByActivity);
    }

    [Fact]
    public async Task Parent_can_erase_help_for_one_owned_session_without_losing_other_help_chats_or_progress()
    {
        await Register();
        (await client.PostAsJsonAsync(Path + "/conversations", new { trigger = "manual" })).EnsureSuccessStatusCode();
        var math = await Play();
        var deletion = Path + $"/assistance/{math}";
        Assert.Equal(HttpStatusCode.NoContent, await Help(math, "accepted"));
        await Solve(math, 1, new { choiceId = "b" });
        await Solve(math, 2, new { choiceId = "a" });
        await Solve(math, 3, new { choiceId = "c" });
        var focus = await Play("focus");
        Assert.Equal(HttpStatusCode.NoContent, await Help(focus, "accepted", "clue", "focus-sprout-1-1"));
        await Solve(focus, 1, new { index = 7 });
        await using var conn = new NpgsqlConnection(db.ConnectionString);
        await conn.ExecuteAsync("""
            INSERT INTO report_samples VALUES (@math, gen_random_uuid(), @at, 'encourage', 0, 0),
                (@math, gen_random_uuid(), @at, 'suggest', 0, 0), (@math, gen_random_uuid(), @at, 'pulse', 10, 5),
                (@focus, gen_random_uuid(), @at, 'suggest', 0, 0)
            """, new { math, focus, at = clock.Now.UtcDateTime });

        using var stranger = factory.CreateClientWithIp("10.9.6.3");
        await AuthTestHelpers.RegisterVerified(factory, db.ConnectionString, stranger, "10.9.6.4", prefix: "other");
        Assert.Equal(HttpStatusCode.Forbidden, (await stranger.DeleteAsync(deletion)).StatusCode);
        var sibling = await PipTestHelpers.AddAndSelect(client, "Sam", "sprout", parent);
        var siblingPath = $"/api/pip/children/{sibling}";
        Assert.Equal(HttpStatusCode.NotFound, (await parent.DeleteAsync(siblingPath + $"/assistance/{math}")).StatusCode);
        Assert.Empty((await client.GetFromJsonAsync<PipPreferencesResponse>(siblingPath + "/preferences"))!.PreferredHelpByActivity);
        Assert.Equal(2, (await History()).Assistance.Count);
        (await Save(Settings with { Enabled = false })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.NoContent, (await parent.DeleteAsync(deletion)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await parent.DeleteAsync(deletion)).StatusCode);
        (await Save(Settings)).EnsureSuccessStatusCode();

        var history = await History();
        Assert.Single(history.Conversations);
        Assert.Equal(focus, Assert.Single(history.Assistance).SessionId);
        Assert.Equal("focus", Assert.Single((await Preferences()).PreferredHelpByActivity).Key);
        Assert.Equal("pulse", await conn.QuerySingleAsync<string>("SELECT kind FROM report_samples WHERE session_id = @math", new { math }));
        Assert.Equal("suggest", await conn.QuerySingleAsync<string>("SELECT kind FROM report_samples WHERE session_id = @focus", new { focus }));
        Assert.Equal(3, await conn.ExecuteScalarAsync<int>("SELECT count(*) FROM attempts WHERE session_id = @math", new { math }));
        Assert.Equal(3, await conn.QuerySingleAsync<int>("SELECT best_stars FROM progress WHERE child_id = @childId AND activity_id = 'math'", new { childId }));
    }

    [Fact]
    public async Task Assistance_requires_the_active_profile_and_respects_history_off_and_profile_deletion()
    {
        await Register();
        var session = await Play();
        (await Save(Settings with { PersistHistory = false })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.NoContent, await Help(session, "accepted"));
        Assert.Empty((await History()).Assistance);
        (await Save(Settings with { InstructionalAnimations = false })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Conflict, await Help(session, "accepted"));
        Assert.Equal(HttpStatusCode.NoContent, await Help(session, "declined", "clue"));
        var other = await PipTestHelpers.AddAndSelect(client, "Sam", "sprout", parent);
        Assert.Equal(HttpStatusCode.Conflict, await Help(session, "accepted", "clue"));
        var first = childId;
        childId = other;
        Assert.Equal(HttpStatusCode.Conflict, await Help(session, "accepted"));
        Assert.Empty((await History()).Assistance);
        (await ChildTestHelpers.DeleteChild(parent, first)).EnsureSuccessStatusCode();
        using var conn = new NpgsqlConnection(db.ConnectionString);
        Assert.Equal(0, await conn.ExecuteScalarAsync<int>("SELECT count(*) FROM pip_assistance WHERE session_id = @session", new { session }));
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task Retention_purges_conversations_messages_and_learning_records(bool shorten)
    {
        await Register();
        if (!shorten) (await Save(Settings with { RetentionDays = 7 })).EnsureSuccessStatusCode();
        (await client.PostAsJsonAsync(Path + "/conversations", new { trigger = "manual" })).EnsureSuccessStatusCode();
        var session = await Play();
        Assert.Equal(HttpStatusCode.NoContent, await Help(session, "accepted"));
        Assert.Single((await History()).Conversations);
        Assert.Single((await History()).Assistance);
        clock.Now = clock.Now.AddDays(8);
        if (shorten) (await Save(Settings with { RetentionDays = 7 })).EnsureSuccessStatusCode();
        var history = await History();
        Assert.Empty(history.Conversations);
        Assert.Empty(history.Assistance);
        Assert.Equal(0, PipTestHelpers.Count(db.ConnectionString, "pip_messages", childId));
    }
}
