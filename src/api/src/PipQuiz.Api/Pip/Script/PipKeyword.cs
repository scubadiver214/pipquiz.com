using System.Text.RegularExpressions;

namespace PipQuiz.Api.Pip.Script;

/// <summary>
/// Turns a child's typed note into a small class. The reply never quotes the note.
/// </summary>
internal static partial class PipKeyword
{
    public const string Game = "game";
    public const string Score = "score";
    public const string Tired = "tired";
    public const string Secret = "secret";
    public const string Danger = "danger";
    public const string Blocked = "blocked";
    public const string Other = "other";
    public const string Redacted = "[not kept]";

    public static string Classify(string text)
    {
        if (IsSecret(text))
        {
            return Secret;
        }

        var lower = text.ToLowerInvariant();
        if (lower.Contains("game", StringComparison.Ordinal) || lower.Contains("play", StringComparison.Ordinal))
        {
            return Game;
        }

        if (lower.Contains("score", StringComparison.Ordinal) || lower.Contains("my stars", StringComparison.Ordinal))
        {
            return Score;
        }

        if (lower.Contains("tired", StringComparison.Ordinal)
            || lower.Contains("sad", StringComparison.Ordinal)
            || lower.Contains("bored", StringComparison.Ordinal))
        {
            return Tired;
        }

        return Other;
    }

    internal static bool IsSecret(string text)
    {
        if (Email().IsMatch(text))
        {
            return true;
        }

        var digits = 0;
        foreach (var character in text)
        {
            if (char.IsDigit(character))
            {
                digits++;
                if (digits >= 7)
                {
                    return true;
                }
            }
            else if (character is not (' ' or '-' or '(' or ')' or '.'))
            {
                digits = 0;
            }
        }

        return false;
    }

    [GeneratedRegex(@"[^\s@]+@[^\s@]+\.[^\s@]+", RegexOptions.CultureInvariant)]
    private static partial Regex Email();
}
