using System.Security.Cryptography;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;
using Dapper;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Npgsql;
using PipQuiz.Api.Auth;
using PipQuiz.Api.Children;

namespace PipQuiz.Api.Reports;

internal sealed record Preferences(bool Enabled, bool Separate, string Zone, int Weekday, int Minute, Guid[] Children)
{
    // Npgsql describes uuid[] as Array. Let Dapper assign the typed property.
    private Preferences() : this(false, false, "UTC", 0, 480, []) { }
}
internal sealed record ReportChild(Guid Id, string Name);
internal sealed record Sample(Guid Id, string Kind, int Seconds, int Active);
internal sealed record Unlock(string Password);
internal sealed record Stop(Guid Token);

internal static class ReportEndpoints
{
    public static void AddReports(this WebApplicationBuilder builder)
    {
        // Timing pulses must never spend a child's play quota or a parent's sign-in quota.
        builder.Services.Configure<RateLimiterOptions>(options =>
        {
            foreach (var (policy, permits) in new[] { ("report-open", 10), ("report-samples", 120), ("report-test", 6) })
                options.AddPolicy(policy, context => RateLimitPartition.GetFixedWindowLimiter(
                    context.Connection.RemoteIpAddress?.ToString() ?? "local", _ => new FixedWindowRateLimiterOptions
                    {
                        PermitLimit = permits,
                        Window = TimeSpan.FromMinutes(1),
                        QueueLimit = 0
                    }));
        });
        builder.Services.AddSingleton<ReportReader>();
        builder.Services.AddSingleton<WeeklyMail>();
        builder.Services.AddHostedService<ReportWorker>();
    }

    public static void MapReports(this WebApplication app)
    {
        var root = app.MapGroup("/api/reports");
        root.MapPost("/unsubscribe", Unsubscribe);
        root.MapPost("/sessions/{id:guid}", Record).RequireAuthorization().RequireRateLimiting("report-samples");
        root.MapPost("/unlock", Open).RequireAuthorization().RequireVerifiedEmail()
            .RequireRateLimiting("report-open");
        var parent = root.MapGroup("").RequireAuthorization().RequireVerifiedEmail();
        parent.AddEndpointFilter(async (context, next) =>
        {
            var http = context.HttpContext;
            http.Response.Headers.CacheControl = "private, no-store";
            var token = http.Request.Headers["X-Report-Key"].ToString();
            var services = http.RequestServices;
            if (token.Length is 0 or > 1024) return Results.Forbid();
            var source = services.GetRequiredService<NpgsqlDataSource>();
            await using var db = await source.OpenConnectionAsync(http.RequestAborted);
            var account = await Parent(db, http.HouseholdId());
            if (account?.EmailVerifiedAt is null) return Results.Forbid();
            try
            {
                var protector = Key(services.GetRequiredService<IDataProtectionProvider>(), account);
                if (protector.Unprotect(token) != "parent") return Results.Forbid();
            }
            catch (CryptographicException) { return Results.Forbid(); }
            http.Items["reportDb"] = db;
            return await next(context);
        });
        parent.MapGet("/summary", Summary);
        parent.MapPut("/settings", Save);
        parent.MapPost("/preview", Preview);
        parent.MapPost("/test", QueueTest).RequireRateLimiting("report-test");
    }

    private static NpgsqlConnection Connection(HttpContext http) => (NpgsqlConnection)http.Items["reportDb"]!;
    private static ITimeLimitedDataProtector Key(IDataProtectionProvider provider, Household parent) =>
        provider.CreateProtector("weekly-reports", parent.Id.ToString(), SessionCookie.ComputeStamp(parent.PasswordHash)).ToTimeLimitedDataProtector();
    private static Task<Household?> Parent(NpgsqlConnection db, Guid id) =>
        db.QuerySingleOrDefaultAsync<Household>("SELECT * FROM households WHERE id=@id", new { id });

