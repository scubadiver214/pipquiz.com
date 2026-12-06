using System.Text.Encodings.Web;
using Microsoft.AspNetCore.RateLimiting;
using MimeKit;
using PipQuiz.Api.Auth;
using PipQuiz.Api.Email;

namespace PipQuiz.Api.Contact;

/// <summary>
/// Public contact form. The recipient is fixed so a visitor cannot choose where the
/// mail goes. Mailgun's route on this address forwards it to the operator's mailbox.
/// </summary>
public static class ContactEndpoints
{
    internal const string Inbox = "support@mg.pipquiz.com";

    private const int MaxNameLength = 80;
    private const int MaxMessageLength = 2000;

    public static WebApplication MapContactEndpoints(this WebApplication app)
    {
        app.MapPost("/api/contact", Send).RequireRateLimiting(AuthEndpoints.AuthRateLimitPolicy);
        return app;
    }

    private static async Task<IResult> Send(
        ContactRequest? body,
        IEmailSender emailSender,
        ILoggerFactory loggerFactory,
        CancellationToken cancellationToken)
    {
        if (!TryRead(body, out var name, out var email, out var message, out var error))
        {
            return Bad(error);
        }

        var text = BuildText(name, email, message);
        var html = BuildHtml(name, email, message);
        // Same message support receives. Skipped when the address is the inbox, which
        // would deliver it twice.
        var copy = body?.CopyToSelf == true
            && !string.Equals(email, Inbox, StringComparison.OrdinalIgnoreCase)
            ? email
            : null;
        var mail = new EmailMessage(Inbox, "PipQuiz contact", text, html, email, copy);

        try
        {
            await emailSender.SendAsync(mail, cancellationToken);
        }
        catch (Exception ex)
        {
            // The message can contain a parent's note. Log the failure, not the body.
            loggerFactory.CreateLogger("PipQuiz.Api.Contact").LogWarning(ex, "Contact mail failed.");
            return Results.Problem(
                detail: "We could not send the email. Try again in a minute.",
                statusCode: StatusCodes.Status503ServiceUnavailable,
                title: "Mail not sent");
        }

        return Results.NoContent();
    }

    private static bool TryRead(
        ContactRequest? body,
        out string name,
        out string email,
        out string message,
        out string error)
    {
        name = "";
        email = "";
        message = "";
        error = "";

        var rawName = body?.Name?.Trim() ?? "";
        if (rawName.Length > MaxNameLength || rawName.Contains('\r') || rawName.Contains('\n'))
        {
            error = "Use a name of 80 characters or fewer, on one line.";
            return false;
        }

        var rawEmail = body?.Email?.Trim() ?? "";
        // MimeKit accepts some strings that are not mailbox addresses (no domain).
        // A reply address needs a dotted domain, and must be the whole field (no display name).
        if (rawEmail.Length is 0 or > 254
            || rawEmail.Any(char.IsWhiteSpace)
            || !MailboxAddress.TryParse(rawEmail, out var box)
            || string.IsNullOrEmpty(box.Domain)
            || !box.Domain.Contains('.')
            || !string.Equals(box.Address, rawEmail, StringComparison.OrdinalIgnoreCase))
        {
            error = "Enter the email address you want a reply sent to.";
            return false;
        }

        var rawMessage = (body?.Message ?? "").Replace("\r\n", "\n").Replace('\r', '\n').Trim();
        if (rawMessage.Length is 0 or > MaxMessageLength)
        {
            error = "Write a message of 2,000 characters or fewer.";
            return false;
        }

        name = rawName;
        email = box.Address;
        message = rawMessage;
        return true;
    }

    private static IResult Bad(string detail) =>
        Results.Problem(
            detail: detail,
            statusCode: StatusCodes.Status400BadRequest,
            title: "Check the form");

    private static string BuildText(string name, string email, string message) =>
        $"Name: {(name.Length == 0 ? "(not given)" : name)}\n"
        + $"Email: {email}\n\n"
        + message
        + "\n";

    private static string BuildHtml(string name, string email, string message)
    {
        var encodedName = HtmlEncoder.Default.Encode(name.Length == 0 ? "(not given)" : name);
        var encodedEmail = HtmlEncoder.Default.Encode(email);
        var encodedMessage = HtmlEncoder.Default.Encode(message).Replace("\n", "<br>");
        return "<!doctype html><html><body style=\"font-family: system-ui, sans-serif; color: #16161F; line-height: 1.5;\">"
            + $"<p>Name: {encodedName}<br>Email: {encodedEmail}</p>"
            + $"<p>{encodedMessage}</p>"
            + "</body></html>";
    }
}

/// <summary>JSON body for <c>POST /api/contact</c>. Name may be omitted. <paramref name="CopyToSelf"/> asks for a blind copy to <paramref name="Email"/>.</summary>
public sealed record ContactRequest(string? Email, string? Message, string? Name, bool? CopyToSelf = null);
