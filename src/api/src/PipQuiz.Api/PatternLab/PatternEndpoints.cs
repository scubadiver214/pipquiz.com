using Dapper;
using Npgsql;
using PipQuiz.Api.Children;
using System.Text.Json;

namespace PipQuiz.Api.PatternLab;

internal static class PatternEndpoints
{
    public static void MapPatternLab(this WebApplication app)
    {
        var group = app.MapGroup("/api/pattern-lab").RequireAuthorization();
        group.MapGet("/{player:guid}", (Guid player, HttpContext http, NpgsqlDataSource source, TimeProvider clock) =>
            Handle(player, http, source, clock, null));
        group.MapPut("/{player:guid}", (Guid player, HttpContext http, NpgsqlDataSource source,
            TimeProvider clock, SaveRequest request) => Handle(player, http, source, clock, request))
            .WithMetadata(new Microsoft.AspNetCore.Mvc.RequestSizeLimitAttribute(8192));
    }

    private static async Task<IResult> Handle(Guid player, HttpContext http, NpgsqlDataSource source,
        TimeProvider clock, SaveRequest? request)
    {
        var ct = http.RequestAborted;
        http.Response.Headers.CacheControl = "private, no-store";
        var child = await http.ActiveChildAsync(source, ct);
        if (child is null || child.Id != player || (request != null && request.ChildId != player))
            return Results.Problem(statusCode: 403, detail: "Open the game again for the selected player.");
        await using var conn = await source.OpenConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);
        // Serialize saves and recheck ownership after an in-flight profile switch or deletion.
        if (await conn.ExecuteScalarAsync<Guid?>(
            "SELECT id FROM children WHERE id=@id AND household_id=@householdId FOR UPDATE",
            new { child.Id, child.HouseholdId }, tx) is null) return Results.Forbid();

        var current = await conn.QuerySingleOrDefaultAsync<(int Revision, string? Json)>(
            "SELECT revision, checkpoint::text FROM pattern_lab WHERE child_id=@player", new {player}, tx);
        if (request is null)
        {
            var wins = await conn.QueryAsync<string>(
                "SELECT result::text FROM pattern_finishes WHERE child_id=@player ORDER BY finished_at, seed",
                new {player}, tx);
            var save = current.Json is null ? new Checkpoint(1,false,false,false,null)
                : JsonSerializer.Deserialize<Checkpoint>(current.Json, JsonSerializerOptions.Web);
            await tx.CommitAsync(ct);
            return Results.Ok(new { current.Revision, save, wins = wins.Select(json => JsonSerializer.Deserialize<JsonElement>(json)) });
        }

        if (request.Save is not {Version:1} || request.Revision < 0) return Results.BadRequest();
        var json = JsonSerializer.Serialize(request.Save, JsonSerializerOptions.Web);
        if (request.Revision != current.Revision)
        {
            // A lost response can be retried. A stale, different board must never overwrite newer play.
            if (request.Revision == current.Revision - 1 && await conn.ExecuteScalarAsync<bool>(
                "SELECT CAST(@json AS jsonb) = checkpoint FROM pattern_lab WHERE child_id=@player",
                new {json,player}, tx)) return Results.Ok(new { current.Revision });
            return Results.Conflict();
        }

        if (request.Save.Active is { } run)
        {
            if (!PatternRules.Valid(run, out var solved)) return Results.BadRequest();
            var key = new { player, run.Tier, run.Seed };
            if (run.Tier > 0 && !await conn.ExecuteScalarAsync<bool>(
                "SELECT EXISTS (SELECT 1 FROM pattern_finishes WHERE child_id=@player AND tier=@tier-1)", key, tx))
                return Results.Problem(statusCode:403, detail:"Finish the previous level first.");
            if (solved)
                await Finish(conn, tx, player, run, clock.GetUtcNow().UtcDateTime);
            else if (await conn.ExecuteScalarAsync<bool>(
                "SELECT EXISTS (SELECT 1 FROM pattern_finishes WHERE child_id=@player AND tier=@tier AND seed=@seed)", key, tx))
                return Results.Conflict();
        }

        var revision = current.Revision + 1;
        await conn.ExecuteAsync("""
            INSERT INTO pattern_lab(child_id,revision,checkpoint) VALUES(@player,@revision,CAST(@json AS jsonb))
            ON CONFLICT (child_id) DO UPDATE SET revision=excluded.revision, checkpoint=excluded.checkpoint
            """, new {player,revision,json}, tx);
        await tx.CommitAsync(ct);
        return Results.Ok(new {revision});
    }

    private static async Task Finish(NpgsqlConnection conn, NpgsqlTransaction tx, Guid player, Run run, DateTime now)
    {
        var result = JsonSerializer.Serialize(new {
            run.Seed, run.Tier, run.Moves, run.Hints, run.Timed, run.ElapsedMs, run.Turned
        }, JsonSerializerOptions.Web);
        var inserted = await conn.ExecuteAsync("""
            INSERT INTO pattern_finishes(child_id,tier,seed,result,finished_at)
            VALUES(@player,@tier,@seed,CAST(@result AS jsonb),@now) ON CONFLICT DO NOTHING
            """, new { player, run.Tier, run.Seed, result, now }, tx);
        if (inserted == 0) return;
        // Existing hub and scoreboard read these badges. Bonus play leaves the daily plan and stars alone.
        var codes = new List<string> { "lab-first" };
        if (run.Turned) codes.Add("lab-turn");
        if (run.Tier > 0) codes.Add(run.Tier switch { 1 => "lab-explorer", 2 => "lab-builder", _ => "lab-master" });
        await conn.ExecuteAsync("""
            INSERT INTO unlocks(child_id,kind,code,granted_at)
            VALUES(@player,'badge',@code,@now) ON CONFLICT DO NOTHING
            """, codes.Select(code => new {player,code,now}), tx);
    }
}
