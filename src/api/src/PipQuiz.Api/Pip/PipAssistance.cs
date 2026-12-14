using Dapper;
using Npgsql;
using PipQuiz.Api.Auth;
using PipQuiz.Api.Play;

namespace PipQuiz.Api.Pip;

public sealed record PipAssistanceRequest(Guid SessionId, string? ItemId, string? Kind, string? Stage);

public sealed class PipAssistanceSummary
{
    public Guid SessionId { get; init; }
    public required string ActivityId { get; init; }
    public string Title { get; set; } = "";
    public DateTime CreatedAt { get; init; }
    public int Level { get; init; }
    public required string ItemId { get; init; }
    public required string Kind { get; init; }
    public DateTime? OfferedAt { get; init; }
    public DateTime? AcceptedAt { get; init; }
    public DateTime? DeclinedAt { get; init; }
    public DateTime? SolvedAt { get; init; }
}

public static partial class PipEndpoints
{
    private static async Task<IResult> RecordAssistance(
        HttpContext http, Guid id, PipAssistanceRequest? body, NpgsqlDataSource source,
        PlayCatalog catalog, TimeProvider time, CancellationToken ct)
    {
        var gate = await GateLive(http, source, id, time, ct);
        if (gate.Error is not null) return gate.Error;
        if (body is null || string.IsNullOrWhiteSpace(body.ItemId) || body.SessionId == Guid.Empty
            || body.Kind is not ("clue" or "visual")
            || body.Stage is not ("offered" or "accepted" or "declined" or "solved"))
            return Problem(400, "Invalid help", "Choose an item and a type of help.");

        return await PipAssistance.Record(source, catalog, id, body, Utc(time), ct)
            ? Results.NoContent()
            : Problem(409, "Help unavailable", "This help is unavailable for the current item.");
    }

    private static async Task<IResult> DeleteAssistance(
        HttpContext http, Guid id, Guid sessionId, NpgsqlDataSource source, CancellationToken ct)
    {
        // A parent can manage every owned profile, even with Pip or history turned off.
        var (child, error) = await RequireChild(source, http.HouseholdId(), id, ct);
        if (error is not null) return error;

        return await PipAssistance.DeleteSession(source, child!.Id, sessionId, ct)
            ? Results.NoContent()
            : Problem(404, "Session unavailable", "No such session for this child.");
    }
}

internal static class PipAssistance
{
    public static async Task<bool> DeleteSession(NpgsqlDataSource source, Guid childId, Guid sessionId, CancellationToken ct)
    {
        await using var db = await source.OpenConnectionAsync(ct);
        // Delete the same kinds of Pip records as Clear all, in one statement. Repeating
        // a deletion is safe, and the play checkpoint, attempts and stars stay intact.
        return await db.ExecuteScalarAsync<bool>(new CommandDefinition("""
            WITH owned AS (
                SELECT id FROM sessions WHERE id = @sessionId AND child_id = @childId
            ), samples AS (
                DELETE FROM report_samples USING owned
                WHERE session_id = owned.id AND kind IN ('suggest', 'encourage')
            ), help AS (
                DELETE FROM pip_assistance USING owned WHERE session_id = owned.id
            )
            SELECT EXISTS (SELECT 1 FROM owned)
            """, new { childId, sessionId }, cancellationToken: ct));
    }

