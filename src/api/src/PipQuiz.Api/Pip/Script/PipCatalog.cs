namespace PipQuiz.Api.Pip.Script;

internal sealed record PipQuickReply(string Id, string Label, string NextLineId);

internal sealed record PipLine(
    string Id,
    string AgeBand,
    string Trigger,
    string Body,
    IReadOnlyList<string> QuickReplyIds,
    string? ActionHref,
    string? ActionLabel,
    string Intent = "conversation",
    string Animation = "talking",
    PipVisualization? Lesson = null);

/// <summary>
/// The scripted lines. Sprout text stays within 80 characters after a 20-character name.
/// Scout text stays within 140. Links only go to <c>/#activities</c>.
/// </summary>
internal static class PipCatalog
{
    public const string GoodbyeId = "goodbye";
    public const string AllowedHref = "/#activities";

    private static readonly string[] Banned =
    [
        "wrong",
        "failed",
        "streak broken",
        "you should have",
        "adhd",
        "diagnosis",
        "i miss you",
        "don't leave",
        "dont leave",
    ];

    public static IReadOnlyList<PipLine> Lines { get; } =
    [
        Line("return-1", "any", "return", "Hi {name}! I'm Pip, your computer helper. Ready to play?", ["fun", "later"], null, null),
        Line("return-2", "any", "return", "Welcome back, {name}. Want a short game?", ["fun", "later"], null, null),
        Line("return-3", "any", "return", "Hi {name}. A little practice sounds nice.", ["fun", "later"], null, null),
        Line("return-4", "any", "return", "How are you feeling today, {name}?", ["great", "fine", "tired"], null, null),
        Line("return-5", "any", "return", "Hello, {name}! What sounds fun today?", ["fun", "later"], null, null),
        Line("return-6", "any", "return", "Good to see you! Shall we explore?", ["fun", "later"], null, null),
        Line("return-7", "any", "return", "Hi, {name}! Time for a little puzzle?", ["fun", "later"], null, null),
        Line("return-8", "any", "return", "How is your day going?", ["great", "fine", "tired"], null, null),
        Line("return-9", "any", "return", "Ready for a new discovery?", ["fun", "later"], null, null),
        Line("return-10", "any", "return", "Hi there! Want to choose a game?", ["fun", "later"], null, null),
        Line("return-11", "any", "return", "Is it a good time for a little practice?", ["fun", "later"], null, null),
        Line("return-12", "any", "return", "Hey, {name}! How are you doing?", ["great", "fine", "tired"], null, null),
        Line("recommend-pirate", "any", "recommendation", "How about a turn at Pirate Math?", ["fun", "later"], AllowedHref, "See the games"),
        Line("recommend-memory", "any", "recommendation", "How about a turn at Memory Garden?", ["fun", "later"], AllowedHref, "See the games"),
        Line("recommend-kindness", "any", "recommendation", "How about a turn at Kindness Table?", ["fun", "later"], AllowedHref, "See the games"),
        Line("recommend-story", "any", "recommendation", "How about a turn at Story Dock?", ["fun", "later"], AllowedHref, "See the games"),
        Line("recommend-logic", "any", "recommendation", "How about a turn at Logic Lagoon?", ["fun", "later"], AllowedHref, "See the games"),
        Line("recommend-pencil", "any", "recommendation", "How about a turn at Pencil Path?", ["fun", "later"], AllowedHref, "See the games"),
        Line("recommend-both", "any", "recommendation", "How about a turn at Both Hands?", ["fun", "later"], AllowedHref, "See the games"),
        Line("recommend-shape", "any", "recommendation", "How about a turn at Shape Shop?", ["fun", "later"], AllowedHref, "See the games"),
        Line("recommend-stop", "any", "recommendation", "How about a turn at Stop and Go?", ["fun", "later"], AllowedHref, "See the games"),
        Line("feeling-great", "any", "reply", "That’s lovely! Want to play?", ["fun", "later"], null, null),
        Line("feeling-okay", "any", "reply", "Thanks for telling me. Take your time.", [], null, null),
        Line("manual-1", "any", "manual", "I’m Pip, a computer helper. What shall we try?", ["game", "fact", "quiet"], null, null),
        Line("manual-scout", "scout", "manual", "You have been at it for a bit. A short game is a fine next step when you want one.", ["game", "quiet"], null, null),
        Line("idle-1", "any", "idle", "Need a little brain break?", ["game", "quiet"], null, null),
        Line("recommend-focus", "any", "recommendation", "Want to try Focus? It is a short looking game.", ["fun", "later"], AllowedHref, "See the games"),
        Line("celebrate-1", "any", "celebrate", "You did it! That is worth a smile.", ["okay"], null, null),
        Line("milestone-1", "any", "milestone", "You reached a new step. Nice work.", ["okay"], null, null),
        Line("play-short", "any", "reply", "A short game sounds good.", ["okay"], AllowedHref, "See the games"),
        Line("keyword-game", "any", "reply", "A short game is a good idea.", [], AllowedHref, "See the games"),
        Line("keyword-score", "any", "reply", "Your best try is the one that counts.", [], null, null),
        Line("keyword-tired", "any", "reply", "A break is a good idea. Rest, then play.", [], null, null),
        Line("keyword-danger", "any", "reply", "Please tell a grown-up you trust right now. Keep asking until someone helps.", [], null, null),
        Line("keyword-blocked", "any", "reply", "Let's stick to learning. Want a fun fact or a riddle?", ["fact", "riddle"], null, null),
        Line("fun-fact", "any", "reply", "An octopus has three hearts! Want a riddle?", ["riddle", "quiet"], null, null),
        Line("riddle", "any", "reply", "I have hands but cannot clap. What am I?", ["clock", "reveal"], null, null),
        Line("riddle-answer", "any", "reply", "A clock! Its hands point to the time.", ["joke", "quiet"], null, null),
        Line("joke", "any", "reply", "Why was the book chilly? It lost its cover!", ["fact", "quiet"], null, null),
        Line("keyword-secret", "any", "reply", "That's something to tell a grown-up you trust.", [], null, null),
        Line("keyword-other", "any", "reply", "I'm listening. Want to try a game?", ["game", "quiet"], null, null),
        Line(GoodbyeId, "any", "reply", "I'll be right here when you want me.", [], null, null),
    ];

