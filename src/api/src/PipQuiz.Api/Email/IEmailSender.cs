namespace PipQuiz.Api.Email;

/// <summary>
/// Sends one message. The transport is behind this interface so the API has no direct
/// MailKit dependency in business code and the tests swap in a recording implementation.
///
/// The <paramref name="cancellationToken"/> is the request's token; a cancelled request
/// must not keep an SMTP connection pinned.
/// </summary>
public interface IEmailSender
{
    Task SendAsync(EmailMessage message, CancellationToken cancellationToken);
}

/// <summary>
/// A plain-text + HTML message. One To address. No cc.
/// <paramref name="ReplyTo"/> is set for the contact form so a reply goes to the parent,
/// not back to the Mailgun route. <paramref name="Bcc"/> is set when that parent asked
/// for a copy of the same message.
/// </summary>
public sealed record EmailMessage(
    string To,
    string Subject,
    string TextBody,
    string HtmlBody,
    string? ReplyTo = null,
    string? Bcc = null);
