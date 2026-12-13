using Npgsql;

namespace PipQuiz.Api.Pip;

/// <summary>
/// The only writer of <c>pip_events</c>. Play code calls this after a level clear.
/// There is no browser route that inserts a row.
/// </summary>
public interface IPipEventSink
{
    Task RecordAsync(NpgsqlConnection conn, NpgsqlTransaction tx, Guid childId, string kind, string? activityId, CancellationToken cancellationToken);
    Task RecordAsync(Guid childId, string kind, string? activityId, CancellationToken cancellationToken);
}
