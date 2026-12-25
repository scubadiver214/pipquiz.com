using System.Security.Cryptography;
using System.Text;
using Dapper;
using Npgsql;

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
        if(recipient.Length!=2 || !string.Equals(recipient[1],config["Support:InboundDomain"],StringComparison.OrdinalIgnoreCase)) return Results.NoContent();
        var sender=Field("sender");
        var body=Field("stripped-text");
        var message=Field("Message-Id");
        if(message.Length is 0 or >512 || body.Length is 0 or >2000 || f.Files.Count!=0 ||
            !SupportEndpoints.Allowed(config,sender) || Field("Auto-Submitted") is not ("" or "no")) return Results.NoContent();
        await using var c=await db.OpenConnectionAsync();
        await c.ExecuteAsync("""
            INSERT INTO support_review(id,thread,message_id,sender,body)
            SELECT @key,thread,@message,@sender,@body FROM support_mail_routes WHERE route_hash=@hash
            ON CONFLICT DO NOTHING
            """,new {key=new Guid(SHA256.HashData(Encoding.UTF8.GetBytes(nonce)).AsSpan(0,16)),message,sender,body,hash=Digest(recipient[0])});
        return Results.NoContent();
    }
}
