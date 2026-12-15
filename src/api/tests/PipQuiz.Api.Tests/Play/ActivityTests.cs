using System.Net.Http.Json;
using System.Text.Json;
using Dapper;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using PipQuiz.Api.Play;
using PipQuiz.Api.Tests.Auth;
using PipQuiz.Api.Tests.Children;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Play;

[Collection(PipQuizDbCollection.Name)]
public sealed class ActivityTests(PipQuizDbFixture db)
{
    [Theory]
    [InlineData("sprout")]
    [InlineData("scout")]
    public void Published_content_has_working_answers_and_rejects_misses(string band)
    {
        using var factory = new PipQuizApiFactory(db.ConnectionString);
        using var scope = factory.Services.CreateScope();
        var catalog = scope.ServiceProvider.GetRequiredService<PlayCatalog>();
        var scorers = scope.ServiceProvider.GetServices<IItemScorer>().ToDictionary(s => s.Renderer);
        var titles = catalog.ActivityTitles(band);
        Assert.Equal(10, titles.Count);
        foreach (var name in titles.Keys.Where(n => n != "focus"))
        {
            var levels = catalog.Levels(name, band).ToList();
            Assert.Equal(name == "story" ? 1 : 3, levels.Count);
            foreach (var level in levels)
            {
                Assert.Equal(name switch { "story" => 8, "stopgo" => band == "sprout" ? 5 : 6, _ => 3 }, level.Items.Length);
                foreach (var item in level.Items)
                {
                    var answer = catalog.Answer(item.Id);
                    var start = DateTime.UtcNow;
                    ItemScore Score(object response, int ms = 1500) =>
                        scorers[item.Renderer].Score(item, answer, JsonSerializer.SerializeToElement(response), start, start.AddMilliseconds(ms));
                    Assert.False(Score(new { }).Correct);
                    switch (item.Renderer)
                    {
                        case "sequence":
                        case "dual-tap":
                            var key = name == "memory" ? "sequence" : "taps";
                            var tokens = answer.GetProperty(key).Deserialize<string[]>()!;
                            var displayed = item.Config.GetProperty(name == "memory" ? "sequence" : "pattern").Deserialize<string[]>()!;
                            Assert.Equal((band == "sprout" ? 3 : 4) + level.Level, displayed.Length);
                            var expected = name == "memory" ? displayed : level.Level switch
                            {
                                2 => displayed.Reverse().ToArray(),
                                3 => displayed.Select(x => x == "left" ? "right" : "left").ToArray(),
                                _ => displayed
                            };
                            Assert.Equal(expected, tokens);
                            Assert.True(Score(answer).Correct);
                            var other = Array.FindIndex(tokens, t => t != tokens[0]);
                            if (other >= 0)
                            {
                                (tokens[0], tokens[other]) = (tokens[other], tokens[0]);
                                Assert.False(Score(new Dictionary<string, string[]> { [key] = tokens }).Correct);
                            }
                            break;
                        case "choose-one":
                        case "story":
                        case "manners":
                            foreach (var choice in item.Config.GetProperty("choices").EnumerateArray())
                            {
                                var choiceId = choice.GetProperty("id").GetString();
                                var hit = item.Renderer == "choose-one"
                                    ? choiceId == answer.GetProperty("choiceId").GetString()
                                    : answer.GetProperty("accepted").EnumerateArray().Any(a => a.GetString() == choiceId);
                                Assert.Equal(hit, Score(new { choiceId }).Correct);
                                if (name == "shapes" && level.Level == 3)
                                {
                                    var group = item.Config.GetProperty("group").Deserialize<string[]>()!;
                                    var label = choice.GetProperty("label").GetString();
                                    Assert.Equal(4, group.Distinct().Count());
                                    Assert.Equal(hit, group.Count(shape => shape == label) == 1);
                                }
                                if (name == "math")
                                {
                                    var expression = item.Config.GetProperty("expression").GetString()!;
                                    Assert.StartsWith(expression, item.Prompt);
                                    using var table = new System.Data.DataTable();
                                    var total = Convert.ToDecimal(table.Compute(expression.Replace('−','-')
                                        .Replace('×','*').Replace('÷','/'), null));
                                    var number = int.Parse(choice.GetProperty("label").GetString()!);
                                    Assert.Equal(hit, total == number);
                                    if (item.Config.TryGetProperty("count", out var count))
                                        Assert.Equal(total, count.GetInt32() + item.Config.GetProperty("change").GetInt32());
                                }
                                if (name == "shapes" && level.Level == 2)
                                {
                                    var sides = item.Config.GetProperty("group").Deserialize<string[]>()!.Sum(x => x switch
                                    {
                                        "triangle" => 3, "square" => 4, "pentagon" => 5, "hexagon" => 6, "octagon" => 8,
                                        _ => throw new InvalidOperationException(x)
                                    });
                                    Assert.Equal(hit, sides.ToString() == choice.GetProperty("label").GetString());
                                }
                            }
                            break;
                        case "grid-path":
                            var cols = item.Config.GetProperty("cols").GetInt32();
                            Assert.Equal(band == "sprout" ? 5 : 6, cols);
                            var goal = item.Config.GetProperty("goal").GetInt32();
                            var walls = item.Config.GetProperty("walls").Deserialize<int[]>()!;
                            Assert.Equal(walls, answer.GetProperty("walls").Deserialize<int[]>());
                            var visited = new HashSet<int> { 0 };
                            var queue = new Queue<int[]>();
                            queue.Enqueue([0]);
                            while (queue.TryDequeue(out var path))
                            {
                                var cell = path[^1];
                                if (cell == goal)
                                {
                                    Assert.True(Score(new { path }).Correct);
                                    break;
                                }
                                foreach (var next in new[] { cell - 1, cell + 1, cell - cols, cell + cols })
                                {
                                    if (next < 0 || next > goal || walls.Contains(next) ||
                                        Math.Abs(cell % cols - next % cols) > 1 || !visited.Add(next)) continue;
                                    queue.Enqueue([..path, next]);
                                }
                            }
                            Assert.Contains(goal, visited);
                            Assert.False(Score(new { path = new[] { 0, goal } }).Correct);
                            break;
                        case "path-trace":
                            var points = answer.GetProperty("points").Deserialize<List<double[]>>()!;
                            if (answer.GetProperty("closed").GetBoolean()) points.Add(points[0]);
                            var dense = points.Zip(points.Skip(1), (a,b) => Enumerable.Range(0,10)
                                .Select(t => new[] { a[0]+(b[0]-a[0])*t/10, a[1]+(b[1]-a[1])*t/10 })).SelectMany(x=>x);
                            Assert.True(Score(new { points = dense }).Correct);
                            Assert.False(Score(new { points = new int[][] { [0,0],[1,1] } }).Correct);
                            break;
                        case "stop-go":
                            if (answer.TryGetProperty("holdMs", out var hold))
                            {
                                var ms = hold.GetInt32();
                                Assert.False(Score(new { action = "wait" }, ms - 151).Correct);
                                Assert.True(Score(new { action = "wait" }, ms - 150).Correct);
                                Assert.False(Score(new { action = "tap", target = "star" }).Correct);
                            }
                            else
                            {
                                var cue = item.Prompt.StartsWith("Tap the shape") ? "shape" : "word";
                                var target = answer.GetProperty("target").GetString()!;
                                Assert.EndsWith(target + ".", item.Prompt);
                                Assert.Single(item.Config.GetProperty("pictures").EnumerateArray(), p => p.GetProperty(cue).GetString() == target);
                                Assert.True(Score(answer, 120000).Correct);
                                Assert.False(Score(new { action = "tap", target = answer.GetProperty("target").GetString() == "heart" ? "star" : "heart" }).Correct);
                            }
                            break;
                        default: Assert.Fail(item.Renderer); break;
                    }
                }
            }
        }
    }

