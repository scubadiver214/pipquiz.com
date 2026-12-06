using System.Net;
using System.Net.Http.Json;
using PipQuiz.Api.Contact;
using PipQuiz.Api.Email;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Contact;

[Collection(PipQuizDbCollection.Name)]
public sealed class ContactTests : IDisposable
{
    private readonly PipQuizApiFactory _factory;

    public ContactTests(PipQuizDbFixture db)
    {
        _factory = new PipQuizApiFactory(db.ConnectionString);
    }

    public void Dispose() => _factory.Dispose();

    [Fact]
    public async Task A_note_is_sent_to_the_support_address_with_the_visitor_as_reply_to()
    {
        var client = _factory.CreateClientWithIp("10.8.0.1");
        _factory.Email.Clear();

        var response = await client.PostAsJsonAsync("/api/contact", new
        {
            name = "Pat",
            email = "parent@example.com",
            message = "Hello from the site",
        });

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var message = Assert.Single(_factory.Email.Messages);
        Assert.Equal(ContactEndpoints.Inbox, message.To);
        Assert.Equal("parent@example.com", message.ReplyTo);
        Assert.Null(message.Bcc);
        Assert.Equal("PipQuiz contact", message.Subject);
        Assert.Contains("Hello from the site", message.TextBody);
        Assert.Contains("Pat", message.TextBody);
        Assert.Contains("parent@example.com", message.HtmlBody);
    }

    [Fact]
    public async Task A_checked_copy_is_a_blind_copy_of_the_same_message()
    {
        var client = _factory.CreateClientWithIp("10.8.0.4");
        _factory.Email.Clear();

        var response = await client.PostAsJsonAsync("/api/contact", new
        {
            email = "parent@example.com",
            message = "Hello from the site",
            copyToSelf = true,
        });

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var message = Assert.Single(_factory.Email.Messages);
        Assert.Equal(ContactEndpoints.Inbox, message.To);
        Assert.Equal("parent@example.com", message.Bcc);
        Assert.Contains("Hello from the site", message.TextBody);

        var form = MailgunEmailSender.BuildForm("PipQuiz <hello@pipquiz.test>", message);
        Assert.Contains(form, pair => pair.Key == "bcc" && pair.Value == "parent@example.com");

        var mime = SmtpEmailSender.BuildMime("PipQuiz <hello@pipquiz.test>", message);
        Assert.Equal("parent@example.com", mime.Bcc.Mailboxes.Single().Address);
    }

    [Fact]
    public async Task A_copy_to_the_support_address_is_not_added()
    {
        var client = _factory.CreateClientWithIp("10.8.0.5");
        _factory.Email.Clear();

        var response = await client.PostAsJsonAsync("/api/contact", new
        {
            email = ContactEndpoints.Inbox,
            message = "Hello from the site",
            copyToSelf = true,
        });

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Null(Assert.Single(_factory.Email.Messages).Bcc);
    }

    [Theory]
    [InlineData("", "Hello")]
    [InlineData("not-an-email", "Hello")]
    [InlineData("parent@example.com", "")]
    [InlineData("parent@example.com", "   ")]
    public async Task A_missing_address_or_message_is_400_and_sends_nothing(string email, string message)
    {
        var client = _factory.CreateClientWithIp("10.8.0.2");
        _factory.Email.Clear();

        var response = await client.PostAsJsonAsync("/api/contact", new { email, message });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(0, _factory.Email.Count);
    }

    [Fact]
    public async Task A_mail_failure_is_503_and_does_not_pretend_the_note_was_sent()
    {
        var client = _factory.CreateClientWithIp("10.8.0.3");
        _factory.Email.ThrowOnNextSend = true;

        var response = await client.PostAsJsonAsync("/api/contact", new
        {
            email = "parent@example.com",
            message = "Hello from the site",
        });

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        Assert.Equal(0, _factory.Email.Count);
    }

    [Fact]
    public void Reply_to_is_a_header_and_a_message_without_one_stays_without_one()
    {
        var withReply = SmtpEmailSender.BuildMime(
            "PipQuiz <hello@pipquiz.test>",
            new EmailMessage(ContactEndpoints.Inbox, "PipQuiz contact", "text", "<p>text</p>", "parent@example.com"));
        Assert.Equal("parent@example.com", withReply.ReplyTo.Mailboxes.Single().Address);
        Assert.Equal(ContactEndpoints.Inbox, withReply.To.Mailboxes.Single().Address);

        var verification = SmtpEmailSender.BuildMime(
            "PipQuiz <hello@pipquiz.test>",
            new EmailMessage("parent@example.com", "Confirm", "text", "<p>text</p>"));
        Assert.Empty(verification.ReplyTo);
    }
}
