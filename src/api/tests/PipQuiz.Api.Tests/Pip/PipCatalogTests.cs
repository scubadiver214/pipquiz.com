using PipQuiz.Api.Pip.Script;

namespace PipQuiz.Api.Tests.Pip;

public sealed class PipCatalogTests
{
    [Fact]
    public void The_catalog_has_unique_ids_safe_lengths_and_no_banned_phrases()
    {
        var problems = PipCatalog.Problems();
        Assert.Empty(problems);
    }

    [Fact]
    public void Each_profile_gets_a_full_set_of_distinct_facts_before_any_repeat()
    {
        using var rotation = new PipFactRotation();
        var profiles = new[] { Guid.NewGuid(), Guid.NewGuid() };
        var previous = new[] { PipFacts.FirstId, PipFacts.FirstId };
        Assert.True(PipFacts.Lines.Count >= 72);
        for (var cycle = 0; cycle < 3; cycle++)
        {
            var seen = new[] { new HashSet<string>(), new HashSet<string>() };
            for (var i = 0; i < PipFacts.Lines.Count; i++)
            {
                for (var child = 0; child < profiles.Length; child++)
                {
                    var line = rotation.Next(profiles[child]);
                    Assert.NotEqual(previous[child], line.Id);
                    Assert.True(seen[child].Add(line.Body));
                    Assert.Equal("trivia", line.Intent);
                    Assert.Same(line, PipCatalog.Find(line.Id));
                    previous[child] = line.Id;
                }
            }
            Assert.True(seen[0].SetEquals(seen[1]));
        }
    }

    [Fact]
    public void A_line_that_says_wrong_is_rejected()
    {
        var bad = new PipLine("bad", "sprout", "manual", "That answer is wrong.", [], null, null);
        var problems = PipCatalog.ProblemsIn([bad], new Dictionary<string, PipQuickReply>());
        Assert.Contains(problems, problem => problem.Contains("banned", StringComparison.Ordinal));
    }

    [Fact]
    public void Recommendations_off_does_not_pick_a_recommendation_and_recent_lines_are_skipped()
    {
        var source = new ScriptedPipReplySource();
        var progress = PipQuiz.Api.Pip.PipProgressSnapshot.ForChild("Alex", "sprout");
        var skipped = source.Choose(new PipQuiz.Api.Pip.PipReplyRequest(
            "recommendation", progress, [], null, null, 0, Recommendations: false));
        Assert.NotEqual("recommend-focus", skipped);

        var first = source.Choose(new PipQuiz.Api.Pip.PipReplyRequest(
            "return", progress, [], null, null, 0, true));
        var second = source.Choose(new PipQuiz.Api.Pip.PipReplyRequest(
            "return", progress, [first], null, null, 0, true));
        var third = source.Choose(new PipQuiz.Api.Pip.PipReplyRequest(
            "return", progress, [first, second], null, null, 0, true));
        Assert.NotEqual(first, second);
        Assert.NotEqual(second, third);
        Assert.NotEqual(first, third);
    }

    [Fact]
    public void Twelve_returns_are_distinct_before_the_pool_refills()
    {
        var source = new ScriptedPipReplySource();
        var progress = PipQuiz.Api.Pip.PipProgressSnapshot.ForChild("Alex", "sprout");
        var recent = new List<string>();
        for (var i = 0; i < 12; i++)
        {
            var id = source.Choose(new("return", progress, recent, null, null, 0, true));
            Assert.DoesNotContain(id, recent);
            recent.Add(id);
        }
        Assert.Contains(source.Choose(new("return", progress, recent, null, null, 0, true)), recent);
    }
}
