using System.Text.RegularExpressions;

namespace PipQuiz.Api.Children;

/// <summary>
/// Validation for child input. The display-name character rule is the same as the one in
/// <c>Auth/AuthValidation.cs</c>, but a child's name is shorter (1–20 vs 1–40), so this
/// slice writes its own helper here rather than coupling to that file. Every failure
/// returns one plain sentence that the account page shows in its alert region.
/// </summary>
internal static partial class ChildValidation
{
    public const int MinDisplayNameLength = 1;
    public const int MaxDisplayNameLength = 20;

    // Letters (any script), combining marks, numbers, spaces, straight apostrophe, hyphen.
    // The typographic apostrophe U+2019 is converted before the regex runs.
    [GeneratedRegex(@"^[\p{L}\p{M}\p{N} '\-]+$", RegexOptions.CultureInvariant)]
    private static partial Regex DisplayNameRegex();

    public static bool TryNormalizeDisplayName(string? raw, out string name, out string error)
    {
        name = string.Empty;
        if (raw is null)
        {
            error = "Enter a name.";
            return false;
        }

        // Phone keyboards insert the typographic apostrophe. "O'Brien" should not fail.
        var converted = raw.Replace('\u2019', '\'');
        var trimmed = converted.Trim();
        if (trimmed.Length < MinDisplayNameLength)
        {
            error = "Enter a name.";
            return false;
        }

        if (trimmed.Length > MaxDisplayNameLength)
        {
            error = $"Name must be at most {MaxDisplayNameLength} characters.";
            return false;
        }

        if (!DisplayNameRegex().IsMatch(trimmed))
        {
            error = "Name can use letters, numbers, spaces, ' and -.";
            return false;
        }

        name = trimmed;
        error = string.Empty;
        return true;
    }

    public static bool TryNormalizeAgeBand(string? raw, out string ageBand, out string error, bool youngerPilot = false)
    {
        ageBand = string.Empty;
        if (string.IsNullOrWhiteSpace(raw))
        {
            error = "Pick an age band: Sprout or Scout.";
            return false;
        }

        var lower = raw.Trim().ToLowerInvariant();
        if (lower != AgeBands.Sprout && lower != AgeBands.Scout && !(youngerPilot && lower == "seedling"))
        {
            error = "Pick an age band: Sprout or Scout.";
            return false;
        }

        ageBand = lower;
        error = string.Empty;
        return true;
    }
}
