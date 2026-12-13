using System.Text.Json;

namespace PipQuiz.Api.Play;

internal sealed class StoryScorer : IItemScorer
{
    public string Renderer => "story";

    public ItemScore Score(PlayItem item, JsonElement answer, JsonElement response, DateTime shownAt, DateTime now)
    {
        if (!response.TryGetProperty("choiceId", out var id) || id.ValueKind != JsonValueKind.String)
            return new(false);
        if (!answer.GetProperty("accepted").EnumerateArray().Any(a => JsonElement.DeepEquals(a, id)))
        {
            var known = item.Config.GetProperty("choices").EnumerateArray()
                .Any(c => JsonElement.DeepEquals(c.GetProperty("id"), id));
            return known && item.Config.TryGetProperty("retry", out var retry)
                ? new(false, Coaching: "Jo looks sad. Let’s try sharing.", RetryNodeId: retry.GetString())
                : new(false);
        }
        return new(true, item.Config.GetProperty("next").TryGetProperty(id.GetString()!, out var next)
            ? next.GetString() : null);
    }
}
