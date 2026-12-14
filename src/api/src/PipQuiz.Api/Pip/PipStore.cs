using Dapper;
using Npgsql;

namespace PipQuiz.Api.Pip;

internal sealed class PipPreferencesRow
{
    public Guid ChildId { get; set; }
    public bool Enabled { get; set; }
    public string Preset { get; set; } = "coach";
    public bool EducationalHints { get; set; }
    public bool InstructionalAnimations { get; set; }
    public bool FriendlyCheckIns { get; set; }
    public bool BreakReminders { get; set; }
    public bool Sound { get; set; }
    public bool Narration { get; set; }
    public bool Microphone { get; set; }
    public bool FreeText { get; set; }
    public bool AiConversations { get; set; }
    public int RetentionDays { get; set; }
    public string? PreferredHelp { get; set; }
    public Dictionary<string, string> PreferredHelpByActivity { get; } = [];
    public bool RandomAppearances { get; set; }
    public bool GameRecommendations { get; set; }
    public bool AchievementCelebrations { get; set; }
    public bool PersistHistory { get; set; }
    public string Animations { get; set; } = "full";
    public string Frequency { get; set; } = "normal";
    public DateTime? DismissedUntil { get; set; }
    public string[] RecentStarterIds { get; set; } = [];
    public DateTime UpdatedAt { get; set; }
}

internal sealed class PipConversationRow
{
    public Guid Id { get; set; }
    public Guid ChildId { get; set; }
    public string Trigger { get; set; } = "";
    public string Status { get; set; } = "";
    public DateTime StartedAt { get; set; }
    public DateTime? EndedAt { get; set; }
}

internal sealed class PipMessageRow
{
    public Guid Id { get; set; }
    public Guid ConversationId { get; set; }
    public string Sender { get; set; } = "";
    public string Body { get; set; } = "";
    public DateTime CreatedAt { get; set; }
}

internal sealed class PipEventRow
{
    public Guid Id { get; set; }
    public Guid ChildId { get; set; }
    public string Kind { get; set; } = "";
    public string? ActivityId { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? ConsumedAt { get; set; }
}

/// <summary>Dapper access for Pip rows. Every statement that reads a child also carries that child id.</summary>
internal static class PipStore
{
    public static async Task<PipPreferencesRow> GetOrCreatePreferences(
        NpgsqlDataSource source, Guid childId, DateTime now, CancellationToken ct)
    {
        await using var conn = await source.OpenConnectionAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(
            "INSERT INTO pip_preferences (child_id, updated_at) VALUES (@childId, @now) ON CONFLICT (child_id) DO NOTHING",
            new { childId, now },
            cancellationToken: ct));
        return await conn.QuerySingleAsync<PipPreferencesRow>(new CommandDefinition(
            "SELECT * FROM pip_preferences WHERE child_id = @childId", new { childId }, cancellationToken: ct));
    }

    // One grouping per activity and a separate profile total for older clients.
    // Derive both on read so changing permissions, retention or history applies immediately.
    public static async Task LoadPreferredHelp(NpgsqlDataSource source, PipPreferencesRow row, DateTime now, CancellationToken ct)
    {
        await using var conn = await source.OpenConnectionAsync(ct);
        var suggestions = await conn.QueryAsync<(string? Activity, string Kind)>(new CommandDefinition("""
            SELECT DISTINCT ON (s.activity_id) s.activity_id, a.kind FROM pip_assistance a
            JOIN sessions s ON a.session_id = s.id
            JOIN pip_preferences p ON p.child_id = s.child_id
            WHERE s.child_id = @childId AND p.persist_history AND p.enabled AND p.educational_hints
                AND (a.kind <> 'visual' OR p.instructional_animations)
                AND a.created_at > @now - p.retention_days * interval '24 hours'
                AND a.accepted_at IS NOT NULL
            GROUP BY GROUPING SETS ((s.activity_id, a.kind), (a.kind))
            HAVING count(a.solved_at) > 0
            ORDER BY s.activity_id, count(a.solved_at)::decimal/count(*) DESC, max(a.accepted_at) DESC, a.kind
            """, new { row.ChildId, now }, cancellationToken: ct));
        foreach (var (activity, kind) in suggestions)
        {
            if (activity is null) row.PreferredHelp = kind;
            else row.PreferredHelpByActivity[activity] = kind;
        }
    }

