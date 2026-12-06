using System.Text.Encodings.Web;

namespace PipQuiz.Api.Email;

/// <summary>The forgot-password message. One link, no other call to action.</summary>
internal static class PasswordResetMessage
{
    public const string Subject = "Reset your PipQuiz password";

    public static EmailMessage Build(string toAddress, string displayName, string resetUrl)
    {
        var name = HtmlEncoder.Default.Encode(displayName);
        var url = HtmlEncoder.Default.Encode(resetUrl);
        var text = $"Hi {displayName},\n\n"
            + "Reset your PipQuiz password by opening this link and choosing a new one:\n"
            + $"{resetUrl}\n\n"
            + "The link works for 1 hour. If you did not ask for this, you can ignore this message.\n\n"
            + "— PipQuiz\n";
        var html = "<!doctype html><html><body style=\"font-family: system-ui, sans-serif; color: #16161F; line-height: 1.5;\">"
            + $"<p>Hi {name},</p>"
            + "<p>Reset your PipQuiz password by opening this link and choosing a new one:</p>"
            + $"<p><a href=\"{url}\">{url}</a></p>"
            + "<p>The link works for 1 hour. If you did not ask for this, you can ignore this message.</p>"
            + "<p>— PipQuiz</p></body></html>";
        return new EmailMessage(toAddress, Subject, text, html);
    }
}
