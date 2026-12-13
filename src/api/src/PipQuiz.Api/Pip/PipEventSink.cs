using Npgsql;

namespace PipQuiz.Api.Pip;

internal sealed class PipEventSink(NpgsqlDataSource source, TimeProvider time) : IPipEventSink
{
    private static readonly string[] Kinds = ["game_completed", "high_score", "achievement", "milestone"];

    public async Task RecordAsync(Guid childId, string kind, string? activityId, CancellationToken cancellationToken)
    {
        await using var conn = await source.OpenConnectionAsync(cancellationToken);
        await using var tx = await conn.BeginTransactionAsync(cancellationToken);
        await RecordAsync(conn, tx, childId, kind, activityId, cancellationToken);
        await tx.CommitAsync(cancellationToken);
    }

    public async Task RecordAsync(NpgsqlConnection conn, NpgsqlTransaction tx, Guid childId, string kind,
        string? activityId, CancellationToken cancellationToken)
    {
        if (!Kinds.Contains(kind))
        {
            throw new ArgumentException("Unknown Pip event.", nameof(kind));
        }

        if (activityId is { Length: > 40 })
        {
            throw new ArgumentException("Activity id is too long.", nameof(activityId));
        }

        await PipStore.InsertEvent(
            conn, tx,
            Guid.NewGuid(),
            childId,
            kind,
            activityId,
            time.GetUtcNow().UtcDateTime,
            cancellationToken);
    }
}
