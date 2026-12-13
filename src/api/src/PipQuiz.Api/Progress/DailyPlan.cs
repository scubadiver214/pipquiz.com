using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using Dapper;
using Npgsql;
using PipQuiz.Api.Play.Rewards;

namespace PipQuiz.Api.Progress;

internal static class DailyPlan
{
    public static string[] Pick(Guid childId, DateOnly day, IEnumerable<string> available)
    {
        var seed = $"{childId:D}/{day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)}/";
        return available.Distinct(StringComparer.Ordinal)
            .OrderBy(id => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(seed + id))), StringComparer.Ordinal)
            .ThenBy(id => id, StringComparer.Ordinal)
            .Take(2).ToArray();
    }

    // A plan can be opened before or after play. Both paths use the same completion rule.
    public static Task MarkCompleted(NpgsqlConnection conn, NpgsqlTransaction tx, Guid childId, DateTime dayStart) =>
        conn.ExecuteAsync("""
            UPDATE daily_plans d SET completed = true
            WHERE child_id = @childId AND plan_date = (@dayStart AT TIME ZONE 'UTC')::date AND NOT completed
                AND NOT EXISTS (
                    SELECT 1 FROM unnest(d.activity_ids) AS planned(id)
                    WHERE NOT EXISTS (
                        SELECT 1 FROM progress p WHERE p.child_id = d.child_id AND p.activity_id = planned.id
                            AND p.last_cleared_at >= @dayStart AND p.last_cleared_at < @dayEnd))
            """, new { childId, dayStart, dayEnd = dayStart.AddDays(1) }, tx);
}

// Registered by the play assembly scan. A child who leaves after clearing a level
// still finishes today's plan in the transaction that records the stars.
internal sealed class DailyPlanCompletion : IRewardGranter
{
    public Task OnStart(NpgsqlConnection connection, NpgsqlTransaction transaction, RewardContext context, bool hadUnfinishedSession) =>
        Task.CompletedTask;

    public Task OnClear(NpgsqlConnection connection, NpgsqlTransaction transaction, RewardContext context, int stars) =>
        DailyPlan.MarkCompleted(connection, transaction, context.ChildId, context.Now.Date);
}
