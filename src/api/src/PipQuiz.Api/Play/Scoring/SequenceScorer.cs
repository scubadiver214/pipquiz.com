using System.Text.Json;

namespace PipQuiz.Api.Play;

internal sealed class SequenceScorer : IItemScorer
{
    public string Renderer => "sequence";

    public ItemScore Score(PlayItem item, JsonElement answer, JsonElement response, DateTime shownAt, DateTime now) =>
        new(response.TryGetProperty("sequence", out var sequence) && JsonElement.DeepEquals(sequence, answer.GetProperty("sequence")));
}
