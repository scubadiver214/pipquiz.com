using Dapper;
using Npgsql;

namespace PipQuiz.Api.Auth;

/// <summary>
/// Reset tokens, and the rule that three different addresses in a minute pauses
/// recovery for that caller for five minutes. The pause is per caller IP. A global
/// pause would let one bot turn the feature off for every parent.
/// </summary>
internal sealed class PasswordRecoveryStore
{
    public const int MaxDistinctPerWindow = 3;
    public static readonly TimeSpan Window = TimeSpan.FromMinutes(1);
    public static readonly TimeSpan Pause = TimeSpan.FromMinutes(5);
    public static readonly TimeSpan TokenLifetime = TimeSpan.FromHours(1);
    public static readonly TimeSpan QuietPeriod = TimeSpan.FromSeconds(60);

    private readonly NpgsqlDataSource _source;

    public PasswordRecoveryStore(NpgsqlDataSource source)
    {
        _source = source;
    }

    /// <summary>
    /// Records <paramref name="email"/> for <paramref name="callerIp"/>. Returns null when
    /// the caller may continue, or the moment the pause ends when they may not. The fourth
    /// different address in <see cref="Window"/> starts the pause and is itself refused.
    /// Repeating an address already seen in the window does not count as a new one.
    /// </summary>
    public async Task<DateTime?> NoteSubmission(
        string callerIp, string email, DateTime now, CancellationToken ct)
    {
        await using var conn = await _source.OpenConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        await conn.ExecuteAsync(new CommandDefinition(
            "INSERT INTO recovery_pauses (caller_ip, paused_until) VALUES (@callerIp, @open) "
            + "ON CONFLICT (caller_ip) DO NOTHING",
            new { callerIp, open = DateTime.UnixEpoch },
            transaction: tx,
            cancellationToken: ct));

        var pausedUntil = await conn.ExecuteScalarAsync<DateTime>(new CommandDefinition(
            "SELECT paused_until FROM recovery_pauses WHERE caller_ip = @callerIp FOR UPDATE",
            new { callerIp },
            transaction: tx,
            cancellationToken: ct));

        if (pausedUntil > now)
        {
            await tx.CommitAsync(ct);
            return pausedUntil;
        }

        var windowStart = now - Window;
        await conn.ExecuteAsync(new CommandDefinition(
            "DELETE FROM recovery_submissions WHERE caller_ip = @callerIp AND created_at < @windowStart",
            new { callerIp, windowStart },
            transaction: tx,
            cancellationToken: ct));

        var seen = await conn.ExecuteScalarAsync<bool>(new CommandDefinition(
            "SELECT EXISTS(SELECT 1 FROM recovery_submissions WHERE caller_ip = @callerIp AND email = @email)",
            new { callerIp, email },
            transaction: tx,
            cancellationToken: ct));

        if (!seen)
        {
            var distinct = await conn.ExecuteScalarAsync<int>(new CommandDefinition(
                "SELECT COUNT(DISTINCT email) FROM recovery_submissions WHERE caller_ip = @callerIp",
                new { callerIp },
                transaction: tx,
                cancellationToken: ct));
            if (distinct >= MaxDistinctPerWindow)
            {
                var until = now + Pause;
                await conn.ExecuteAsync(new CommandDefinition(
                    "UPDATE recovery_pauses SET paused_until = @until WHERE caller_ip = @callerIp",
                    new { callerIp, until },
                    transaction: tx,
                    cancellationToken: ct));
                await tx.CommitAsync(ct);
                return until;
            }
        }

        await conn.ExecuteAsync(new CommandDefinition(
            "INSERT INTO recovery_submissions (id, caller_ip, email, created_at) "
            + "VALUES (@id, @callerIp, @email, @now)",
            new { id = Guid.NewGuid(), callerIp, email, now },
            transaction: tx,
            cancellationToken: ct));
        await tx.CommitAsync(ct);
        return null;
    }

    /// <summary>False when this household was mailed a link during <see cref="QuietPeriod"/>.</summary>
    public async Task<bool> ShouldSend(Guid householdId, DateTime now, CancellationToken ct)
    {
        await using var conn = await _source.OpenConnectionAsync(ct);
        var newest = await conn.ExecuteScalarAsync<DateTime?>(new CommandDefinition(
            "SELECT MAX(created_at) FROM password_resets WHERE household_id = @householdId",
            new { householdId },
            cancellationToken: ct));
        return newest is not DateTime created || now - created >= QuietPeriod;
    }

    /// <summary>Replaces any previous link for this household with one new token.</summary>
    public async Task InsertToken(
        Guid householdId, string tokenHash, DateTime now, DateTime expiresAt, CancellationToken ct)
    {
        await using var conn = await _source.OpenConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(
            "DELETE FROM password_resets WHERE household_id = @householdId",
            new { householdId },
            transaction: tx,
            cancellationToken: ct));
        await conn.ExecuteAsync(new CommandDefinition(
            "INSERT INTO password_resets (id, household_id, token_hash, created_at, expires_at) "
            + "VALUES (@id, @householdId, @tokenHash, @now, @expiresAt)",
            new { id = Guid.NewGuid(), householdId, tokenHash, now, expiresAt },
            transaction: tx,
            cancellationToken: ct));
        await tx.CommitAsync(ct);
    }

    public async Task DeleteByHash(string tokenHash, CancellationToken ct)
    {
        await using var conn = await _source.OpenConnectionAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(
            "DELETE FROM password_resets WHERE token_hash = @tokenHash",
            new { tokenHash },
            cancellationToken: ct));
    }

    /// <summary>
    /// Consumes a live token, stores the new password hash, and marks the email confirmed
    /// if it was not already. Returns false when the token is unknown, used, or expired.
    /// </summary>
    public async Task<Guid?> Consume(
        string tokenHash, string passwordHash, DateTime now, CancellationToken ct)
    {
        await using var conn = await _source.OpenConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        var householdId = await conn.QuerySingleOrDefaultAsync<Guid?>(new CommandDefinition(
            "DELETE FROM password_resets WHERE token_hash = @tokenHash AND expires_at > @now "
            + "RETURNING household_id",
            new { tokenHash, now },
            transaction: tx,
            cancellationToken: ct));
        if (householdId is null)
        {
            await tx.CommitAsync(ct);
            return null;
        }

        await conn.ExecuteAsync(new CommandDefinition(
            "UPDATE households SET password_hash = @passwordHash, "
            + "email_verified_at = COALESCE(email_verified_at, @now) WHERE id = @id",
            new { id = householdId, passwordHash, now },
            transaction: tx,
            cancellationToken: ct));
        await conn.ExecuteAsync(new CommandDefinition(
            "DELETE FROM password_resets WHERE household_id = @id",
            new { id = householdId },
            transaction: tx,
            cancellationToken: ct));
        await tx.CommitAsync(ct);
        return householdId;
    }
}