    private static async Task<IResult> Open(HttpContext http, Unlock input, NpgsqlDataSource source,
        IPasswordHasher<Household> hasher, IDataProtectionProvider provider)
    {
        await using var db = await source.OpenConnectionAsync(http.RequestAborted);
        var account = await Parent(db, http.HouseholdId());
        if (account?.EmailVerifiedAt is null || string.IsNullOrEmpty(input.Password) || input.Password.Length > 1024 ||
            hasher.VerifyHashedPassword(account, account.PasswordHash, input.Password) == PasswordVerificationResult.Failed)
            return Results.Forbid();
        http.Response.Headers.CacheControl = "private, no-store";
        return Results.Ok(new { key = Key(provider, account).Protect("parent", TimeSpan.FromMinutes(10)) });
    }

    private static async Task<IResult> Record(HttpContext http, Guid id, Sample input, NpgsqlDataSource source, TimeProvider clock)
    {
        if (input.Id == Guid.Empty || input.Seconds is < 0 or > 30 || input.Active < 0 || input.Active > input.Seconds ||
            input.Kind is not ("pulse" or "pause" or "return" or "exit" or "suggest" or "encourage") ||
            (input.Kind is "suggest" or "encourage" && input.Seconds != 0)) return Results.BadRequest();
        var child = await http.ActiveChildAsync(source, http.RequestAborted);
        if (child is null) return Results.NotFound();
        await using var db = await source.OpenConnectionAsync(http.RequestAborted);
        await using var tx = await db.BeginTransactionAsync(http.RequestAborted);
        var args = new
        {
            session = id,
            child = child.Id,
            sample = input.Id,
            input.Kind,
            input.Seconds,
            input.Active,
            now = clock.GetUtcNow().UtcDateTime
        };
        var valid = await db.ExecuteScalarAsync<Guid?>("""
            SELECT id FROM sessions WHERE id=@session AND child_id=@child AND expires_at>@now
                AND (status='active' OR (completed_at>@now - interval '30 seconds' AND @kind='exit')) FOR UPDATE
            """, args, tx);
        if (valid is null) return Results.NotFound();
        var written = await db.ExecuteAsync("""
            INSERT INTO report_samples(session_id,id,at,kind,seconds,active)
            SELECT @session,@sample,@now,@kind,@seconds,@active
            WHERE (@kind NOT IN ('suggest','encourage') OR EXISTS(
                SELECT 1 FROM pip_preferences WHERE child_id=@child AND enabled AND persist_history FOR SHARE))
            AND (SELECT count(*) FROM report_samples WHERE session_id=@session AND at>@now-interval '1 minute')<30
            AND (SELECT coalesce(sum(seconds),0) FROM report_samples WHERE session_id=@session)+@seconds
                <= (SELECT extract(epoch FROM @now-started_at)+1 FROM sessions WHERE id=@session)
            ON CONFLICT DO NOTHING
            """, args, tx);
        await tx.CommitAsync();
        return written > 0 ? Results.NoContent() : Results.Conflict();
    }

    internal static async Task<ReportChild[]> Children(NpgsqlConnection db, Guid household) =>
        (await db.QueryAsync<ReportChild>("SELECT id,display_name AS name FROM children WHERE household_id=@household ORDER BY created_at,id",
            new { household })).ToArray();

    internal static Task<Preferences?> Settings(NpgsqlConnection db, Guid household) =>
        db.QuerySingleOrDefaultAsync<Preferences>("""
            SELECT enabled,separate,zone,weekday,minute,
                ARRAY(SELECT child_id FROM report_children WHERE household_id=@household ORDER BY child_id) AS children
            FROM report_settings WHERE household_id=@household
            """, new { household });

    private static TimeZoneInfo? Zone(string? id) =>
        !string.IsNullOrEmpty(id) && id.Length <= 100 && (id == "UTC" || id.Contains('/')) &&
        TimeZoneInfo.TryFindSystemTimeZoneById(id, out var zone) ? zone : null;

