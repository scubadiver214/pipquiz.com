using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;

namespace PipQuiz.Api.Auth;

/// <summary>
/// Cookie, scheme, and principal shape for the parent session. The session itself has no row
/// in the database: the plan's <c>sessions</c> table is the play session from slice 05. The
/// cookie carries a stamp derived from the password hash, so a password change or an account
/// delete invalidates every browser's cookie on its next authenticated call. See
/// <see cref="AuthEndpoints"/>'s <c>OnValidatePrincipal</c> for the check.
/// </summary>
internal static class SessionCookie
{
    public const string Name = "pq_session";
    public const string ChildCookieName = "pq_child";
    public const string Scheme = "pq_cookie";
    public const string StampClaim = "pq_stamp";
    public static readonly TimeSpan Lifetime = TimeSpan.FromDays(14);

    /// <summary>
    /// First 16 hex chars of SHA-256(password_hash). The hash has a random salt, so the
    /// stamp changes on every password change. Short enough to keep the cookie small.
    /// </summary>
    public static string ComputeStamp(string passwordHash)
    {
        Span<byte> hash = stackalloc byte[32];
        SHA256.HashData(Encoding.UTF8.GetBytes(passwordHash), hash);

        var sb = new StringBuilder(16);
        for (var i = 0; i < 8; i++)
        {
            sb.Append(hash[i].ToString("x2"));
        }
        return sb.ToString();
    }

    public static ClaimsPrincipal BuildPrincipal(Household household)
    {
        var identity = new ClaimsIdentity(Scheme);
        // The id and the stamp only. Everything else is read from the row on each request,
        // so the cookie holds no email and nothing that can go stale.
        identity.AddClaim(new Claim(ClaimTypes.NameIdentifier, household.Id.ToString()));
        identity.AddClaim(new Claim(StampClaim, ComputeStamp(household.PasswordHash)));
        return new ClaimsPrincipal(identity);
    }

    /// <summary>
    /// The household this request's session belongs to. Call it only from a route mapped with
    /// <c>RequireAuthorization()</c>: by then the cookie check has confirmed the row exists.
    /// Every later slice scopes its queries by this id and never by an id from the request.
    /// </summary>
    public static Guid HouseholdId(this HttpContext http) =>
        Guid.Parse(http.User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    /// <summary>
    /// Key used by <c>OnValidatePrincipal</c> to attach the authenticated household row to
    /// <see cref="HttpContext.Items"/>. Shared so the endpoint filter and the handlers that
    /// need the whole row read it without a second database round-trip.
    /// </summary>
    internal const string HouseholdItemsKey = "pq.household";

    /// <summary>
    /// Returns the authenticated household row the cookie check loaded on this request.
    /// Null before <c>UseAuthentication()</c> runs, or on a route that is not authorized.
    /// </summary>
    internal static Household? AuthenticatedHousehold(this HttpContext http) =>
        http.Items.TryGetValue(HouseholdItemsKey, out var value) ? value as Household : null;
}
