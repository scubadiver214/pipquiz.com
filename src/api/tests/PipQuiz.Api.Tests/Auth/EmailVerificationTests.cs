using System.Net;
using System.Net.Http.Json;
using Dapper;
using Npgsql;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Auth;

[Collection(PipQuizDbCollection.Name)]
public sealed class EmailVerificationTests : IDisposable
{
    private readonly PipQuizDbFixture _db;
    private readonly PipQuizApiFactory _factory;

    public EmailVerificationTests(PipQuizDbFixture db)
    {
        _db = db;
        _factory = new PipQuizApiFactory(db.ConnectionString);
    }

    public void Dispose() => _factory.Dispose();

    [Fact]
    public async Task Register_sends_one_message_to_the_registered_address_and_me_starts_unverified()
    {
        var client = _factory.CreateClientWithIp("10.0.6.1");
        var email = AuthTestHelpers.NewEmail("verify-register");
        _factory.Email.Clear();

        var register = await AuthTestHelpers.Register(client, email, AuthTestHelpers.ValidPassword);
        Assert.Equal(HttpStatusCode.Created, register.StatusCode);

        // Count + recipient: the test must fail if a copy is sent elsewhere, or none at all.
        Assert.Equal(1, _factory.Email.Count);
        var message = _factory.Email.Messages.Single();
        Assert.Equal(email, message.To);

        // The link origin is the configured PublicBaseUrl, which comes from
        // appsettings.Development.json in the test host (http://localhost:3000).
        Assert.Contains("http://localhost:3000/verify?token=", message.TextBody);
        Assert.Contains("http://localhost:3000/verify?token=", message.HtmlBody);

        var me = await client.GetFromJsonAsync<MeResponse>("/api/auth/me", PipQuizApiFactory.Json);
        Assert.NotNull(me);
        Assert.False(me!.EmailVerified);
    }

    [Fact]
    public async Task Database_holds_the_hash_not_the_token()
    {
        var client = _factory.CreateClientWithIp("10.0.6.2");
        var email = AuthTestHelpers.NewEmail("verify-hash");
        _factory.Email.Clear();
        await AuthTestHelpers.Register(client, email, AuthTestHelpers.ValidPassword);

        var token = AuthTestHelpers.ExtractTokenFromMessage(_factory.Email.Messages.Single().TextBody);

        using var conn = new NpgsqlConnection(_db.ConnectionString);
        conn.Open();
        var householdId = AuthTestHelpers.FindHouseholdId(_db.ConnectionString, email)!.Value;
        var rows = conn.Query<string>(
            "SELECT token_hash FROM email_verifications WHERE household_id = @id",
            new { id = householdId }).ToList();

        Assert.Single(rows);
        // The token is never stored. The stored value is its SHA-256, as lowercase hex.
        Assert.DoesNotContain(token, rows[0]);
        var expected = Convert.ToHexStringLower(
            System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(token)));
        Assert.Equal(expected, rows[0]);

