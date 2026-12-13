using Dapper;
using Npgsql;
using PipQuiz.Api.Auth;
using PipQuiz.Api.Children;
using PipQuiz.Api.Avatar;

namespace PipQuiz.Api.Progress;

internal static class Scoreboard
{
    private sealed class Row
    {
        public Guid Id { get; init; }
        public required string DisplayName { get; init; }
        public string? Activity { get; init; }
        public int Stars { get; init; }
        public required string[] Badges { get; init; }
    }
    internal sealed record Preference(bool? ShowFamilyStars);

    public static async Task<IResult> Read(HttpContext http, NpgsqlDataSource source, IConfiguration config, CancellationToken ct)
    {
        var household = http.HouseholdId();
        var active = (await http.ActiveChildAsync(source, ct))?.Id;
        await using var conn = await source.OpenConnectionAsync(ct);
        var showFamilyStars = await conn.ExecuteScalarAsync<bool>(
            "SELECT show_family_stars FROM households WHERE id = @household", new { household });
        var rows = await conn.QueryAsync<Row>("""
            SELECT c.id, c.display_name AS DisplayName, p.activity_id AS activity, coalesce(sum(p.best_stars),0)::int AS stars,
                ARRAY(SELECT code FROM unlocks WHERE child_id = c.id AND kind='badge' ORDER BY code) AS badges
            FROM children c LEFT JOIN progress p ON p.child_id = c.id
            WHERE c.household_id = @household AND (@showFamilyStars OR c.id = @active)
            GROUP BY c.id, p.activity_id ORDER BY c.display_name, c.id, p.activity_id
            """, new { household, active, showFamilyStars });
        var children = rows.GroupBy(r => r.Id).Select(group => new {
            id = group.Key, group.First().DisplayName, group.First().Badges,
            starsBySkill = group.Where(r => r.Activity != null).ToDictionary(r => r.Activity!, r => r.Stars),
            totalStars = group.Sum(r => r.Stars)
        });
        http.Response.Headers.CacheControl = "private, no-store";
        return Results.Ok(new { showFamilyStars, children, studioStars = Studio.Threshold(config) });
    }

    public static async Task<IResult> Update(Preference input, HttpContext http, NpgsqlDataSource source, CancellationToken ct)
    {
        if (input.ShowFamilyStars is null) return Results.BadRequest();
        await using var conn = await source.OpenConnectionAsync(ct);
        await conn.ExecuteAsync("UPDATE households SET show_family_stars=@showFamilyStars WHERE id=@household",
            new { input.ShowFamilyStars, household = http.HouseholdId() });
        return Results.Ok(input);
    }
}
