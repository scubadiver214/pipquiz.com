using Dapper;
using Npgsql;
using PipQuiz.Api.Play;

namespace PipQuiz.Api.Reports;

internal sealed record Skill(string Category, string Objective)
{
    public static Skill For(string game) => game switch
    {
        "math" => new("Mathematics", "Count and combine amounts using pictures."),
        "story" => new("Reading and vocabulary", "Follow a story and consider how choices change it."),
        "kindness" => new("Problem-solving", "Choose a considerate response in everyday situations."),
        "logic" => new("Logic and reasoning", "Infer a rule and plan a route."),
        "hands" => new("Pattern recognition", "Repeat a left and right sequence."),
        "memory" => new("Memory", "Recall the order of a short sequence."),
        "shapes" => new("Spatial reasoning", "Compare shapes and find the odd one out."),
        "pattern-lab" => new("Spatial reasoning", "Turn and arrange tiles to match a target."),
        "pencil" => new("Attention", "Guide the pencil along a path."),
        "stopgo" => new("Attention", "Wait for the right signal before acting."),
        "focus" => new("Attention", "Look for a match or a small change."),
        _ => new("Other practice", "Explore the activity and try another level.")
    };
}

internal sealed record Reward(DateOnly Day, string Kind, string Name);
internal sealed record WeekSummary(DateOnly From, DateOnly To, int Solved, int Hints, int Days);
internal sealed record DaySummary(DateOnly Day, int Answers, int Correct, int Solved, int Hints, int? Active);
internal sealed record PracticeMark(string Activity, DateOnly Day, int Solved);
internal sealed record GameSummary(string Id, string Title, Skill Skill, Measures Stats, Measures? Previous,
    int Level, int Highest, int Stars, DateOnly LastPlayed);
internal sealed record Measures(int Games, int Patterns, int Levels, int Answers, int Correct, int Hints,
    int WithoutHints, int? Seconds, int? Active, int TimedGames, int Breaks, int Returns, int Abandoned,
    int Clues, int Visuals, int Assisted, int Encouragements, int Suggestions, int Days, int AttemptsToSolve)
{
    public int Solved => Correct + Patterns;
    public int? Accuracy => Answers == 0 ? null : (int)Math.Round(100.0 * Correct / Answers);
}

internal sealed record ProgressReport(DateOnly From, DateOnly To, string Zone, Measures Stats, Measures? Previous,
    GameSummary[] Games, DaySummary[] Days, WeekSummary[] Weeks, Reward[] Rewards, string Practice, bool Partial, bool PipLimited,
    PracticeMark[] Marks);

internal sealed class ReportReader(PlayCatalog catalog, TimeProvider clock)
{
    // Only project counts and metadata. No response, question, message or transcript leaves the database.
    private sealed class Fact
    {
        public Guid Session { get; init; }
        public required string Activity { get; init; }
        public int Level { get; init; }
        public DateTime At { get; init; }
        public required string Kind { get; init; }
        public int Value { get; init; }
        public int Extra { get; init; }
        public int Occurrences { get; init; }
        public DateOnly LocalDay { get; init; }
        public DateOnly WeekStart { get; init; }
    }

    private static Measures Sum(Fact[] rows)
    {
        int Count(string kind) => rows.Where(r => r.Kind == kind).Sum(r => r.Occurrences);
        var sessions = rows.Where(r => r.Session != Guid.Empty).Select(r => r.Session).Distinct().Count();
        var samples = rows.Where(r => r.Kind is "pulse" or "pause" or "exit" or "return").ToArray();
        var successes = rows.Where(r => r.Kind == "correct").ToArray();
        return new(sessions, Count("pattern"), Count("complete"), Count("correct") + Count("miss"),
            Count("correct"), Count("hint"), successes.Sum(r => r.Extra),
            samples.Length > 0 ? samples.Sum(r => r.Value) : null,
            samples.Length > 0 ? samples.Sum(r => r.Extra) : null, samples.Select(r => r.Session).Distinct().Count(),
            Count("pause"), Count("return"), Count("expired"), Count("clue"), Count("visual"),
            Count("assisted"), Count("encourage"), Count("suggest"), rows.Select(r => r.LocalDay).Distinct().Count(),
            successes.Sum(r => r.Value));
    }

