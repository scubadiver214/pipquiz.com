using Microsoft.Extensions.Options;
using MimeKit;

namespace PipQuiz.Api.Email;

/// <summary>
/// Binds the <c>Email</c> settings, checks them when the app starts, and picks the sender.
///
///   - Development with no <c>Smtp:Host</c>: <see cref="LogEmailSender"/>. The API runs
///     alone and writes the message, link included, to the log.
///   - Development with a <c>Smtp:Host</c>: SMTP. Under Aspire that is the Mailpit container.
///   - Any other environment: SMTP, and the app does not start unless <c>Smtp:Host</c>,
///     <c>From</c>, and <c>PublicBaseUrl</c> are set. A site that silently sends nothing
///     would look verified and not be.
///
/// Whatever is set must also be usable. A <c>From</c> that is not an address, or a
/// <c>PublicBaseUrl</c> that is not a URL, would fail on every send, and a failed send is
/// only a log line. So those stop the app at startup too, in every environment.
/// </summary>
internal static class EmailServiceCollectionExtensions
{
    public static IHostApplicationBuilder AddPipQuizEmail(this IHostApplicationBuilder builder)
    {
        var isDevelopment = builder.Environment.IsDevelopment();

        builder.Services
            .AddOptions<EmailOptions>()
            .Bind(builder.Configuration.GetSection(EmailOptions.SectionName))
            .PostConfigure(options =>
            {
                // The Next port is only known once something assigns it, so the API run
                // alone in Development gets the usual one. An explicit value still wins.
                if (isDevelopment && string.IsNullOrWhiteSpace(options.PublicBaseUrl))
                {
                    options.PublicBaseUrl = "http://localhost:3000";
                }
                options.PublicBaseUrl = NormalizePublicBaseUrl(options.PublicBaseUrl);
            })
            .Validate(
                options => FindProblem(options, isDevelopment) is null,
                "The Email settings cannot be used. Outside Development, Email:Smtp:Host, Email:From, and "
                + "Email:PublicBaseUrl must all be set. In every environment, Email:From must be an email "
                + "address, Email:PublicBaseUrl must be an http or https URL, Email:Smtp:Port must be 1 to "
                + "65535, and a username needs Email:Smtp:UseTls.")
            .ValidateOnStart();

        // Chosen when the sender is first asked for, from the settings as they finally are,
        // not from whatever configuration had been loaded when this line ran.
        builder.Services.AddSingleton<IEmailSender>(services =>
        {
            var options = services.GetRequiredService<IOptions<EmailOptions>>();
            if (!string.IsNullOrWhiteSpace(options.Value.Mailgun.ApiKey))
            {
                return new MailgunEmailSender(options, new HttpClient());
            }
            return isDevelopment && string.IsNullOrWhiteSpace(options.Value.Smtp.Host)
                ? new LogEmailSender(services.GetRequiredService<ILogger<LogEmailSender>>())
                : new SmtpEmailSender(options);
        });

        return builder;
    }

    /// <summary>Returns what is wrong with the settings, or null when they can be used.</summary>
    internal static string? FindProblem(EmailOptions options, bool isDevelopment)
    {
        // With a Mailgun API key the mail goes over HTTP and no SMTP host is needed.
        var hasMailgun = !string.IsNullOrWhiteSpace(options.Mailgun.ApiKey);
        var hasHost = hasMailgun || !string.IsNullOrWhiteSpace(options.Smtp.Host);
        var hasFrom = !string.IsNullOrWhiteSpace(options.From);
        var hasUrl = !string.IsNullOrWhiteSpace(options.PublicBaseUrl);

        if (!isDevelopment)
        {
            if (!hasHost) return "Email:Smtp:Host is empty.";
            if (!hasFrom) return "Email:From is empty.";
            if (!hasUrl) return "Email:PublicBaseUrl is empty.";
        }

        // Development with the log sender needs no From. With a host it does.
        if (hasHost && !hasFrom) return "Email:From is empty.";

        if (hasFrom && !MailboxAddress.TryParse(options.From, out _))
        {
            return "Email:From is not an email address.";
        }

        if (hasUrl
            && !(Uri.TryCreate(options.PublicBaseUrl, UriKind.Absolute, out var url)
                 && (url.Scheme == Uri.UriSchemeHttp || url.Scheme == Uri.UriSchemeHttps)))
        {
            return "Email:PublicBaseUrl is not an http or https URL.";
        }

        if (hasMailgun
            && string.IsNullOrWhiteSpace(options.Mailgun.Domain)
            && string.IsNullOrWhiteSpace(MailboxAddress.TryParse(options.From, out var from) ? from.Domain : null))
        {
            return "Email:Mailgun:Domain is empty and Email:From has no domain.";
        }

        if (options.Smtp.Port is < 1 or > 65535) return "Email:Smtp:Port is out of range.";

        // A password is never sent over a connection that is not encrypted.
        if (!hasMailgun && !string.IsNullOrEmpty(options.Smtp.Username) && !options.Smtp.UseTls)
        {
            return "Email:Smtp:Username is set and Email:Smtp:UseTls is false.";
        }

        return null;
    }

    /// <summary>
    /// <c>https://pipquiz.com</c> answers <c>/</c> and 404s every other path. Mail www.
    /// </summary>
    internal static string NormalizePublicBaseUrl(string value)
    {
        if (!Uri.TryCreate(value, UriKind.Absolute, out var url)) return value;
        if (!url.Host.Equals("pipquiz.com", StringComparison.OrdinalIgnoreCase)) return value;
        return new UriBuilder(url) { Host = "www.pipquiz.com" }.Uri.GetComponents(
            UriComponents.Scheme | UriComponents.Host | UriComponents.Port | UriComponents.Path,
            UriFormat.UriEscaped).TrimEnd('/');
    }
}
