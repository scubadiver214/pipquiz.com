using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Auth;

[Collection(PipQuizDbCollection.Name)]
public sealed class RegisterAndLoginTests : IDisposable
{
    private readonly PipQuizDbFixture _db;
    private readonly PipQuizApiFactory _factory;

    public RegisterAndLoginTests(PipQuizDbFixture db)
    {
        _db = db;
        _factory = new PipQuizApiFactory(db.ConnectionString);
    }

    public void Dispose() => _factory.Dispose();

    [Fact]
    public async Task Register_sets_pq_session_and_me_returns_the_parent()
    {
        var client = _factory.CreateClientWithIp("10.0.1.1");
        var email = AuthTestHelpers.NewEmail();

        var register = await AuthTestHelpers.Register(client, email, AuthTestHelpers.ValidPassword);
        Assert.Equal(HttpStatusCode.Created, register.StatusCode);
        Assert.Equal("/api/auth/me", register.Headers.Location?.OriginalString);
        Assert.Equal(string.Empty, await register.Content.ReadAsStringAsync());

        Assert.Contains(register.Headers.GetValues("Set-Cookie"), v => v.StartsWith("pq_session=", StringComparison.Ordinal));

        var me = await client.GetAsync("/api/auth/me");
        Assert.Equal(HttpStatusCode.OK, me.StatusCode);
        Assert.Equal("no-store", me.Headers.CacheControl?.ToString());

        // Exactly the five contract fields. In particular, no password hash.
        var json = await me.Content.ReadAsStringAsync();
        using var document = JsonDocument.Parse(json);
        Assert.Equal(
            ["displayName", "email", "emailVerified", "id", "plan"],
            document.RootElement.EnumerateObject().Select(p => p.Name).Order());

        var body = JsonSerializer.Deserialize<MeResponse>(json, PipQuizApiFactory.Json);
        Assert.NotNull(body);
        Assert.Equal(AuthTestHelpers.FindHouseholdId(_db.ConnectionString, email), body!.Id);
        Assert.Equal(email, body.Email);
        Assert.Equal(AuthTestHelpers.DisplayName, body.DisplayName);
        Assert.Equal("free", body.Plan);
        Assert.False(body.EmailVerified, "A freshly registered account must start unverified.");

        // The password is stored only as a hash.
        var hash = AuthTestHelpers.GetPasswordHash(_db.ConnectionString, body.Id);
        Assert.False(string.IsNullOrEmpty(hash));
        Assert.DoesNotContain(AuthTestHelpers.ValidPassword, hash);
    }

    [Fact]
    public async Task Login_with_the_wrong_password_is_401_and_sets_no_cookie()
    {
        var registerClient = _factory.CreateClientWithIp("10.0.1.2");
        var email = AuthTestHelpers.NewEmail();
        await AuthTestHelpers.Register(registerClient, email, AuthTestHelpers.ValidPassword);

        var client = _factory.CreateClientWithIp("10.0.1.3");
        var response = await AuthTestHelpers.Login(client, email, "wrong-password-1234");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.False(response.Headers.TryGetValues("Set-Cookie", out _),
            "A failed login must not set pq_session.");
    }

    [Fact]
    public async Task Login_with_an_unknown_email_is_401_and_sets_no_cookie()
    {
        var client = _factory.CreateClientWithIp("10.0.1.4");
        var response = await AuthTestHelpers.Login(client, AuthTestHelpers.NewEmail("ghost"), "anything-at-all");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.False(response.Headers.TryGetValues("Set-Cookie", out _));
    }

    [Fact]
    public async Task Duplicate_email_is_409_even_when_case_or_whitespace_differs()
    {
        var client = _factory.CreateClientWithIp("10.0.1.5");
        var email = AuthTestHelpers.NewEmail();

        var first = await AuthTestHelpers.Register(client, email, AuthTestHelpers.ValidPassword);
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);

