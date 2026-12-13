using Dapper;
using Npgsql;
using PipQuiz.Api.Children;
using System.Text.Json;

namespace PipQuiz.Api.Avatar;

internal static class AvatarEndpoints
{
    public static void MapAvatarEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/avatar").RequireAuthorization();
        group.MapGet("", (HttpContext http, NpgsqlDataSource source, IConfiguration config) =>
            Handle(http, source, config, null));
        group.MapPut("", (HttpContext http, NpgsqlDataSource source, IConfiguration config, Appearance input) =>
            Handle(http, source, config, input));
    }

    private static async Task<IResult> Handle(HttpContext http, NpgsqlDataSource source, IConfiguration config, Appearance? input)
    {
        var child = await http.ActiveChildAsync(source, http.RequestAborted);
        if (child is null) return Results.Problem(statusCode: 409, detail: "Choose a player first.");
        if (input?.ChildId is Guid target && target != child.Id ||
            http.Request.Query.TryGetValue("childId", out var requested) && requested != child.Id.ToString())
            return Results.Problem(statusCode: 403, title: "Choose your own avatar");
        await using var conn = await source.OpenConnectionAsync(http.RequestAborted);
        await using var tx = await conn.BeginTransactionAsync();
        if (await conn.ExecuteScalarAsync<Guid?>(
            "SELECT id FROM children WHERE id=@id AND household_id=@householdId FOR UPDATE",
            new { child.Id, child.HouseholdId }, tx) is null) return Results.Problem(statusCode: 403, title: "Choose your own avatar");
        var studio = await Studio.Load(conn, tx, child.Id, config);
        if (input is not null)
        {
            if (studio.Validate(input) is { } error) return error;
            var avatar = input with { ChildId = null };
            await conn.ExecuteAsync("UPDATE children SET avatar=CAST(@json AS jsonb) WHERE id=@id",
                new { child.Id, json = JsonSerializer.Serialize(avatar, JsonSerializerOptions.Web) }, tx);
            studio = studio with { Avatar = avatar };
        }
        await tx.CommitAsync();
        http.Response.Headers.CacheControl = "private, no-store";
        return Results.Ok(studio);
    }
}
