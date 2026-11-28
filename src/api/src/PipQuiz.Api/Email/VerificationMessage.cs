using System.Text.Encodings.Web;

namespace PipQuiz.Api.Email;

/// <summary>
/// Builds the confirm-your-email message. Plain text and HTML say the same thing, with
/// no images, no tracking pixel, and no link other than the confirmation link. The
/// display name is HTML-encoded in the HTML part even though registration restricts the
/// characters: a later tightening or loosening of that rule must not become an XSS.
/// </summary>
internal static class VerificationMessage
{
    public const string Subject = "Confirm your email for PipQuiz";

    public static EmailMessage Build(string toAddress, string displayName, string confirmUrl)
    {
        var textBody = BuildText(displayName, confirmUrl);
        var htmlBody = BuildHtml(displayName, confirmUrl);
        return new EmailMessage(toAddress, Subject, textBody, htmlBody);
    }

    private static string BuildText(string displayName, string confirmUrl) =>
        $"Hi {displayName},\n\n"
        + "Confirm your email for PipQuiz by opening this link and pressing the button:\n"
        + $"{confirmUrl}\n\n"
        + "The link works for 24 hours. If you did not sign up, you can ignore this message.\n\n"
        + "— PipQuiz\n";

    private static string BuildHtml(string displayName, string confirmUrl)
    {
        // HtmlEncoder.Default is enough here: the message is served through a mail client,
        // not a browser, but encoding keeps the name safe should a provider render HTML.
        var encodedName = HtmlEncoder.Default.Encode(displayName);
        var encodedUrl = HtmlEncoder.Default.Encode(confirmUrl);

        return "<!doctype html>"
            + "<html><body style=\"font-family: system-ui, sans-serif; color: #16161F; line-height: 1.5;\">"
            + $"<p>Hi {encodedName},</p>"
            + "<p>Confirm your email for PipQuiz by opening this link and pressing the button:</p>"
            + $"<p><a href=\"{encodedUrl}\">{encodedUrl}</a></p>"
            + "<p>The link works for 24 hours. If you did not sign up, you can ignore this message.</p>"
            + "<p>— PipQuiz</p>"
            + "</body></html>";
    }
}