        var upper = await AuthTestHelpers.Register(
            _factory.CreateClientWithIp("10.0.1.6"),
            email.ToUpperInvariant(),
            AuthTestHelpers.ValidPassword);
        Assert.Equal(HttpStatusCode.Conflict, upper.StatusCode);

        var padded = await AuthTestHelpers.Register(
            _factory.CreateClientWithIp("10.0.1.7"),
            "  " + email + "  ",
            AuthTestHelpers.ValidPassword);
        Assert.Equal(HttpStatusCode.Conflict, padded.StatusCode);
    }

    [Fact]
    public async Task Login_email_is_case_insensitive_and_trimmed()
    {
        var registerClient = _factory.CreateClientWithIp("10.0.1.8");
        var email = AuthTestHelpers.NewEmail("case");
        await AuthTestHelpers.Register(registerClient, email, AuthTestHelpers.ValidPassword);

        var client = _factory.CreateClientWithIp("10.0.1.9");
        var response = await AuthTestHelpers.Login(client, "  " + email.ToUpperInvariant() + "  ", AuthTestHelpers.ValidPassword);
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(null)]
    public async Task Register_rejects_a_parent_confirmation_that_is_not_true(bool? parentConfirmed)
    {
        var client = _factory.CreateClientWithIp("10.0.1.10");
        var email = AuthTestHelpers.NewEmail("no-confirm");
        var body = new
        {
            email,
            password = AuthTestHelpers.ValidPassword,
            displayName = AuthTestHelpers.DisplayName,
            parentConfirmed,
        };

        var response = await client.PostAsJsonAsync("/api/auth/register", body);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.False(response.Headers.TryGetValues("Set-Cookie", out _));
        Assert.Null(AuthTestHelpers.FindHouseholdId(_db.ConnectionString, email));
    }

    [Fact]
    public async Task Register_rejects_a_short_password()
    {
        var client = _factory.CreateClientWithIp("10.0.1.11");
        var response = await AuthTestHelpers.Register(client, AuthTestHelpers.NewEmail("short"), "short123");
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Register_rejects_a_73_character_password()
    {
        var client = _factory.CreateClientWithIp("10.0.1.12");
        var longPassword = new string('a', 73);
        var response = await AuthTestHelpers.Register(client, AuthTestHelpers.NewEmail("long"), longPassword);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Theory]
    [InlineData("not-an-email")]
    [InlineData("parent@example")]
    [InlineData("@example.com")]
    [InlineData("parent@")]
    [InlineData("a@b@example.com")]
    [InlineData("pat parent@example.com")]
    public async Task Register_rejects_a_malformed_email(string email)
    {
        var client = _factory.CreateClientWithIp("10.0.1.13");
        var response = await AuthTestHelpers.Register(client, email, AuthTestHelpers.ValidPassword);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>(PipQuizApiFactory.Json);
        Assert.Equal(400, problem!.Status);
        Assert.False(string.IsNullOrWhiteSpace(problem.Detail));
    }

    [Fact]
    public async Task Register_rejects_a_bad_display_name()
    {
        var client = _factory.CreateClientWithIp("10.0.1.14");
        var body = new
        {
            email = AuthTestHelpers.NewEmail("badname"),
            password = AuthTestHelpers.ValidPassword,
            displayName = "<script>",
            parentConfirmed = true,
        };
        var response = await client.PostAsJsonAsync("/api/auth/register", body);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Register_accepts_the_typographic_apostrophe_in_the_display_name()
    {
        var client = _factory.CreateClientWithIp("10.0.1.15");
        var body = new
        {
            email = AuthTestHelpers.NewEmail("obrien"),
            password = AuthTestHelpers.ValidPassword,
            displayName = "O\u2019Brien",
            parentConfirmed = true,
        };

        var response = await client.PostAsJsonAsync("/api/auth/register", body);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        var me = await client.GetAsync("/api/auth/me");
        var meBody = await me.Content.ReadFromJsonAsync<MeResponse>(PipQuizApiFactory.Json);
        Assert.Equal("O'Brien", meBody!.DisplayName);
    }
}