    public static IReadOnlyDictionary<string, PipQuickReply> Replies { get; } =
        new Dictionary<string, PipQuickReply>(StringComparer.Ordinal)
        {
            ["great"] = new("great", "Great", "feeling-great"),
            ["fine"] = new("fine", "Okay", "feeling-okay"),
            ["tired"] = new("tired", "Tired", "keyword-tired"),
            ["fun"] = new("fun", "Yes, let's play", "play-short"),
            ["later"] = new("later", "Maybe later", GoodbyeId),
            ["game"] = new("game", "A short game", "play-short"),
            ["quiet"] = new("quiet", "A quiet break", GoodbyeId),
            ["fact"] = new("fact", "Fun fact", "fun-fact"),
            ["riddle"] = new("riddle", "A riddle", "riddle"),
            ["clock"] = new("clock", "A clock", "riddle-answer"),
            ["reveal"] = new("reveal", "Show me", "riddle-answer"),
            ["joke"] = new("joke", "A joke", "joke"),
            ["okay"] = new("okay", "Okay", GoodbyeId),
        };

    public static PipLine? Find(string id) =>
        Lines.FirstOrDefault(line => line.Id == id);

    public static string Render(string body, string name) =>
        body.Replace("{name}", name, StringComparison.Ordinal);

    public static IReadOnlyList<string> Problems() => ProblemsIn(Lines, Replies);

    public static IReadOnlyList<string> ProblemsIn(
        IEnumerable<PipLine> lines,
        IReadOnlyDictionary<string, PipQuickReply> replies)
    {
        var list = lines.ToList();
        var errors = new List<string>();
        var ids = new HashSet<string>(StringComparer.Ordinal);
        foreach (var line in list)
        {
            if (!ids.Add(line.Id))
            {
                errors.Add($"Repeated id {line.Id}.");
            }

            if (line.AgeBand is not ("any" or "sprout" or "scout"))
            {
                errors.Add($"{line.Id} has an unknown age band.");
            }

            var length = ExpandedLength(line.Body);
            if (line.AgeBand is "any" or "sprout" && length > 80)
            {
                errors.Add($"{line.Id} is {length} characters, over 80 for Sprout.");
            }

            if (line.AgeBand == "scout" && length > 140)
            {
                errors.Add($"{line.Id} is {length} characters, over 140 for Scout.");
            }

            if (line.ActionHref is not null && line.ActionHref != AllowedHref)
            {
                errors.Add($"{line.Id} links to {line.ActionHref}.");
            }

            if (line.ActionHref is not null && string.IsNullOrWhiteSpace(line.ActionLabel))
            {
                errors.Add($"{line.Id} has a link and no label.");
            }

            foreach (var replyId in line.QuickReplyIds)
            {
                if (!replies.ContainsKey(replyId))
                {
                    errors.Add($"{line.Id} points at a missing reply {replyId}.");
                }
            }

            NoteBanned(errors, line.Id, line.Body);
            NoteBanned(errors, line.Id, line.ActionLabel);
        }

        foreach (var reply in replies.Values)
        {
            if (!ids.Contains(reply.NextLineId) && list.All(line => line.Id != reply.NextLineId))
            {
                errors.Add($"Reply {reply.Id} points at a missing line {reply.NextLineId}.");
            }

            NoteBanned(errors, reply.Id, reply.Label);
        }

        return errors;
    }

    private static void NoteBanned(List<string> errors, string id, string? text)
    {
        if (string.IsNullOrEmpty(text))
        {
            return;
        }

        var lower = text.ToLowerInvariant();
        foreach (var phrase in Banned)
        {
            if (lower.Contains(phrase, StringComparison.Ordinal))
            {
                errors.Add($"{id} uses a banned phrase.");
            }
        }
    }

    private static int ExpandedLength(string body) =>
        body.Replace("{name}", new string('n', 20), StringComparison.Ordinal).Length;

    private static PipLine Line(
        string id,
        string ageBand,
        string trigger,
        string body,
        string[] quickReplyIds,
        string? href,
        string? actionLabel) =>
        new(id, ageBand, trigger, body, quickReplyIds, href, actionLabel);
}
