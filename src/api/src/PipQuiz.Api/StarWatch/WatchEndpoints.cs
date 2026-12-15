using System.Security.Cryptography;
using System.Text.Json;
using Dapper;
using Npgsql;
using PipQuiz.Api.Auth;
using PipQuiz.Api.Avatar;
using PipQuiz.Api.Children;

namespace PipQuiz.Api.StarWatch;

internal static class WatchEndpoints
{
    internal sealed record Permission(bool Allow, bool PilotConfirmed, string? Zone, string? Device);
    internal sealed record Start(Guid Id, string Input, bool[] Practice);
    internal sealed record Finish(bool[]? Presses, string? Reason);

    private sealed class Settings
    {
        public string Zone { get; init; } = "UTC";
        public string Device { get; init; } = "";
        public string Band { get; init; } = "";
        public DateTime? AuthorizedAt { get; init; }
    }

    private sealed class Run
    {
        public Guid Id { get; init; }
        public DateTime IssuedAt { get; init; }
        public required string Day { get; init; }
        public required string Device { get; init; }
        public required string Input { get; init; }
        public required string Band { get; init; }
        public required string Form { get; init; }
        public required string Protocol { get; init; }
        public required string Scoring { get; init; }
        public string? Reason { get; init; }
        public int[]? Counts { get; init; }
        public required byte[] PracticeHash { get; init; }
        public byte[]? Receipt { get; init; }
        public DateOnly Date => DateOnly.ParseExact(Day, "yyyy-MM-dd");
        public bool SameSeries(Run other) => (Protocol, Scoring, Band, Device, Input) ==
            (other.Protocol, other.Scoring, other.Band, other.Device, other.Input);
    }

    private sealed record Scope(NpgsqlConnection Db, Child Player, DateTime Now, Settings? Settings, Run[] Runs)
    {
        public bool Eligible => Player.AgeBand == AgeBands.Sprout;
        public bool Allowed => Eligible && Settings?.AuthorizedAt != null && Settings.Band == Player.AgeBand;
        public DateOnly Today => DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(Now,
            TimeZoneInfo.FindSystemTimeZoneById(Settings?.Zone ?? "UTC")));

