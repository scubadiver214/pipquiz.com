using PipQuiz.Api.Avatar;
using PipQuiz.Api.Auth;
using Dapper;
using Npgsql;
using PipQuiz.Api.Children;
using PipQuiz.Api.Play;

namespace PipQuiz.Api.Progress;

internal static class ProgressEndpoints
{
    public static void MapProgressEndpoints(this WebApplication app)
    {
        app.MapGet("/api/hub", Hub).RequireAuthorization();
        app.MapGet("/api/scoreboard", Scoreboard.Read).RequireAuthorization();
        app.MapPatch("/api/account", Scoreboard.Update).RequireParent();
    }

    private sealed record SavedGame(Guid SessionId, string ActivityId, int Level, int Problem);

    private sealed record ActivityProgress(string ActivityId, int BestStars, int LevelsCleared, bool DoneToday);

    private static async Task<IResult> Hub(HttpContext http, NpgsqlDataSource source, PlayCatalog catalog,
        TimeProvider clock, IConfiguration configuration, CancellationToken ct)
    {
        var child = await http.ActiveChildAsync(source, ct);
        if (child is null) return PickChild();

        await using var conn = await source.OpenConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);
        // Play uses the same child lock. Recheck the band here in case a parent edited
        // or deleted the profile after we validated the active-child cookie.
        var player = await conn.QuerySingleOrDefaultAsync<ChildDto>("""
            SELECT id, display_name AS DisplayName, age_band AS AgeBand,
                calm_mode AS CalmMode, sound_on AS SoundOn, true AS Active
            FROM children WHERE id = @id AND household_id = @householdId FOR UPDATE
            """, new { child.Id, child.HouseholdId }, tx);
        if (player is null) return PickChild();

        var start = clock.GetUtcNow().UtcDateTime.Date;
        var key = new { childId = player.Id, dayStart = start, dayEnd = start.AddDays(1) };
        var titles = catalog.ActivityTitles(player.AgeBand);
        var progress = (await conn.QueryAsync<ActivityProgress>("""
            SELECT activity_id AS ActivityId, sum(best_stars)::int AS BestStars,
                count(*) FILTER (WHERE clears > 0)::int AS LevelsCleared,
                bool_or(last_cleared_at >= @dayStart AND last_cleared_at < @dayEnd) AS DoneToday
            FROM progress WHERE child_id = @childId GROUP BY activity_id
            """, key, tx)).ToDictionary(p => p.ActivityId);

        var saved = await conn.ExecuteScalarAsync<string[]>("""
            SELECT activity_ids FROM daily_plans
            WHERE child_id = @childId AND plan_date = (@dayStart AT TIME ZONE 'UTC')::date
            """, key, tx);
        string[] ids = saved ?? [];
        if (titles.Count == 0)
        {
            ids = [];
        }
        else if (saved is null || !ids.All(titles.ContainsKey))
        {
            ids = DailyPlan.Pick(player.Id, DateOnly.FromDateTime(start), titles.Keys);
            await conn.ExecuteAsync("""
                INSERT INTO daily_plans(child_id, plan_date, activity_ids)
                VALUES (@childId, (@dayStart AT TIME ZONE 'UTC')::date, @ids)
                ON CONFLICT (child_id, plan_date) DO UPDATE SET activity_ids = EXCLUDED.activity_ids, completed = false
                """, new { key.childId, key.dayStart, ids }, tx);
            await DailyPlan.MarkCompleted(conn, tx, player.Id, start);
        }

        var plan = ids.Select(id => new { activityId = id, title = titles[id],
            href = $"/play/{Uri.EscapeDataString(id)}", done = progress.GetValueOrDefault(id)?.DoneToday ?? false }).ToArray();
        var activities = titles.OrderBy(t => t.Key, StringComparer.Ordinal).Select(t =>
        {
            var stats = progress.GetValueOrDefault(t.Key);
            return new { activityId = t.Key, title = t.Value, bestStars = stats?.BestStars ?? 0,
                levelsCleared = stats?.LevelsCleared ?? 0 };
        }).ToArray();
        // An expired write window is renewed by Start; the unfinished item is still resumable.
        var resume = await conn.QueryFirstOrDefaultAsync<SavedGame>("""
            SELECT s.id AS SessionId, s.activity_id AS ActivityId, s.level, s.item_index + 1 AS Problem
            FROM sessions s
            WHERE s.child_id = @childId AND s.status = 'active' AND s.activity_id = ANY(@available)
            ORDER BY GREATEST(s.item_shown_at, (SELECT max(a.created_at) FROM attempts a WHERE a.session_id = s.id)) DESC,
                     s.started_at DESC, s.id
            LIMIT 1
            """, new { key.childId, available = titles.Keys.ToArray() }, tx);
        var studio = await Studio.Load(conn, tx, player.Id, configuration);
        await tx.CommitAsync(ct);
        http.Response.Headers.CacheControl = "private, no-store";
        return Results.Ok(new { child = player, resume, plan, activities, studio.StudioUnlocked, studio.StudioStars, totalStars = studio.Stars, studio.Badges, studio.Avatar });
    }

    private static IResult PickChild() => Results.Problem(statusCode: 409, detail: "Choose a child on the account page.");
}
