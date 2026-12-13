using System.Text.Json;

namespace PipQuiz.Api.Play;

internal sealed class DualTapScorer : IItemScorer
{
    public string Renderer => "dual-tap";

    public ItemScore Score(PlayItem item, JsonElement answer, JsonElement response, DateTime shownAt, DateTime now) =>
        new(response.TryGetProperty("taps", out var taps) && JsonElement.DeepEquals(taps, answer.GetProperty("taps")));
}
