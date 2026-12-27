using System.Security.Cryptography;
using System.Text;
using Dapper;
using Microsoft.Extensions.Options;
using Npgsql;
using PipQuiz.Api.Contact;
using PipQuiz.Api.Email;

namespace PipQuiz.Api.Support;

internal sealed class SupportWorker(NpgsqlDataSource db,IEmailSender sender,IOptions<EmailOptions> options,
    IConfiguration config,ILogger<SupportWorker> log) : BackgroundService
{
    private sealed record Job(Guid Id,Guid Thread,bool StaffRecipient,int Attempts,bool CopyOriginal,long? MessageSeq);
    private sealed record Contact(string? Email, Guid? Owner, long Reference, string Subject);
    private sealed record HistoryEntry(bool Staff, string Kind, string Body, DateTime At);
    protected override async Task ExecuteAsync(CancellationToken stop)
    {
        using var timer=new PeriodicTimer(TimeSpan.FromSeconds(5));
        while(await timer.WaitForNextTickAsync(stop))
        {
            try
            {
                await using var c=await db.OpenConnectionAsync(stop);
                await c.ExecuteAsync("UPDATE support_mail SET state='unknown' WHERE state='sending' AND due<now()-interval '10 minutes'");
                for(var i=0;i<25 && !stop.IsCancellationRequested;i++)
                    if(!await Deliver(c,stop)) break;
            }
            catch(Exception) when(!stop.IsCancellationRequested){log.LogWarning("Support mail pass failed; check queue diagnostics.");}
        }
    }

    internal async Task<bool> Deliver(NpgsqlConnection c,CancellationToken stop)
    {
        var token=Convert.ToHexString(RandomNumberGenerator.GetBytes(24)).ToLowerInvariant();
        var job=await c.QuerySingleOrDefaultAsync<Job>("""
            UPDATE support_mail SET state='sending',due=now(),attempts=attempts+1,route_hash=@hash
            WHERE id=(SELECT id FROM support_mail WHERE state='pending' AND due<=now() ORDER BY due LIMIT 1 FOR UPDATE SKIP LOCKED)
            RETURNING id,thread,staff_recipient,attempts,copy_original,message_seq
            """,new {hash=SupportInbound.Digest(token)});
        if(job==null) return false;
        await c.ExecuteAsync("INSERT INTO support_mail_routes(route_hash,thread,staff_sender) VALUES(@hash,@thread,@staff)",
            new {hash=SupportInbound.Digest(token),thread=job.Thread,staff=job.StaffRecipient});
        var state="sent";
        var contact=await c.QuerySingleOrDefaultAsync<Contact>("""
            SELECT coalesce(t.contact_email, CASE WHEN h.email_verified_at IS NOT NULL THEN h.email END) AS email,
                t.owner,t.reference,t.subject FROM support_threads t LEFT JOIN households h ON h.id=t.owner
                WHERE t.id=@Thread
            """,job);
        if(contact?.Email==null || sender is LogEmailSender) state="failed";
        else
        {
            var path=job.StaffRecipient?"/admin/support?thread=":"/account/support/";
            var url=options.Value.PublicBaseUrl.TrimEnd('/')+path+job.Thread;
            var domain=config["Support:InboundDomain"];
            var reply=!string.IsNullOrWhiteSpace(domain)?token+"@"+domain:null;
            var history=await c.QueryAsync<HistoryEntry>("""
                SELECT staff,kind,body,at FROM support_history
                WHERE thread=@Thread AND kind IN ('message','event')
                    AND seq<=coalesce(@MessageSeq,(SELECT max(seq) FROM support_history WHERE thread=@Thread))
                ORDER BY seq
                """,job);
            var intro=job.CopyOriginal ? "Copy of your message" :
                job.StaffRecipient ? "A customer has sent a support message." : "PipQuiz Support has replied to your message.";
            var text=new StringBuilder(intro).Append("\n\nSubject: ").Append(contact.Subject)
                .Append("\n\nConversation history\n");
            foreach(var entry in history)
            {
                var author=entry.Staff ? "PipQuiz Support" : job.StaffRecipient ? "Customer" : "You";
                text.Append("\n--- ").Append(author).Append(" · ")
                    .Append(entry.At.ToUniversalTime().ToString("yyyy-MM-dd HH:mm 'UTC'"))
                    .Append(entry.Kind=="event" ? " · Update" : "").Append(" ---\n")
                    .Append(entry.Body).Append('\n');
            }
            if(job.StaffRecipient || contact.Owner is not null)
                text.Append("\nView the conversation: ").Append(url).Append('\n');
            text.Append("\nReply to this email to continue the conversation.\n");
            var textBody=text.ToString();
            try
            {
                await sender.SendAsync(new EmailMessage(job.StaffRecipient?ContactEndpoints.Inbox:contact.Email,
                    $"PipQuiz Support · PQ-{contact.Reference}",textBody,"<p>"+System.Net.WebUtility.HtmlEncode(textBody).Replace("\n","<br>")+"</p>",reply),stop);
            }
            catch(HttpRequestException e) when(e.StatusCode!=null || e.HttpRequestError==HttpRequestError.NameResolutionError)
            {state=job.Attempts<4?"pending":"failed";}
            catch(MailKit.Net.Smtp.SmtpCommandException){state=job.Attempts<4?"pending":"failed";}
            catch(System.Net.Sockets.SocketException e) when(e.SocketErrorCode==System.Net.Sockets.SocketError.ConnectionRefused){state=job.Attempts<4?"pending":"failed";}
            catch(Exception) when(!stop.IsCancellationRequested){state="unknown";}
        }
        await c.ExecuteAsync("UPDATE support_mail SET state=@state,due=now()+@delay WHERE id=@id",new {job.Id,state,delay=TimeSpan.FromMinutes(Math.Pow(3,job.Attempts-1))});
        return true;
    }
}