        public DateOnly Due()
        {
            if (Runs.Length == 0) return Today;
            var last = Runs[^1];
            var next = last.Date.AddDays(1);
            var valid = Runs.Reverse().TakeWhile(last.SameSeries).Where(r => r.Counts != null).ToArray();
            if (valid.Length == 0) return next;
            var earlyEnd = valid[^1].Date.AddDays(13);
            var early = valid.Length < 3 && Today <= earlyEnd && next <= earlyEnd && valid[0].Date.AddDays(2) <= earlyEnd;
            var due = valid[0].Date.AddDays(early ? 2 : 7);
            return next > due ? next : due;
        }
    }

    private static bool Enabled(HttpContext http) =>
        http.RequestServices.GetRequiredService<IConfiguration>()["PIPQUIZ_FOCUS_PILOT"] == "1";
    private static Scope Current(HttpContext http) => (Scope)http.Items[typeof(Scope)]!;

    public static async Task MapAsync(WebApplication app)
    {
        if (!app.Environment.IsDevelopment() || app.Configuration["PIPQUIZ_FOCUS_PILOT"] is not ("1" or "read")) return;
        if (app.Configuration["PIPQUIZ_FOCUS_PILOT"] == "read")
        {
            // A later restart with collection enabled must not revive outstanding grants.
            await using var db = await app.Services.GetRequiredService<NpgsqlDataSource>().OpenConnectionAsync();
            await db.ExecuteAsync("UPDATE watch_runs SET reason='interrupted' WHERE counts IS NULL AND reason IS NULL");
        }
        app.UseWhen(context => context.Request.Path.StartsWithSegments("/api/star-watch"), branch =>
            branch.Use(async (context, next) =>
            {
                const int limit = 4096;
                if (context.Request.ContentLength > limit)
                {
                    context.Response.StatusCode = StatusCodes.Status413PayloadTooLarge;
                    return;
                }
                var body = context.Features.Get<Microsoft.AspNetCore.Http.Features.IHttpMaxRequestBodySizeFeature>();
                if (body is { IsReadOnly: false }) body.MaxRequestBodySize = limit;
                await next();
            }));
        var root = app.MapGroup("/api/star-watch/{child:guid}").RequireAuthorization().RequireVerifiedEmail();
        // Serialize permission changes and competing starts on the owned child row.
        root.AddEndpointFilter(async (context, next) =>
        {
            var http = context.HttpContext;
            http.Response.Headers.CacheControl = "private, no-store";
            var child = Guid.Parse((string)http.Request.RouteValues["child"]!);
            if (http.IsChild() && http.User.FindFirst(SessionCookie.ChildClaim)?.Value != child.ToString())
                return Results.NotFound();
            var source = http.RequestServices.GetRequiredService<NpgsqlDataSource>();
            await using var db = await source.OpenConnectionAsync(http.RequestAborted);
            await using var tx = await db.BeginTransactionAsync(http.RequestAborted);
            var args = new { child, household = http.HouseholdId() };
            var player = await db.QuerySingleOrDefaultAsync<Child>("""
                SELECT id,display_name,age_band,sound_on,avatar FROM children
                WHERE id=@child AND household_id=@household FOR UPDATE
                """, args, tx);
            if (player == null) return Results.NotFound();
            var settings = await db.QuerySingleOrDefaultAsync<Settings>(
                "SELECT * FROM watch_settings WHERE child_id=@child", args, tx);
            var rows = await db.QueryAsync<Run>("""
                SELECT id, issued_at, to_char(day,'YYYY-MM-DD') AS day, device, input, band,
                    form, protocol, scoring, reason, counts, receipt, practice_hash
                FROM watch_runs WHERE child_id=@child ORDER BY day
                """, args, tx);
            var now = http.RequestServices.GetRequiredService<TimeProvider>().GetUtcNow().UtcDateTime;
            http.Items[typeof(Scope)] = new Scope(db, player, now, settings, rows.ToArray());
            var response = await next(context);
            await tx.CommitAsync(http.RequestAborted);
            return response;
        });
        root.MapGet("/", Report).RequireParent();
        root.MapPut("/", Configure).RequireParent();
        root.MapDelete("/", (Delegate)Delete).RequireParent();
        root.MapGet("/player", (Delegate)Player);
        root.MapPost("/start", Issue);
        root.MapPut("/runs/{id:guid}", Complete);
    }

    private static Appearance? Avatar(Child child) => child.Avatar == null ? null :
        JsonSerializer.Deserialize<Appearance>(child.Avatar, JsonSerializerOptions.Web);

    private static IResult Report(HttpContext http)
    {
        var s = Current(http);
        return Results.Ok(new {
            avatar = Avatar(s.Player), today = s.Today, due = s.Due(), allowed = s.Allowed, off = s.Settings is { AuthorizedAt: null },
            device = s.Settings?.Device, zone = s.Settings?.Zone, collecting = s.Eligible && Enabled(http),
            runs = s.Runs.Select(r => {
                var data = new Dictionary<string, object> {
                    ["id"] = r.Id, ["child"] = s.Player.Id, ["day"] = r.Day, ["form"] = r.Form,
                    ["setup"] = new { task = r.Protocol, r.Scoring, band = r.Band == AgeBands.Sprout ? "7–8 · sprout" : "6–8 · " + r.Band, r.Input, r.Device,
                        language = "English", presentation = "Standard", s.Settings!.Zone }
                };
                if (r.Counts is { } c)
                    data["counts"] = new { first = new { stars = c[0], moons = c[1] }, last = new { stars = c[2], moons = c[3] } };
                else data["excluded"] = r.Reason ?? "interrupted";
                return data;
            })
        });
    }

    private static async Task<IResult> Configure(HttpContext http, Permission permission)
    {
        var s = Current(http);
        if (!Enabled(http)) return Results.NotFound();
        var zone = s.Settings?.Zone ?? permission.Zone ?? "UTC";
        if (permission.Allow && (!s.Eligible || !permission.PilotConfirmed || permission.Device is not ("Computer" or "Tablet" or "Phone")
            || zone.Length > 80 || !TimeZoneInfo.TryFindSystemTimeZoneById(zone, out _))) return Results.BadRequest();
        await s.Db.ExecuteAsync("""
            INSERT INTO watch_settings(child_id,authorized_at,zone,device,band) VALUES(@child,@at,@zone,@device,@band)
            ON CONFLICT(child_id) DO UPDATE SET authorized_at=@at,device=@device,band=@band
            """, new { child = s.Player.Id, zone = permission.Allow ? zone : s.Settings?.Zone ?? "UTC",
                device = permission.Allow ? permission.Device : s.Settings?.Device ?? "Computer",
                band = s.Player.AgeBand, at = permission.Allow ? s.Now : (DateTime?)null });
        if (!permission.Allow)
            await s.Db.ExecuteAsync("""
                UPDATE watch_runs SET reason='interrupted'
                WHERE child_id=@child AND reason IS NULL AND counts IS NULL
                """, new { child = s.Player.Id });
        return Results.NoContent();
    }

    private static async Task<IResult> Delete(HttpContext http)
    {
        await Current(http).Db.ExecuteAsync("DELETE FROM watch_settings WHERE child_id=@child",
            new { child = Current(http).Player.Id });
        return Results.NoContent();
    }

    private static async Task<IResult> Player(HttpContext http)
    {
        var s = Current(http);
        if (!http.IsChild() || !Enabled(http) || !s.Allowed) return Results.Forbid();
        var pip = await s.Db.QuerySingleOrDefaultAsync<bool?>(
            "SELECT enabled FROM pip_preferences WHERE child_id=@id", new { s.Player.Id });
        return Results.Ok(new { s.Player.Id, s.Player.DisplayName, s.Player.SoundOn, avatar = Avatar(s.Player), pip = pip ?? true,
            available = s.Today >= s.Due(), first = !s.Runs.Any(r => r.Counts != null) });
    }

    private static async Task<IResult> Issue(HttpContext http, Start request)
    {
        var s = Current(http);
        if (!http.IsChild() || !Enabled(http) || !s.Allowed) return Results.Forbid();
        if (request.Id == Guid.Empty || request.Input is not ("Keyboard" or "Mouse" or "Touch" or "Pen" or "Button")
            || request.Practice is not { Length: 6 }) return Results.BadRequest();
        var p = request.Practice;
        if (new[] { p[0],p[3],p[4] }.Count(v => v) < 2 || new[] { p[1],p[2],p[5] }.Count(v => !v) < 2)
            return Results.BadRequest();
        var practiceHash = SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(new { request.Id, p }));
        var prior = s.Runs.FirstOrDefault(r => r.Id == request.Id);
        if (prior != null)
            return prior.Input == request.Input && prior.PracticeHash.SequenceEqual(practiceHash) && prior.Date == s.Today &&
                prior.Counts == null && prior.Reason == null &&
                s.Now < prior.IssuedAt.AddMinutes(5) ? Results.Ok(new { prior.Id, prior.Form }) : Results.Conflict();
        if (s.Today < s.Due()) return Results.Conflict();
        var form = s.Runs.Length % 2 == 0 ? "A" : "B";
        await s.Db.ExecuteAsync("""
            INSERT INTO watch_runs(child_id,id,day,issued_at,form,protocol,scoring,device,input,band,practice_hash)
            VALUES(@child,@id,@day,@now,@form,'Star Watch v1','Scoring v1',@device,@input,@band,@practiceHash)
            """, new { child = s.Player.Id, request.Id, day = s.Today.ToDateTime(TimeOnly.MinValue), practiceHash, s.Now, form, s.Settings!.Device,
                request.Input, band = s.Player.AgeBand });
        return Results.Ok(new { request.Id, form });
    }

    private static async Task<IResult> Complete(HttpContext http, Guid id, Finish result)
    {
        var s = Current(http);
        if (!http.IsChild() || !Enabled(http) || !s.Allowed) return Results.Forbid();
        var run = s.Runs.FirstOrDefault(r => r.Id == id);
        if (run == null) return Results.NotFound();
        var receipt = SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(new { id, result }));
        if (run.Receipt != null)
            return receipt.SequenceEqual(run.Receipt) ? Results.NoContent() : Results.Conflict();
        if (run.Reason != null || run != s.Runs[^1] || s.Now >= run.IssuedAt.AddMinutes(5) || s.Player.AgeBand != run.Band)
            return Results.Conflict();
        int[]? counts = null;
        if (result.Reason == null)
        {
            if (result.Presses is not { Length: 40 }) return Results.BadRequest();
            if (s.Now < run.IssuedAt.AddSeconds(90)) return Results.Conflict();
            const string order = "SMMSSMSMMS" + "MSMSSMMSMS" + "MSSMMSMSMS" + "SMMSMSSMMS";
            counts = new int[4];
            for (var i = 0; i < 40; i++)
                if (result.Presses[i]) counts[(i / 20) * 2 + (order[run.Form == "A" ? i : 39-i] == 'S' ? 0 : 1)]++;
        }
        else if (result.Presses != null || result.Reason is not
            ("input" or "stopped" or "break" or "hidden" or "timing" or "interrupted" or "help" or "incomplete"))
            return Results.BadRequest();
        await s.Db.ExecuteAsync("""
            UPDATE watch_runs SET counts=@counts,reason=@reason,receipt=@receipt WHERE child_id=@child AND id=@id
            """, new { child = s.Player.Id, id, counts, result.Reason, receipt });
        return Results.NoContent();
    }
}
