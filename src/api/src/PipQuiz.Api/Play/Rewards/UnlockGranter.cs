using Dapper;
using Npgsql;
using PipQuiz.Api.Avatar;
using PipQuiz.Api.Pip;

namespace PipQuiz.Api.Play.Rewards;

internal sealed class UnlockGranter(IConfiguration config, IPipEventSink events) : IRewardGranter
{
    public async Task OnStart(NpgsqlConnection conn, NpgsqlTransaction tx, RewardContext context, bool hadUnfinishedSession)
    {
        if (hadUnfinishedSession)
            await conn.ExecuteAsync("UPDATE children SET clear_streak=0 WHERE id=@childId", context, tx);
    }

    public async Task OnClear(NpgsqlConnection conn, NpgsqlTransaction tx, RewardContext context, int stars)
    {
        var streak = await conn.ExecuteScalarAsync<int>("""
            UPDATE children SET clear_streak=clear_streak+1 WHERE id=@childId RETURNING clear_streak
            """, context, tx);
        var studio = await Studio.Load(conn, tx, context.ChildId, config);
        var earned = new List<(string Kind, string Code)>();
        foreach (var track in studio.Tracks)
        {
            if (track is "math" or "memory" or "kindness") earned.Add(("badge", "first-" + track));
            if (track == "story") earned.Add(("badge", "story-star"));
        }
        if (streak >= 3) earned.Add(("badge", "three-in-a-row"));
        if (studio.Clears >= 10) earned.Add(("badge", "practice-10"));
        foreach (var (code, cost) in Studio.Costs)
            if (studio.Stars >= cost && (code != "template-pencil" || studio.StudioUnlocked))
                earned.Add(("cosmetic", code));

        var kind = "game_completed";
        foreach (var entry in earned)
        {
            var inserted = await conn.ExecuteAsync("""
                INSERT INTO unlocks(child_id,kind,code,granted_at) VALUES(@childId,@kind,@code,@now)
                ON CONFLICT DO NOTHING
                """, new { context.ChildId, entry.Kind, entry.Code, context.Now }, tx);
            if (inserted > 0) kind = entry.Kind == "badge" ? "achievement" : "milestone";
        }
        await events.RecordAsync(conn, tx, context.ChildId, kind, context.ActivityId, CancellationToken.None);
    }
}
