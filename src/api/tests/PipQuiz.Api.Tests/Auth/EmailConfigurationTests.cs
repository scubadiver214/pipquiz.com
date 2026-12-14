using Microsoft.Extensions.Options;
using PipQuiz.Api.Email;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Auth;

/// <summary>
/// The Email settings are checked when the app starts. A site that starts with settings
/// it cannot send with would fail on every message, and a failed send is only a log line.
/// </summary>
[Collection(PipQuizDbCollection.Name)]
public sealed class EmailConfigurationTests
{
    private readonly PipQuizDbFixture _db;

    public EmailConfigurationTests(PipQuizDbFixture db)
    {
        _db = db;
    }

    [Theory]
    [InlineData("Email:Smtp:Host", "")]
    [InlineData("Email:From", "")]
    [InlineData("Email:PublicBaseUrl", "")]
    [InlineData("Email:From", "not an address")]
    [InlineData("Email:PublicBaseUrl", "pipquiz.com")]
    [InlineData("Email:PublicBaseUrl", "ftp://pipquiz.com")]
    [InlineData("Email:Smtp:Port", "0")]
    public async Task Production_does_not_start_when_one_mail_setting_is_missing_or_unusable(string key, string value)
    {
        // Every other setting is good. Only the one named is broken, so a check that
        // looked at a single setting would let the rest of these start.
        var settings = new Dictionary<string, string?>(PipQuizApiFactory.DefaultEmailSettings) { [key] = value };
        await using var factory = new PipQuizApiFactory(_db.ConnectionString, "Production", emailSettings: settings);

        // The host starts when the first client is made, and the check runs then.
        var ex = Assert.Throws<OptionsValidationException>(() => _ = factory.CreateClient());
        Assert.Contains("Email", ex.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task A_username_without_TLS_does_not_start()
    {
        var settings = new Dictionary<string, string?>(PipQuizApiFactory.DefaultEmailSettings)
        {
            ["Email:Smtp:Username"] = "mailer",
            ["Email:Smtp:Password"] = "secret",
            ["Email:Smtp:UseTls"] = "false",
        };
        await using var factory = new PipQuizApiFactory(_db.ConnectionString, "Production", emailSettings: settings);

        Assert.Throws<OptionsValidationException>(() => _ = factory.CreateClient());
    }

    [Fact]
    public async Task Production_with_mail_settings_starts_and_answers()
    {
        await using var factory = new PipQuizApiFactory(
            _db.ConnectionString,
            "Production",
            emailSettings: PipQuizApiFactory.DefaultEmailSettings);

        using var client = factory.CreateClient();
        var health = await client.GetAsync("/health");
        Assert.Equal(System.Net.HttpStatusCode.OK, health.StatusCode);
    }

    [Theory]
    [InlineData("https://pipquiz.com", "https://www.pipquiz.com")]
    [InlineData("https://PIPQUIZ.com/", "https://www.pipquiz.com")]
    [InlineData("http://web.test", "http://web.test")]
    public void An_apex_public_base_url_is_rewritten_to_www(string configured, string mailed)
    {
        Assert.Equal(mailed, EmailServiceCollectionExtensions.NormalizePublicBaseUrl(configured));
    }

    [Fact]
    public async Task Development_starts_with_no_mail_settings_of_its_own()
    {
        // The API run alone: no SMTP host. The log sender covers it.
        await using var factory = new PipQuizApiFactory(_db.ConnectionString, "Development");

        using var client = factory.CreateClient();
        var health = await client.GetAsync("/health");
        Assert.Equal(System.Net.HttpStatusCode.OK, health.StatusCode);
    }
}