    internal static DateOnly Day(DateTime utc, TimeZoneInfo zone) =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(utc, zone));

    internal static DateTime Utc(DateOnly day, TimeZoneInfo zone, int minute = 0)
    {
        var local = day.ToDateTime(TimeOnly.MinValue).AddMinutes(minute);
        while (zone.IsInvalidTime(local)) local = local.AddMinutes(1);
        return TimeZoneInfo.ConvertTimeToUtc(local, zone);
    }

    public async Task<ProgressReport> Read(NpgsqlConnection db, Guid household, Guid[] ids, TimeZoneInfo zone,
        DateOnly? start, DateOnly end, CancellationToken ct)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var from = start ?? DateOnly.MinValue;
        var prior = start.HasValue ? from.AddDays(from.DayNumber - end.DayNumber - 1) : from;
        var args = new
        {
            household,
            ids,
            now,
            zoneId = zone.Id,
            low = start.HasValue ? Utc(prior, zone) : DateTime.UnixEpoch,
            high = Utc(end.AddDays(1), zone),
            first = start.HasValue ? Utc(from, zone) : DateTime.UnixEpoch
        };
        using var results = await db.QueryMultipleAsync(new CommandDefinition("""
            SELECT min(c.created_at), coalesce(bool_or(p.child_id IS NULL OR NOT p.persist_history OR NOT p.enabled
                OR @first <= @now - p.retention_days * interval '24 hours'),true)
            FROM children c LEFT JOIN pip_preferences p ON p.child_id=c.id
            WHERE c.household_id=@household AND c.id=ANY(@ids);

            SELECT * FROM report_activity(@household,@ids,@zoneId,@low,@first,@high,@now);

            SELECT u.granted_at,u.kind,u.code FROM unlocks u JOIN children c ON c.id=u.child_id
            WHERE c.household_id=@household AND c.id=ANY(@ids) AND u.granted_at>=@first AND u.granted_at<@high
            ORDER BY u.granted_at DESC;
            """, args, cancellationToken: ct));
        var (joined, limited) = await results.ReadSingleAsync<(DateTime, bool)>();
        var records = (await results.ReadAsync<Fact>()).ToArray();
        var rows = records.Where(r => r.Kind != "week").ToArray();
        var weeks = records.Where(r => r.Kind == "week").OrderByDescending(r => r.WeekStart)
            .Select(r => new WeekSummary(r.WeekStart < from ? from : r.WeekStart, r.WeekStart.AddDays(6),
                r.Value, r.Extra, r.Occurrences)).ToArray();
        var rewards = (await results.ReadAsync<(DateTime At, string Kind, string Code)>())
            .Select(r => new Reward(Day(r.At, zone), r.Kind, r.Code.Replace('-', ' '))).ToArray();
        var current = rows.Where(r => r.LocalDay >= from).ToArray();
        var previous = rows.Where(r => r.LocalDay < from).ToArray();
        var stats = Sum(current);
        var titles = catalog.ActivityTitles("sprout");
        var games = current.GroupBy(r => r.Activity).Select(g =>
        {
            var latest = g.MaxBy(r => r.At)!;
            var before = previous.Where(r => r.Activity == g.Key).ToArray();
            return new GameSummary(g.Key, g.Key == "pattern-lab" ? "Pip’s Pattern Lab" : titles.GetValueOrDefault(g.Key, g.Key),
                Skill.For(g.Key), Sum(g.ToArray()), before.Length > 0 ? Sum(before) : null, latest.Level,
                g.Max(r => r.Level), g.Where(r => r.Kind == "complete").Select(r => r.Value).DefaultIfEmpty().Max(), latest.LocalDay);
        }).OrderBy(g => g.Title).ToArray();
        var days = current.GroupBy(r => r.LocalDay).OrderBy(g => g.Key).Select(g =>
        {
            var day = Sum(g.ToArray());
            return new DaySummary(g.Key, day.Answers, day.Correct, day.Solved, day.Hints, day.Active);
        }).ToArray();
        var marks = current.GroupBy(r => (r.Activity, r.LocalDay)).Select(g => new PracticeMark(g.Key.Activity, g.Key.LocalDay,
            g.Where(r => r.Kind is "correct" or "pattern").Sum(r => r.Occurrences)))
            .OrderBy(m => m.Day).ThenBy(m => m.Activity, StringComparer.Ordinal).ToArray();
        var focus = games.Where(g => g.Stats.Answers >= 3).OrderBy(g => g.Stats.Accuracy)
            .ThenByDescending(g => g.Stats.Hints).FirstOrDefault();
        string practice = focus is null
            ? "Try a few more questions to get a practice suggestion."
            : focus.Previous is { Answers: >= 3, Accuracy: int priorAccuracy } && focus.Stats.Accuracy > priorAccuracy
                ? $"Accuracy in {focus.Title} rose from {priorAccuracy}% to {focus.Stats.Accuracy}%. Try one more round together."
                : focus.Stats.Hints > 0
                ? $"Try another round of {focus.Title}. See if the first puzzle feels familiar before asking for a hint."
                : focus.Stats.Accuracy >= 85
                    ? $"With {focus.Stats.Accuracy}% accuracy in {focus.Title}, try the next available challenge together."
                    : $"Revisit {focus.Title} together. {focus.Skill.Objective}";
        return new(start ?? days.FirstOrDefault()?.Day ?? end, end, zone.Id, stats,
            previous.Length > 0 ? Sum(previous) : null, games, days, weeks, rewards, practice,
            end >= Day(now, zone) || (start.HasValue && Day(joined, zone) > from), limited, marks);
    }
}
