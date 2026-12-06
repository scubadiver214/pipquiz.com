using System.Net;
using System.Net.Http.Json;
using PipQuiz.Api.Email;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Auth;

[Collection(PipQuizDbCollection.Name)]
public sealed class PasswordRecoveryTests : IDisposable
{
    private readonly PipQuizDbFixture _db;
    private readonly PipQuizApiFactory _factory;

    public PasswordRecoveryTests(PipQuizDbFixture db)
    {
        _db = db;
        _factory = new PipQuizApiFactory(db.ConnectionString);
    }

    public void Dispose() => _factory.Dispose();

    [Fact]
    public async Task An_unknown_address_is_204_and_sends_nothing()
    {
        var client = _factory.CreateClientWithIp("10.9.0.1");
        _factory.Email.Clear();

        var response = await client.PostAsJsonAsync("/api/auth/recover", new { email = "nobody@example.com" });

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(0, _factory.Email.Count);
    }

    [Fact]
    public async Task A_known_address_is_mailed_a_link_that_sets_a_new_password_once()
    {
        var email = AuthTestHelpers.NewEmail("recover");
        var client = _factory.CreateClientWithIp("10.9.0.2");
        Assert.Equal(HttpStatusCode.Created, (await AuthTestHelpers.Register(client, email, AuthTestHelpers.ValidPassword)).StatusCode);
        _factory.Email.Clear();

        var sent = await client.PostAsJsonAsync("/api/auth/recover", new { email });
        Assert.Equal(HttpStatusCode.NoContent, sent.StatusCode);
        var message = Assert.Single(_factory.Email.Messages);
        Assert.Equal(email, message.To);
        Assert.Equal(PasswordResetMessage.Subject, message.Subject);
        Assert.Contains("http://localhost:3000/reset-password?token=", message.TextBody);

        var token = AuthTestHelpers.ExtractTokenFromMessage(message.TextBody);
        const string next = "brand-new-password";
        var reset = await client.PostAsJsonAsync("/api/auth/recover/reset", new { token, newPassword = next });
        Assert.Equal(HttpStatusCode.NoContent, reset.StatusCode);
        Assert.NotNull(AuthTestHelpers.SessionSetCookie(reset));

        var again = await client.PostAsJsonAsync("/api/auth/recover/reset", new { token, newPassword = "another-password-1" });
        Assert.Equal(HttpStatusCode.BadRequest, again.StatusCode);

        var oldPassword = await _factory.CreateClientWithIp("10.9.0.3")
            .PostAsJsonAsync("/api/auth/login", new { email, password = AuthTestHelpers.ValidPassword });
        Assert.Equal(HttpStatusCode.Unauthorized, oldPassword.StatusCode);
        var newPassword = await _factory.CreateClientWithIp("10.9.0.4")
            .PostAsJsonAsync("/api/auth/login", new { email, password = next });
        Assert.Equal(HttpStatusCode.NoContent, newPassword.StatusCode);
    }

    [Fact]
    public async Task A_short_password_is_400_and_the_link_still_works()
    {
        var email = AuthTestHelpers.NewEmail("short");
        var client = _factory.CreateClientWithIp("10.9.0.5");
        Assert.Equal(HttpStatusCode.Created, (await AuthTestHelpers.Register(client, email, AuthTestHelpers.ValidPassword)).StatusCode);
        _factory.Email.Clear();
        Assert.Equal(HttpStatusCode.NoContent, (await client.PostAsJsonAsync("/api/auth/recover", new { email })).StatusCode);
        var token = AuthTestHelpers.ExtractTokenFromMessage(_factory.Email.Messages.Single().TextBody);

        var weak = await client.PostAsJsonAsync("/api/auth/recover/reset", new { token, newPassword = "short" });
        Assert.Equal(HttpStatusCode.BadRequest, weak.StatusCode);

        var reset = await client.PostAsJsonAsync("/api/auth/recover/reset", new { token, newPassword = "long-enough-pw" });
        Assert.Equal(HttpStatusCode.NoContent, reset.StatusCode);
    }

    [Fact]
    public async Task The_same_address_four_times_does_not_pause_and_sends_one_mail()
    {
        var email = AuthTestHelpers.NewEmail("repeat");
        var client = _factory.CreateClientWithIp("10.9.0.6");
        Assert.Equal(HttpStatusCode.Created, (await AuthTestHelpers.Register(client, email, AuthTestHelpers.ValidPassword)).StatusCode);
        _factory.Email.Clear();

        for (var i = 0; i < 4; i++)
        {
            var response = await client.PostAsJsonAsync("/api/auth/recover", new { email });
            Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        }

        Assert.Equal(1, _factory.Email.Count);
    }

