using System.Text.Json;
using System.Text.RegularExpressions;
using PipQuiz.Api.Pip.Script;

namespace PipQuiz.Api.Pip;

public sealed record PipVisualization(string Type, int[] Operands)
{
    // The lesson player validates again. Never accept an answer or labels from a model.
    internal static PipVisualization? Create(string? type, int[]? operands)
    {
        var valid = (type, operands) switch
        {
            ("counting", [>= 1 and <= 20]) => true,
            ("addition", [> 0 and <= 20, > 0 and <= 20]) => operands[0] + operands[1] <= 20,
            ("subtraction", [> 0 and <= 20, > 0]) => operands[1] <= operands[0],
            ("multiplication", [> 0 and <= 6, > 0 and <= 6]) => operands[0] * operands[1] <= 30,
            ("division", [> 0 and <= 30, > 0 and <= 6]) => operands[0] % operands[1] == 0,
            _ => false,
        };
        return valid ? new(type!, operands!) : null;
    }
}

/// <summary>The full capability set of the model. No database keys, URLs or executable content.</summary>
internal sealed record PipDirective(string Tool, PipVisualization? Lesson = null, PipLine? Response = null)
{
    internal static PipDirective? Parse(string json, string band)
    {
        if (json.Length > 1024) return null;
        try
        {
            using var doc = JsonDocument.Parse(json, new JsonDocumentOptions { AllowDuplicateProperties = false, MaxDepth = 4 });
            var root = doc.RootElement;
            if (root.ValueKind != JsonValueKind.Object) return null;
            string? Field(string name) => root.TryGetProperty(name, out var value)
                && value.ValueKind == JsonValueKind.String ? value.GetString() : null;

            var tool = Field("tool");
            var count = root.EnumerateObject().Count();
            if (count == 1 && tool is "fact" or "joke" or "riddle" or "story" or "hint" or "activity" or "progress" or "break" or "practice")
                return new(tool);

            if (count == 3 && tool is "visualization" or "explain"
                && root.TryGetProperty("operands", out var args) && args.ValueKind == JsonValueKind.Array
                && args.GetArrayLength() is 1 or 2
                && args.EnumerateArray().All(x => x.ValueKind == JsonValueKind.Number && x.TryGetInt32(out _)))
            {
                var lesson = PipVisualization.Create(Field("type"), args.EnumerateArray().Select(x => x.GetInt32()).ToArray());
                return lesson is null ? null : new(tool, lesson);
            }

            if (count == 4 && tool == "respond"
                && Field("intent") is string intent and ("conversation" or "encouragement" or "story" or "trivia")
                && Field("animation") is string animation and ("talking" or "curious" or "encouraging" or "excited" or "surprised")
                && Field("message") is string message && PipTextPolicy.AllowReply(message, band))
                return new(tool, Response: PipEducation.Line(message, intent, animation));
        }
        catch (JsonException) { }
        return null;
    }
}

internal static partial class PipEducation
{
    internal static PipLine Line(string text, string intent, string animation, PipVisualization? lesson = null) =>
        new("education", "any", "reply", text, ["fact", "quiet"], null, null, intent, animation, lesson);

    internal static PipDirective? LocalRequest(string text, string? approved, string? topic)
    {
        var lower = PipTextPolicy.Normalize(text);
        var math = Arithmetic().Match(lower);
        if (math.Success)
        {
            var op = math.Groups[2].Value switch
            {
                "+" or "plus" => "addition",
                "-" or "minus" => "subtraction",
                "x" or "×" or "*" or "times" => "multiplication",
                _ => "division",
            };
            var lesson = PipVisualization.Create(op, [int.Parse(math.Groups[1].Value), int.Parse(math.Groups[3].Value)]);
            return lesson is null ? null : new("visualization", lesson);
        }

        var counting = Count().Match(lower);
        if (counting.Success && PipVisualization.Create("counting", [int.Parse(counting.Groups[1].Value)]) is { } count)
            return new("visualization", count);
        if (lower.Contains("joke")) return new("joke");
        if (lower.Contains("riddle")) return new("riddle");
        if (lower.Contains("clue") || lower.Contains("hint")) return new("hint");
        if (approved is not null && (approved.Split(' ').Contains("practice") ||
            (topic is "counting" or "addition" or "subtraction" or "multiplication" or "division"
                && AnotherExample().IsMatch(approved))))
            return new("practice");
        if (lower.Contains("break")) return new("break");
        if (lower.Contains("my stars") || lower.Contains("my score")) return new("progress");
        if (lower.Contains("game") || lower.Contains("play")) return new("activity");
        if (lower.Contains("who are you") || lower.Contains("are you real") ||
            lower.Contains("what is your name") || lower.Contains("are you human"))
            return new("respond", Response: Line("I’m Pip, a computer helper for learning and games.", "conversation", "talking"));
        return null;
    }