    public static async Task<PipPreferencesRow?> UpdatePreferences(
        NpgsqlDataSource source, PipPreferencesRow before, PutPipPreferencesRequest values,
        DateTime now, CancellationToken ct)
    {
        await using var conn = await source.OpenConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);
        // Purge before an extension so previously expired records cannot reappear.
        if (values.RetentionDays > before.RetentionDays)
        {
            await conn.ExecuteAsync(new CommandDefinition(
                "SELECT child_id FROM pip_preferences WHERE child_id = @childId FOR UPDATE",
                new { before.ChildId }, tx, cancellationToken: ct));
            await PipRetention.Purge(conn, before.ChildId, now, ct, tx);
        }
        // Never let a concurrent write restore a permission that was just revoked.
        var updated = await conn.QuerySingleOrDefaultAsync<PipPreferencesRow>(new CommandDefinition("""
            UPDATE pip_preferences SET enabled = @enabled, random_appearances = @randomAppearances,
                game_recommendations = @gameRecommendations, achievement_celebrations = @achievementCelebrations,
                persist_history = @persistHistory, animations = @animations, frequency = @frequency,
                preset = @preset, educational_hints = @educationalHints, instructional_animations = @instructionalAnimations,
                friendly_check_ins = @friendlyCheckIns, break_reminders = @breakReminders, sound = @sound,
                narration = @narration, microphone = @microphone, free_text = @freeText,
                ai_conversations = @aiConversations, retention_days = @retentionDays, updated_at = @now
            WHERE child_id = @childId AND free_text = @oldText AND ai_conversations = @oldAi AND microphone = @oldMic
                AND retention_days = @oldRetentionDays
            RETURNING *
            """, new
            {
                before.ChildId, oldText = before.FreeText, oldAi = before.AiConversations, oldMic = before.Microphone,
                oldRetentionDays = before.RetentionDays,
                values.Enabled, values.RandomAppearances, values.GameRecommendations, values.AchievementCelebrations,
                values.PersistHistory, values.Animations, values.Frequency, values.Preset, values.EducationalHints,
                values.InstructionalAnimations, values.FriendlyCheckIns, values.BreakReminders, values.Sound,
                values.Narration, values.Microphone, values.FreeText, values.AiConversations, values.RetentionDays, now,
            }, tx, cancellationToken: ct));
        if (updated is null) return null;
        if (updated.RetentionDays < before.RetentionDays)
            await PipRetention.Purge(conn, before.ChildId, now, ct, tx);
        await tx.CommitAsync(ct);
        return updated;
    }

    public static async Task SetDismissedUntil(
        NpgsqlDataSource source, Guid childId, DateTime until, DateTime now, CancellationToken ct)
    {
        await using var conn = await source.OpenConnectionAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(
            "UPDATE pip_preferences SET dismissed_until = @until, updated_at = @now WHERE child_id = @childId",
            new { childId, until, now },
            cancellationToken: ct));
    }

    public static async Task SetRecentStarters(
        NpgsqlDataSource source, Guid childId, string[] ids, DateTime now, CancellationToken ct)
    {
        await using var conn = await source.OpenConnectionAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(
            "UPDATE pip_preferences SET recent_starter_ids = @ids, updated_at = @now WHERE child_id = @childId",
            new { childId, ids, now },
            cancellationToken: ct));
    }

    public static async Task<IReadOnlyList<PipConversationRow>> ListConversations(
        NpgsqlDataSource source, Guid childId, DateTime? from, DateTime? to, DateTime now, CancellationToken ct)
    {
        await using var conn = await source.OpenConnectionAsync(ct);
        await PipRetention.Purge(conn, childId, now, ct);
        var rows = await conn.QueryAsync<PipConversationRow>(new CommandDefinition(
            "SELECT id, child_id, trigger, status, started_at, ended_at FROM pip_conversations "
            + "WHERE child_id = @childId "
            + "AND (@from::timestamptz IS NULL OR started_at >= @from) "
            + "AND (@to::timestamptz IS NULL OR started_at < @to) "
            + "ORDER BY started_at DESC",
            new { childId, from, to },
            cancellationToken: ct));
        return rows.AsList();
    }

    public static async Task<PipConversationRow?> GetConversation(
        NpgsqlDataSource source, Guid childId, Guid conversationId, DateTime now, CancellationToken ct)
    {
        await using var conn = await source.OpenConnectionAsync(ct);
        return await conn.QuerySingleOrDefaultAsync<PipConversationRow>(new CommandDefinition(
            """
            SELECT c.id, c.child_id, c.trigger, c.status, c.started_at, c.ended_at
            FROM pip_conversations c JOIN pip_preferences p ON p.child_id = c.child_id
            WHERE c.id = @conversationId AND c.child_id = @childId
                AND c.started_at > @now - p.retention_days * interval '24 hours'
            """, new { conversationId, childId, now },
            cancellationToken: ct));
    }

    public static async Task<IReadOnlyList<PipMessageRow>> ListMessages(
        NpgsqlDataSource source, Guid conversationId, CancellationToken ct)
    {
        await using var conn = await source.OpenConnectionAsync(ct);
        var rows = await conn.QueryAsync<PipMessageRow>(new CommandDefinition(
            "SELECT id, conversation_id, sender, body, created_at FROM pip_messages "
            + "WHERE conversation_id = @conversationId ORDER BY created_at ASC",
            new { conversationId },
            cancellationToken: ct));
        return rows.AsList();
    }

    public static async Task<int> CountPipMessages(
        NpgsqlDataSource source, Guid conversationId, CancellationToken ct)
    {
        await using var conn = await source.OpenConnectionAsync(ct);
        return await conn.ExecuteScalarAsync<int>(new CommandDefinition(
            "SELECT COUNT(*) FROM pip_messages WHERE conversation_id = @conversationId AND sender = 'pip'",
            new { conversationId },
            cancellationToken: ct));
    }

    public static async Task<int> CountMessages(
        NpgsqlDataSource source, Guid conversationId, CancellationToken ct)
    {
        await using var conn = await source.OpenConnectionAsync(ct);
        return await conn.ExecuteScalarAsync<int>(new CommandDefinition(
            "SELECT COUNT(*) FROM pip_messages WHERE conversation_id = @conversationId",
            new { conversationId },
            cancellationToken: ct));
    }

    public static async Task EndOpenAndMaybeInsert(
        NpgsqlDataSource source,
        Guid childId,
        Guid? conversationId,
        string? trigger,
        Guid? pipMessageId,
        string? pipBody,
        string[] recentIds,
        bool persist,
        DateTime now,
        CancellationToken ct)
    {
        await using var conn = await source.OpenConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);
        var allowed = await conn.ExecuteScalarAsync<bool>(new CommandDefinition(
            "SELECT enabled AND persist_history FROM pip_preferences WHERE child_id = @childId FOR UPDATE",
            new { childId }, tx, cancellationToken: ct));
        await conn.ExecuteAsync(new CommandDefinition(
            "UPDATE pip_conversations SET status = 'ended', ended_at = @now "
            + "WHERE child_id = @childId AND status = 'open'",
            new { childId, now },
            tx,
            cancellationToken: ct));
        if (persist && allowed && conversationId is Guid id && trigger is not null && pipMessageId is Guid messageId && pipBody is not null)
        {
            await conn.ExecuteAsync(new CommandDefinition(
                "INSERT INTO pip_conversations (id, child_id, trigger, status, started_at, ended_at) "
                + "VALUES (@id, @childId, @trigger, 'open', @now, NULL)",
                new { id, childId, trigger, now },
                tx,
                cancellationToken: ct));
            await conn.ExecuteAsync(new CommandDefinition(
                "INSERT INTO pip_messages (id, conversation_id, sender, body, created_at) "
                + "VALUES (@messageId, @id, 'pip', @pipBody, @now)",
                new { messageId, id, pipBody, now },
                tx,
                cancellationToken: ct));
        }

        await conn.ExecuteAsync(new CommandDefinition(
            "UPDATE pip_preferences SET recent_starter_ids = @recentIds, updated_at = @now WHERE child_id = @childId",
            new { childId, recentIds, now },
            tx,
            cancellationToken: ct));
        await tx.CommitAsync(ct);
    }

    public static async Task<bool> AppendTurn(
        NpgsqlDataSource source,
        Guid childId,
        DateTime preferencesVersion,
        Guid conversationId,
        Guid childMessageId,
        string childBody,
        Guid pipMessageId,
        string pipBody,
        bool end,
        DateTime now,
        DateTime pipAt,
        CancellationToken ct)
    {
        await using var conn = await source.OpenConnectionAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);
        // Lock preferences first, just like a new chat, then verify the conversation
        // is still open and belongs to this profile before storing either message.
        var retention = await conn.ExecuteScalarAsync<int>(new CommandDefinition("""
            SELECT retention_days FROM pip_preferences
            WHERE child_id = @childId AND enabled AND persist_history AND updated_at = @preferencesVersion
            FOR SHARE
            """, new { childId, preferencesVersion }, tx, cancellationToken: ct));
        if (retention == 0 || !await conn.ExecuteScalarAsync<bool>(new CommandDefinition("""
            SELECT true FROM pip_conversations
            WHERE id = @conversationId AND child_id = @childId AND status = 'open'
                AND started_at > @cutoff
            FOR UPDATE
            """, new { childId, conversationId, cutoff = now.AddDays(-retention) }, tx, cancellationToken: ct)))
            return false;
        await conn.ExecuteAsync(new CommandDefinition(
            "INSERT INTO pip_messages (id, conversation_id, sender, body, created_at) "
            + "VALUES (@childMessageId, @conversationId, 'child', @childBody, @now)",
            new { childMessageId, conversationId, childBody, now },
            tx,
            cancellationToken: ct));
        await conn.ExecuteAsync(new CommandDefinition(
            "INSERT INTO pip_messages (id, conversation_id, sender, body, created_at) "
            + "VALUES (@pipMessageId, @conversationId, 'pip', @pipBody, @pipAt)",
            new { pipMessageId, conversationId, pipBody, pipAt },
            tx,
            cancellationToken: ct));
        if (end)
        {
            await conn.ExecuteAsync(new CommandDefinition(
                "UPDATE pip_conversations SET status = 'ended', ended_at = @now "
                + "WHERE id = @conversationId AND status = 'open'",
                new { conversationId, now },
                tx,
                cancellationToken: ct));
        }

        await tx.CommitAsync(ct);
        return true;
    }

    public static async Task<bool> DeleteConversation(
        NpgsqlDataSource source, Guid childId, Guid conversationId, CancellationToken ct)
    {
        await using var conn = await source.OpenConnectionAsync(ct);
        var deleted = await conn.ExecuteAsync(new CommandDefinition(
            "DELETE FROM pip_conversations WHERE id = @conversationId AND child_id = @childId",
            new { conversationId, childId },
            cancellationToken: ct));
        return deleted > 0;
    }

    public static async Task DeleteAllConversations(
        NpgsqlDataSource source, Guid childId, CancellationToken ct)
    {
        await using var conn = await source.OpenConnectionAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(
            """
            DELETE FROM pip_conversations WHERE child_id = @childId;
            DELETE FROM report_samples r USING sessions s WHERE r.session_id=s.id
                AND s.child_id=@childId AND r.kind IN ('suggest','encourage');
            DELETE FROM pip_assistance a USING sessions s WHERE a.session_id = s.id AND s.child_id = @childId;
            """,
            new { childId },
            cancellationToken: ct));
    }

    public static async Task InsertEvent(
        NpgsqlConnection conn, NpgsqlTransaction tx, Guid id, Guid childId, string kind, string? activityId, DateTime now, CancellationToken ct)
    {
        await conn.ExecuteAsync(new CommandDefinition(
            "INSERT INTO pip_events (id, child_id, kind, activity_id, created_at, consumed_at) "
            + "VALUES (@id, @childId, @kind, @activityId, @now, NULL)",
            new { id, childId, kind, activityId, now },
            tx,
            cancellationToken: ct));
        await conn.ExecuteAsync(new CommandDefinition(
            "DELETE FROM pip_events WHERE child_id = @childId AND consumed_at IS NULL AND id NOT IN ("
            + "SELECT id FROM pip_events WHERE child_id = @childId AND consumed_at IS NULL "
            + "ORDER BY created_at DESC LIMIT @keep)",
            new { childId, keep = PipLimits.MaxUnconsumedEvents },
            tx,
            cancellationToken: ct));
    }

    public static async Task<IReadOnlyList<PipEventRow>> ListUnconsumed(
        NpgsqlDataSource source, Guid childId, CancellationToken ct)
    {
        await using var conn = await source.OpenConnectionAsync(ct);
        var rows = await conn.QueryAsync<PipEventRow>(new CommandDefinition(
            "SELECT id, child_id, kind, activity_id, created_at, consumed_at FROM pip_events "
            + "WHERE child_id = @childId AND consumed_at IS NULL ORDER BY created_at ASC",
            new { childId },
            cancellationToken: ct));
        return rows.AsList();
    }

    public static async Task<bool> ConsumeEvent(
        NpgsqlDataSource source, Guid childId, Guid eventId, DateTime now, CancellationToken ct)
    {
        await using var conn = await source.OpenConnectionAsync(ct);
        var updated = await conn.ExecuteAsync(new CommandDefinition(
            "UPDATE pip_events SET consumed_at = @now "
            + "WHERE id = @eventId AND child_id = @childId AND consumed_at IS NULL",
            new { eventId, childId, now },
            cancellationToken: ct));
        return updated > 0;
    }
}
