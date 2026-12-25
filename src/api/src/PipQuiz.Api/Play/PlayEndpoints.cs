using System.Text.Json;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;
using PipQuiz.Api.Play.Rewards;

namespace PipQuiz.Api.Play;

internal sealed record StartRequest(string? ActivityId, int Level, Guid? ResumeSessionId = null);
internal sealed record PictureChange(string ItemId);
internal sealed record AttemptRequest(int Seq, JsonElement Response);

internal static class PlayEndpoints
{
    public static void AddPlay(this WebApplicationBuilder builder)
    {
        builder.Services.AddSingleton(new PlayCatalog(Path.Combine(builder.Environment.ContentRootPath, "Content")));
        builder.Services.AddScoped<PlaySessions>();
        var types = typeof(PlayEndpoints).Assembly.GetTypes().Where(t => !t.IsAbstract);
        foreach (var contract in new[] { typeof(IItemScorer), typeof(IRewardGranter) })
            foreach (var type in types.Where(contract.IsAssignableFrom))
                builder.Services.AddScoped(contract, type);

        builder.Services.Configure<RateLimiterOptions>(options =>
            options.AddPolicy("play", http =>
            {
                var ip = http.Connection.RemoteIpAddress;
                var key = ip?.IsIPv4MappedToIPv6 == true ? ip.MapToIPv4().ToString() : ip?.ToString() ?? "none";
                return RateLimitPartition.GetFixedWindowLimiter(key, _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = 60, Window = TimeSpan.FromMinutes(1), QueueLimit = 0
                });
            }));
    }

    public static void MapPlayEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/play").RequireAuthorization();
        group.MapGet("/activities/{id}", (string id, HttpContext http, PlaySessions play) => play.Activity(http, id));
        var writes = group.MapGroup("/sessions").RequireRateLimiting("play");
        writes.MapPost("", (StartRequest request, HttpContext http, PlaySessions play) =>
            play.Start(http, request));
        writes.MapPost("/{id:guid}/attempts", (Guid id, AttemptRequest request, HttpContext http, PlaySessions play) =>
            request.Response.ValueKind == JsonValueKind.Object
                ? play.Write(http, id, request.Seq, request.Response, "attempt")
                : Task.FromResult(Problem(400, "Choose a response for this item.")));
        writes.MapPost("/{id:guid}/hint", (Guid id, JsonElement body, HttpContext http, PlaySessions play) =>
            body.ValueKind == JsonValueKind.Object && body.TryGetProperty("seq", out var seq)
                && seq.ValueKind == JsonValueKind.Number && seq.TryGetInt32(out var value)
                ? play.Write(http, id, value, body, "hint")
                : Task.FromResult(Problem(400, "A hint needs a sequence number.")));
        writes.MapPost("/{id:guid}/pictures", (Guid id, PictureChange request, HttpContext http, PlaySessions play) =>
            play.ChangePictures(http, id, request.ItemId));
        writes.MapPost("/{id:guid}/complete", (Guid id, HttpContext http, PlaySessions play) =>
            play.Complete(http, id));
    }

    internal static IResult Problem(int status, string detail) => Results.Problem(detail: detail, statusCode: status);
}
