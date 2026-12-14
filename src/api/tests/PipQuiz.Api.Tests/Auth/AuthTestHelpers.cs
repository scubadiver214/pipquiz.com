using System.Net;
using System.Net.Http.Json;
using Dapper;
using Npgsql;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Auth;

/// <summary>Tiny helpers shared by the auth tests so each test reads top-to-bottom.</summary>
internal static class AuthTestHelpers
{
    /// <summary>Returns a unique email for this test run.</summary>
    public static string NewEmail(string prefix = "parent") =>
        $"{prefix}+{Guid.NewGuid():N}@example.com";

    public const string ValidPassword = "correct-horse-14";
    public const string DisplayName = "Pat Parent";

    public static async Task<HttpResponseMessage> Register(HttpClient client, string email, string password, string? displayName = null)
    {
        var body = new
        {
            email,
            password,
            displayName = displayName ?? DisplayName,
            parentConfirmed = true,
        };
        return await client.PostAsJsonAsync("/api/auth/register", body);
    }

    public static async Task<HttpResponseMessage> Login(HttpClient client, string email, string password)
    {
        var body = new { email, password };
        return await client.PostAsJsonAsync("/api/auth/login", body);
    }

    public static async Task SwitchToParent(HttpClient client)
    {
        var response = await client.PostAsJsonAsync("/api/auth/parent", new { password = ValidPassword });
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
    }

    /// <summary>The whole <c>Set-Cookie</c> line for <c>pq_session</c>, attributes included.</summary>
    public static string SessionSetCookie(HttpResponseMessage response)
    {
        Assert.True(
            response.Headers.TryGetValues("Set-Cookie", out var cookies),
            "The response set no cookie.");
        var line = cookies!.SingleOrDefault(c => c.StartsWith("pq_session=", StringComparison.Ordinal));
        Assert.NotNull(line);
        return line!;
    }

    /// <summary><c>pq_session=value</c>, ready to send back in a <c>Cookie</c> header.</summary>
    public static string SessionCookiePair(HttpResponseMessage response) =>
        SessionSetCookie(response).Split(';')[0];

    /// <summary>A request that carries exactly this cookie and no other.</summary>
    public static HttpRequestMessage WithCookie(HttpMethod method, string path, string cookiePair, object? body = null)
    {
        var request = new HttpRequestMessage(method, path);
        request.Headers.Add("Cookie", cookiePair);
        if (body is not null)
        {
            request.Content = JsonContent.Create(body);
        }
        return request;
    }

    public static DateTimeOffset? Expires(string setCookie)
    {
        foreach (var part in setCookie.Split(';'))
        {
            var attribute = part.Trim();
            if (attribute.StartsWith("expires=", StringComparison.OrdinalIgnoreCase)
                && DateTimeOffset.TryParse(attribute["expires=".Length..], out var when))
            {
                return when;
            }
        }
        return null;
    }

    public static string? GetPasswordHash(string connectionString, Guid id)
    {
        using var conn = new NpgsqlConnection(connectionString);
        conn.Open();
        return conn.QuerySingleOrDefault<string>(
            "SELECT password_hash FROM households WHERE id = @id",
            new { id });
    }

    public static Guid? FindHouseholdId(string connectionString, string email)
    {
        using var conn = new NpgsqlConnection(connectionString);
        conn.Open();
        return conn.QuerySingleOrDefault<Guid?>(
            "SELECT id FROM households WHERE email = @email",
            new { email = email.ToLowerInvariant() });
    }

    public static int CountHouseholds(string connectionString, Guid id)
    {
        using var conn = new NpgsqlConnection(connectionString);
        conn.Open();
        return conn.ExecuteScalar<int>(
            "SELECT COUNT(*) FROM households WHERE id = @id",
            new { id });
    }

    public static DateTime? GetEmailVerifiedAt(string connectionString, Guid id)
    {
        using var conn = new NpgsqlConnection(connectionString);
        conn.Open();
        return conn.QuerySingleOrDefault<DateTime?>(
            "SELECT email_verified_at FROM households WHERE id = @id",
            new { id });
    }

    public static int CountEmailVerifications(string connectionString, Guid householdId)
    {
        using var conn = new NpgsqlConnection(connectionString);
        conn.Open();
        return conn.ExecuteScalar<int>(
            "SELECT COUNT(*) FROM email_verifications WHERE household_id = @householdId",
            new { householdId });
    }

    /// <summary>Pulls <c>token=…</c> out of the one link in a captured message body.</summary>
    public static string ExtractTokenFromMessage(string body)
    {
        const string marker = "token=";
        var start = body.IndexOf(marker, StringComparison.Ordinal);
        Assert.True(start >= 0, "Message body did not contain a token= link.");
        var tokenStart = start + marker.Length;
        var end = tokenStart;
        while (end < body.Length && !IsTokenBoundary(body[end]))
        {
            end++;
        }
        var raw = body[tokenStart..end];
        return Uri.UnescapeDataString(raw);
    }

    private static bool IsTokenBoundary(char c) =>
        char.IsWhiteSpace(c) || c == '\n' || c == '\r' || c == '<' || c == '>' || c == '"' || c == '\'' || c == ')';

    /// <summary>
    /// Registers a parent on <paramref name="client"/> and then confirms the email using
    /// the token the factory's recording sender captured. Returns the registered email
    /// and the household id. Slice 04 uses this to put a parent in the "verified" state
    /// without hard-coding database writes, so a change to the verification flow still
    /// runs through these helpers.
    ///
    /// The verify call goes through a bare client with its own caller IP so neither the
    /// register nor the verify costs a slot in the signed-in client's rate bucket.
    /// </summary>
    public static async Task<(string Email, Guid HouseholdId)> RegisterVerified(
        PipQuizApiFactory factory,
        string connectionString,
        HttpClient client,
        string verifyCallerIp,
        string prefix = "verified",
        string password = ValidPassword,
        string? displayName = null)
    {
        var email = NewEmail(prefix);
        factory.Email.Clear();

        var register = await Register(client, email, password, displayName);
        Assert.Equal(HttpStatusCode.Created, register.StatusCode);

        var token = ExtractTokenFromMessage(
            factory.Email.Messages.Single(m => m.To == email).TextBody);
        var verifyClient = factory.CreateBareClientWithIp(verifyCallerIp);
        var verify = await verifyClient.PostAsJsonAsync("/api/auth/verify", new { token });
        Assert.Equal(HttpStatusCode.NoContent, verify.StatusCode);

        var householdId = FindHouseholdId(connectionString, email);
        Assert.NotNull(householdId);
        return (email, householdId!.Value);
    }
}

public sealed record ProblemDetails(string? Title, int? Status, string? Detail);
public sealed record MeResponse(Guid Id, string Email, string DisplayName, string Plan, bool EmailVerified);