        // 32 random bytes is 43 characters of base64url. Two registrations get two tokens.
        Assert.Equal(43, token.Length);
        _factory.Email.Clear();
        await AuthTestHelpers.Register(
            _factory.CreateClientWithIp("10.0.6.30"), AuthTestHelpers.NewEmail("verify-hash-2"), AuthTestHelpers.ValidPassword);
        var other = AuthTestHelpers.ExtractTokenFromMessage(_factory.Email.Messages.Single().TextBody);
        Assert.NotEqual(token, other);
    }

    [Fact]
    public async Task The_link_origin_does_not_change_when_register_carries_another_Host_Origin_or_XForwardedHost()
    {
        var client = _factory.CreateClientWithIp("10.0.6.3");
        _factory.Email.Clear();

        var request = new HttpRequestMessage(HttpMethod.Post, "/api/auth/register")
        {
            Content = JsonContent.Create(new
            {
                email = AuthTestHelpers.NewEmail("origin"),
                password = AuthTestHelpers.ValidPassword,
                displayName = AuthTestHelpers.DisplayName,
                parentConfirmed = true,
            }),
        };
        request.Headers.Host = "attacker.example";
        request.Headers.Add("Origin", "https://attacker.example");
        request.Headers.Add("X-Forwarded-Host", "attacker.example");

        var register = await client.SendAsync(request);
        Assert.Equal(HttpStatusCode.Created, register.StatusCode);

        var message = _factory.Email.Messages.Single();
        Assert.Contains("http://localhost:3000/verify?token=", message.TextBody);
        Assert.DoesNotContain("attacker.example", message.TextBody);
        Assert.DoesNotContain("attacker.example", message.HtmlBody);
    }

    [Fact]
    public async Task Verify_with_the_token_is_204_sets_no_cookie_and_marks_the_household_verified()
    {
        var client = _factory.CreateClientWithIp("10.0.6.4");
        var email = AuthTestHelpers.NewEmail("verify-token");
        _factory.Email.Clear();
        await AuthTestHelpers.Register(client, email, AuthTestHelpers.ValidPassword);
        var token = AuthTestHelpers.ExtractTokenFromMessage(_factory.Email.Messages.Single().TextBody);
        var householdId = AuthTestHelpers.FindHouseholdId(_db.ConnectionString, email)!.Value;

        // Verify from a browser with no cookie, so the slice's "no session needed" promise is tested.
        var publicClient = _factory.CreateBareClientWithIp("10.0.6.5");
        var response = await publicClient.PostAsJsonAsync("/api/auth/verify", new { token });
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.False(response.Headers.TryGetValues("Set-Cookie", out _), "Verify must not set any cookie.");

        Assert.NotNull(AuthTestHelpers.GetEmailVerifiedAt(_db.ConnectionString, householdId));
        Assert.Equal(0, AuthTestHelpers.CountEmailVerifications(_db.ConnectionString, householdId));

        var me = await client.GetFromJsonAsync<MeResponse>("/api/auth/me", PipQuizApiFactory.Json);
        Assert.NotNull(me);
        Assert.True(me!.EmailVerified);

        // The same token a second time is 400.
        var second = await publicClient.PostAsJsonAsync("/api/auth/verify", new { token });
        Assert.Equal(HttpStatusCode.BadRequest, second.StatusCode);
    }

    [Fact]
    public async Task Verify_with_an_unknown_token_is_400()
    {
        var client = _factory.CreateBareClientWithIp("10.0.6.6");
        var response = await client.PostAsJsonAsync("/api/auth/verify", new { token = "clearly-not-a-real-token" });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Verify_with_a_token_from_25_hours_ago_is_400_and_household_stays_unverified_but_just_under_24_still_works()
    {
        // Register at T0, verify at T + 25h. Same factory + same recording sender keeps it simple.
        var start = new DateTimeOffset(2026, 12, 1, 9, 0, 0, TimeSpan.Zero);
        var clock = new TestClock(start);
        await using var factory = new PipQuizApiFactory(_db.ConnectionString, clock: clock);
        var client = factory.CreateClientWithIp("10.0.6.7");

        var expiredEmail = AuthTestHelpers.NewEmail("expired");
        factory.Email.Clear();
        await AuthTestHelpers.Register(client, expiredEmail, AuthTestHelpers.ValidPassword);
        var expiredToken = AuthTestHelpers.ExtractTokenFromMessage(factory.Email.Messages.Single().TextBody);
        var expiredId = AuthTestHelpers.FindHouseholdId(_db.ConnectionString, expiredEmail)!.Value;

        clock.Now = start.AddHours(25);
        var verify = await factory.CreateBareClientWithIp("10.0.6.8").PostAsJsonAsync(
            "/api/auth/verify",
            new { token = expiredToken });
        Assert.Equal(HttpStatusCode.BadRequest, verify.StatusCode);
        Assert.Null(AuthTestHelpers.GetEmailVerifiedAt(_db.ConnectionString, expiredId));

        // Just under 24 hours still works. A second account, so the first one's expired
        // row does not interfere with the single-use delete.
        clock.Now = start;
        var liveEmail = AuthTestHelpers.NewEmail("just-under");
        factory.Email.Clear();
        await AuthTestHelpers.Register(factory.CreateClientWithIp("10.0.6.9"), liveEmail, AuthTestHelpers.ValidPassword);
        var liveToken = AuthTestHelpers.ExtractTokenFromMessage(factory.Email.Messages.Single().TextBody);
        var liveId = AuthTestHelpers.FindHouseholdId(_db.ConnectionString, liveEmail)!.Value;

        clock.Now = start.AddHours(23).AddMinutes(59);
        var ok = await factory.CreateBareClientWithIp("10.0.6.10").PostAsJsonAsync(
            "/api/auth/verify",
            new { token = liveToken });
        Assert.Equal(HttpStatusCode.NoContent, ok.StatusCode);
        Assert.NotNull(AuthTestHelpers.GetEmailVerifiedAt(_db.ConnectionString, liveId));
    }

    [Fact]
    public async Task Household_A_s_token_confirms_A_and_leaves_B_unconfirmed()
    {
        var a = _factory.CreateClientWithIp("10.0.6.11");
        var b = _factory.CreateClientWithIp("10.0.6.12");
        var aEmail = AuthTestHelpers.NewEmail("a-conf");
        var bEmail = AuthTestHelpers.NewEmail("b-left");

        _factory.Email.Clear();
        await AuthTestHelpers.Register(a, aEmail, AuthTestHelpers.ValidPassword);
        await AuthTestHelpers.Register(b, bEmail, AuthTestHelpers.ValidPassword);

        var aMessage = _factory.Email.Messages.Single(m => m.To == aEmail);
        var aToken = AuthTestHelpers.ExtractTokenFromMessage(aMessage.TextBody);
        var aId = AuthTestHelpers.FindHouseholdId(_db.ConnectionString, aEmail)!.Value;
        var bId = AuthTestHelpers.FindHouseholdId(_db.ConnectionString, bEmail)!.Value;

        var verify = await _factory.CreateBareClientWithIp("10.0.6.13").PostAsJsonAsync(
            "/api/auth/verify",
            new { token = aToken });
        Assert.Equal(HttpStatusCode.NoContent, verify.StatusCode);

        Assert.NotNull(AuthTestHelpers.GetEmailVerifiedAt(_db.ConnectionString, aId));
        Assert.Null(AuthTestHelpers.GetEmailVerifiedAt(_db.ConnectionString, bId));
        // B's token row is still there, A's is gone.
        Assert.Equal(0, AuthTestHelpers.CountEmailVerifications(_db.ConnectionString, aId));
        Assert.Equal(1, AuthTestHelpers.CountEmailVerifications(_db.ConnectionString, bId));
    }

    [Fact]
    public async Task Resend_with_no_session_is_401()
    {
        var client = _factory.CreateBareClientWithIp("10.0.6.14");
        var response = await client.PostAsync("/api/auth/verify/resend", content: null);
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Resend_inside_60_seconds_is_429_and_after_60_seconds_sends_a_second_working_message()
    {
        var start = new DateTimeOffset(2026, 12, 2, 12, 0, 0, TimeSpan.Zero);
        var clock = new TestClock(start);
        await using var factory = new PipQuizApiFactory(_db.ConnectionString, clock: clock);
        var client = factory.CreateClientWithIp("10.0.6.15");
        var email = AuthTestHelpers.NewEmail("resend");

        factory.Email.Clear();
        await AuthTestHelpers.Register(client, email, AuthTestHelpers.ValidPassword);
        Assert.Equal(1, factory.Email.Count);

        // Still inside the 60-second window: 429 with a Retry-After header.
        clock.Now = start.AddSeconds(30);
        var tooSoon = await client.PostAsync("/api/auth/verify/resend", content: null);
        Assert.Equal(HttpStatusCode.TooManyRequests, tooSoon.StatusCode);
        Assert.True(tooSoon.Headers.TryGetValues("Retry-After", out var retryAfter));
        Assert.InRange(int.Parse(retryAfter!.Single()), 1, 60);
        // Message count did not grow.
        Assert.Equal(1, factory.Email.Count);

        // Past 60 seconds: a second message. The second token works.
        clock.Now = start.AddSeconds(61);
        var ok = await client.PostAsync("/api/auth/verify/resend", content: null);
        Assert.Equal(HttpStatusCode.NoContent, ok.StatusCode);
        Assert.Equal(2, factory.Email.Count);

        var householdId = AuthTestHelpers.FindHouseholdId(_db.ConnectionString, email)!.Value;
        var firstToken = AuthTestHelpers.ExtractTokenFromMessage(factory.Email.Messages.First().TextBody);
        var second = factory.Email.Messages.Last();
        var token = AuthTestHelpers.ExtractTokenFromMessage(second.TextBody);
        Assert.NotEqual(firstToken, token);
        Assert.Equal(2, AuthTestHelpers.CountEmailVerifications(_db.ConnectionString, householdId));

        var verify = await factory.CreateBareClientWithIp("10.0.6.16").PostAsJsonAsync(
            "/api/auth/verify",
            new { token });
        Assert.Equal(HttpStatusCode.NoContent, verify.StatusCode);
        Assert.NotNull(AuthTestHelpers.GetEmailVerifiedAt(_db.ConnectionString, householdId));

        // Confirming with one link retires the household's other links too. The first
        // link was still inside its 24 hours, and it no longer works.
        Assert.Equal(0, AuthTestHelpers.CountEmailVerifications(_db.ConnectionString, householdId));
        var firstAgain = await factory.CreateBareClientWithIp("10.0.6.34").PostAsJsonAsync(
            "/api/auth/verify",
            new { token = firstToken });
        Assert.Equal(HttpStatusCode.BadRequest, firstAgain.StatusCode);
    }

    [Fact]
    public async Task The_sixth_live_token_is_429()
    {
        // The register message is one. Four resends, each more than 60 seconds apart,
        // bring the count to five. The sixth is refused with 429 and no mail.
        var start = new DateTimeOffset(2026, 12, 3, 9, 0, 0, TimeSpan.Zero);
        var clock = new TestClock(start);
        await using var factory = new PipQuizApiFactory(_db.ConnectionString, clock: clock);
        var client = factory.CreateClientWithIp("10.0.6.17");
        var email = AuthTestHelpers.NewEmail("five-live");

        factory.Email.Clear();
        await AuthTestHelpers.Register(client, email, AuthTestHelpers.ValidPassword);

        for (var i = 1; i <= 4; i++)
        {
            clock.Now = start.AddSeconds(61 * i);
            var ok = await client.PostAsync("/api/auth/verify/resend", content: null);
            Assert.Equal(HttpStatusCode.NoContent, ok.StatusCode);
        }
        Assert.Equal(5, factory.Email.Count);
        var householdId = AuthTestHelpers.FindHouseholdId(_db.ConnectionString, email)!.Value;
        Assert.Equal(5, AuthTestHelpers.CountEmailVerifications(_db.ConnectionString, householdId));

        clock.Now = start.AddSeconds(61 * 5);
        var sixth = await client.PostAsync("/api/auth/verify/resend", content: null);
        Assert.Equal(HttpStatusCode.TooManyRequests, sixth.StatusCode);
        // Still five messages and five rows.
        Assert.Equal(5, factory.Email.Count);
        Assert.Equal(5, AuthTestHelpers.CountEmailVerifications(_db.ConnectionString, householdId));
    }

    [Fact]
    public async Task Resend_when_already_verified_is_204_and_sends_no_message()
    {
        var client = _factory.CreateClientWithIp("10.0.6.18");
        var email = AuthTestHelpers.NewEmail("resend-verified");
        _factory.Email.Clear();
        await AuthTestHelpers.Register(client, email, AuthTestHelpers.ValidPassword);
        var token = AuthTestHelpers.ExtractTokenFromMessage(_factory.Email.Messages.Single().TextBody);

        var verify = await _factory.CreateBareClientWithIp("10.0.6.19").PostAsJsonAsync(
            "/api/auth/verify",
            new { token });
        Assert.Equal(HttpStatusCode.NoContent, verify.StatusCode);
        _factory.Email.Clear();

        var resend = await client.PostAsync("/api/auth/verify/resend", content: null);
        Assert.Equal(HttpStatusCode.NoContent, resend.StatusCode);
        Assert.Equal(0, _factory.Email.Count);
    }

    [Fact]
    public async Task A_send_that_throws_still_gives_201_and_the_row_exists_unverified()
    {
        var client = _factory.CreateClientWithIp("10.0.6.20");
        var email = AuthTestHelpers.NewEmail("send-throws");
        _factory.Email.Clear();
        _factory.Email.ThrowOnNextSend = true;

        var register = await AuthTestHelpers.Register(client, email, AuthTestHelpers.ValidPassword);
        Assert.Equal(HttpStatusCode.Created, register.StatusCode);
        Assert.Equal(0, _factory.Email.Count);

        var id = AuthTestHelpers.FindHouseholdId(_db.ConnectionString, email);
        Assert.NotNull(id);
        Assert.Null(AuthTestHelpers.GetEmailVerifiedAt(_db.ConnectionString, id!.Value));

        // The parent is signed in. The link nobody received is gone, so it does not make
        // them wait a minute: asking again works straight away and sends a real message.
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/auth/me")).StatusCode);
        Assert.Equal(0, AuthTestHelpers.CountEmailVerifications(_db.ConnectionString, id.Value));
        var resend = await client.PostAsync("/api/auth/verify/resend", content: null);
        Assert.Equal(HttpStatusCode.NoContent, resend.StatusCode);
        Assert.Equal(1, _factory.Email.Count);
        Assert.Equal(1, AuthTestHelpers.CountEmailVerifications(_db.ConnectionString, id.Value));
    }

    [Fact]
    public async Task A_resend_that_cannot_be_sent_is_503_and_leaves_no_link_behind()
    {
        var start = new DateTimeOffset(2026, 12, 4, 9, 0, 0, TimeSpan.Zero);
        var clock = new TestClock(start);
        await using var factory = new PipQuizApiFactory(_db.ConnectionString, clock: clock);
        var client = factory.CreateClientWithIp("10.0.6.31");
        var email = AuthTestHelpers.NewEmail("resend-throws");
        await AuthTestHelpers.Register(client, email, AuthTestHelpers.ValidPassword);
        var id = AuthTestHelpers.FindHouseholdId(_db.ConnectionString, email)!.Value;
        Assert.Equal(1, factory.Email.Count);

        clock.Now = start.AddSeconds(61);
        factory.Email.ThrowOnNextSend = true;
        var failed = await client.PostAsync("/api/auth/verify/resend", content: null);

        // Not 204: the parent would wait for a mail that was never sent.
        Assert.Equal(HttpStatusCode.ServiceUnavailable, failed.StatusCode);
        var problem = await failed.Content.ReadFromJsonAsync<ProblemDetails>(PipQuizApiFactory.Json);
        Assert.False(string.IsNullOrWhiteSpace(problem!.Detail));
        Assert.Equal(1, factory.Email.Count);
        Assert.Equal(1, AuthTestHelpers.CountEmailVerifications(_db.ConnectionString, id));

        // And the failed try does not start the one-minute wait.
        var retry = await client.PostAsync("/api/auth/verify/resend", content: null);
        Assert.Equal(HttpStatusCode.NoContent, retry.StatusCode);
        Assert.Equal(2, factory.Email.Count);
        Assert.Equal(2, AuthTestHelpers.CountEmailVerifications(_db.ConnectionString, id));
    }

    [Fact]
    public async Task One_token_sent_many_times_at_once_confirms_exactly_once()
    {
        var client = _factory.CreateClientWithIp("10.0.6.32");
        var email = AuthTestHelpers.NewEmail("race");
        _factory.Email.Clear();
        await AuthTestHelpers.Register(client, email, AuthTestHelpers.ValidPassword);
        var token = AuthTestHelpers.ExtractTokenFromMessage(_factory.Email.Messages.Single().TextBody);

        // Eight callers, each from its own address so the rate limit is not what stops them.
        var calls = Enumerable.Range(0, 8)
            .Select(i => _factory.CreateBareClientWithIp($"10.0.7.{i + 1}")
                .PostAsJsonAsync("/api/auth/verify", new { token }))
            .ToArray();
        var responses = await Task.WhenAll(calls);

        Assert.Equal(1, responses.Count(r => r.StatusCode == HttpStatusCode.NoContent));
        Assert.Equal(7, responses.Count(r => r.StatusCode == HttpStatusCode.BadRequest));
    }

    [Fact]
    public async Task Verify_draws_on_the_auth_rate_limit_and_an_oversized_token_is_400()
    {
        var client = _factory.CreateBareClientWithIp("10.0.6.33");

        var oversized = await client.PostAsJsonAsync("/api/auth/verify", new { token = new string('a', 5000) });
        Assert.Equal(HttpStatusCode.BadRequest, oversized.StatusCode);
        var missing = await client.PostAsJsonAsync("/api/auth/verify", new { });
        Assert.Equal(HttpStatusCode.BadRequest, missing.StatusCode);

        for (var i = 0; i < 8; i++)
        {
            var guess = await client.PostAsJsonAsync("/api/auth/verify", new { token = $"guess-{i}" });
            Assert.Equal(HttpStatusCode.BadRequest, guess.StatusCode);
        }

        // Ten calls made. The eleventh guess from this address is turned away unread.
        var eleventh = await client.PostAsJsonAsync("/api/auth/verify", new { token = "guess-11" });
        Assert.Equal(HttpStatusCode.TooManyRequests, eleventh.StatusCode);
    }

    [Fact]
    public async Task Deleting_the_account_deletes_its_tokens()
    {
        var client = _factory.CreateClientWithIp("10.0.6.21");
        var email = AuthTestHelpers.NewEmail("delete-tokens");
        _factory.Email.Clear();
        await AuthTestHelpers.Register(client, email, AuthTestHelpers.ValidPassword);
        var id = AuthTestHelpers.FindHouseholdId(_db.ConnectionString, email)!.Value;
        Assert.Equal(1, AuthTestHelpers.CountEmailVerifications(_db.ConnectionString, id));

        var delete = await client.SendAsync(new HttpRequestMessage(HttpMethod.Delete, "/api/account")
        {
            Content = JsonContent.Create(new { password = AuthTestHelpers.ValidPassword }),
        });
        Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);

        Assert.Equal(0, AuthTestHelpers.CountEmailVerifications(_db.ConnectionString, id));
    }
}
