using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using PipQuiz.Api.Tests.Auth;
using PipQuiz.Api.Tests.Children;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Play;

[Collection(PipQuizDbCollection.Name)]
public sealed class FocusFindTests(PipQuizDbFixture db)
{
    [Theory]
    [InlineData("sprout")]
    [InlineData("scout")]
    public async Task Published_boards_score_the_visible_target_and_unlock_the_next_level(string band)
    {
        using var factory = new PipQuizApiFactory(db.ConnectionString);
        using var client = factory.CreateClientWithIp("10.27.0.1");
        await AuthTestHelpers.RegisterVerified(factory, db.ConnectionString, client, "10.27.0.2", "focus");
        var added = await ChildTestHelpers.AddChild(client, "Alex", band);
        added.EnsureSuccessStatusCode();
        var child = (await added.Content.ReadFromJsonAsync<ChildDto>())!;
        (await ChildTestHelpers.SelectChild(client, child.Id)).EnsureSuccessStatusCode();

        string[] targets = band == "sprout"
            ? ["sun", "fish", "leaf", "butterfly", "moon", "crab"]
            : ["star-dim", "spiral", "maple", "star", "spiral", "seedling"];
        var early = await client.PostAsJsonAsync("/api/play/sessions", new { activityId = "focus", level = 3 });
        Assert.Equal(HttpStatusCode.Forbidden, early.StatusCode);

        for (var level = 1; level <= 3; level++)
        {
            var start = await client.PostAsJsonAsync("/api/play/sessions", new { activityId = "focus", level });
            var session = await Read(start);
            var id = session.GetProperty("sessionId").GetGuid();
            var item = session.GetProperty("item");
            for (var change = 0; change < 3; change++)
            {
                var replacement = await Read(await client.PostAsJsonAsync($"/api/play/sessions/{id}/pictures",
                    new { itemId = item.GetProperty("id").GetString() }));
                Assert.NotEqual(item.GetProperty("prompt").GetString(), replacement.GetProperty("prompt").GetString());
                if (change == 0)
                {
                    var stale = await client.PostAsJsonAsync($"/api/play/sessions/{id}/attempts",
                        new { seq = 1, response = new { index = 0, itemId = item.GetProperty("id").GetString() } });
                    Assert.Equal(HttpStatusCode.Conflict, stale.StatusCode);
                }
                item = replacement;
            }
            var seq = 1;
            for (var n = 0; n < 3; n++)
            {
                Assert.Equal("grid-find", item.GetProperty("renderer").GetString());
                Assert.False(item.TryGetProperty("answer", out _));
                var config = item.GetProperty("config");
                Assert.False(config.TryGetProperty("changedIndex", out _));
                var cells = config.GetProperty("cells").Deserialize<string[]>()!;
                var columns = (band == "sprout" ? 3 : 4) + (level == 1 ? 0 : 1);
                Assert.Equal(columns * columns, cells.Length);
                var positions = Enumerable.Range(0, cells.Length);
                int target;
                if (level == 3)
                {
                    var before = config.GetProperty("before").Deserialize<string[]>()!;
                    Assert.Equal(cells.Length, before.Length);
                    target = Assert.Single(positions, i => before[i] != cells[i]);
                }
                else
                {
                    target = Assert.Single(positions, i => cells[i] == targets[(level - 1) * 3 + n]);
                }

                var neighbor = target % columns == 0 ? target + 1 : target - 1;
                var miss = await Read(await client.PostAsJsonAsync($"/api/play/sessions/{id}/attempts",
                    new { seq = seq++, response = new { index = neighbor } }));
                Assert.False(miss.GetProperty("correct").GetBoolean());
                Assert.True(JsonElement.DeepEquals(item, miss.GetProperty("item")));
                var hit = await Read(await client.PostAsJsonAsync($"/api/play/sessions/{id}/attempts",
                    new { seq = seq++, response = new { index = target } }));
                Assert.True(hit.GetProperty("correct").GetBoolean());
                Assert.Equal(n == 2, hit.GetProperty("levelCleared").GetBoolean());
                item = hit.GetProperty("item");
                if (n == 2) Assert.Equal(2, hit.GetProperty("stars").GetInt32());
            }
        }
    }

    private static async Task<JsonElement> Read(HttpResponseMessage response)
    {
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }
}
