using System.Security.Cryptography;
using System.Text;

namespace PipQuiz.Api.Email;

/// <summary>
/// The confirmation token. 32 random bytes from a cryptographic RNG, encoded as
/// base64url so it fits in a URL without further escaping. The database stores the
/// SHA-256 as lowercase hex; the raw token is never stored and never logged outside
/// Development.
/// </summary>
internal static class VerificationToken
{
    public const int TokenBytes = 32;

    /// <summary>How long a link works.</summary>
    public static readonly TimeSpan Lifetime = TimeSpan.FromHours(24);

    /// <summary>
    /// The longest string the verify route will hash. 32 bytes is 43 characters in
    /// base64url; the margin is for a mail client that mangles the link.
    /// </summary>
    public const int MaxLength = 128;

    public static string NewToken()
    {
        Span<byte> bytes = stackalloc byte[TokenBytes];
        RandomNumberGenerator.Fill(bytes);
        return Base64Url(bytes);
    }

    public static string HashToken(string token)
    {
        Span<byte> hash = stackalloc byte[32];
        SHA256.HashData(Encoding.UTF8.GetBytes(token), hash);

        // Lowercase hex, 64 chars. Hex is readable and the unique column is a plain text
        // comparison; base64url on the hash would also work but makes it less obvious
        // from a psql inspection that it is a hash.
        var sb = new StringBuilder(hash.Length * 2);
        for (var i = 0; i < hash.Length; i++)
        {
            sb.Append(hash[i].ToString("x2"));
        }
        return sb.ToString();
    }

    private static string Base64Url(ReadOnlySpan<byte> bytes)
    {
        var base64 = Convert.ToBase64String(bytes);
        // RFC 4648 §5: '+' -> '-', '/' -> '_', drop padding.
        return base64.Replace('+', '-').Replace('/', '_').TrimEnd('=');
    }
}
