using System.Security.Cryptography;
using System.Text;
using Dapper;
using Npgsql;
using System.Text.Json;
using System.Text.RegularExpressions;
using PipQuiz.Api.Contact;

namespace PipQuiz.Api.Support;

internal static class SupportInbound
{
    internal static string Digest(string value) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value)));
    internal static void Map(WebApplication app) =>
        app.MapPost("/api/support/inbound", Receive).WithMetadata(new Microsoft.AspNetCore.Mvc.RequestSizeLimitAttribute(131072));

    private static async Task<IResult> Receive(HttpContext http,IConfiguration config,NpgsqlDataSource db)
    {
        var secret=config["Support:WebhookSigningKey"];
        if(string.IsNullOrEmpty(secret) || !http.Request.HasFormContentType) return Results.NotFound();
        var f=await http.Request.ReadFormAsync(http.RequestAborted);
        string Field(string name) => f[name].ToString().Trim();
        var time=Field("timestamp"); var nonce=Field("token");
        if(!long.TryParse(time,out var timestamp) || timestamp<DateTimeOffset.UtcNow.ToUnixTimeSeconds()-300 ||
            timestamp>DateTimeOffset.UtcNow.ToUnixTimeSeconds()+60 || nonce.Length is 0 or >128) return Results.Unauthorized();
        var signature=HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret),Encoding.UTF8.GetBytes(time+nonce));
        if(!CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(Convert.ToHexString(signature)),Encoding.ASCII.GetBytes(Field("signature").ToUpperInvariant())))
            return Results.Unauthorized();
        var recipient=Field("recipient").Split('@');
        if(recipient.Length!=2) return Results.Ok();
        var direct=string.Equals(Field("recipient"),ContactEndpoints.Inbox,StringComparison.OrdinalIgnoreCase);
        if(!direct && !string.Equals(recipient[1],config["Support:InboundDomain"],StringComparison.OrdinalIgnoreCase)) return Results.Ok();
        var sender=Field("sender");
        var body=Field("stripped-text");
        var message=Field("Message-Id");
        var auto=Field("Auto-Submitted");
        if (!string.IsNullOrEmpty(Field("message-headers")))
        {
            try
            {
                using var headers=JsonDocument.Parse(Field("message-headers"));
                foreach(var header in headers.RootElement.EnumerateArray())
                {
                    if(header.GetArrayLength()!=2) continue;
                    var name=header[0].GetString();
                    if(string.Equals(name,"Message-Id",StringComparison.OrdinalIgnoreCase)) message=header[1].GetString()?.Trim() ?? "";
                    if(string.Equals(name,"Auto-Submitted",StringComparison.OrdinalIgnoreCase)) auto=header[1].GetString()?.Trim() ?? "";
                }
            }
            catch (JsonException) { return Results.Ok(); }
            catch (InvalidOperationException) { return Results.Ok(); }
        }
        if(message.Length is 0 or >512 || body.Length is 0 or >2000 || f.Files.Count!=0 ||
            !string.Equals(auto,"",StringComparison.OrdinalIgnoreCase) && !string.Equals(auto,"no",StringComparison.OrdinalIgnoreCase)) return Results.Ok();
        await using var c=await db.OpenConnectionAsync();
        if (direct)
        {
            var match=Regex.Match(Field("subject"),@"\bPQ-(\d+)\b",RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
            if(!match.Success || !long.TryParse(match.Groups[1].Value,out var reference)) return Results.Ok();
            await c.ExecuteAsync("""
                INSERT INTO support_review(id,thread,message_id,sender,body,staff_sender)
                SELECT @key,t.id,@message,@sender,@body,false FROM support_threads t
                LEFT JOIN households h ON h.id=t.owner WHERE t.reference=@reference
                AND lower(@sender)=lower(coalesce(t.contact_email,h.email)) ON CONFLICT DO NOTHING
                """,new {key=new Guid(SHA256.HashData(Encoding.UTF8.GetBytes(nonce)).AsSpan(0,16)),message,sender,body,reference});
            return Results.Ok();
        }
        await c.ExecuteAsync("""
            INSERT INTO support_review(id,thread,message_id,sender,body,staff_sender)
            SELECT @key,r.thread,@message,@sender,@body,r.staff_sender
            FROM support_mail_routes r JOIN support_threads t ON t.id=r.thread
            LEFT JOIN households h ON h.id=t.owner
            WHERE r.route_hash=@hash AND ((r.staff_sender AND @staff_allowed) OR
                (NOT r.staff_sender AND lower(@sender)=lower(coalesce(t.contact_email,h.email))))
            ON CONFLICT DO NOTHING
            """,new {key=new Guid(SHA256.HashData(Encoding.UTF8.GetBytes(nonce)).AsSpan(0,16)),message,sender,body,hash=Digest(recipient[0]),staff_allowed=await SupportEndpoints.AllowedAsync(db,config,sender)});
        return Results.Ok();
    }
}
