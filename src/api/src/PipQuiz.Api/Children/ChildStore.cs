using Dapper;
using Npgsql;

namespace PipQuiz.Api.Children;

/// <summary>
/// Dapper-backed reads and writes for <c>children</c>. Scoped to a household on every
/// call: there is no overload that takes a bare child id. Every WHERE also carries
/// <c>household_id = @householdId</c>, so a logic slip in a handler cannot touch another
/// household's row.
///
/// Not registered in DI: the <c>Program.cs</c> for slice 04 adds exactly one line, and
/// that line maps the routes. Handlers take <see cref="NpgsqlDataSource"/> directly, and
/// the methods below are static.
/// </summary>
internal static class ChildStore
{
    private const string SelectColumns =
        "id, household_id, display_name, age_band, calm_mode, sound_on, clear_streak, avatar, created_at";

    /// <summary>
    /// Every child in the household in creation order, then id as a tiebreaker. The
    /// endpoint never returns children of another household, so the ORDER BY is on rows
    /// this household can see.
    /// </summary>
    public static async Task<IReadOnlyList<Child>> ListForHousehold(
        NpgsqlDataSource source, Guid householdId, CancellationToken ct)
    {
        await using var conn = await source.OpenConnectionAsync(ct);
        var rows = await conn.QueryAsync<Child>(new CommandDefinition(
            $"SELECT {SelectColumns} FROM children "
            + "WHERE household_id = @householdId "
            + "ORDER BY created_at, id",
            new { householdId },
            cancellationToken: ct));
        return rows.AsList();
    }

    /// <summary>
    /// A child by id, if it is in this household. Returns null for "not mine" and "not
    /// anywhere" alike; the handler calls <see cref="ExistsAnywhere"/> after a null to
    /// pick between 403 and 404.
    /// </summary>
    public static async Task<Child?> GetForHousehold(
        NpgsqlDataSource source, Guid householdId, Guid id, CancellationToken ct)
    {
        await using var conn = await source.OpenConnectionAsync(ct);
        return await conn.QuerySingleOrDefaultAsync<Child>(new CommandDefinition(
            $"SELECT {SelectColumns} FROM children "
            + "WHERE id = @id AND household_id = @householdId",
            new { id, householdId },
            cancellationToken: ct));
    }

    /// <summary>Does a child with this id exist in <em>any</em> household. Used to pick 403 over 404.</summary>
    public static async Task<bool> ExistsAnywhere(
        NpgsqlDataSource source, Guid id, CancellationToken ct)
    {
        await using var conn = await source.OpenConnectionAsync(ct);
        var exists = await conn.ExecuteScalarAsync<bool>(new CommandDefinition(
            "SELECT EXISTS(SELECT 1 FROM children WHERE id = @id)",
            new { id },
            cancellationToken: ct));
        return exists;
    }

    /// <summary>
    /// Atomically enforces the six-per-household limit and inserts the row. Returns true
    /// when inserted; false when the household already has
    /// <see cref="AgeBands.MaxPerHousehold"/>.
    ///
    /// The transaction locks the household row with SELECT … FOR UPDATE before counting,
    /// so two concurrent inserts cannot both see "five existing" and both add a sixth.
    /// A pure UNIQUE constraint cannot enforce "at most six" and a trigger would hide
    /// the rule from the handler, so the serial point is here.
    /// </summary>
    public static async Task<bool> TryInsertWithLimit(
        NpgsqlDataSource source, Child child, CancellationToken ct)
    {
        await using var conn = await source.OpenConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        // Row lock: serialises every insert for this household. A second request waits
        // here until the first commits (or rolls back), then sees the up-to-date count.
        // The household row itself exists for the whole life of the session cookie: the
        // handler is on a RequireAuthorization() route and the OnValidatePrincipal
        // callback refuses the cookie when the household row is gone.
        await conn.ExecuteAsync(new CommandDefinition(
            "SELECT 1 FROM households WHERE id = @HouseholdId FOR UPDATE",
            new { child.HouseholdId },
            transaction: tx,
            cancellationToken: ct));

        var count = await conn.ExecuteScalarAsync<int>(new CommandDefinition(
            "SELECT COUNT(*) FROM children WHERE household_id = @HouseholdId",
            new { child.HouseholdId },
            transaction: tx,
            cancellationToken: ct));

        if (count >= AgeBands.MaxPerHousehold)
        {
            await tx.RollbackAsync(ct);
            return false;
        }

        await conn.ExecuteAsync(new CommandDefinition(
            "INSERT INTO children (id, household_id, display_name, age_band, calm_mode, sound_on, clear_streak, avatar, created_at) "
            + "VALUES (@Id, @HouseholdId, @DisplayName, @AgeBand, @CalmMode, @SoundOn, @ClearStreak, @Avatar::jsonb, @CreatedAt)",
            child,
            transaction: tx,
            cancellationToken: ct));

        await tx.CommitAsync(ct);
        return true;
    }