    private static async Task<IResult> Summary(HttpContext http, ReportReader reader, TimeProvider clock,
        Guid? child, bool? selected, string? period, DateOnly? from, DateOnly? to, string? zone, CancellationToken ct)
    {
        var db = Connection(http);
        var household = http.HouseholdId();
        var children = await Children(db, household);
        var ids = children.Where(c => child is null || c.Id == child).Select(c => c.Id).ToArray();
        if (child.HasValue && ids.Length == 0) return Results.NotFound();
        var stored = await Settings(db, household);
        var settings = stored ?? new Preferences(false, false, Zone(zone)?.Id ?? "UTC", 0, 480,
            children.Select(c => c.Id).ToArray());
        if (selected == true) ids = ids.Intersect(settings.Children).ToArray();
        var tz = Zone(settings.Zone)!;
        var today = ReportReader.Day(clock.GetUtcNow().UtcDateTime, tz);
        if (period == "custom")
        {
            if (from is null || to is null || from > to || to > today || from.Value.Year < 2000) return Results.BadRequest();
        }
        else
        {
            if (period is not ("1" or "7" or "30" or "90" or "all" or null)) return Results.BadRequest();
            to = today;
            from = period == "all" ? null : today.AddDays(1 - int.Parse(period ?? "7"));
        }
        var report = ids.Length == 0 ? null : await reader.Read(db, household, ids, tz, from, to.Value, ct);
        return Results.Ok(new { children, settings, saved = stored is not null, report, today });
    }

    private static async Task<IResult> Save(HttpContext http, Preferences input, TimeProvider clock)
    {
        var db = Connection(http);
        var household = http.HouseholdId();
        var zone = Zone(input.Zone);
        if (zone is null || input.Minute is < 0 or >= 1440 || input.Weekday is < 0 or > 6 ||
            input.Children is null || (input.Enabled && input.Children.Length == 0) ||
            input.Children.Distinct().Count() != input.Children.Length) return Results.BadRequest();
        var now = clock.GetUtcNow().UtcDateTime;
        await using var tx = await db.BeginTransactionAsync();
        var args = new
        {
            household,
            input.Enabled,
            input.Separate,
            input.Zone,
            input.Minute,
            input.Weekday,
            input.Children,
            revision = Guid.NewGuid(),
            token = Guid.NewGuid(),
            now,
            next = input.Enabled ? WeeklyMail.Next(input, now) : (DateTime?)null
        };
        if ((await db.QueryAsync<Guid>("SELECT id FROM children WHERE household_id=@household AND id=ANY(@children) FOR SHARE",
            args, tx)).Count() != input.Children.Length) return Results.BadRequest();
        await db.ExecuteAsync("""
            INSERT INTO report_settings AS s(household_id,enabled,separate,zone,weekday,minute,revision,unsubscribe,next_at)
            VALUES(@household,@enabled,@separate,@zone,@weekday,@minute,@revision,@token,@next)
            ON CONFLICT(household_id) DO UPDATE SET enabled=@enabled,separate=@separate,zone=@zone,
                weekday=@weekday,minute=@minute,revision=@revision,next_at=@next,
                unsubscribe=CASE WHEN s.enabled AND @enabled THEN s.unsubscribe ELSE @token END;
            DELETE FROM report_children WHERE household_id=@household;
            INSERT INTO report_children SELECT @household,unnest(@children);
            UPDATE report_mail SET state='canceled',updated=@now WHERE household_id=@household AND state='pending';
            """, args, tx);
        await tx.CommitAsync();
        return Results.NoContent();
    }

    private static async Task<IResult> Preview(HttpContext http, WeeklyMail mail, CancellationToken ct) =>
        Results.Ok(await mail.Preview(Connection(http), http.HouseholdId(), ct));

    private static async Task<IResult> QueueTest(HttpContext http, WeeklyMail mail)
    {
        var count = await mail.Queue(Connection(http), http.HouseholdId(), true);
        return count == 0 ? Results.BadRequest() : Results.Accepted(value: new { count });
    }

    private static async Task<IResult> Unsubscribe(Stop input, NpgsqlDataSource source, TimeProvider clock)
    {
        await using var db = await source.OpenConnectionAsync();
        await db.ExecuteAsync("""
            WITH stopped AS (UPDATE report_settings SET enabled=false,next_at=NULL,revision=@revision
                WHERE unsubscribe=@token AND enabled RETURNING household_id)
            UPDATE report_mail SET state='canceled',updated=@now WHERE household_id IN (SELECT household_id FROM stopped)
                AND state='pending'
            """, new { input.Token, revision = Guid.NewGuid(), now = clock.GetUtcNow().UtcDateTime });
        return Results.NoContent();
    }
}
