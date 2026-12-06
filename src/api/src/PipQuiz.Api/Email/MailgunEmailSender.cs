using System.Net.Http.Headers;
using System.Text;
using Microsoft.Extensions.Options;
using MimeKit;

namespace PipQuiz.Api.Email;

/// <summary>
/// Sends through Mailgun's HTTP API over port 443. Used when <c>Email:Mailgun:ApiKey</c> is
/// set. Railway's Free, Trial and Hobby plans block outbound SMTP, and HTTPS is not blocked.
///
/// The sending domain is the domain part of <c>Email:From</c> unless
/// <c>Email:Mailgun:Domain</c> says otherwise. <c>Email:Mailgun:BaseUrl</c> defaults to the
/// US API; set it to <c>https://api.eu.mailgun.net</c> for an EU domain.
/// </summary>
internal sealed class MailgunEmailSender : IEmailSender
{
    internal const string DefaultBaseUrl = "https://api.mailgun.net";
    private static readonly TimeSpan Timeout = TimeSpan.FromSeconds(10);

    private readonly EmailOptions _options;
    private readonly HttpClient _http;

    public MailgunEmailSender(IOptions<EmailOptions> options, HttpClient http)
    {
        _options = options.Value;
        _http = http;
    }

    public async Task SendAsync(EmailMessage message, CancellationToken cancellationToken)
    {
        using var budget = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        budget.CancelAfter(Timeout);

        var baseUrl = string.IsNullOrWhiteSpace(_options.Mailgun.BaseUrl)
            ? DefaultBaseUrl
            : _options.Mailgun.BaseUrl.TrimEnd('/');

        using var request = new HttpRequestMessage(
            HttpMethod.Post,
            $"{baseUrl}/v3/{Uri.EscapeDataString(ResolveDomain(_options))}/messages")
        {
            Content = new FormUrlEncodedContent(BuildForm(_options.From, message)),
        };
        request.Headers.Authorization = new AuthenticationHeaderValue(
            "Basic",
            Convert.ToBase64String(Encoding.ASCII.GetBytes($"api:{_options.Mailgun.ApiKey}")));

        using var response = await _http.SendAsync(request, budget.Token);
        if (!response.IsSuccessStatusCode)
        {
            // The body names the problem (unauthorized sandbox recipient, bad domain). It
            // holds no message content, so it is safe to put in the exception.
            var detail = await response.Content.ReadAsStringAsync(budget.Token);
            throw new HttpRequestException(
                $"Mailgun returned {(int)response.StatusCode}: {detail}",
                inner: null,
                response.StatusCode);
        }
    }

    internal static string ResolveDomain(EmailOptions options)
    {
        if (!string.IsNullOrWhiteSpace(options.Mailgun.Domain))
        {
            return options.Mailgun.Domain.Trim();
        }
        return MailboxAddress.Parse(options.From) is MailboxAddress mailbox
            ? mailbox.Domain
            : string.Empty;
    }

    internal static List<KeyValuePair<string, string>> BuildForm(string from, EmailMessage message)
    {
        var form = new List<KeyValuePair<string, string>>
        {
            new("from", from),
            new("to", message.To),
            new("subject", message.Subject),
            new("text", message.TextBody),
            new("html", message.HtmlBody),
        };
        if (!string.IsNullOrEmpty(message.ReplyTo))
        {
            form.Add(new("h:Reply-To", message.ReplyTo));
        }
        if (!string.IsNullOrEmpty(message.Bcc))
        {
            form.Add(new("bcc", message.Bcc));
        }
        return form;
    }
}
