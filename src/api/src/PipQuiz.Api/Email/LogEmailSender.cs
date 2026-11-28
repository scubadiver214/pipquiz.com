using Microsoft.Extensions.Logging;

namespace PipQuiz.Api.Email;

/// <summary>
/// Development-only sender. Writes the message (including the confirmation link) to the
/// log at Information level so the API can run alone when no SMTP host is configured.
///
/// This is the only place the plan allows a confirmation link to be logged. In any other
/// environment the start-up filter in <see cref="EmailServiceCollectionExtensions"/> fails
/// the app before this class could be registered.
/// </summary>
internal sealed class LogEmailSender : IEmailSender
{
    private readonly ILogger<LogEmailSender> _log;

    public LogEmailSender(ILogger<LogEmailSender> log)
    {
        _log = log;
    }

    public Task SendAsync(EmailMessage message, CancellationToken cancellationToken)
    {
        _log.LogInformation(
            "[DEV MAIL] To: {To}\nSubject: {Subject}\n---\n{Body}",
            message.To,
            message.Subject,
            message.TextBody);
        return Task.CompletedTask;
    }
}
