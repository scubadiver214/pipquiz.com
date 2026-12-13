using System.Text.Json;

namespace PipQuiz.Api.Play;

internal sealed class GridFindScorer : IItemScorer
{
    public string Renderer => "grid-find";

    public ItemScore Score(PlayItem item, JsonElement answer, JsonElement response, DateTime shownAt, DateTime now) =>
        new(response.TryGetProperty("index", out var choice) && choice.ValueKind == JsonValueKind.Number
            && choice.TryGetInt32(out var index) && index == answer.GetProperty("index").GetInt32());
}
