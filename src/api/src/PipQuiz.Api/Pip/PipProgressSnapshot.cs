using Dapper;
using Npgsql;

namespace PipQuiz.Api.Pip;

public sealed record PipProgressSnapshot(
    string DisplayName,
    string AgeBand,
    IReadOnlyList<string> Activities,
    IReadOnlyList<int> Stars,
    IReadOnlyList<string> Badges,
    string? ActiveActivity = null,
    bool ModelAllowed = false)
{
    internal static async Task<PipProgressSnapshot> Load(
        NpgsqlDataSource source, Guid id, string name, string band, DateTime now, CancellationToken ct)
    {
        await using var conn = await source.OpenConnectionAsync(ct);
        using var reads = await conn.QueryMultipleAsync(new CommandDefinition("""
            SELECT activity_id, sum(best_stars)::int FROM progress
                WHERE child_id = @id GROUP BY activity_id ORDER BY activity_id;
            SELECT code FROM unlocks WHERE child_id = @id AND kind = 'badge';
            SELECT activity_id FROM sessions
                WHERE child_id = @id AND status = 'active' AND expires_at > @now
                ORDER BY item_shown_at DESC LIMIT 1;
            SELECT EXISTS (
                SELECT 1 FROM pip_preferences p
                JOIN children c ON c.id = p.child_id
                JOIN households h ON c.household_id = h.id
                WHERE c.id = @id AND h.consent_at IS NOT NULL AND h.email_verified_at IS NOT NULL
                    AND p.enabled AND p.free_text AND p.ai_conversations
            );
            """, new { id, now }, cancellationToken: ct));
        var rows = (await reads.ReadAsync<(string Activity, int Stars)>()).ToArray();
        var badges = (await reads.ReadAsync<string>()).ToArray();
        var active = await reads.ReadSingleOrDefaultAsync<string>();
        var allowed = await reads.ReadSingleAsync<bool>();
        return new(name, band, rows.Select(r => r.Activity).ToArray(), rows.Select(r => r.Stars).ToArray(),
            badges, active, allowed);
    }

    public static PipProgressSnapshot ForChild(string displayName, string ageBand) =>
        new(displayName, ageBand, [], [], []);
}
