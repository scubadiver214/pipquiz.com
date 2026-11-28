using Dapper;
using Npgsql;

namespace PipQuiz.Api.Auth;

/// <summary>Dapper-backed reads and writes for <c>households</c>. The only data layer in slice 03.</summary>
internal sealed class HouseholdStore
{
    private const string SelectColumns =
        "id, email, password_hash, display_name, plan, show_family_stars, consent_at, created_at, email_verified_at";

    private readonly NpgsqlDataSource _source;

    public HouseholdStore(NpgsqlDataSource source)
    {
        _source = source;
    }

    public async Task<Household?> GetById(Guid id, CancellationToken ct)
    {
        await using var conn = await _source.OpenConnectionAsync(ct);
        return await conn.QuerySingleOrDefaultAsync<Household>(
            new CommandDefinition(
                $"SELECT {SelectColumns} FROM households WHERE id = @id",
                new { id },
                cancellationToken: ct));
    }

    public async Task<Household?> GetByEmail(string email, CancellationToken ct)
    {
        await using var conn = await _source.OpenConnectionAsync(ct);
        return await conn.QuerySingleOrDefaultAsync<Household>(
            new CommandDefinition(
                $"SELECT {SelectColumns} FROM households WHERE email = @email",
                new { email },
                cancellationToken: ct));
    }

    /// <summary>
    /// Insert a new household. Returns true on insert, false if the email unique constraint
    /// fired (SQLSTATE 23505). The unique constraint is the real guard; a pre-check would
    /// still race with another request on the same email.
    /// </summary>
    public async Task<bool> TryInsert(Household household, CancellationToken ct)
    {
        await using var conn = await _source.OpenConnectionAsync(ct);
        try
        {
            await conn.ExecuteAsync(new CommandDefinition(
                "INSERT INTO households "
                + "(id, email, password_hash, display_name, plan, show_family_stars, consent_at, created_at) "
                + "VALUES (@Id, @Email, @PasswordHash, @DisplayName, @Plan, @ShowFamilyStars, @ConsentAt, @CreatedAt)",
                household,
                cancellationToken: ct));
            return true;
        }
        catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.UniqueViolation)
        {
            return false;
        }
    }

    public async Task UpdatePasswordHash(Guid id, string passwordHash, CancellationToken ct)
    {
        await using var conn = await _source.OpenConnectionAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(
            "UPDATE households SET password_hash = @passwordHash WHERE id = @id",
            new { id, passwordHash },
            cancellationToken: ct));
    }

    public async Task Delete(Guid id, CancellationToken ct)
    {
        await using var conn = await _source.OpenConnectionAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(
            "DELETE FROM households WHERE id = @id",
            new { id },
            cancellationToken: ct));
    }
}
