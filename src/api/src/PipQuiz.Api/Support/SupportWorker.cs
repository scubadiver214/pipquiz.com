using System.Security.Cryptography;
using Dapper;
using Microsoft.Extensions.Options;
using Npgsql;
using PipQuiz.Api.Contact;
using PipQuiz.Api.Email;

namespace PipQuiz.Api.Support;

internal sealed class SupportWorker(NpgsqlDataSource db,IEmailSender sender,IOptions<EmailOptions> options,
    IConfiguration config,ILogger<SupportWorker> log) : BackgroundService
{
    private sealed record Job(Guid Id,Guid Thread,bool StaffRecipient,int Attempts);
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

    private async Task<bool> Deliver(NpgsqlConnection c,CancellationToken stop)
    {
        var token=Convert.ToHexString(RandomNumberGenerator.GetBytes(24)).ToLowerInvariant();
        var job=await c.QuerySingleOrDefaultAsync<Job>("""
            UPDATE support_mail SET state='sending',due=now(),attempts=attempts+1,route_hash=@hash
            WHERE id=(SELECT id FROM support_mail WHERE state='pending' AND due<=now() ORDER BY due LIMIT 1 FOR UPDATE SKIP LOCKED)
            RETURNING id,thread,staff_recipient,attempts
            """,new {hash=SupportInbound.Digest(token)});
        if(job==null) return false;
        if (job.StaffRecipient)
            await c.ExecuteAsync("INSERT INTO support_mail_routes(route_hash,thread) VALUES(@hash,@thread)",
                new {hash=SupportInbound.Digest(token),thread=job.Thread});
        var state="sent";
        var email=await c.QuerySingleOrDefaultAsync<string>("SELECT email FROM households h JOIN support_threads t ON t.owner=h.id WHERE t.id=@thread AND email_verified_at IS NOT NULL",job);
        if(email==null || sender is LogEmailSender) state="failed";
        else
        {
            var path=job.StaffRecipient?"/admin/support?thread=":"/account/support/";
            var url=options.Value.PublicBaseUrl.TrimEnd('/')+path+job.Thread;
            var domain=config["Support:InboundDomain"];
            var reply=job.StaffRecipient && !string.IsNullOrWhiteSpace(domain)?token+"@"+domain:null;
            try
            {
                await sender.SendAsync(new EmailMessage(job.StaffRecipient?ContactEndpoints.Inbox:email,
                    "PipQuiz Support update","Open the conversation: "+url,"<p>Open the conversation: "+System.Net.WebUtility.HtmlEncode(url)+"</p>",reply),stop);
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
