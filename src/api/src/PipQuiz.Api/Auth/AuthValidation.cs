using System.Text.RegularExpressions;

namespace PipQuiz.Api.Auth;

/// <summary>
/// Input validation for the auth endpoints. Every error is a plain sentence a
/// parent can act on; the web shows <c>detail</c> as text in an alert region.
/// </summary>
internal static partial class AuthValidation
{
    private const int MaxEmailLength = 254;
    private const int MinPasswordLength = 10;
    private const int MaxPasswordLength = 72;
    private const int MinDisplayNameLength = 1;
    private const int MaxDisplayNameLength = 40;

    // Letters (any script), combining marks (so accented letters work),
    // numbers, spaces, straight apostrophe, hyphen. A typographic apostrophe
    // U+2019 is converted before we hit the regex; see NormalizeDisplayName.
    [GeneratedRegex(@"^[\p{L}\p{M}\p{N} '\-]+$", RegexOptions.CultureInvariant)]
    private static partial Regex DisplayNameRegex();

    public static bool TryNormalizeEmail(string? raw, out string email, out string error)
    {
        email = string.Empty;
        if (string.IsNullOrWhiteSpace(raw))
        {
            error = "Enter your email.";
            return false;
        }

        var trimmed = raw.Trim();
        if (trimmed.Length > MaxEmailLength)
        {
            error = "That email is too long.";
            return false;
        }

        var normalized = trimmed.ToLowerInvariant();
        var at = normalized.IndexOf('@');
        // Exactly one @, with something on each side, and no space or control character.
        if (at <= 0
            || at == normalized.Length - 1
            || at != normalized.LastIndexOf('@')
            || normalized.Any(c => char.IsWhiteSpace(c) || char.IsControl(c)))
        {
            error = "Enter a valid email like you@example.com.";
            return false;
        }

        var domain = normalized[(at + 1)..];
        if (!domain.Contains('.') || domain.StartsWith('.') || domain.EndsWith('.'))
        {
            error = "Enter a valid email like you@example.com.";
            return false;
        }

        email = normalized;
        error = string.Empty;
        return true;
    }

    public static bool IsPasswordShape(string? raw, out string error)
    {
        // Do not trim. Leading or trailing whitespace is part of the password a parent chose.
        if (raw is null || raw.Length < MinPasswordLength)
        {
            error = $"Password must be at least {MinPasswordLength} characters.";
            return false;
        }

        if (raw.Length > MaxPasswordLength)
        {
            error = $"Password must be at most {MaxPasswordLength} characters.";
            return false;
        }

        error = string.Empty;
        return true;
    }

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
}
