using PipQuiz.Api.Pip.Script;

namespace PipQuiz.Api.Pip;

internal sealed record PipReply(PipLine Line, string Stored, string? Topic = null);

internal sealed class PipDialogue(IPipReplySource scripts, PipModelBroker model) : IDisposable
{
    private readonly PipFactRotation _facts = new();
    public void Dispose() => _facts.Dispose();

    internal static bool CanStart(string trigger, PipPreferencesRow prefs, bool calm, DateTime now)
    {
        if (!prefs.Enabled) return false;
        if (trigger == "manual") return true;
        if (prefs.Preset == "quiet" || !prefs.RandomAppearances || calm || prefs.Animations == "reduced" || prefs.DismissedUntil > now)
            return false;
        return trigger switch
        {
            "celebrate" or "milestone" => prefs.AchievementCelebrations,
            "return" => prefs.FriendlyCheckIns,
            "idle" => prefs.FriendlyCheckIns && prefs.BreakReminders,
            "recommendation" => prefs.FriendlyCheckIns && prefs.GameRecommendations,
            _ => false,
        };
    }

    internal static PipLine ApplyPreferences(PipLine line, PipPreferencesRow prefs)
    {
        if (!prefs.GameRecommendations &&
            (line.ActionHref is not null || line.QuickReplyIds.Any(id => id is "game" or "fun")))
            return PipEducation.Line("I’m Pip, a computer helper. Want to discover a fun fact?", "conversation", "curious");
        return line;
    }

    public async Task<PipReply> Answer(PipPreferencesRow prefs, PipProgressSnapshot progress,
        string? quickId, string? text, int lines, string? previousTopic, CancellationToken ct)
    {
        var keyword = text is null ? null : PipTextPolicy.Inspect(text);
        // Safety responses take precedence even on the goodbye turn.
        if (keyword is PipKeyword.Secret or PipKeyword.Danger or PipKeyword.Blocked)
            return new(PipCatalog.Find("keyword-" + keyword)!, PipKeyword.Redacted);

        var approved = text is null ? null : PipTextPolicy.ApprovedQuestion(text, progress.DisplayName);
        var stored = quickId is not null ? PipCatalog.Replies[quickId].Label :
            approved is null ? PipKeyword.Redacted : text!;
        if (text is not null && PipTextPolicy.Declined(text))
            return new(PipCatalog.Find(PipCatalog.GoodbyeId)! with { Intent = "dismissal" }, stored);

        // A requested fact can be the final line. The endpoint still closes
        // the chat at its usual turn limit and suppresses further buttons.
        PipReply Fact() => new(_facts.Next(prefs.ChildId), stored, "fact");
        if (quickId is "fact" or "another-fact" ||
            (keyword != PipKeyword.Tired && PipEducation.WantsFact(approved, previousTopic)))
            return Fact();

        var fallbackId = scripts.Choose(new PipReplyRequest("manual", progress, prefs.RecentStarterIds,
            quickId, keyword, lines, prefs.GameRecommendations));
        var fallback = PipCatalog.Find(fallbackId) ?? PipCatalog.Find(PipCatalog.GoodbyeId)!;

        if (text is null || keyword == PipKeyword.Tired || lines >= PipLimits.MaxPipLines - 1)
            return new(ApplyPreferences(fallback, prefs), stored);

        var topic = approved is null ? null : PipChatSessions.Topic(approved) ?? previousTopic;
        var directive = PipEducation.LocalRequest(text, approved, topic);
        if (directive?.Lesson is { } lesson)
        {
            stored = $"{lesson.Type} ({string.Join(", ", lesson.Operands)})";
            // Arithmetic has its own strict parser. Only the operation may carry over to a follow-up.
            topic = lesson.Type;
        }
        if (directive is null && approved is not null)
        {
            if (progress.ModelAllowed)
                directive = await model.Ask(prefs, new(approved, progress.AgeBand, topic), ct);
            if (directive is null && approved.Contains("story")) directive = new("story");
        }

        // A cached tool choice must still draw a fresh fact for this child.
        if (directive?.Tool == "fact") return Fact();

        if (directive?.Tool == "practice" && prefs.EducationalHints)
        {
            var exercise = PipEducation.Exercise(topic, progress.AgeBand, lines);
            directive = directive with { Lesson = exercise };
            topic = exercise?.Type;
        }

        var line = PipEducation.Resolve(directive, progress, prefs) ?? fallback;
        return new(ApplyPreferences(line, prefs), stored, line.Lesson?.Type ?? topic);
    }
}