    public static async Task<bool> Record(NpgsqlDataSource source, PlayCatalog catalog, Guid childId,
        PipAssistanceRequest request, DateTime now, CancellationToken ct)
    {
        await using var db = await source.OpenConnectionAsync(ct);
        await using var tx = await db.BeginTransactionAsync(ct);
        var args = new { childId, request.SessionId, request.ItemId, request.Kind, request.Stage, now };
        // Take the same child lock as PlaySessions before inspecting its current item. An
        // accepted event arriving after a score can never be attributed to a later item.
        await db.ExecuteAsync(new CommandDefinition("SELECT id FROM children WHERE id = @childId FOR UPDATE",
            args, tx, cancellationToken: ct));
        var session = await db.QuerySingleOrDefaultAsync<(string Activity, string Band, int Level, string? Node, int Index, bool Active, bool Persist)>(
            new CommandDefinition("""
                SELECT s.activity_id, s.age_band, s.level, s.node_id, s.item_index,
                       s.status = 'active' AND s.expires_at > @now, p.persist_history
                FROM sessions s JOIN pip_preferences p ON p.child_id = s.child_id
                WHERE s.id = @sessionId AND s.child_id = @childId AND p.enabled
                    AND p.educational_hints AND (@kind <> 'visual' OR p.instructional_animations)
                FOR SHARE OF p
                """, args, tx, cancellationToken: ct));
        if (session == default) return false;
        if (request.Stage == "solved")
        {
            // Only the scorer can write a success. A client may confirm an existing one.
            return await db.ExecuteScalarAsync<bool>(new CommandDefinition("""
                SELECT EXISTS(SELECT 1 FROM pip_assistance WHERE session_id = @sessionId AND item_id = @itemId
                    AND kind = @kind AND solved_at IS NOT NULL)
                """, args, tx, cancellationToken: ct));
        }

        var level = catalog.Find(session.Activity, session.Band, session.Level);
        var current = session.Node ?? level?.Items.ElementAtOrDefault(session.Index)?.Id;
        if (!session.Active || current != request.ItemId) return false;
        if (!session.Persist) return true;
        await db.ExecuteAsync(new CommandDefinition("""
            INSERT INTO pip_assistance AS a (session_id, item_id, kind, created_at, offered_at, accepted_at, declined_at)
            VALUES (@sessionId, @itemId, @kind, @now,
                CASE WHEN @stage = 'offered' THEN @now END,
                CASE WHEN @stage = 'accepted' THEN @now END,
                CASE WHEN @stage = 'declined' THEN @now END)
            ON CONFLICT (session_id, item_id, kind) DO UPDATE SET
                offered_at = COALESCE(a.offered_at, excluded.offered_at),
                accepted_at = COALESCE(a.accepted_at, excluded.accepted_at),
                declined_at = COALESCE(a.declined_at, excluded.declined_at)
            """, args, tx, cancellationToken: ct));
        await tx.CommitAsync(ct);
        return true;
    }

    public static Task MarkSolved(NpgsqlConnection db, NpgsqlTransaction tx, Guid sessionId, string itemId, DateTime now) =>
        db.ExecuteAsync("""
            UPDATE pip_assistance a SET solved_at = @now FROM sessions s, pip_preferences p
            WHERE a.session_id = @sessionId AND a.item_id = @itemId AND s.id = a.session_id
                AND p.child_id = s.child_id AND p.enabled AND p.persist_history
                AND a.accepted_at IS NOT NULL AND a.solved_at IS NULL
            """, new { sessionId, itemId, now }, tx);

    public static async Task<IReadOnlyList<PipAssistanceSummary>> List(NpgsqlDataSource source, Guid childId,
        DateTime? from, DateTime? to, CancellationToken ct)
    {
        await using var db = await source.OpenConnectionAsync(ct);
        var rows = await db.QueryAsync<PipAssistanceSummary>(new CommandDefinition("""
            SELECT a.session_id, s.activity_id, s.level, a.item_id, a.kind, a.created_at,
                a.offered_at, a.accepted_at, a.declined_at, a.solved_at
            FROM pip_assistance a JOIN sessions s ON s.id = a.session_id
            WHERE s.child_id = @childId AND (@from::timestamptz IS NULL OR a.created_at >= @from)
                AND (@to::timestamptz IS NULL OR a.created_at < @to)
            ORDER BY a.created_at DESC
            """, new { childId, from, to }, cancellationToken: ct));
        return rows.AsList();
    }
}
