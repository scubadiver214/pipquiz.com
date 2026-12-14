using System.Security.Claims;
using Microsoft.Extensions.Hosting;
using Npgsql;
using PipQuiz.Api.Auth;

namespace PipQuiz.Api.Children;

/// <summary>
/// Shared helpers for the <c>pq_child</c> cookie: the one accessor that loads the active
/// child for a request, and the matching set/clear calls on the response.
/// </summary>
internal static class ActiveChild
{
    // The protected ticket keeps its selection even if pq_child expires or is
    // removed. Always check ownership again in case the player has been deleted.
    public static async Task<Child?> ActiveChildAsync(
        this HttpContext http, NpgsqlDataSource source, CancellationToken ct)
    {
        if (!Guid.TryParse(http.User.FindFirstValue(SessionCookie.ChildClaim), out var childId))
            return null;

        var child = await ChildStore.GetForHousehold(source, http.HouseholdId(), childId, ct);
        if (child is null && http.Request.Cookies.ContainsKey(SessionCookie.ChildCookieName))
            ClearChildCookie(http);
        return child;
    }

    /// <summary>
    /// Writes <c>pq_child</c> on the response, scoped to the child id as a string. 14-day
    /// expiry from now; HttpOnly; SameSite=Lax; Path=/; Secure only in Production, mirror
    /// of the <c>pq_session</c> policy. The expiry is set as an absolute <c>Expires</c> so
    /// the test's <c>Expires()</c> helper can read it.
    /// </summary>
    public static void SetChildCookie(
        HttpContext http, Guid childId, IHostEnvironment environment, TimeProvider time)
    {
        var expires = time.GetUtcNow() + SessionCookie.Lifetime;
        http.Response.Cookies.Append(
            SessionCookie.ChildCookieName,
            childId.ToString(),
            new CookieOptions
            {
                HttpOnly = true,
                SameSite = SameSiteMode.Lax,
                Path = "/",
                Secure = environment.IsProduction(),
                Expires = expires,
                IsEssential = true,
            });
    }

    /// <summary>
    /// Clears <c>pq_child</c> on the response. The attributes match the ones used when
    /// the cookie was set; without them the browser treats it as a different cookie and
    /// keeps the original.
    /// </summary>
    public static void ClearChildCookie(HttpContext http)
    {
        http.Response.Cookies.Delete(
            SessionCookie.ChildCookieName,
            new CookieOptions
            {
                Path = "/",
                HttpOnly = true,
                SameSite = SameSiteMode.Lax,
            });
    }
}
