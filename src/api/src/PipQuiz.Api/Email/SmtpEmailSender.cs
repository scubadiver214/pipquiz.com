using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.Extensions.Options;
using MimeKit;

namespace PipQuiz.Api.Email;

/// <summary>
/// MailKit SMTP sender. The whole transport lives in this one file so the rest of the
/// API has no <c>MailKit</c> or <c>MimeKit</c> types in its surface.
///
/// Options to note:
///   - 10-second timeout on both connect and send, so an unreachable mail host does not
///     stall the request.
///   - STARTTLS when <see cref="SmtpOptions.UseTls"/> is true, implicit TLS on port 465,
///     plain for port 25/1025 (Mailpit catches with no TLS).
///   - Credentials only when a username is set; otherwise send unauthenticated so the
///     local catcher does not have to accept a bogus login.
///   - The caller's <see cref="CancellationToken"/> is threaded through every MailKit
///     call so a request cancelled by the client releases the connection.
/// </summary>
internal sealed class SmtpEmailSender : IEmailSender
{
    private static readonly TimeSpan SmtpTimeout = TimeSpan.FromSeconds(10);

    private readonly EmailOptions _options;

    public SmtpEmailSender(IOptions<EmailOptions> options)
    {
        _options = options.Value;
    }

    public async Task SendAsync(EmailMessage message, CancellationToken cancellationToken)
    {
        var mime = BuildMime(_options.From, message);

        // One 10-second budget for the whole exchange, on top of the client's own
        // timeout. It ends when the request is cancelled or the time runs out, whichever
        // comes first, so a mail host that stops answering cannot hold a request open.
        using var budget = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        budget.CancelAfter(SmtpTimeout);

        using var client = new SmtpClient
        {
            Timeout = (int)SmtpTimeout.TotalMilliseconds,
        };

        var secure = ResolveSecurity(_options.Smtp.UseTls, _options.Smtp.Port);
        await client.ConnectAsync(_options.Smtp.Host, _options.Smtp.Port, secure, budget.Token);

        if (!string.IsNullOrEmpty(_options.Smtp.Username))
        {
            await client.AuthenticateAsync(_options.Smtp.Username, _options.Smtp.Password, budget.Token);
        }

        await client.SendAsync(mime, budget.Token);
        await client.DisconnectAsync(quit: true, budget.Token);
    }

    private static SecureSocketOptions ResolveSecurity(bool useTls, int port)
    {
        if (!useTls)
        {
            return SecureSocketOptions.None;
        }
        // 465 is the historical implicit-TLS port. Everything else negotiates STARTTLS
        // and refuses to send if the server does not offer it.
        return port == 465 ? SecureSocketOptions.SslOnConnect : SecureSocketOptions.StartTls;
    }

    internal static MimeMessage BuildMime(string from, EmailMessage message)
    {
        var mime = new MimeMessage();
        mime.From.Add(MailboxAddress.Parse(from));
        mime.To.Add(MailboxAddress.Parse(message.To));
        if (!string.IsNullOrEmpty(message.ReplyTo))
        {
            mime.ReplyTo.Add(MailboxAddress.Parse(message.ReplyTo));
        }
        if (!string.IsNullOrEmpty(message.Bcc))
        {
            mime.Bcc.Add(MailboxAddress.Parse(message.Bcc));
        }
        mime.Subject = message.Subject;

        var builder = new BodyBuilder
        {
            TextBody = message.TextBody,
            HtmlBody = message.HtmlBody,
        };
        mime.Body = builder.ToMessageBody();
        return mime;
    }
}
