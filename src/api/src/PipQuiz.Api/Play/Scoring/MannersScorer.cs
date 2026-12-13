using System.Text.Json;

namespace PipQuiz.Api.Play;

internal sealed class MannersScorer : IItemScorer
{
    public string Renderer => "manners";

    public ItemScore Score(PlayItem item, JsonElement answer, JsonElement response, DateTime shownAt, DateTime now)
    {
        var kind = response.TryGetProperty("choiceId", out var id) &&
            answer.GetProperty("accepted").EnumerateArray().Any(a => JsonElement.DeepEquals(a, id));
        return new(kind, Coaching: kind ? "That was a kind way to say it." :
            "You can ask with ‘please’, or wait until someone offers.");
    }
}