    internal static PipLine? Resolve(PipDirective? request, PipProgressSnapshot progress, PipPreferencesRow prefs)
    {
        switch (request?.Tool)
        {
            case "respond": return request.Response;
            case "joke": return PipCatalog.Find("joke");
            case "riddle": return PipCatalog.Find("riddle");
            case "story": return Line("A star lost its sparkle. A firefly lent it a tiny light. Both shone!", "story", "excited");
            case "break" when prefs.BreakReminders: return PipCatalog.Find("keyword-tired");
            case "activity" when prefs.GameRecommendations:
                return PipCatalog.Find(progress.Activities.Contains("math") ? "recommend-shape" : "recommend-pirate");
            case "progress":
                var total = progress.Stars.Sum();
                return Line(total == 0 ? "Your first star is waiting in a game." :
                    $"Your best tries have earned {total} {(total == 1 ? "star" : "stars")}.", "encouragement", "encouraging");
            case "hint" when prefs.EducationalHints:
                return Line(progress.ActiveActivity switch
                {
                    "math" => "Touch each coin once as you count. Which ones stay?",
                    "memory" => "Say the colors softly as they light up. Try them in that order.",
                    "shapes" => "Look at the sides and corners. Which shapes match?",
                    "pencil" => "Start at the first dot. Take your time as you follow the line.",
                    "stopgo" => "Keep still as you wait. Look for the signal before you tap.",
                    "focus" => "Look across one row at a time. Does anything match?",
                    "hands" => "Try saying left and right as you watch the pattern.",
                    "story" or "kindness" => "Think about how each choice could make someone feel.",
                    "logic" => "Look at the first two steps. Which part repeats?",
                    "sample" => "Point to each picture once as you count.",
                    _ => "Choose a game, then tap Hint for a clue about the puzzle.",
                }, "hint", "thinking");
            case "practice" when prefs.EducationalHints && request.Lesson is { } exercise:
                return Practice(exercise, prefs.InstructionalAnimations);
            case "explain" or "visualization" when prefs.EducationalHints && request.Lesson is { } lesson:
                var explanation = lesson.Type switch
                {
                    "addition" => "Start with one group. Count on as you add the next group.",
                    "subtraction" => "Take some away. Count only the ones that stay.",
                    "multiplication" => "Make equal groups. Count each group to find how many in all.",
                    "division" => "Share one at a time. Does each group have the same amount?",
                    _ => "Point once to each object as you count.",
                };
                return Line(explanation, prefs.InstructionalAnimations ? "visualization" : "hint", "teaching",
                    prefs.InstructionalAnimations ? lesson : null);
            default: return null;
        }
    }

    // Two teaching turns fit before the closing line. Vary the example without retaining an
    // operand, an answer or a random seed. Model-requested practice uses this same local tool.
    internal static PipVisualization? Exercise(string? topic, string band, int lines)
    {
        (string Type, int[] First, int[] Next) examples = (topic, band == "sprout") switch
        {
            ("counting", true) => ("counting", [3], [6]),
            ("counting", false) => ("counting", [11], [15]),
            ("subtraction", true) => ("subtraction", [5, 2], [7, 3]),
            ("subtraction", false) => ("subtraction", [12, 3], [16, 7]),
            ("division", true) => ("division", [6, 2], [8, 2]),
            ("division", false) => ("division", [12, 3], [20, 4]),
            ("multiplication", true) => ("multiplication", [2, 2], [2, 3]),
            ("addition", false) => ("addition", [6, 5], [8, 6]),
            (_, true) => ("addition", [2, 1], [4, 2]),
            (_, false) => ("multiplication", [3, 4], [4, 5]),
        };
        return PipVisualization.Create(examples.Type, lines > 1 ? examples.Next : examples.First);
    }

    private static PipLine Practice(PipVisualization lesson, bool showLesson)
    {
        var a = lesson.Operands[0];
        var b = lesson.Operands.ElementAtOrDefault(1);
        var question = lesson.Type switch
        {
            "counting" => showLesson ? "How many coins can you count?" : $"How many dots can you count? {new string('●', a)}",
            "addition" => $"Start with {a} apples. Add {b} more. How many in all?",
            "subtraction" => $"{a} balloons float up. {b} fly away. How many are left?",
            "multiplication" => $"Make {a} rows of {b} dots. How many dots in all?",
            _ => $"Share {a} apples equally among {b} baskets. How many in each?",
        };
        return Line(question, "practice", "teaching", showLesson ? lesson : null);
    }

    internal static PipLine Describe(PipLine line) => line.Id switch
    {
        "keyword-danger" or "keyword-secret" or "keyword-blocked" => line with { Intent = "safety", Animation = "encouraging" },
        "keyword-tired" or "idle-1" => line with { Intent = "break", Animation = "resting" },
        "riddle" or "riddle-answer" => line with { Intent = "riddle", Animation = "curious" },
        "joke" => line with { Intent = "joke", Animation = "excited" },
        _ when line.Trigger is "celebrate" or "milestone" => line with { Intent = "celebration", Animation = "celebrating" },
        _ when line.ActionHref is not null => line with { Intent = "recommendation", Animation = "curious" },
        _ => line,
    };

    internal static bool WantsFact(string? approved, string? lastTopic) =>
        approved is not null && (approved.Split(' ').Any(word => word is "fact" or "facts") ||
            (lastTopic == "fact" && (AnotherExample().IsMatch(approved) || approved is "more" or "tell me more")));

    [GeneratedRegex(@"^(?:please )?count (?:to )?([0-9]{1,2})[?!.]?$")]
    private static partial Regex Count();

    [GeneratedRegex(@"^(?:please )?(?:give me |show me |can we try |can i try )?(?:another(?: one| example| problem| question)?|one more|again)(?: please)?$")]
    private static partial Regex AnotherExample();

    [GeneratedRegex(@"^(?:(?:what is|show me|explain|help me with) )?([0-9]{1,2}) *(\+|plus|-|minus|times|x|×|\*|÷|/|divided by) *([0-9]{1,2}) *=?[?!.]?$")]
    private static partial Regex Arithmetic();
}
