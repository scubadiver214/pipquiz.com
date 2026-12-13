using System.Text.Json;

namespace PipQuiz.Api.Play;

internal static class Scoring
{
    public static int Stars(int itemCount, int misses, int hints, bool completed)
    {
        if (!completed) return 0;
        if (misses == 0 && hints == 0) return 3;
        return misses + hints <= itemCount ? 2 : 1;
    }
}

internal sealed record ItemScore(bool Correct, string? NextNodeId = null, string? Coaching = null, string? RetryNodeId = null);

internal interface IItemScorer
{
    string Renderer { get; }
    ItemScore Score(PlayItem item, JsonElement answer, JsonElement response, DateTime shownAt, DateTime now);
}

internal sealed class ChooseOneScorer : IItemScorer
{
    public string Renderer => "choose-one";
    public ItemScore Score(PlayItem item, JsonElement answer, JsonElement response, DateTime shownAt, DateTime now) =>
        new(response.TryGetProperty("choiceId", out var choice) && choice.ValueKind == JsonValueKind.String
            && choice.GetString() == answer.GetProperty("choiceId").GetString());
}
