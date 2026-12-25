using Dapper;
using Npgsql;
using System.Security.Cryptography;
using System.Text;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using PipQuiz.Api.Tests.Auth;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Support;

[Collection(PipQuizDbCollection.Name)]
public sealed class SupportTests(PipQuizDbFixture db)
{
    [Fact]
    public async Task Pirate_math_keeps_its_reference_history_and_unread_final_answer()
    {
        using var factory=new PipQuizApiFactory(db.ConnectionString,emailSettings:new Dictionary<string,string?>{["Support:Enabled"]="true"});
        using var parent=factory.CreateClientWithIp("10.84.0.1");
        using var staff=factory.CreateClientWithIp("10.84.0.2");
        await AuthTestHelpers.RegisterVerified(factory,db.ConnectionString,parent,"10.84.0.3");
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
        await Send(staff,admin,"finish",3,"Fixed");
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
}
