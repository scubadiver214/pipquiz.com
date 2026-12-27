using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Dapper;
using Npgsql;
using PipQuiz.Api.Auth;

namespace PipQuiz.Api.Support;

internal static class SupportEndpoints
{
    internal static bool Allowed(IConfiguration cfg, string email) =>
        (cfg["Support:StaffEmails"] ?? "").Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries)
            .Contains(email, StringComparer.OrdinalIgnoreCase);

    internal sealed record Command(Guid Key, long Version, string Action, string? Body=null, string? Subject=null,
        string? Type=null, string? Topic=null, Guid? Assignee=null, Guid? Review=null, Guid? Delivery=null);
    private sealed record Receipt(Guid Thread, long Version, string Payload);
    private sealed record State(Guid? Owner, long Version, string Status);
    internal static readonly string[] Types = ["question","ticket","bug","feature","other"];

    internal static void Map(WebApplication app)
    {
        if (!app.Configuration.GetValue<bool>("Support:Enabled")) return;
        foreach (var staff in new[]{false,true})
        {
            var group = app.MapGroup(staff ? "/api/admin/support" : "/api/support").RequireParent().RequireVerifiedEmail();
            group.AddEndpointFilter(async (ctx,next) => {
                var http = ctx.HttpContext;
                http.Response.Headers.CacheControl = "private, no-store";
                if (staff && !Allowed(app.Configuration,http.AuthenticatedHousehold()!.Email)) return Results.Forbid();
                http.Items["supportStaff"] = staff;
                return await next(ctx);
            });
            group.MapGet("/conversations", List);
            group.MapGet("/unread-count", Counts);
            group.MapGet("/conversations/{id:guid}", Detail);
            group.MapPost("/conversations/{id:guid}/read", Read);
            group.MapPost("/conversations/{id:guid}", (Guid id, Command input,HttpContext h,NpgsqlDataSource db) => Change(id,input,h,db))
                .RequireRateLimiting(AuthEndpoints.AuthRateLimitPolicy);
            if (!staff) group.MapPost("/conversations", (Command input,HttpContext h,NpgsqlDataSource db) => Change(null,input,h,db))
                .RequireRateLimiting(AuthEndpoints.AuthRateLimitPolicy);
        }
        SupportInbound.Map(app);
    }

    private const string Access = "(t.owner=@actor OR @staff)";
    private const string Unread = """
        EXISTS(SELECT FROM support_history m WHERE m.thread=t.id AND m.kind='message' AND m.staff<>@staff
            AND m.seq>coalesce((SELECT seq FROM support_reads WHERE thread=t.id AND reader=@actor AND staff_view=@staff),0))
        """;
    private static bool Staff(HttpContext h) => Equals(h.Items["supportStaff"],true);
    private static async Task<IResult> Counts(HttpContext h,NpgsqlDataSource db)
    {
        await using var c=await db.OpenConnectionAsync();
        return Results.Ok(await c.QuerySingleAsync($"""
            SELECT count(*) AS total,count(*) FILTER(WHERE resolved IS NULL AND {Unread}) AS active,
                count(*) FILTER(WHERE resolved IS NOT NULL AND {Unread}) AS archive
            FROM support_threads t WHERE {Access}
            """,new {actor=h.HouseholdId(),staff=Staff(h)}));
    }
    private static async Task<IResult> List(HttpContext h,NpgsqlDataSource db,string? tab,string? q,string? type,
        bool? unread,DateOnly? from,DateOnly? to,DateTimeOffset? before,Guid? last)
    {
        if(tab is not (null or "archive" or "active") || q?.Length>160 || before.HasValue!=last.HasValue) return Results.BadRequest();
        var archive=tab=="archive";
        var sort=archive?"t.resolved":"t.activity";
        await using var c=await db.OpenConnectionAsync();
        var rows=await c.QueryAsync($"""
            SELECT t.id,t.reference,t.subject,t.type,t.topic,t.status,t.activity,t.resolved,{sort} AS cursor,{Unread} AS unread,
                (SELECT left(body,120) FROM support_history WHERE thread=t.id AND kind='message' ORDER BY seq DESC LIMIT 1) AS preview
            FROM support_threads t WHERE {Access} AND (t.resolved IS NOT NULL)=@archive
            AND (@type='' OR t.type=@type) AND (@q='' OR strpos(lower(t.subject),lower(@q))>0 OR 'PQ-'||t.reference=upper(@q))
            AND (NOT @unread OR {Unread}) AND (@from::date IS NULL OR {sort}>=@from::date)
            AND (@to::date IS NULL OR {sort}<@to::date+1)
            AND (@before::timestamptz IS NULL OR ({sort},t.id)<(@before,@last::uuid))
            ORDER BY {sort} DESC,t.id DESC LIMIT 50
            """,new {actor=h.HouseholdId(),staff=Staff(h),archive,q=q??"",type=type??"",unread=unread??false,from,to,before,last});
        return Results.Ok(rows);
    }
    private static async Task<IResult> Detail(Guid id,HttpContext h,NpgsqlDataSource db,long? after)
    {
        await using var c=await db.OpenConnectionAsync();
        var args=new {id,actor=h.HouseholdId(),staff=Staff(h),after=after??0};
        var thread=await c.QuerySingleOrDefaultAsync($"""
            SELECT t.id,t.reference,t.subject,t.topic,t.type,t.status,t.version,t.resolved,t.assignee,
                CASE WHEN @staff THEN t.contact_email END AS "contactEmail",
                coalesce((SELECT seq FROM support_reads WHERE thread=t.id AND reader=@actor AND staff_view=@staff),0) AS seen
            FROM support_threads t WHERE t.id=@id AND {Access}
            """,args);
        if(thread is null) return Results.NotFound();
        var history=await c.QueryAsync("""
            SELECT history.seq,history.staff,history.kind,history.body,history.at,
                CASE WHEN history.staff THEN 'PipQuiz Support' ELSE coalesce(h.display_name,'Parent') END AS name
            FROM support_history history LEFT JOIN households h ON h.id=history.actor
            WHERE history.thread=@id AND history.seq>@after ORDER BY history.seq LIMIT 100
            """,args);
        if(!args.staff) return Results.Ok(new {thread,history});
        return Results.Ok(new {thread,history,
            notes=await c.QueryAsync("SELECT body,at,author FROM support_notes WHERE thread=@id ORDER BY id",args),
            mail=await c.QueryAsync("SELECT id,state,attempts,due FROM support_mail WHERE thread=@id ORDER BY due DESC LIMIT 50",args),
            review=await c.QueryAsync("SELECT id,sender,body,staff_sender AS \"staffSender\" FROM support_review WHERE thread=@id AND NOT reviewed",args)});
    }
    internal sealed record Position(long Seq);
    private static async Task<IResult> Read(Guid id,Position input,HttpContext h,NpgsqlDataSource db)
    {
        await using var c=await db.OpenConnectionAsync();
        var n=await c.ExecuteAsync($"""
            INSERT INTO support_reads(thread,reader,seq,staff_view) SELECT t.id,@actor,m.seq,@staff FROM support_threads t JOIN support_history m ON m.thread=t.id
            WHERE t.id=@id AND {Access} AND m.seq=@seq ON CONFLICT(thread,reader,staff_view) DO UPDATE SET seq=greatest(support_reads.seq,excluded.seq)
            """,new {id,actor=h.HouseholdId(),staff=Staff(h),input.Seq});
        return n==0?Results.NotFound():Results.NoContent();
    }

    private static async Task<IResult> Change(Guid? target,Command input,HttpContext h,NpgsqlDataSource db)
    {
        var actor=h.HouseholdId();
        var staff=Staff(h);
        var id=target??Guid.NewGuid();
        var action=input.Action;
        var body=input.Body?.Trim()??"";
        if(input.Key==Guid.Empty || (target is null)!=(action=="create") ||
            action is not ("create" or "reply" or "resolve" or "reopen" or "finish" or "investigate" or "classify" or "assign" or "note" or "approve" or "dismiss" or "retry"))
            return Results.BadRequest();
        if(!staff && action is not ("create" or "reply" or "resolve")) return Results.Forbid();
        if(action is "create" or "classify" && !Types.Contains(input.Type)) return Results.BadRequest();
        if(action=="create" && (input.Subject?.Trim().Length is null or 0 or >160 || input.Topic?.Trim().Length is null or 0 or >80)) return Results.BadRequest();
        if(action is "create" or "reply" or "finish" or "note" && body.Length is 0 or >2000) return Results.BadRequest();
        var payload=Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(JsonSerializer.Serialize(new {target,input,staff}))));
        await using var c=await db.OpenConnectionAsync();
        await using var tx=await c.BeginTransactionAsync();
        await c.ExecuteAsync("SELECT pg_advisory_xact_lock(hashtextextended(@key,0))",new {key=input.Key.ToString()},tx);
        var receipt=await c.QuerySingleOrDefaultAsync<Receipt>("SELECT thread,version,payload FROM support_commands WHERE actor=@actor AND key=@key",new {actor,input.Key},tx);
        if(receipt!=null) return receipt.Payload==payload?Results.Ok(new {id=receipt.Thread,receipt.Version}):Results.Conflict();
        if(target is null)
            await c.ExecuteAsync("""
                INSERT INTO support_threads(id,owner,subject,type,topic,status,version)
                VALUES(@id,@actor,@subject,@type,@topic,'awaiting_support',0)
                """,new {id,actor,subject=input.Subject!.Trim(),input.Type,topic=input.Topic!.Trim()},tx);
        var state=await c.QuerySingleOrDefaultAsync<State>($"SELECT owner,version,status FROM support_threads t WHERE id=@id AND {Access} FOR UPDATE",new {id,actor,staff},tx);
        if(state==null) return Results.NotFound();
        if(state.Version!=input.Version) return Results.Conflict(new {state.Version});
        long version=state.Version;
        var status=state.Status;
        Guid? author=actor;
        Guid? mailJob=null;
        async Task Append(string kind,string value)
        {
            version++;
            await c.ExecuteAsync("INSERT INTO support_history(thread,seq,actor,staff,kind,body) VALUES(@id,@version,@author,@staff,@kind,@value)",new {id,version,author,staff,kind,value},tx);
        }
        if(action is "approve" or "dismiss")
        {
            var candidate=await c.QuerySingleOrDefaultAsync<InboundCandidate>("UPDATE support_review SET reviewed=true WHERE id=@review AND thread=@id AND NOT reviewed RETURNING body,staff_sender",new {id,input.Review},tx);
            if(candidate==null) return Results.Conflict();
            if(action=="approve") { body=candidate.Body; staff=candidate.StaffSender; if (!staff) author=null; }
        }
        if(action is "reply" or "finish" or "approve" or "create")
        {
            if(status=="resolved") await Append("event","Reopened");
            await Append("message",body);
            status=staff?"awaiting_parent":"awaiting_support";
            mailJob=Guid.NewGuid();
        }
        if(action is "resolve" or "finish" && status!="resolved"){status="resolved";await Append("event","Resolved");}
        if(mailJob is Guid job)
            await c.ExecuteAsync("INSERT INTO support_mail(id,thread,staff_recipient,message_seq) VALUES(@job,@id,@recipient,@version)",new {job,id,recipient=!staff,version},tx);
        if(action=="reopen" && status=="resolved"){status="awaiting_support";await Append("event","Reopened");}
        if(action=="investigate"){
            if(status=="resolved") return Results.Conflict();
            status="in_progress";await Append("event","Investigation started");
        }
        if(action=="classify"){
            await c.ExecuteAsync("UPDATE support_threads SET type=@type WHERE id=@id",new {id,input.Type},tx);
            await Append("event","Reclassified as "+input.Type);
        }
        if(action=="assign"){
            if(input.Assignee!=null && input.Assignee!=actor) return Results.BadRequest();
            await c.ExecuteAsync("UPDATE support_threads SET assignee=@assignee WHERE id=@id",new {id,input.Assignee},tx);
        }
        if(action=="retry"){
            var changed=await c.ExecuteAsync("UPDATE support_mail SET state='pending',due=now() WHERE id=@delivery AND thread=@id AND state IN ('failed','unknown')",new {id,input.Delivery},tx);
            if(changed!=1) return Results.Conflict();
            await c.ExecuteAsync("INSERT INTO support_notes(thread,author,body) VALUES(@id,@actor,'Staff requested notification redelivery.')",new {id,actor},tx);
        }
        if(action=="note") await c.ExecuteAsync("INSERT INTO support_notes(thread,author,body) VALUES(@id,@actor,@body)",new {id,actor,body},tx);
        if(version!=state.Version) await c.ExecuteAsync("""
            UPDATE support_threads SET status=@status,version=@version,activity=now(),
            resolved=CASE WHEN @status='resolved' THEN coalesce(resolved,now()) END WHERE id=@id
            """,new {id,status,version},tx);
        await c.ExecuteAsync("INSERT INTO support_commands VALUES(@actor,@key,@payload,@id,@version)",new {actor,input.Key,payload,id,version},tx);
        await tx.CommitAsync();
        return Results.Ok(new {id,version});
    }
    private sealed record InboundCandidate(string Body, bool StaffSender);
}
