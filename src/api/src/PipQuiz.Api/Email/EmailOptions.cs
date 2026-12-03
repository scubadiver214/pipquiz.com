namespace PipQuiz.Api.Email;

/// <summary>
/// Settings bound from the <c>Email</c> configuration section. The rules for what must be
/// set, and when the app refuses to start, are in
/// <see cref="EmailServiceCollectionExtensions.FindProblem"/>.
/// </summary>
public sealed class EmailOptions
{
    public const string SectionName = "Email";

    /// <summary>Envelope and header From. Must have an address; name is optional (e.g. <c>PipQuiz &lt;hello@pipquiz.test&gt;</c>).</summary>
    public string From { get; set; } = string.Empty;

    /// <summary>
    /// Origin the confirmation link is built from (<c>{PublicBaseUrl}/verify?token=…</c>).
    /// Trailing slashes are trimmed when the link is assembled. Comes from configuration,
    /// never from the request: an attacker that controls the Host header must not be able
    /// to redirect a confirmation link to their own site.
    /// </summary>
    public string PublicBaseUrl { get; set; } = string.Empty;

    public SmtpOptions Smtp { get; set; } = new();

    /// <summary>When <see cref="MailgunOptions.ApiKey"/> is set, mail goes over Mailgun's HTTP API instead of SMTP.</summary>
    public MailgunOptions Mailgun { get; set; } = new();
}

public sealed class MailgunOptions
{
    /// <summary>Mailgun API key. Empty = use SMTP.</summary>
    public string ApiKey { get; set; } = string.Empty;

    /// <summary>Optional. Defaults to the domain part of <c>Email:From</c>.</summary>
    public string Domain { get; set; } = string.Empty;

    /// <summary>Optional. Defaults to <c>https://api.mailgun.net</c>; EU domains use <c>https://api.eu.mailgun.net</c>.</summary>
    public string BaseUrl { get; set; } = string.Empty;
}

public sealed class SmtpOptions
{
    /// <summary>Hostname of the SMTP server. Empty = pick the Development log sender.</summary>
    public string Host { get; set; } = string.Empty;

    public int Port { get; set; } = 25;

    /// <summary>Optional. When empty the client sends unauthenticated.</summary>
    public string Username { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;

    /// <summary>
    /// true: require STARTTLS, or implicit TLS when <see cref="Port"/> is 465.
    /// false: plain. Only safe for the local mail catcher (Mailpit).
    /// </summary>
    public bool UseTls { get; set; }
}
