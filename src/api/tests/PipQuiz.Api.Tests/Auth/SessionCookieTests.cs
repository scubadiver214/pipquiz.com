using System.Net;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Auth;

[Collection(PipQuizDbCollection.Name)]
public sealed class SessionCookieTests
{
    private readonly PipQuizDbFixture _db;

    public SessionCookieTests(PipQuizDbFixture db)
    {
        _db = db;
    }

    [Fact]
    public async Task Set_Cookie_in_Development_has_HttpOnly_Lax_Path_and_14_day_expiry_no_Secure()
    {
        await using var factory = new PipQuizApiFactory(_db.ConnectionString, "Development");
        var client = factory.CreateClientWithIp("10.0.2.1");

        var response = await AuthTestHelpers.Register(client, AuthTestHelpers.NewEmail("dev"), AuthTestHelpers.ValidPassword);
        var cookie = AuthTestHelpers.SessionSetCookie(response);

        Assert.Contains("HttpOnly", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("samesite=lax", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("path=/", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("secure", cookie, StringComparison.OrdinalIgnoreCase);

        // Fourteen days from now, give or take the time the request took.
        var expires = AuthTestHelpers.Expires(cookie);
        Assert.NotNull(expires);
        var delta = expires!.Value - DateTimeOffset.UtcNow;
        Assert.InRange(delta.TotalMinutes, TimeSpan.FromDays(14).TotalMinutes - 5, TimeSpan.FromDays(14).TotalMinutes + 5);
    }

    [Fact]
    public async Task Set_Cookie_in_Production_has_Secure()
    {
        // Production refuses to start without the mail settings; the tests give it a
        // set that satisfies options validation but points at a sender the factory never
        // connects to.
        await using var factory = new PipQuizApiFactory(
            _db.ConnectionString,
            "Production",
            emailSettings: PipQuizApiFactory.DefaultEmailSettings);
        var client = factory.CreateClientWithIp("10.0.2.2");

        var response = await AuthTestHelpers.Register(client, AuthTestHelpers.NewEmail("prod"), AuthTestHelpers.ValidPassword);
        var cookie = AuthTestHelpers.SessionSetCookie(response);

        Assert.Contains("secure", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("HttpOnly", cookie, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task The_session_slides_forward_when_it_is_used_and_ends_after_14_idle_days()
    {
        var start = new DateTimeOffset(2026, 11, 1, 12, 0, 0, TimeSpan.Zero);
        var clock = new TestClock(start);
        await using var factory = new PipQuizApiFactory(_db.ConnectionString, clock: clock);
        var client = factory.CreateBareClientWithIp("10.0.2.7");

        var register = await AuthTestHelpers.Register(client, AuthTestHelpers.NewEmail("slide"), AuthTestHelpers.ValidPassword);
        Assert.Equal(HttpStatusCode.Created, register.StatusCode);
        var firstCookie = AuthTestHelpers.SessionCookiePair(register);
        Assert.Equal(start.AddDays(14), AuthTestHelpers.Expires(AuthTestHelpers.SessionSetCookie(register)));

        // Day 8 is past the middle of the 14 days, so using the session renews it.
        clock.Now = start.AddDays(8);
        var day8 = await client.SendAsync(AuthTestHelpers.WithCookie(HttpMethod.Get, "/api/auth/me", firstCookie));
        Assert.Equal(HttpStatusCode.OK, day8.StatusCode);
        var renewedCookie = AuthTestHelpers.SessionCookiePair(day8);
        Assert.NotEqual(firstCookie, renewedCookie);
        Assert.Equal(start.AddDays(22), AuthTestHelpers.Expires(AuthTestHelpers.SessionSetCookie(day8)));

        // Day 15: the first cookie has run out. The renewed one is good until day 22.
        clock.Now = start.AddDays(15);
        var day15First = await client.SendAsync(AuthTestHelpers.WithCookie(HttpMethod.Get, "/api/auth/me", firstCookie));
        Assert.Equal(HttpStatusCode.Unauthorized, day15First.StatusCode);
        var day15Renewed = await client.SendAsync(AuthTestHelpers.WithCookie(HttpMethod.Get, "/api/auth/me", renewedCookie));
        Assert.Equal(HttpStatusCode.OK, day15Renewed.StatusCode);

        // Day 23: nothing was renewed after day 8, so 14 idle days have passed.
        clock.Now = start.AddDays(23);
        var day23 = await client.SendAsync(AuthTestHelpers.WithCookie(HttpMethod.Get, "/api/auth/me", renewedCookie));
        Assert.Equal(HttpStatusCode.Unauthorized, day23.StatusCode);
    }

    [Fact]
    public async Task A_tampered_cookie_is_401()
    {
        await using var factory = new PipQuizApiFactory(_db.ConnectionString);

        // Create a valid session and grab the raw cookie, then flip a char in the middle.
        var sourceClient = factory.CreateClientWithIp("10.0.2.3");
        var register = await AuthTestHelpers.Register(sourceClient, AuthTestHelpers.NewEmail("tamper"), AuthTestHelpers.ValidPassword);
        var value = AuthTestHelpers.SessionCookiePair(register); // "pq_session=<protected ticket>"

        var sep = value.IndexOf('=') + 1;
        var raw = value[sep..];
        // Flip the middle character; keep the shape so the cookie still parses.
        var middle = raw.Length / 2;
        var flipped = raw[middle] == 'A' ? 'B' : 'A';
        var tamperedValue = $"pq_session={raw[..middle]}{flipped}{raw[(middle + 1)..]}";

        var client = factory.CreateBareClientWithIp("10.0.2.4");
        var untouched = await client.SendAsync(AuthTestHelpers.WithCookie(HttpMethod.Get, "/api/auth/me", value));
        Assert.Equal(HttpStatusCode.OK, untouched.StatusCode);
        var response = await client.SendAsync(AuthTestHelpers.WithCookie(HttpMethod.Get, "/api/auth/me", tamperedValue));
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Me_without_a_cookie_is_401_problem_details_and_not_a_redirect()
    {
        await using var factory = new PipQuizApiFactory(_db.ConnectionString);
        var client = factory.CreateBareClientWithIp("10.0.2.8");

        var response = await client.GetAsync("/api/auth/me");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Null(response.Headers.Location);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Logout_expires_both_cookies_and_me_is_then_401()
    {
        await using var factory = new PipQuizApiFactory(_db.ConnectionString);
        var client = factory.CreateClientWithIp("10.0.2.5");

        await AuthTestHelpers.Register(client, AuthTestHelpers.NewEmail("logout"), AuthTestHelpers.ValidPassword);

        var logout = await client.PostAsync("/api/auth/logout", content: null);
        Assert.Equal(HttpStatusCode.NoContent, logout.StatusCode);

        var setCookies = logout.Headers.GetValues("Set-Cookie").ToList();
        Assert.Contains(setCookies, c => c.StartsWith("pq_session=", StringComparison.Ordinal) && IsExpiredPast(c));
        Assert.Contains(setCookies, c => c.StartsWith("pq_child=", StringComparison.Ordinal) && IsExpiredPast(c));

        // The browser's jar has dropped the cookie, so the next call carries none.
        var me = await client.GetAsync("/api/auth/me");
        Assert.Equal(HttpStatusCode.Unauthorized, me.StatusCode);
    }

    [Fact]
    public async Task Logout_is_204_even_without_a_cookie()
    {
        await using var factory = new PipQuizApiFactory(_db.ConnectionString);
        var client = factory.CreateClientWithIp("10.0.2.6");

        var logout = await client.PostAsync("/api/auth/logout", content: null);
        Assert.Equal(HttpStatusCode.NoContent, logout.StatusCode);
    }

    private static bool IsExpiredPast(string cookie)
    {
        var expires = AuthTestHelpers.Expires(cookie);
        return expires is not null && expires.Value < DateTimeOffset.UtcNow;
    }
}