    /// <summary>
    /// Count this household's children. Not used for the limit check (that is done inside
    /// the insert transaction), but useful to the handler for the "max reached" shortcut
    /// in tests and future callers.
    /// </summary>
    public static async Task<int> CountForHousehold(
        NpgsqlDataSource source, Guid householdId, CancellationToken ct)
    {
        await using var conn = await source.OpenConnectionAsync(ct);
        return await conn.ExecuteScalarAsync<int>(new CommandDefinition(
            "SELECT COUNT(*) FROM children WHERE household_id = @householdId",
            new { householdId },
            cancellationToken: ct));
    }

    /// <summary>
    /// Applies the subset of columns in <paramref name="patch"/>. The WHERE is on
    /// <c>id AND household_id</c>, so another household's row cannot be touched even by
    /// a handler bug. Returns the refreshed row, or null when the row is not in this
    /// household (unchanged, either way).
    /// </summary>
    public static async Task<Child?> UpdateForHousehold(
        NpgsqlDataSource source,
        Guid householdId,
        Guid id,
        PatchedFields patch,
        CancellationToken ct)
    {
        var setParts = new List<string>();
        var parameters = new DynamicParameters();
        parameters.Add("id", id);
        parameters.Add("householdId", householdId);

        if (patch.DisplayName is not null)
        {
            setParts.Add("display_name = @displayName");
            parameters.Add("displayName", patch.DisplayName);
        }
        if (patch.AgeBand is not null)
        {
            setParts.Add("age_band = @ageBand");
            parameters.Add("ageBand", patch.AgeBand);
        }
        if (patch.CalmMode is not null)
        {
            setParts.Add("calm_mode = @calmMode");
            parameters.Add("calmMode", patch.CalmMode.Value);
        }
        if (patch.SoundOn is not null)
        {
            setParts.Add("sound_on = @soundOn");
            parameters.Add("soundOn", patch.SoundOn.Value);
        }

        // Caller guarantees at least one field; the empty-body 400 is checked before this
        // is called. RETURNING makes this a single round-trip and avoids a race where a
        // concurrent delete (same household, another browser) could remove the row
        // between an UPDATE and a follow-up SELECT.
        var sql = $"UPDATE children SET {string.Join(", ", setParts)} "
            + "WHERE id = @id AND household_id = @householdId "
            + $"RETURNING {SelectColumns}";

        await using var conn = await source.OpenConnectionAsync(ct);
        return await conn.QuerySingleOrDefaultAsync<Child>(new CommandDefinition(
            sql, parameters, cancellationToken: ct));
    }

    /// <summary>
    /// Deletes the child if it is in this household. Returns true on delete, false if
    /// the row is not in the household (does not exist, or belongs to someone else).
    /// </summary>
    public static async Task<bool> DeleteForHousehold(
        NpgsqlDataSource source, Guid householdId, Guid id, CancellationToken ct)
    {
        await using var conn = await source.OpenConnectionAsync(ct);
        var rows = await conn.ExecuteAsync(new CommandDefinition(
            "DELETE FROM children WHERE id = @id AND household_id = @householdId",
            new { id, householdId },
            cancellationToken: ct));
        return rows > 0;
    }
}

/// <summary>Fields present in a PATCH body; null means "do not change".</summary>
internal readonly record struct PatchedFields(
    string? DisplayName,
    string? AgeBand,
    bool? CalmMode,
    bool? SoundOn);
