using System.Net;
using System.Net.Http.Json;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Auth;

[Collection(PipQuizDbCollection.Name)]
public sealed class RateLimitTests : IDisposable
{
    private readonly PipQuizApiFactory _factory;

    public RateLimitTests(PipQuizDbFixture db)
    {
        _factory = new PipQuizApiFactory(db.ConnectionString);
    }

    public void Dispose() => _factory.Dispose();

    [Fact]
    public async Task Ten_password_calls_from_one_IP_share_one_bucket_and_the_eleventh_is_429()
    {
        var hot = _factory.CreateClientWithIp("10.0.5.1");
        var other = _factory.CreateClientWithIp("10.0.5.2");

        // Five wrong logins and five refused registrations. Login and register draw on
        // the same ten, and a call counts whatever its own answer is.
        for (var i = 0; i < 5; i++)
        {
            var login = await AuthTestHelpers.Login(hot, AuthTestHelpers.NewEmail($"miss-{i}"), "anything-at-all-12");
            Assert.Equal(HttpStatusCode.Unauthorized, login.StatusCode);

            var register = await AuthTestHelpers.Register(hot, "not-an-email", AuthTestHelpers.ValidPassword);
            Assert.Equal(HttpStatusCode.BadRequest, register.StatusCode);
        }

        var eleventh = await AuthTestHelpers.Login(hot, AuthTestHelpers.NewEmail("miss-11"), "anything-at-all-12");
        Assert.Equal(HttpStatusCode.TooManyRequests, eleventh.StatusCode);
        Assert.True(eleventh.Headers.TryGetValues("Retry-After", out var retryAfter));
        Assert.InRange(int.Parse(retryAfter!.Single()), 1, 60);
        Assert.Equal("application/problem+json", eleventh.Content.Headers.ContentType?.MediaType);
        var problem = await eleventh.Content.ReadFromJsonAsync<ProblemDetails>(PipQuizApiFactory.Json);
        Assert.Equal(429, problem!.Status);
        Assert.False(string.IsNullOrWhiteSpace(problem.Detail));

        // The other password routes are behind the same bucket. The limiter answers
        // before the session check does, so these are 429 and not 401.
        var register11 = await AuthTestHelpers.Register(hot, AuthTestHelpers.NewEmail("late"), AuthTestHelpers.ValidPassword);
        Assert.Equal(HttpStatusCode.TooManyRequests, register11.StatusCode);
        var change = await hot.PostAsJsonAsync("/api/account/password", new
        {
            currentPassword = "anything-at-all-12",
            newPassword = "anything-at-all-13",
        });
        Assert.Equal(HttpStatusCode.TooManyRequests, change.StatusCode);
        var delete = await hot.SendAsync(new HttpRequestMessage(HttpMethod.Delete, "/api/account")
        {
            Content = JsonContent.Create(new { password = "anything-at-all-12" }),
        });
        Assert.Equal(HttpStatusCode.TooManyRequests, delete.StatusCode);

        // Logout is never limited, so a parent can always sign out.
        var logout = await hot.PostAsync("/api/auth/logout", content: null);
        Assert.Equal(HttpStatusCode.NoContent, logout.StatusCode);

        // A different caller is not affected.
        var otherCall = await AuthTestHelpers.Login(other, AuthTestHelpers.NewEmail("miss-other"), "anything-at-all-12");
        Assert.Equal(HttpStatusCode.Unauthorized, otherCall.StatusCode);
    }

    [Fact]
    public async Task A_rotating_X_Forwarded_For_from_a_non_loopback_peer_does_not_escape_the_limit()
    {
        // A public peer is not a proxy, so the header is ignored and the limiter
        // still buckets by 203.0.113.3.
        var client = _factory.CreateClientWithIp("203.0.113.3");

        for (var i = 0; i < 10; i++)
        {
            var r = await client.SendAsync(LoginWithForwardedFor($"203.0.113.{i + 1}"));
            Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode);
        }

        var eleventh = await client.SendAsync(LoginWithForwardedFor("203.0.113.200"));
        Assert.Equal(HttpStatusCode.TooManyRequests, eleventh.StatusCode);
    }

    [Fact]
    public async Task From_a_loopback_peer_the_rightmost_X_Forwarded_For_entry_is_the_bucket()
    {
        // Loopback peer: the header is trusted, one hop deep. The entry on the right is
        // the one the proxy in front of the API vouches for. Everything to its left came
        // from further away and can be invented by the caller, so a caller who changes
        // the left entry on every request must still land in one bucket.
        var loopback = _factory.CreateClientWithIp("127.0.0.1");

        for (var i = 0; i < 10; i++)
        {
            var r = await loopback.SendAsync(LoginWithForwardedFor($"203.0.113.{i + 1}, 198.51.100.10"));
            Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode);
        }

        var eleventh = await loopback.SendAsync(LoginWithForwardedFor("203.0.113.250, 198.51.100.10"));
        Assert.Equal(HttpStatusCode.TooManyRequests, eleventh.StatusCode);

        // A different entry on the right, from the same loopback peer, is another caller.
        var otherCaller = await loopback.SendAsync(LoginWithForwardedFor("203.0.113.1, 198.51.100.11"));
        Assert.Equal(HttpStatusCode.Unauthorized, otherCaller.StatusCode);
    }

    [Fact]
    public async Task From_a_private_network_peer_the_rightmost_X_Forwarded_For_entry_is_the_bucket()
    {
        // Railway's web container calls the API from a private address. The header is
        // trusted one hop, the same as loopback. Changing the left entry must not escape.
        var web = _factory.CreateClientWithIp("10.8.8.8");

        for (var i = 0; i < 10; i++)
        {
            var r = await web.SendAsync(LoginWithForwardedFor($"203.0.113.{i + 1}, 198.51.100.20"));
            Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode);
        }

        var eleventh = await web.SendAsync(LoginWithForwardedFor("203.0.113.250, 198.51.100.20"));
        Assert.Equal(HttpStatusCode.TooManyRequests, eleventh.StatusCode);

        var otherCaller = await web.SendAsync(LoginWithForwardedFor("203.0.113.1, 198.51.100.21"));
        Assert.Equal(HttpStatusCode.Unauthorized, otherCaller.StatusCode);
    }

    private static HttpRequestMessage LoginWithForwardedFor(string forwardedFor)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, "/api/auth/login")
        {
            Content = JsonContent.Create(new
            {
                email = AuthTestHelpers.NewEmail("forwarded"),
                password = "anything-at-all-12",
            }),
        };
        request.Headers.Add("X-Forwarded-For", forwardedFor);
        return request;
    }
}