    [Fact]
    public async Task A_fourth_different_address_in_a_minute_pauses_recovery_for_five_minutes()
    {
        var clock = new TestClock(new DateTimeOffset(2026, 12, 6, 15, 0, 0, TimeSpan.Zero));
        using var factory = new PipQuizApiFactory(_db.ConnectionString, clock: clock);
        var caller = factory.CreateClientWithIp("10.9.1.1");
        var other = factory.CreateClientWithIp("10.9.1.2");

        for (var i = 1; i <= 3; i++)
        {
            var ok = await caller.PostAsJsonAsync("/api/auth/recover", new { email = $"bot{i}@example.com" });
            Assert.Equal(HttpStatusCode.NoContent, ok.StatusCode);
        }

        var fourth = await caller.PostAsJsonAsync("/api/auth/recover", new { email = "bot4@example.com" });
        Assert.Equal(HttpStatusCode.TooManyRequests, fourth.StatusCode);
        var problem = (await fourth.Content.ReadFromJsonAsync<ProblemDetails>(PipQuizApiFactory.Json))!;
        Assert.Equal("Password recovery is paused. Try again in 5 minutes.", problem.Detail);
        Assert.Equal("300", fourth.Headers.RetryAfter?.Delta?.TotalSeconds.ToString("0")
            ?? fourth.Headers.GetValues("Retry-After").Single());

        var during = await caller.PostAsJsonAsync("/api/auth/recover", new { email = "bot1@example.com" });
        Assert.Equal(HttpStatusCode.TooManyRequests, during.StatusCode);

        var untouched = await other.PostAsJsonAsync("/api/auth/recover", new { email = "someone@example.com" });
        Assert.Equal(HttpStatusCode.NoContent, untouched.StatusCode);

        clock.Now = clock.Now.AddMinutes(5);
        var after = await caller.PostAsJsonAsync("/api/auth/recover", new { email = "bot4@example.com" });
        Assert.Equal(HttpStatusCode.NoContent, after.StatusCode);
    }

    [Fact]
    public async Task A_send_failure_is_503_and_leaves_no_link()
    {
        var email = AuthTestHelpers.NewEmail("failmail");
        var client = _factory.CreateClientWithIp("10.9.0.7");
        Assert.Equal(HttpStatusCode.Created, (await AuthTestHelpers.Register(client, email, AuthTestHelpers.ValidPassword)).StatusCode);
        var householdId = AuthTestHelpers.FindHouseholdId(_db.ConnectionString, email)!.Value;
        _factory.Email.Clear();
        _factory.Email.ThrowOnNextSend = true;

        var response = await client.PostAsJsonAsync("/api/auth/recover", new { email });

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        Assert.Equal(0, CountResets(householdId));
    }

    [Fact]
    public async Task An_expired_link_is_400()
    {
        var clock = new TestClock(new DateTimeOffset(2026, 12, 6, 16, 0, 0, TimeSpan.Zero));
        using var factory = new PipQuizApiFactory(_db.ConnectionString, clock: clock);
        var email = AuthTestHelpers.NewEmail("expired");
        var client = factory.CreateClientWithIp("10.9.2.1");
        Assert.Equal(HttpStatusCode.Created, (await AuthTestHelpers.Register(client, email, AuthTestHelpers.ValidPassword)).StatusCode);
        factory.Email.Clear();
        Assert.Equal(HttpStatusCode.NoContent, (await client.PostAsJsonAsync("/api/auth/recover", new { email })).StatusCode);
        var token = AuthTestHelpers.ExtractTokenFromMessage(factory.Email.Messages.Single().TextBody);

        clock.Now = clock.Now.AddHours(1).AddSeconds(1);
        var reset = await client.PostAsJsonAsync("/api/auth/recover/reset", new { token, newPassword = "long-enough-pw" });
        Assert.Equal(HttpStatusCode.BadRequest, reset.StatusCode);
    }

    private int CountResets(Guid householdId)
    {
        using var conn = new Npgsql.NpgsqlConnection(_db.ConnectionString);
        conn.Open();
        return Dapper.SqlMapper.ExecuteScalar<int>(
            conn, "SELECT COUNT(*) FROM password_resets WHERE household_id = @householdId", new { householdId });
    }
}
