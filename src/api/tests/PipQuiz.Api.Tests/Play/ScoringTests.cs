using PipQuiz.Api.Play;

namespace PipQuiz.Api.Tests.Play;

public sealed class ScoringTests
{
    [Theory]
    [InlineData(3, 0, 0, true, 3)]
    [InlineData(3, 0, 1, true, 2)]
    [InlineData(3, 2, 1, true, 2)]
    [InlineData(3, 3, 1, true, 1)]
    [InlineData(3, 0, 0, false, 0)]
    public void Stars_follow_completed_items_misses_and_hints(int count, int misses, int hints, bool done, int stars) =>
        Assert.Equal(stars, Scoring.Stars(count, misses, hints, done));

    [Theory]
    [InlineData("duplicate-level")]
    [InlineData("duplicate-item")]
    [InlineData("empty-answer")]
    [InlineData("missing-answer")]
    public void Invalid_catalog_fails_at_load(string defect)
    {
        var dir = Directory.CreateTempSubdirectory("pipquiz-catalog");
        try
        {
            const string file = """
                {"activityId":"sample","ageBand":"sprout","level":1,"title":"One","items":[
                    {"id":"first","renderer":"choose-one","prompt":"Pick","hint":"Look","config":{},"answer":{"choiceId":"a"}}]}
                """;
            File.WriteAllText(Path.Combine(dir.FullName, "one.json"), file);
            var other = defect == "duplicate-level" ? file : file.Replace("\"level\":1", "\"level\":2");
            if (defect != "duplicate-item") other = other.Replace("first", "second");
            if (defect == "empty-answer") other = other.Replace("{\"choiceId\":\"a\"}", "{}");
            if (defect == "missing-answer") other = other.Replace("\"answer\"", "\"missing\"");
            File.WriteAllText(Path.Combine(dir.FullName, "two.json"), other);
            Assert.Throws<InvalidDataException>(() => new PlayCatalog(dir.FullName));
        }
        finally { dir.Delete(true); }
    }
}
