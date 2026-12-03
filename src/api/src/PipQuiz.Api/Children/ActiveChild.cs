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
    /// <summary>
    /// The child whose id is in this request's valid <c>pq_child</c> cookie, or null.
    /// Returns null when
    /// <list type="bullet">
    /// <item>the cookie is missing,</item>
    /// <item>its value is not a Guid,</item>
    /// <item>or the child is not in this household (deleted, or another household's).</item>
    /// </list>
    /// A cookie that was present but not valid is cleared on the response, so the next
    /// request from that browser does not go through this loop again.
    ///
    /// Callers must be on a route with <c>RequireAuthorization()</c>, so
    /// <see cref="SessionCookie.HouseholdId"/> is available.
    /// </summary>
    public static async Task<Child?> ActiveChildAsync(
        this HttpContext http, NpgsqlDataSource source, CancellationToken ct)
    {
        var raw = http.Request.Cookies[SessionCookie.ChildCookieName];
        if (string.IsNullOrEmpty(raw))
        {
            return null;
        }

        if (!Guid.TryParse(raw, out var childId))
        {
            // Browser kept an older, malformed value. Clear it so the next load is clean.
            ClearChildCookie(http);
            return null;
        }

        var householdId = http.HouseholdId();
        var child = await ChildStore.GetForHousehold(source, householdId, childId, ct);
        if (child is null)
        {
            // Cookie points at a child this household does not own: deleted in this
            // browser, deleted in another browser, or copied from another household.
            ClearChildCookie(http);
            return null;
        }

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
