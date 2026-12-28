using Dapper;
using Npgsql;
using System.Security.Cryptography;
using System.Text;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using PipQuiz.Api.Email;
using PipQuiz.Api.Support;
using PipQuiz.Api.Tests.Auth;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Support;

[Collection(PipQuizDbCollection.Name)]
public sealed class SupportTests(PipQuizDbFixture db)
{
    [Fact]
    public async Task Public_contact_creates_one_thread_and_does_not_grant_access_by_typed_email()
    {
        using var factory=new PipQuizApiFactory(db.ConnectionString,emailSettings:new Dictionary<string,string?>{["Support:Enabled"]="true"});
        using var parent=factory.CreateClientWithIp("10.85.0.1");
        using var visitor=factory.CreateBareClientWithIp("10.85.0.2");
        using var staff=factory.CreateClientWithIp("10.85.0.3");
        var (parentEmail,_)=await AuthTestHelpers.RegisterVerified(factory,db.ConnectionString,parent,"10.85.0.4");
        var (staffEmail,_)=await AuthTestHelpers.RegisterVerified(factory,db.ConnectionString,staff,"10.85.0.5");
        factory.Services.GetRequiredService<IConfiguration>()["Support:StaffEmails"]=staffEmail;
        var input=new {requestId=Guid.NewGuid(),name="Visitor",email=parentEmail,message="Contact form question",copyToSelf=true};
        Assert.Equal(HttpStatusCode.NoContent,(await visitor.PostAsJsonAsync("/api/contact",input)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent,(await visitor.PostAsJsonAsync("/api/contact",input)).StatusCode);
        var staffRows=await staff.GetFromJsonAsync<JsonElement[]>("/api/admin/support/conversations?tab=active");
        var row=Assert.Single(staffRows!,x=>x.GetProperty("preview").GetString()=="Contact form question");
        var id=row.GetProperty("id").GetGuid();
        var reference=row.GetProperty("reference").GetInt64();
        Assert.Equal(HttpStatusCode.NotFound,(await parent.GetAsync("/api/support/conversations/"+id)).StatusCode);
        await using var connection=new NpgsqlConnection(db.ConnectionString);
        Assert.Equal(2,await connection.ExecuteScalarAsync<int>("SELECT count(*) FROM support_mail WHERE thread=@id",new {id}));
        var sender=new RecordingEmailSender();
        var source=NpgsqlDataSource.Create(db.ConnectionString);
        await using var disposableSource=source;
        var options=Options.Create(new EmailOptions { PublicBaseUrl="https://example.test" });
        factory.Services.GetRequiredService<IConfiguration>()["Support:InboundDomain"]="inbound.test";
        var worker=new SupportWorker(source,sender,options,factory.Services.GetRequiredService<IConfiguration>(),NullLogger<SupportWorker>.Instance);
        for (var i=0;i<100 && !sender.Messages.Any(m=>m.To==parentEmail);i++)
            Assert.True(await worker.Deliver(connection,CancellationToken.None));
        var copy=Assert.Single(sender.Messages,m=>m.To==parentEmail);
        Assert.Contains("Contact form question",copy.TextBody);
        Assert.EndsWith("@inbound.test",copy.ReplyTo);
        factory.Services.GetRequiredService<IConfiguration>()["Support:WebhookSigningKey"]="test-key";
        var timestamp=DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString();
        var token=Guid.NewGuid().ToString();
        var signature=Convert.ToHexString(HMACSHA256.HashData(Encoding.UTF8.GetBytes("test-key"),Encoding.UTF8.GetBytes(timestamp+token)));
        async Task<HttpResponseMessage> Deliver() => await visitor.PostAsync("/api/support/inbound",new FormUrlEncodedContent(new Dictionary<string,string>
        {
            ["recipient"]="support@mg.pipquiz.com", ["sender"]=parentEmail, ["subject"]=$"Re: PipQuiz Support · PQ-{reference}",
            ["stripped-text"]="A follow-up", ["message-headers"]="[[\"Message-Id\",\"<follow-up@example.com>\"]]",
            ["timestamp"]=timestamp, ["token"]=token, ["signature"]=signature
        }));
        (await Deliver()).EnsureSuccessStatusCode();
        (await Deliver()).EnsureSuccessStatusCode();
        var detail=await staff.GetFromJsonAsync<JsonElement>("/api/admin/support/conversations/"+id);
        var candidate=Assert.Single(detail.GetProperty("review").EnumerateArray());
        Assert.False(candidate.GetProperty("staffSender").GetBoolean());
        var approve=await staff.PostAsJsonAsync("/api/admin/support/conversations/"+id,new {key=Guid.NewGuid(),action="approve",version=1,review=candidate.GetProperty("id").GetGuid()});
        approve.EnsureSuccessStatusCode();
        Assert.Contains("A follow-up",await staff.GetStringAsync("/api/admin/support/conversations/"+id));
        var reply=await staff.PostAsJsonAsync("/api/admin/support/conversations/"+id,new {key=Guid.NewGuid(),action="reply",version=2,body="Here is the answer"});
        reply.EnsureSuccessStatusCode();
        sender.Clear();
        for (var i=0;i<100 && !sender.Messages.Any(m=>m.To==parentEmail);i++)
            Assert.True(await worker.Deliver(connection,CancellationToken.None));
        var guestReply=Assert.Single(sender.Messages,m=>m.To==parentEmail);
        Assert.Contains("Contact form question",guestReply.TextBody);
        Assert.Contains("A follow-up",guestReply.TextBody);
        Assert.Contains("Here is the answer",guestReply.TextBody);
        Assert.DoesNotContain("/account/support/",guestReply.TextBody);
        var signedIn=new {requestId=Guid.NewGuid(),name="Parent",email=parentEmail,message="My signed-in message"};
        Assert.Equal(HttpStatusCode.NoContent,(await parent.PostAsJsonAsync("/api/contact",signedIn)).StatusCode);
        var parentRows=await parent.GetFromJsonAsync<JsonElement[]>("/api/support/conversations?tab=active");
        Assert.Single(parentRows!,x=>x.GetProperty("preview").GetString()=="My signed-in message");
    }

    [Fact]
    public async Task Pirate_math_keeps_its_reference_history_and_unread_final_answer()
    {
        using var factory=new PipQuizApiFactory(db.ConnectionString,emailSettings:new Dictionary<string,string?>{["Support:Enabled"]="true"});
        using var parent=factory.CreateClientWithIp("10.84.0.1");
        using var staff=factory.CreateClientWithIp("10.84.0.2");
        var (parentEmail,_)=await AuthTestHelpers.RegisterVerified(factory,db.ConnectionString,parent,"10.84.0.3");
        var (address,_)=await AuthTestHelpers.RegisterVerified(factory,db.ConnectionString,staff,"10.84.0.4");
        factory.Services.GetRequiredService<IConfiguration>()["Support:StaffEmails"]=address;
        const string root="/api/support/conversations";
        var create=new {key=Guid.NewGuid(),version=0,action="create",type="question",topic="Games",subject="Pirate Math",body="Where is my progress?"};
        var result=await parent.PostAsJsonAsync(root,create);
        result.EnsureSuccessStatusCode();
        var id=(await result.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
        var thread=root+"/"+id;
        var admin="/api/admin/support/conversations/"+id;
        var replay=await parent.PostAsJsonAsync(root,create);
        Assert.Equal(id,(await replay.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid());
        var other=await parent.PostAsJsonAsync(root,new {key=Guid.NewGuid(),version=0,action="create",type="question",topic="Login",subject="Account question",body="Another question"});
        other.EnsureSuccessStatusCode();
        var otherId=(await other.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
        Assert.Equal(HttpStatusCode.NotFound,(await staff.GetAsync(thread)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden,(await parent.GetAsync(admin)).StatusCode);
        async Task Send(HttpClient client,string path,string action,long version,string body)
        {
            var r=await client.PostAsJsonAsync(path,new {key=Guid.NewGuid(),version,action,body});
            r.EnsureSuccessStatusCode();
        }
        await Send(staff,admin,"note",1,"Operator-only detail");
        // A signed mailbox delivery is a private candidate, not authority to publish.
        var config=factory.Services.GetRequiredService<IConfiguration>();
        config["Support:WebhookSigningKey"]="fixture-signing-key";
        config["Support:InboundDomain"]="inbound.test";
        const string route="fixture-route";
        await using var conn=new NpgsqlConnection(db.ConnectionString);
        await conn.OpenAsync();
        await conn.ExecuteAsync("INSERT INTO support_mail_routes(route_hash,thread) VALUES(@hash,@id)",new {id,hash=PipQuiz.Api.Support.SupportInbound.Digest(route)});
        var stamp=DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString();
        var nonce=Guid.NewGuid().ToString();
        var signature=Convert.ToHexString(HMACSHA256.HashData(Encoding.UTF8.GetBytes("fixture-signing-key"),Encoding.UTF8.GetBytes(stamp+nonce)));
        async Task<HttpResponseMessage> Deliver() => await staff.PostAsync("/api/support/inbound",new FormUrlEncodedContent(
            new Dictionary<string,string>{{"recipient",route+"@inbound.test"},{"sender",address},{"stripped-text","Which device?"},
                {"Message-Id","<first@inbound.test>"},{"token",nonce},{"timestamp",stamp},{"signature",signature}}));
        (await Deliver()).EnsureSuccessStatusCode();
        Assert.DoesNotContain("Which device?",await parent.GetStringAsync(thread));
        var candidates=(await staff.GetFromJsonAsync<JsonElement>(admin)).GetProperty("review");
        var review=Assert.Single(candidates.EnumerateArray()).GetProperty("id").GetGuid();
        (await staff.PostAsJsonAsync(admin,new {key=Guid.NewGuid(),action="approve",version=1,review})).EnsureSuccessStatusCode();
        await Send(parent,thread,"reply",2,"Tablet");
        var stale=await staff.PostAsJsonAsync(admin,new {key=Guid.NewGuid(),action="resolve",version=2});
        Assert.Equal(HttpStatusCode.Conflict,stale.StatusCode);
        await Send(staff,admin,"finish",3,"Fixed <script>alert('test')</script>");
        var sender=new RecordingEmailSender();
        await using var source=NpgsqlDataSource.Create(db.ConnectionString);
        var worker=new SupportWorker(source,sender,Options.Create(new EmailOptions { PublicBaseUrl="https://example.test" }),config,NullLogger<SupportWorker>.Instance);
        for (var i=0;i<100 && !sender.Messages.Any(m=>m.To==parentEmail);i++)
            Assert.True(await worker.Deliver(conn,CancellationToken.None));
        var notification=Assert.Single(sender.Messages,m=>m.To==parentEmail);
        Assert.Contains("PipQuiz Support has replied to your message",notification.TextBody);
        Assert.Contains("https://example.test/account/support/"+id,notification.TextBody);
        Assert.Contains("Where is my progress?",notification.TextBody);
        Assert.Contains("Which device?",notification.TextBody);
        Assert.DoesNotContain("Tablet",notification.TextBody);
        Assert.DoesNotContain("Fixed",notification.TextBody);
        Assert.DoesNotContain("Operator-only detail",notification.TextBody);
        Assert.EndsWith("@inbound.test",notification.ReplyTo);
        for (var i=0;i<100 && sender.Messages.Count(m=>m.To==parentEmail)<2;i++)
            Assert.True(await worker.Deliver(conn,CancellationToken.None));
        var final=sender.Messages.Where(m=>m.To==parentEmail).Last();
        Assert.Contains("Where is my progress?",final.TextBody);
        Assert.Contains("Which device?",final.TextBody);
        Assert.Contains("Tablet",final.TextBody);
        Assert.Contains("Fixed <script>alert('test')</script>",final.TextBody);
        Assert.Contains("Resolved",final.TextBody);
        Assert.DoesNotContain("Operator-only detail",final.TextBody);
        Assert.DoesNotContain("Operator-only detail",final.HtmlBody);
        Assert.Contains("&lt;script&gt;",final.HtmlBody);
        Assert.DoesNotContain("<script>",final.HtmlBody);
        Assert.True(final.TextBody.IndexOf("Where is my progress?",StringComparison.Ordinal)<final.TextBody.IndexOf("Which device?",StringComparison.Ordinal));
        Assert.True(final.TextBody.IndexOf("Which device?",StringComparison.Ordinal)<final.TextBody.IndexOf("Tablet",StringComparison.Ordinal));
        Assert.True(final.TextBody.IndexOf("Tablet",StringComparison.Ordinal)<final.TextBody.IndexOf("Fixed",StringComparison.Ordinal));
        var staffNotification=Assert.Single(sender.Messages,m=>m.To=="support@mg.pipquiz.com" && m.TextBody.Contains("Tablet"));
        Assert.Contains("Where is my progress?",staffNotification.TextBody);
        Assert.Contains("Which device?",staffNotification.TextBody);
        Assert.DoesNotContain("Fixed",staffNotification.TextBody);
        Assert.DoesNotContain("Operator-only detail",staffNotification.TextBody);
        var remaining=Assert.Single((await parent.GetFromJsonAsync<JsonElement[]>(root+"?tab=active"))!);
        Assert.Equal(otherId,remaining.GetProperty("id").GetGuid());
        var archived=Assert.Single((await parent.GetFromJsonAsync<JsonElement[]>(root+"?tab=archive"))!);
        Assert.True(archived.GetProperty("unread").GetBoolean());
        (await Deliver()).EnsureSuccessStatusCode();
        Assert.Empty((await staff.GetFromJsonAsync<JsonElement>(admin)).GetProperty("review").EnumerateArray());
        Assert.Equal(1,(await parent.GetFromJsonAsync<JsonElement>("/api/support/unread-count")).GetProperty("archive").GetInt32());
        (await parent.PostAsJsonAsync(thread+"/read",new {seq=4})).EnsureSuccessStatusCode();
        Assert.Equal(0,(await parent.GetFromJsonAsync<JsonElement>("/api/support/unread-count")).GetProperty("archive").GetInt32());
        Assert.DoesNotContain("Operator-only",await parent.GetStringAsync(thread));
        await Send(parent,thread,"reply",5,"It happened again");
        var active=Assert.Single((await parent.GetFromJsonAsync<JsonElement[]>(root+"?tab=active"))!, row=>row.GetProperty("id").GetGuid()==id);
        Assert.Equal(archived.GetProperty("reference").GetInt64(),active.GetProperty("reference").GetInt64());
        Assert.Empty((await parent.GetFromJsonAsync<JsonElement[]>(root+"?tab=archive"))!);
    }

    [Fact]
    public async Task Staff_can_pin_an_open_thread_to_the_top_and_archive_clears_the_pin()
    {
        using var factory=new PipQuizApiFactory(db.ConnectionString,emailSettings:new Dictionary<string,string?>{["Support:Enabled"]="true"});
        using var parent=factory.CreateClientWithIp("10.86.0.1");
        using var staff=factory.CreateClientWithIp("10.86.0.2");
        await AuthTestHelpers.RegisterVerified(factory,db.ConnectionString,parent,"10.86.0.3");
        var (staffEmail,_)=await AuthTestHelpers.RegisterVerified(factory,db.ConnectionString,staff,"10.86.0.4");
        factory.Services.GetRequiredService<IConfiguration>()["Support:StaffEmails"]=staffEmail;
        async Task<Guid> Open(string subject,string body)
        {
            var created=await parent.PostAsJsonAsync("/api/support/conversations",new {key=Guid.NewGuid(),version=0,action="create",type="question",topic="Games",subject,body});
            created.EnsureSuccessStatusCode();
            return (await created.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
        }
        var older=await Open("Older question","First");
        await Task.Delay(20);
        var newer=await Open("Newer question","Second");
        var pin=await staff.PostAsJsonAsync("/api/admin/support/conversations/"+older,new {key=Guid.NewGuid(),version=1,action="pin"});
        pin.EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Forbidden,(await parent.PostAsJsonAsync("/api/support/conversations/"+older,new {key=Guid.NewGuid(),version=1,action="pin"})).StatusCode);
        var inbox=await staff.GetFromJsonAsync<JsonElement[]>("/api/admin/support/conversations?tab=active");
        var pinned=Assert.Single(inbox!,row=>row.GetProperty("id").GetGuid()==older);
        Assert.True(pinned.GetProperty("pinned").GetBoolean());
        Assert.Equal(older,inbox![0].GetProperty("id").GetGuid());
        Assert.Contains(inbox,row=>row.GetProperty("id").GetGuid()==newer);
        (await staff.PostAsJsonAsync("/api/admin/support/conversations/"+newer,new {key=Guid.NewGuid(),version=1,action="reply",body="Latest answer"})).EnsureSuccessStatusCode();
        var newest=await staff.GetFromJsonAsync<JsonElement>("/api/admin/support/conversations/"+newer+"?newest=true");
        Assert.Equal("Latest answer",newest.GetProperty("history")[0].GetProperty("body").GetString());
        Assert.Equal("Second",newest.GetProperty("history")[1].GetProperty("body").GetString());
        (await staff.PostAsJsonAsync("/api/admin/support/conversations/"+older,new {key=Guid.NewGuid(),version=1,action="resolve"})).EnsureSuccessStatusCode();
        var archived=Assert.Single((await staff.GetFromJsonAsync<JsonElement[]>("/api/admin/support/conversations?tab=archive"))!,row=>row.GetProperty("id").GetGuid()==older);
        Assert.False(archived.GetProperty("pinned").GetBoolean());
        Assert.Equal(HttpStatusCode.Conflict,(await staff.PostAsJsonAsync("/api/admin/support/conversations/"+older,new {key=Guid.NewGuid(),version=2,action="pin"})).StatusCode);
        var remaining=await staff.GetFromJsonAsync<JsonElement[]>("/api/admin/support/conversations?tab=active");
        Assert.DoesNotContain(remaining!,row=>row.GetProperty("id").GetGuid()==older);
        var open=Assert.Single(remaining!,row=>row.GetProperty("id").GetGuid()==newer);
        Assert.Equal("Pat Parent",open.GetProperty("fromName").GetString());
        Assert.False(string.IsNullOrWhiteSpace(open.GetProperty("contactEmail").GetString()));
        var detail=await staff.GetFromJsonAsync<JsonElement>("/api/admin/support/conversations/"+newer);
        Assert.Equal("Pat Parent",detail.GetProperty("thread").GetProperty("fromName").GetString());
        Assert.Equal(open.GetProperty("contactEmail").GetString(),detail.GetProperty("thread").GetProperty("contactEmail").GetString());
    }

    [Fact]
    public async Task An_admin_emails_row_grants_support_and_hint_review_without_config()
    {
        using var factory=new PipQuizApiFactory(db.ConnectionString,emailSettings:new Dictionary<string,string?>{["Support:Enabled"]="true"});
        using var staff=factory.CreateClientWithIp("10.87.0.1");
        var (email,_)=await AuthTestHelpers.RegisterVerified(factory,db.ConnectionString,staff,"10.87.0.2");
        var before=await staff.GetFromJsonAsync<JsonElement>("/api/auth/me");
        Assert.False(before.TryGetProperty("canReviewSupport",out var support) && support.GetBoolean());
        Assert.Equal(HttpStatusCode.Forbidden,(await staff.GetAsync("/api/admin/support/conversations?tab=active")).StatusCode);
        await using var connection=new NpgsqlConnection(db.ConnectionString);
        await connection.ExecuteAsync("INSERT INTO admin_emails(email) VALUES (lower(@email)) ON CONFLICT DO NOTHING",new {email});
        var after=await staff.GetFromJsonAsync<JsonElement>("/api/auth/me");
        Assert.True(after.GetProperty("canReviewHints").GetBoolean());
        Assert.True(after.GetProperty("canReviewSupport").GetBoolean());
        (await staff.GetAsync("/api/admin/support/conversations?tab=active")).EnsureSuccessStatusCode();
        (await staff.GetAsync("/api/admin/hint-feedback?days=7")).EnsureSuccessStatusCode();
    }
}
