using System.Text.Json;
using Dapper;
using Npgsql;
using PipQuiz.Api.Children;
using PipQuiz.Api.Pip;
using PipQuiz.Api.Play.Rewards;
using static PipQuiz.Api.Play.PlayEndpoints;

namespace PipQuiz.Api.Play;

internal sealed class PlaySessions(
    NpgsqlDataSource source, PlayCatalog catalog, TimeProvider clock,
    IEnumerable<IItemScorer> itemScorers, IEnumerable<IRewardGranter> granters)
{
    private readonly Dictionary<string, IItemScorer> scorers = itemScorers.ToDictionary(s => s.Renderer);

    private sealed class Session
    {
        public Guid Id { get; init; }
        public Guid ChildId { get; init; }
        public required string ActivityId { get; init; }
        public required string AgeBand { get; init; }
        public int Level { get; init; }
        public int ItemIndex { get; init; }
        public string? NodeId { get; init; }
        public DateTime ItemShownAt { get; init; }
        public DateTime ExpiresAt { get; init; }
        public required string Status { get; init; }
        public int Hints { get; init; }
        public int Misses { get; init; }

        public PlayItem Current(PlayLevel level) =>
            NodeId is null ? level.Items[ItemIndex] : level.Items.Single(item => item.Id == NodeId);
        public RewardContext Reward(DateTime now) => new(ChildId, Id, ActivityId, Level, now);
    }

    private static IResult SelectChild() => Problem(409, "Pick who is playing on the account page.");
    private static IResult MissingLevel() => Problem(404, "This level is unavailable for this age band.");

    private static int StartingLevel(string band) => band == "scout" ? 2 : 1;

    public async Task<IResult> Activity(HttpContext http, string id)
    {
        var child = await http.ActiveChildAsync(source, http.RequestAborted);
        if (child is null) return SelectChild();
        var levels = catalog.Levels(id, child.AgeBand).ToArray();
        if (levels.Length == 0) return MissingLevel();
        await using var conn = await source.OpenConnectionAsync(http.RequestAborted);
        var progress = (await conn.QueryAsync<(int Level, int Stars)>(
            "SELECT level, best_stars FROM progress WHERE child_id = @child AND activity_id = @id",
            new { child = child.Id, id })).ToDictionary(row => row.Level, row => row.Stars);
        var startingLevel = Math.Min(StartingLevel(child.AgeBand), levels[^1].Level);
        return Results.Ok(new { activityId = id, levels[0].Title, startingLevel, levels = levels.Select(l => new
        {
            l.Level, unlocked = l.Level <= startingLevel || progress.GetValueOrDefault(l.Level) > 0 || progress.GetValueOrDefault(l.Level - 1) > 0,
            bestStars = progress.GetValueOrDefault(l.Level)
        }) });
    }

    public async Task<IResult> Start(HttpContext http, StartRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.ActivityId) || request.Level < 1)
            return Problem(400, "Choose an activity and a level.");
        var child = await http.ActiveChildAsync(source, http.RequestAborted);
        if (child is null) return SelectChild();

        await using var conn = await source.OpenConnectionAsync(http.RequestAborted);
        await using var tx = await conn.BeginTransactionAsync(http.RequestAborted);
        // All play writes lock the child before the session. Starts and reward calls for siblings
        // stay independent, and simultaneous starts for this child see the same checkpoint.
        var band = await LockChild(conn, tx, child);
        if (band is null) return SelectChild();
        var key = new { childId = child.Id, request.ActivityId, request.Level };
        var session = await conn.QuerySingleOrDefaultAsync<Session>("""
            SELECT * FROM sessions WHERE child_id = @childId AND activity_id = @activityId
                AND level = @level AND status = 'active'
            """, key, tx);
        if (request.ResumeSessionId is Guid expected && session?.Id != expected)
            return Problem(409, "That saved game is no longer in progress. Go back to your games.");
        var level = catalog.Find(request.ActivityId, session?.AgeBand ?? band, request.Level);
        if (level is null) return MissingLevel();
        var now = clock.GetUtcNow().UtcDateTime;
        var expires = now.AddHours(4);
        var resumed = session is not null;
        if (session is null)
        {
            if (request.Level > StartingLevel(band) && !await conn.ExecuteScalarAsync<bool>("""
                SELECT EXISTS(SELECT 1 FROM progress WHERE child_id = @childId AND activity_id = @activityId
                    AND level IN (@level - 1, @level) AND best_stars >= 1)
                """, key, tx))
                return Problem(403, "Finish the previous level to open this one.");
            var unfinished = await conn.ExecuteScalarAsync<bool>(
                "SELECT status = 'active' FROM sessions WHERE child_id = @childId ORDER BY started_at DESC, completed_at DESC NULLS FIRST LIMIT 1", key, tx);
            session = await conn.QuerySingleAsync<Session>("""
                INSERT INTO sessions(id, child_id, activity_id, age_band, level, item_shown_at, status, started_at, expires_at)
                VALUES(@id, @childId, @activityId, @band, @level, @now, 'active', @now, @expires) RETURNING *
                """, new { id = Guid.NewGuid(), key.childId, key.ActivityId, band, key.Level, now, expires }, tx);
            foreach (var granter in granters) await granter.OnStart(conn, tx, session.Reward(now), unfinished);
        }
        else
        {
            await conn.ExecuteAsync("UPDATE sessions SET expires_at = @expires, item_shown_at = @now WHERE id = @id",
                new { session.Id, expires, now }, tx);
        }

        var next = await conn.ExecuteScalarAsync<long>(
            "SELECT COALESCE(MAX(client_seq)::bigint, 0) + 1 FROM attempts WHERE session_id = @id", new { session.Id }, tx);
        // The last attempt before a hint issued the item it belongs to. Only
        // return a flag, never a previous response, item body or answer key.
        var item = session.Current(level);
        var hinted = session.Hints > 0 && await conn.ExecuteScalarAsync<bool>("""
            SELECT COALESCE((
                SELECT result #>> '{item,id}' FROM attempts
                WHERE session_id = @id AND kind = 'attempt' AND client_seq < (
                    SELECT MAX(client_seq) FROM attempts WHERE session_id = @id AND kind = 'hint'
                ) ORDER BY client_seq DESC LIMIT 1
            ), @first) = @current
            """, new { session.Id, first = level.Items[0].Id, current = item.Id }, tx);
        await tx.CommitAsync();
        // Supplies a fresh sequence after reload without changing the frozen JSON body.
        http.Response.Headers["X-Play-Next-Seq"] = next.ToString(System.Globalization.CultureInfo.InvariantCulture);
        if (hinted) http.Response.Headers["X-Play-Item-Hinted"] = "1";
        return Results.Json(new { sessionId = session.Id, item, resumed }, statusCode: 201);
    }

    private static Task<string?> LockChild(NpgsqlConnection conn, NpgsqlTransaction tx, Child child) =>
        conn.QuerySingleOrDefaultAsync<string>("SELECT age_band FROM children WHERE id = @id AND household_id = @householdId FOR UPDATE",
            new { child.Id, child.HouseholdId }, tx);

    public async Task<IResult> ChangePictures(HttpContext http, Guid id, string itemId)
    {
        var child = await http.ActiveChildAsync(source, http.RequestAborted);
        if (child is null) return SelectChild();
        await using var conn = await source.OpenConnectionAsync(http.RequestAborted);
        await using var tx = await conn.BeginTransactionAsync(http.RequestAborted);
        await LockChild(conn, tx, child);
        var session = await conn.QuerySingleOrDefaultAsync<Session>("SELECT * FROM sessions WHERE id=@id FOR UPDATE", new { id }, tx);
        if (CheckOwner(session, child) is { } error) return error;
        var now = clock.GetUtcNow().UtcDateTime;
        if (session!.ActivityId != "focus" || session.Status != "active" || session.ExpiresAt <= now)
            return Problem(409, "Open Focus Find again.");
        var level = catalog.Find("focus", session.AgeBand, session.Level)!;
        var current = session.Current(level);
        if (current.Id == itemId)
        {
            current = level.Items[(Array.IndexOf(level.Items, current) + 1) % level.Items.Length];
            await conn.ExecuteAsync("UPDATE sessions SET node_id=@node, item_shown_at=@now WHERE id=@id",
                new { node = current.Id, now, id }, tx);
        }
        await tx.CommitAsync();
        return Results.Ok(current);
    }

    public async Task<IResult> Complete(HttpContext http, Guid id)
    {
        var child = await http.ActiveChildAsync(source, http.RequestAborted);
        await using var conn = await source.OpenConnectionAsync(http.RequestAborted);
        var session = await conn.QuerySingleOrDefaultAsync<Session>("SELECT * FROM sessions WHERE id = @id", new { id });
        var error = CheckOwner(session, child);
        if (error is not null) return error;
        return session!.Status == "completed" ? Results.Ok() : Problem(409, "Finish the items first.");
    }

    private static IResult? CheckOwner(Session? session, Child? child)
    {
        if (session is null) return Problem(404, "This play session could not be found.");
        return session.ChildId == child?.Id ? null : Problem(403, "That session belongs to another player.");
    }

    public async Task<IResult> Write(HttpContext http, Guid id, int seq, JsonElement response, string kind)
    {
        if (seq < 1) return Problem(400, "Use a positive sequence number.");
        var child = await http.ActiveChildAsync(source, http.RequestAborted);
        await using var conn = await source.OpenConnectionAsync(http.RequestAborted);
        await using var tx = await conn.BeginTransactionAsync(http.RequestAborted);
        if (child is not null) await LockChild(conn, tx, child);
        var session = await conn.QuerySingleOrDefaultAsync<Session>("SELECT * FROM sessions WHERE id = @id", new { id }, tx);
        var error = CheckOwner(session, child);
        if (error is not null) return error;
        var now = clock.GetUtcNow().UtcDateTime;
        if (session!.Status == "active" && now >= session.ExpiresAt)
            return Problem(410, "Open the activity again to resume this item.");

        var args = new { id, seq, kind, json = response.GetRawText() };
        var prior = await conn.QuerySingleOrDefaultAsync<StoredResult>("""
            SELECT result::text AS json, (kind = @kind AND response = CAST(@json AS jsonb)) AS matches
            FROM attempts WHERE session_id = @id AND client_seq = @seq
            """, args, tx);
        if (prior is not null)
            return prior.Matches ? JsonResult(prior.Json) : Problem(409, "This turn already has a different response.");
        if (session.Status == "completed") return Problem(409, "This level is already finished.");

        var level = catalog.Find(session.ActivityId, session.AgeBand, session.Level)!;
        var item = session.Current(level);
        if (session.ActivityId == "focus" && kind == "attempt" && response.TryGetProperty("itemId", out var shown)
            && (shown.ValueKind != JsonValueKind.String || shown.GetString() != item.Id))
            return Problem(409, "The pictures changed. Open this board again.");
        var correct = false;
        object result;
        if (kind == "hint")
        {
            await conn.ExecuteAsync("UPDATE sessions SET hints = hints + 1 WHERE id = @id", new { id }, tx);
            result = new { item.Hint };
        }
        else
        {
            var score = scorers[item.Renderer].Score(item, catalog.Answer(item.Id), response, session.ItemShownAt, now);
            correct = score.Correct;
            result = await ApplyScore(conn, tx, session, level, item, score, now);
        }
        var json = JsonSerializer.Serialize(result, JsonSerializerOptions.Web);
        await conn.ExecuteAsync("""
            INSERT INTO attempts(id, session_id, client_seq, kind, response, correct, result, created_at)
            VALUES(@attemptId, @id, @seq, @kind, CAST(@response AS jsonb), @correct, CAST(@json AS jsonb), @now)
            """, new { attemptId = Guid.NewGuid(), id, seq, kind, response = args.json, correct, json, now }, tx);
        await tx.CommitAsync();
        return JsonResult(json);
    }

    private sealed record StoredResult(string Json, bool Matches);
    private static IResult JsonResult(string json) => Results.Content(json, "application/json");

    private async Task<object> ApplyScore(NpgsqlConnection conn, NpgsqlTransaction tx, Session session,
        PlayLevel level, PlayItem item, ItemScore score, DateTime now)
    {
        var index = session.ItemIndex;
        PlayItem? next = item;
        if (score.Correct)
        {
            await PipAssistance.MarkSolved(conn, tx, session.Id, item.Id, now);
            index++;
            if (score.NextNodeId is not null)
                next = level.Items.Single(i => i.Id == score.NextNodeId);
            else if (session.ActivityId == "focus" && index < level.Items.Length)
                next = level.Items[(Array.IndexOf(level.Items, item) + 1) % level.Items.Length];
            else if (session.NodeId is null && index < level.Items.Length)
                next = level.Items[index];
            else
                next = null;
        }
        else if (score.RetryNodeId is not null)
            next = level.Items.Single(i => i.Id == score.RetryNodeId);
        var cleared = next is null;
        var stars = Scoring.Stars(level.Items.Length, session.Misses, session.Hints, cleared);
        await conn.ExecuteAsync("""
            UPDATE sessions SET item_index = @index, node_id = @node, misses = misses + @miss,
                item_shown_at = CASE WHEN @cleared THEN item_shown_at ELSE @now END,
                status = CASE WHEN @cleared THEN 'completed' ELSE 'active' END,
                completed_at = CASE WHEN @cleared THEN @now END WHERE id = @id
            """, new { session.Id, index, node = score.Correct ? (session.ActivityId == "focus" ? next?.Id : score.NextNodeId) : score.RetryNodeId ?? session.NodeId,
                miss = score.Correct ? 0 : 1, now, cleared }, tx);
        if (cleared)
        {
            await conn.ExecuteAsync("""
                INSERT INTO progress(child_id, activity_id, level, best_stars, clears, first_cleared_at, last_cleared_at)
                VALUES (@childId, @activityId, @level, @stars, 1, @now, @now)
                ON CONFLICT (child_id, activity_id, level) DO UPDATE SET
                    best_stars = GREATEST(progress.best_stars, EXCLUDED.best_stars),
                    clears = progress.clears + 1, last_cleared_at = EXCLUDED.last_cleared_at
                """, new { session.ChildId, session.ActivityId, session.Level, stars, now }, tx);
            foreach (var granter in granters) await granter.OnClear(conn, tx, session.Reward(now), stars);
        }
        return new { score.Correct, coaching = score.Coaching ?? (cleared ? "You finished the level!" :
            score.Correct ? "Try the next one." : "Take another look and try again."),
            item = next, finishedItem = score.Correct, levelCleared = cleared, stars };
    }
}
