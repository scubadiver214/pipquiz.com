using System.Text.Json;
using PipQuiz.Api.Play;

namespace PipQuiz.Api.Tests.Play;

public class PathTraceScorerTests
{
    [Fact]
    public void RejectsExcursionsAndShortcutsEvenWhenPathIsCovered()
    {
        var scorer = new PathTraceScorer();
        var empty = JsonSerializer.SerializeToElement(new { });
        var item = new PlayItem("test", "path-trace", "", "", empty);
        var target = new[] { new[] { 10, 10 }, new[] { 10, 80 }, new[] { 80, 80 } };
        var answer = JsonSerializer.SerializeToElement(new { points = target, closed = false, tolerance = 15, coverage = 0.8 });
        bool Correct(int[][] points) => scorer.Score(item, answer, JsonSerializer.SerializeToElement(new { points }), DateTime.UtcNow, DateTime.UtcNow).Correct;
        Assert.True(Correct(target));
        Assert.False(Correct([target[0], new[] { 30, 10 }, target[0], target[1], target[2]]));
        Assert.False(Correct([target[0], target[2], target[1], target[0], target[1], target[2]]));
    }
}
