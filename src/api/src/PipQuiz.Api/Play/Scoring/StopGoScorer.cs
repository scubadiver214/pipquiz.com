using System.Text.Json;

namespace PipQuiz.Api.Play;

internal sealed class StopGoScorer : IItemScorer
{
    public string Renderer => "stop-go";

    public ItemScore Score(PlayItem item, JsonElement answer, JsonElement response, DateTime shownAt, DateTime now)
    {
        if (!response.TryGetProperty("action", out var action) || action.ValueKind != JsonValueKind.String)
            return new(false);
        if (answer.GetProperty("action").GetString() == "wait")
        {
            var waited = action.GetString() == "wait" &&
                (now - shownAt).TotalMilliseconds >= answer.GetProperty("holdMs").GetInt32() - 150;
            return new(waited, Coaching: waited ? null : "That one was a wait. Let’s try the same one again.");
        }
        return new(action.GetString() == "tap" && response.TryGetProperty("target", out var target)
            && JsonElement.DeepEquals(answer.GetProperty("target"), target));
    }
}
