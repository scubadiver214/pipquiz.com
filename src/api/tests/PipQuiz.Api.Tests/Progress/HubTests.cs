using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Dapper;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using PipQuiz.Api.Play;
using PipQuiz.Api.Tests.Auth;
using PipQuiz.Api.Tests.Children;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Progress;

[Collection(PipQuizDbCollection.Name)]
public sealed class HubTests : IDisposable
{
    private readonly PipQuizDbFixture db;
    private readonly PipQuizApiFactory factory;
    private readonly TestClock clock = new(DateTimeOffset.UtcNow);

    public HubTests(PipQuizDbFixture db)
    {
        this.db = db;
        factory = new PipQuizApiFactory(db.ConnectionString, clock: clock);
    }

    public void Dispose() => factory.Dispose();

    private static async Task<Guid> SelectNewChild(HttpClient client, string name, string band)
    {
        var response = await ChildTestHelpers.AddChild(client, name, band);
        response.EnsureSuccessStatusCode();
        var child = (await response.Content.ReadFromJsonAsync<ChildDto>())!;
        (await ChildTestHelpers.SelectChild(client, child.Id)).EnsureSuccessStatusCode();
        return child.Id;
    }

    [Fact]
    public async Task Only_the_active_childs_band_and_progress_appear()
    {
        using var host = factory.WithWebHostBuilder(b => b.ConfigureTestServices(services =>
            services.AddSingleton(SproutCatalog("sample"))));
        using var client = host.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/hub")).StatusCode);
        await AuthTestHelpers.RegisterVerified(factory, db.ConnectionString, client, "10.26.1.2", "hub");
        Assert.Equal(HttpStatusCode.Conflict, (await client.GetAsync("/api/hub")).StatusCode);
        var alex = await SelectNewChild(client, "Alex", "sprout");
        await using var conn = new NpgsqlConnection(db.ConnectionString);
        // Eight cleared levels with three stars, initially missing the kindness track.
        await conn.ExecuteAsync("""
            INSERT INTO progress(child_id, activity_id, level, best_stars, clears, first_cleared_at, last_cleared_at)
            SELECT @alex, skill, level, 3, 1, @yesterday, @yesterday
            FROM (VALUES ('sample',1),('math',1),('math',2),('math',3),
                         ('memory',1),('memory',2),('memory',3),('focus',1)) AS seed(skill,level)
            """, new { alex, yesterday = clock.Now.UtcDateTime.AddDays(-1) });
        var hub = await client.GetFromJsonAsync<JsonElement>("/api/hub");
        var item = Assert.Single(hub.GetProperty("plan").EnumerateArray());
        Assert.Equal("/play/sample", item.GetProperty("href").GetString());
        Assert.False(item.GetProperty("done").GetBoolean());
        Assert.Equal(3, Assert.Single(hub.GetProperty("activities").EnumerateArray()).GetProperty("bestStars").GetInt32());
        Assert.False(hub.GetProperty("studioUnlocked").GetBoolean());
        Assert.Empty(hub.GetProperty("badges").EnumerateArray());
        await conn.ExecuteAsync("UPDATE progress SET activity_id = 'kindness', best_stars = 2 WHERE child_id = @alex AND activity_id = 'focus'", new { alex });
        Assert.False((await client.GetFromJsonAsync<JsonElement>("/api/hub")).GetProperty("studioUnlocked").GetBoolean());
        await conn.ExecuteAsync("UPDATE progress SET best_stars = 3 WHERE child_id = @alex AND activity_id = 'kindness'", new { alex });
        Assert.True((await client.GetFromJsonAsync<JsonElement>("/api/hub")).GetProperty("studioUnlocked").GetBoolean());

        await AuthTestHelpers.SwitchToParent(client);
        var scout = await SelectNewChild(client, "Sam", "scout");
        var empty = await client.GetFromJsonAsync<JsonElement>("/api/hub");
        Assert.Equal(scout, empty.GetProperty("child").GetProperty("id").GetGuid());
        Assert.Empty(empty.GetProperty("plan").EnumerateArray());
        Assert.Empty(empty.GetProperty("activities").EnumerateArray());
        Assert.False(empty.GetProperty("studioUnlocked").GetBoolean());
    }

    [Fact]
    public async Task Concurrent_hub_opens_share_a_pair_and_play_finishes_it_before_the_next_visit()
    {
        // Two one-item levels exercise a full daily plan independently of catalog growth.
        using var host = factory.WithWebHostBuilder(b => b.ConfigureTestServices(services =>
            services.AddSingleton(SproutCatalog("focus", "memory"))));
        using var client = host.CreateClient();
        await AuthTestHelpers.RegisterVerified(factory, db.ConnectionString, client, "10.26.1.3", "daily");
        var child = await SelectNewChild(client, "Alex", "sprout");
        var hubs = await Task.WhenAll(Enumerable.Range(0, 4).Select(_ => client.GetFromJsonAsync<JsonElement>("/api/hub")));
        var plan = hubs[0].GetProperty("plan");
        Assert.All(hubs, hub => Assert.True(JsonElement.DeepEquals(plan, hub.GetProperty("plan"))));
        var ids = plan.EnumerateArray().Select(p => p.GetProperty("activityId").GetString()!).ToArray();
        Assert.Equal(2, ids.Distinct().Count());

        await using var conn = new NpgsqlConnection(db.ConnectionString);
        Task<bool> Completed() => conn.QuerySingleAsync<bool>("SELECT completed FROM daily_plans WHERE child_id = @child", new { child });
        Assert.False(await Completed());
        foreach (var id in ids)
        {
            var start = await client.PostAsJsonAsync("/api/play/sessions", new { activityId = id, level = 1 });
            var session = (await start.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("sessionId").GetGuid();
            var clear = await client.PostAsJsonAsync($"/api/play/sessions/{session}/attempts", new { seq = 1, response = new { choiceId = "one" } });
            clear.EnsureSuccessStatusCode();
            Assert.Equal(id == ids[^1], await Completed());
        }
        var finished = await client.GetFromJsonAsync<JsonElement>("/api/hub");
        Assert.All(finished.GetProperty("plan").EnumerateArray(), item => Assert.True(item.GetProperty("done").GetBoolean()));
        clock.Now = new DateTimeOffset(clock.Now.UtcDateTime.Date.AddDays(1), TimeSpan.Zero);
        var tomorrow = await client.GetFromJsonAsync<JsonElement>("/api/hub");
        Assert.All(tomorrow.GetProperty("plan").EnumerateArray(), item => Assert.False(item.GetProperty("done").GetBoolean()));
        Assert.Equal(2, await conn.ExecuteScalarAsync<int>("SELECT count(*) FROM daily_plans WHERE child_id = @child", new { child }));
    }

    private static PlayCatalog SproutCatalog(params string[] activityIds)
    {
        var dir = Directory.CreateTempSubdirectory("hub-catalog");
        try
        {
            foreach (var id in activityIds)
            {
                var file = new { activityId = id, title = id, level = 1, ageBand = "sprout",
                    items = new[] { new { id, renderer = "choose-one", prompt = "Pick one.", hint = "Look again.",
                        config = new { }, answer = new { choiceId = "one" } } } };
                File.WriteAllText(Path.Combine(dir.FullName, id + ".json"), JsonSerializer.Serialize(file));
            }
            return new PlayCatalog(dir.FullName);
        }
        finally { dir.Delete(true); }
    }
}
