using System.Text.Json;
using Dapper;
using Npgsql;
using PipQuiz.Api.Auth;

namespace PipQuiz.Api.HintFeedback;

internal static class FeedbackEndpoints
{
    internal sealed record Rating(string Activity, string Surface, string Clue, bool? Helpful);
    internal sealed record Totals(string Activity, string Surface, string Clue, long Helpful, long Unhelpful);

    public static bool CanReview(HttpContext http, IConfiguration config) =>
        !http.IsChild() && http.AuthenticatedHousehold() is { EmailVerifiedAt: not null } parent &&
        AdminAccess.Listed(config, "Admin:Emails", parent.Email);

    public static async Task<bool> CanReviewAsync(HttpContext http, IConfiguration config, NpgsqlDataSource db) =>
        !http.IsChild() && http.AuthenticatedHousehold() is { EmailVerifiedAt: not null } parent &&
        await AdminAccess.IsAdmin(db, config, parent.Email, "Admin:Emails");

    public static void MapHintFeedback(this WebApplication app)
    {
        using var stream = typeof(FeedbackEndpoints).Assembly.GetManifestResourceStream("PipQuiz.HintFeedback.Clues")!;
        var clues = JsonSerializer.Deserialize<HashSet<string>>(stream)!;
        var activities = new HashSet<string> { "math", "sample", "focus", "shapes", "logic", "pencil",
            "hands", "memory", "stopgo", "kindness", "story", "pips", "pattern" };
        app.MapPut("/api/hint-feedback/{id:guid}", async (Guid id, Rating rating, NpgsqlDataSource db, CancellationToken ct) =>
        {
            if (id == Guid.Empty || !activities.Contains(rating.Activity) || !clues.Contains(rating.Clue)
                || rating.Surface is not ("game" or "coach") || rating.Helpful is null)
                return Results.BadRequest();
            await using var connection = await db.OpenConnectionAsync(ct);
            // The random receipt identifies this one rating, including retries or a changed vote.
            var count = await connection.ExecuteAsync(new CommandDefinition("""
                INSERT INTO hint_feedback (id,activity,surface,clue,helpful)
                VALUES (@id,@Activity,@Surface,@Clue,@Helpful)
                ON CONFLICT (id) DO UPDATE SET helpful=excluded.helpful
                WHERE (hint_feedback.activity,hint_feedback.surface,hint_feedback.clue) =
                      (excluded.activity,excluded.surface,excluded.clue)
                """, new { id, rating.Activity, rating.Surface, rating.Clue, rating.Helpful }, cancellationToken: ct));
            return count == 1 ? Results.NoContent() : Results.Conflict();
        }).RequireRateLimiting("hint-feedback");

        app.MapGet("/api/admin/hint-feedback", async (HttpContext http, IConfiguration config,
            NpgsqlDataSource db, int? days, CancellationToken ct) =>
        {
            http.Response.Headers.CacheControl = "private, no-store";
            if (!await CanReviewAsync(http, config, db)) return Results.Forbid();
            if (days is not (null or 0 or 7 or 30 or 90)) return Results.BadRequest();
            await using var connection = await db.OpenConnectionAsync(ct);
            var rows = await connection.QueryAsync<Totals>(new CommandDefinition("""
                SELECT activity, surface, clue, count(*) FILTER (WHERE helpful) AS helpful,
                    count(*) FILTER (WHERE NOT helpful) AS unhelpful
                FROM hint_feedback WHERE @days = 0 OR created_at >= now() - @days * interval '1 day'
                GROUP BY activity, surface, clue ORDER BY unhelpful DESC, helpful DESC, activity, surface, clue
                """, new { days = days ?? 30 }, cancellationToken: ct));
            return Results.Ok(rows);
        }).RequireParent();
    }
}
