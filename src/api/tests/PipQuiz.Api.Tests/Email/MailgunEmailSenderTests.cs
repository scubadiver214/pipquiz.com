using System.Net;
using Microsoft.Extensions.Options;
using PipQuiz.Api.Email;

namespace PipQuiz.Api.Tests.Email;

public sealed class MailgunEmailSenderTests
{
    private static readonly EmailMessage Message =
        new("support@mg.pipquiz.com", "Hello", "text", "<p>html</p>", "parent@example.com");

    private static EmailOptions Options(string domain = "") => new()
    {
        From = "PipQuiz <support@mg.pipquiz.com>",
        PublicBaseUrl = "https://pipquiz.com",
        Mailgun = { ApiKey = "key-123", Domain = domain },
    };

    [Fact]
    public void Domain_comes_from_From_unless_set()
    {
        Assert.Equal("mg.pipquiz.com", MailgunEmailSender.ResolveDomain(Options()));
        Assert.Equal("other.example", MailgunEmailSender.ResolveDomain(Options("other.example")));
    }

    [Fact]
    public void Form_carries_reply_to()
    {
        var form = MailgunEmailSender.BuildForm("a@b.test", Message);
        Assert.Contains(form, p => p.Key == "h:Reply-To" && p.Value == "parent@example.com");
        Assert.Contains(form, p => p.Key == "to" && p.Value == "support@mg.pipquiz.com");
    }

    [Fact]
    public void Mailgun_key_needs_no_smtp_host()
    {
        Assert.Null(EmailServiceCollectionExtensions.FindProblem(Options(), isDevelopment: false));
    }

    [Fact]
    public async Task Posts_to_the_domain_with_basic_auth()
    {
        var handler = new RecordingHandler(HttpStatusCode.OK);
        var sender = new MailgunEmailSender(Microsoft.Extensions.Options.Options.Create(Options()), new HttpClient(handler));

        await sender.SendAsync(Message, CancellationToken.None);

        Assert.Equal("https://api.mailgun.net/v3/mg.pipquiz.com/messages", handler.Request!.RequestUri!.ToString());
        Assert.Equal("Basic", handler.Request.Headers.Authorization!.Scheme);
    }

    [Fact]
    public async Task Failure_status_throws()
    {
        var sender = new MailgunEmailSender(
            Microsoft.Extensions.Options.Options.Create(Options()),
            new HttpClient(new RecordingHandler(HttpStatusCode.Unauthorized)));

        await Assert.ThrowsAsync<HttpRequestException>(() => sender.SendAsync(Message, CancellationToken.None));
    }

    private sealed class RecordingHandler(HttpStatusCode status) : HttpMessageHandler
    {
        public HttpRequestMessage? Request { get; private set; }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Request = request;
            return Task.FromResult(new HttpResponseMessage(status) { Content = new StringContent("{}") });
        }
    }
}
