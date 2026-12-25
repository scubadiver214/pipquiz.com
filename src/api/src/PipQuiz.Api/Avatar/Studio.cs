using Dapper;
using Npgsql;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace PipQuiz.Api.Avatar;

internal sealed record Appearance(string Face, string Hat, string Color, string Cape, string Sticker,
    string Glasses, string Template, [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] Guid? ChildId = null,
    string Paint = "none");

internal sealed record Studio(int Stars, int Clears, int StudioStars, string[] Tracks, string[] Badges,
    string[] Cosmetics, Appearance? Avatar)
{
    public static readonly Dictionary<string, int> Costs = new()
    {
        ["hat-captain"] = 3, ["cape-blue"] = 9, ["sticker-star"] = 15,
        ["glasses-star"] = 21, ["template-pencil"] = 30
    };
    private static readonly string[] Required = ["memory", "math", "kindness"];
    public bool StudioUnlocked => Stars >= StudioStars && Required.All(Tracks.Contains);
    public static int Threshold(IConfiguration config) => config.GetValue("Rewards:AvatarStudioStars", 24);

    public static async Task<Studio> Load(NpgsqlConnection conn, NpgsqlTransaction tx, Guid id, IConfiguration config)
    {
        var totals = await conn.QuerySingleAsync<(int Stars, int Clears, string[] Tracks)>("""
            SELECT coalesce(sum(best_stars),0)::int, coalesce(sum(clears),0)::int,
                coalesce(array_agg(DISTINCT activity_id) FILTER (WHERE clears > 0 AND best_stars >= 1), ARRAY[]::text[])
            FROM progress WHERE child_id = @id
            """, new { id }, tx);
        var earned = (await conn.QueryAsync<(string Kind, string Code)>(
            "SELECT kind, code FROM unlocks WHERE child_id=@id ORDER BY code", new { id }, tx)).ToArray();
        var avatar = await conn.ExecuteScalarAsync<string>("SELECT avatar::text FROM children WHERE id=@id", new { id }, tx);
        return new(totals.Stars, totals.Clears, Threshold(config), totals.Tracks,
            earned.Where(r => r.Kind == "badge").Select(r => r.Code).ToArray(),
            earned.Where(r => r.Kind == "cosmetic").Select(r => r.Code).ToArray(),
            avatar is null ? null : JsonSerializer.Deserialize<Appearance>(avatar, JsonSerializerOptions.Web));
    }

    private static readonly Dictionary<string, string[]> Parts = new()
    {
        ["color"] = ["#FFD23F", "#3DB7FF", "#F15F25", "#6754E9"],
        ["face"] = ["smile", "wink", "freckles", "surprised"],
        ["paint"] = ["none", "tiger", "blush"],
        ["hat"] = ["none", "hat-captain", "bow", "crown"],
        ["cape"] = ["none", "cape-blue"],
        ["sticker"] = ["none", "sticker-star"],
        ["glasses"] = ["none", "glasses-round", "glasses-star"],
        ["template"] = ["none", "template-pencil"]
    };
    private static readonly string[] StudioOnly = ["bow", "crown", "template-pencil"];

    public object PartsCatalog => new { parts = Parts, costs = Costs, studioOnly = StudioOnly };
    public Appearance? Current => Avatar;

    public IResult? Validate(Appearance a)
    {
        if (!Parts["face"].Contains(a.Face) || !Parts["hat"].Contains(a.Hat) || !Parts["color"].Contains(a.Color) ||
            !Parts["cape"].Contains(a.Cape) || !Parts["sticker"].Contains(a.Sticker) ||
            !Parts["paint"].Contains(a.Paint) || !Parts["glasses"].Contains(a.Glasses) || !Parts["template"].Contains(a.Template))
            return Results.Problem(statusCode: 400, title: "Choose a part from the studio");
        if (!StudioUnlocked && new[] { a.Face, a.Hat, a.Template }.Any(StudioOnly.Contains))
            return Results.Problem(statusCode: 403, title: "Keep playing to open the studio");
        foreach (var part in new[] { a.Hat, a.Cape, a.Sticker, a.Glasses, a.Template })
            if (Costs.TryGetValue(part, out var cost) && Stars < cost && !Cosmetics.Contains(part))
                return Results.Problem(statusCode: 403, title: $"This part opens at {cost} stars");
        return null;
    }
}
