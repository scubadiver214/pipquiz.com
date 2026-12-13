using Dapper;
using Npgsql;

namespace PipQuiz.Api.Pip;

// Sweep inactive accounts too. Parent reads and retention changes purge the profile immediately.
internal sealed class PipRetention(NpgsqlDataSource source, TimeProvider clock, ILogger<PipRetention> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromHours(1), clock);
        do
        {
            try
            {
                await using var db = await source.OpenConnectionAsync(stoppingToken);
                await Purge(db, null, clock.GetUtcNow().UtcDateTime, stoppingToken);
            }
            catch (NpgsqlException ex) when (!stoppingToken.IsCancellationRequested)
            {
                log.LogWarning(ex, "Pip history cleanup will retry at the next scheduled interval.");
            }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    internal static Task Purge(NpgsqlConnection db, Guid? childId, DateTime now, CancellationToken ct, NpgsqlTransaction? tx = null) =>
        db.ExecuteAsync(new CommandDefinition("""
            DELETE FROM pip_conversations c USING pip_preferences p
            WHERE c.child_id = p.child_id AND (@childId::uuid IS NULL OR p.child_id = @childId)
                AND c.started_at <= @now - p.retention_days * interval '24 hours';
            DELETE FROM report_samples r USING sessions s, pip_preferences p
            WHERE s.id = r.session_id AND s.child_id = p.child_id AND r.kind IN ('suggest','encourage')
                AND (@childId::uuid IS NULL OR p.child_id = @childId)
                AND r.at <= @now - p.retention_days * interval '24 hours';
            DELETE FROM pip_assistance a USING sessions s, pip_preferences p
            WHERE s.id = a.session_id AND s.child_id = p.child_id
                AND (@childId::uuid IS NULL OR p.child_id = @childId)
                AND a.created_at <= @now - p.retention_days * interval '24 hours';
            """, new { childId, now }, tx, cancellationToken: ct));
}