    [Theory]
    [InlineData("sprout", true)]
    [InlineData("scout", false)]
    public async Task Story_branch_wait_clock_and_memory_hint_are_persisted(string band, bool retry)
    {
        var clock = new TestClock(DateTimeOffset.UtcNow);
        using var factory = new PipQuizApiFactory(db.ConnectionString, clock: clock);
        using var client = factory.CreateClientWithIp("10.28.0.1");
        await AuthTestHelpers.RegisterVerified(factory, db.ConnectionString, client, "10.28.0.2", "activities");
        var child = (await (await ChildTestHelpers.AddChild(client, "Alex", band)).Content.ReadFromJsonAsync<ChildDto>())!;
        (await ChildTestHelpers.SelectChild(client, child.Id)).EnsureSuccessStatusCode();
        var seq = 0;
        async Task<Guid> Start(string activityId)
        {
            seq = 0;
            var res = await client.PostAsJsonAsync("/api/play/sessions", new { activityId, level = 1 });
            res.EnsureSuccessStatusCode();
            return (await res.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("sessionId").GetGuid();
        }
        var id = await Start("story");
        async Task<JsonElement> Send(object response, bool expected = true)
        {
            var res = await client.PostAsJsonAsync($"/api/play/sessions/{id}/attempts", new { seq = ++seq, response });
            res.EnsureSuccessStatusCode();
            var body = await res.Content.ReadFromJsonAsync<JsonElement>();
            Assert.Equal(expected, body.GetProperty("correct").GetBoolean());
            return body;
        }
        var a = new { choiceId = "a" };
        var b = new { choiceId = "b" };
        await Send(a);
        if (retry) await Send(b, false);
        var count = await Send(a);
        Assert.Contains("left", count.GetProperty("item").GetProperty("prompt").GetString());
        await Send(b);
        await Send(a);
        await Send(a);
        Assert.Equal(retry ? 2 : 3, (await Send(a)).GetProperty("stars").GetInt32());
        id = await Start("stopgo");
        await Send(new { action = "tap", target = "star" });
        await Send(new { action = "wait" }, false);
        clock.Now = clock.Now.AddMilliseconds(1000);
        await Send(new { action = "wait" });
        id = await Start("memory");
        (await client.PostAsJsonAsync($"/api/play/sessions/{id}/hint", new { seq = ++seq })).EnsureSuccessStatusCode();
        var sequence = band == "sprout" ? new[] { "red","blue","yellow","green" } : ["red","blue","yellow","green","red"];
        await Send(new { sequence = sequence.Reverse() }, false);
        await Send(new { sequence });
        await Send(new { sequence = band == "sprout" ? new[] { "green","yellow","blue","red" } : ["green","yellow","blue","red","green"] });
        var last = await Send(new { sequence = band == "sprout" ? new[] { "green","blue","yellow","blue" } : ["green","blue","yellow","blue","red"] });
        Assert.True(last.GetProperty("levelCleared").GetBoolean());
        await using var conn = new NpgsqlConnection(db.ConnectionString);
        Assert.Equal(1, await conn.ExecuteScalarAsync<int>("SELECT hints FROM sessions WHERE id=@id", new { id }));
    }
}
