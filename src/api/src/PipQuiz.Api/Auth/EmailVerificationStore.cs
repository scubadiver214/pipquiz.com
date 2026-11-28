using Dapper;
using Npgsql;

namespace PipQuiz.Api.Auth;

/// <summary>
/// Reads and writes for <c>email_verifications</c>, and the atomic consume + mark-verified
/// step. The hash column is lowercase hex SHA-256 of the token; the token itself is
/// supplied by <see cref="PipQuiz.Api.Email.VerificationToken"/> and is never stored.
/// </summary>
internal sealed class EmailVerificationStore
{
    private readonly NpgsqlDataSource _source;

    public EmailVerificationStore(NpgsqlDataSource source)
    {
        _source = source;
    }

    public async Task Insert(
        Guid householdId,
        string tokenHash,
        DateTime createdAt,
        DateTime expiresAt,
        CancellationToken ct)
    {
        await using var conn = await _source.OpenConnectionAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(
            "INSERT INTO email_verifications (id, household_id, token_hash, created_at, expires_at) "
            + "VALUES (@Id, @HouseholdId, @TokenHash, @CreatedAt, @ExpiresAt)",
            new
            {
                Id = Guid.NewGuid(),
                HouseholdId = householdId,
                TokenHash = tokenHash,
                CreatedAt = createdAt,
                ExpiresAt = expiresAt,
            },
            cancellationToken: ct));
    }

    /// <summary>
    /// Live token stats for a household: how many unexpired tokens it has and when the
    /// most recent one was created. Both are read in one round trip because the resend
    /// handler needs both.
    /// </summary>
    public async Task<LiveTokenStats> GetLiveStats(Guid householdId, DateTime now, CancellationToken ct)
    {
        await using var conn = await _source.OpenConnectionAsync(ct);
        return await conn.QuerySingleAsync<LiveTokenStats>(new CommandDefinition(
            "SELECT COUNT(*) AS LiveCount, MAX(created_at) AS NewestCreatedAt "
            + "FROM email_verifications "
            + "WHERE household_id = @householdId AND expires_at > @now",
            new { householdId, now },
            cancellationToken: ct));
    }

    /// <summary>Removes one token. Used when its mail could not be sent.</summary>
    public async Task DeleteByHash(string tokenHash, CancellationToken ct)
    {
        await using var conn = await _source.OpenConnectionAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(
            "DELETE FROM email_verifications WHERE token_hash = @tokenHash",
            new { tokenHash },
            cancellationToken: ct));
    }

    public async Task DeleteExpired(Guid householdId, DateTime now, CancellationToken ct)
    {
        await using var conn = await _source.OpenConnectionAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(
            "DELETE FROM email_verifications WHERE household_id = @householdId AND expires_at <= @now",
            new { householdId, now },
            cancellationToken: ct));
    }

    /// <summary>
    /// Atomically consume a live token and mark the household verified. Returns true on
    /// success; false if the token was unknown, expired, or already used.
    ///
    /// The DELETE ... RETURNING step is what makes a token single-use. Two requests with
    /// the same token can both run, but the row lock lets only one of them delete the row
    /// and get the household id back. The other gets no row and answers 400. The update
    /// and the clean-up of the household's other tokens commit with that delete or not at
    /// all. Read committed is enough: the guarantee comes from the row lock.
    /// </summary>
    public async Task<bool> ConsumeToken(string tokenHash, DateTime now, CancellationToken ct)
    {
        await using var conn = await _source.OpenConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(System.Data.IsolationLevel.ReadCommitted, ct);

        var householdId = await conn.QuerySingleOrDefaultAsync<Guid?>(new CommandDefinition(
            "DELETE FROM email_verifications "
            + "WHERE token_hash = @tokenHash AND expires_at > @now "
            + "RETURNING household_id",
            new { tokenHash, now },
            transaction: tx,
            cancellationToken: ct));

        if (householdId is null)
        {
            await tx.RollbackAsync(ct);
            return false;
        }

        // COALESCE preserves an existing timestamp when a parent re-verifies (edge case:
        // two live tokens, two devices, same minute). The "confirmed at" moment is the
        // first time it happened.
        await conn.ExecuteAsync(new CommandDefinition(
            "UPDATE households SET email_verified_at = COALESCE(email_verified_at, @now) "
            + "WHERE id = @householdId",
            new { householdId = householdId.Value, now },
            transaction: tx,
            cancellationToken: ct));

        // Remove every other token for this household. A resend that was in flight loses
        // its grace because the account is now confirmed; the resend route also returns
        // 204 without issuing a message when the household is already verified.
        await conn.ExecuteAsync(new CommandDefinition(
            "DELETE FROM email_verifications WHERE household_id = @householdId",
            new { householdId = householdId.Value },
            transaction: tx,
            cancellationToken: ct));

        await tx.CommitAsync(ct);
        return true;
    }
}

/// <summary>Row returned by <see cref="EmailVerificationStore.GetLiveStats"/>.</summary>
internal sealed class LiveTokenStats
{
    public int LiveCount { get; set; }
    public DateTime? NewestCreatedAt { get; set; }
}
