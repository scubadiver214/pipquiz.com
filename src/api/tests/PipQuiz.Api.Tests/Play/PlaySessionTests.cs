using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Dapper;
using Npgsql;
using PipQuiz.Api.Tests.Auth;
using PipQuiz.Api.Tests.Children;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Play;

[Collection(PipQuizDbCollection.Name)]
public sealed class PlaySessionTests : IDisposable
{
    private const string Sessions = "/api/play/sessions";
    private const string Activity = "/api/play/activities/sample";
    private readonly PipQuizDbFixture db;
    private readonly PipQuizApiFactory factory;
    private readonly TestClock clock = new(DateTimeOffset.UtcNow);

    public PlaySessionTests(PipQuizDbFixture db)
    {
        this.db = db;
        factory = new PipQuizApiFactory(db.ConnectionString, clock: clock);
    }

    public void Dispose() => factory.Dispose();

    private async Task<(HttpClient Client, Guid Child)> Player(string ip, string band = "sprout")
    {
        var client = factory.CreateClientWithIp(ip);
        await AuthTestHelpers.RegisterVerified(factory, db.ConnectionString, client, ip, "play");
        var added = await ChildTestHelpers.AddChild(client, "Alex", band);
        var child = (await added.Content.ReadFromJsonAsync<ChildDto>())!;
        (await ChildTestHelpers.SelectChild(client, child.Id)).EnsureSuccessStatusCode();
        return (client, child.Id);
    }

    [Theory]
    [InlineData("sprout", 1, "10.25.5.1")]
    [InlineData("scout", 2, "10.25.5.2")]
    public async Task Age_band_sets_first_challenge_without_awarding_stars(string band, int expected, string ip)
    {
        var (client, _) = await Player(ip, band);
        var activity = await Json(await client.GetAsync("/api/play/activities/math"));
        Assert.Equal(expected, activity.GetProperty("startingLevel").GetInt32());
        foreach (var entry in activity.GetProperty("levels").EnumerateArray())
        {
            Assert.Equal(entry.GetProperty("level").GetInt32() <= expected, entry.GetProperty("unlocked").GetBoolean());
            Assert.Equal(0, entry.GetProperty("bestStars").GetInt32());
        }
        var start = await Json(await client.PostAsJsonAsync(Sessions, new { activityId = "math", level = expected }));
        Assert.StartsWith($"math-{band}-{expected}-", start.GetProperty("item").GetProperty("id").GetString());
        var locked = await client.PostAsJsonAsync(Sessions, new { activityId = "math", level = expected + 1 });
        Assert.Equal(HttpStatusCode.Forbidden, locked.StatusCode);
    }

    private static async Task<JsonElement> Json(HttpResponseMessage response)
    {
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    private static async Task<JsonElement> Start(HttpClient client)
    {
        var res = await client.PostAsJsonAsync(Sessions, new { activityId = "sample", level = 1 });
        Assert.Equal(HttpStatusCode.Created, res.StatusCode);
        return await Json(res);
    }

    private static Task<HttpResponseMessage> Attempt(HttpClient client, Guid id, int seq, string choice) =>
        client.PostAsJsonAsync($"{Sessions}/{id}/attempts", new { seq, response = new { choiceId = choice }, correct = true, stars = 99 });

    [Fact]
    public async Task Retry_resume_and_replay_keep_the_checkpoint_and_award_once()
    {
        var (client, child) = await Player("10.25.0.1");
        var starts = await Task.WhenAll(Start(client), Start(client));
        var id = starts[0].GetProperty("sessionId").GetGuid();
        Assert.Equal(id, starts[1].GetProperty("sessionId").GetGuid());
        Assert.Single(starts, s => s.GetProperty("resumed").GetBoolean());
        Assert.DoesNotContain("answer", starts[0].GetRawText());
        var url = $"{Sessions}/{id}";
        Assert.Equal(HttpStatusCode.Conflict, (await client.PostAsync(url + "/complete", null)).StatusCode);
        var miss = await Json(await Attempt(client, id, 1, "a"));
        Assert.False(miss.GetProperty("correct").GetBoolean());
        Assert.Equal("sample-sprout-1-1", miss.GetProperty("item").GetProperty("id").GetString());
        var hints = await Task.WhenAll(client.PostAsJsonAsync(url + "/hint", new { seq = 2 }),
            client.PostAsJsonAsync(url + "/hint", new { seq = 2 }));
        Assert.True(JsonElement.DeepEquals(await Json(hints[0]), await Json(hints[1])));
        Assert.Equal(HttpStatusCode.Conflict, (await Attempt(client, id, 2, "b")).StatusCode);

        var hit = await Json(await Attempt(client, id, 3, "b"));
        Assert.True(hit.GetProperty("correct").GetBoolean());
        var resumed = await Start(client);
        Assert.True(JsonElement.DeepEquals(hit.GetProperty("item"), resumed.GetProperty("item")));
        await Json(await Attempt(client, id, 4, "c"));
        Assert.True(JsonElement.DeepEquals(hit, await Json(await Attempt(client, id, 3, "b"))));
        Assert.Equal(HttpStatusCode.Conflict, (await Attempt(client, id, 3, "c")).StatusCode);
        var finishes = await Task.WhenAll(Attempt(client, id, 5, "a"), Attempt(client, id, 5, "a"));
        var finish = await Json(finishes[0]);
        Assert.True(JsonElement.DeepEquals(finish, await Json(finishes[1])));
        Assert.True(finish.GetProperty("levelCleared").GetBoolean());
        Assert.Equal(2, finish.GetProperty("stars").GetInt32());
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync(url + "/complete", null)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync(url + "/complete", null)).StatusCode);

        await using var conn = new NpgsqlConnection(db.ConnectionString);
        Assert.Equal((1, 1), await conn.QuerySingleAsync<(int, int)>("SELECT hints, misses FROM sessions WHERE id = @id", new { id }));
        foreach (var expected in new[] { 3, 2 })
        {
            var replay = await Start(client);
            Assert.False(replay.GetProperty("resumed").GetBoolean());
            Assert.True(JsonElement.DeepEquals(starts[0].GetProperty("item"), replay.GetProperty("item")));
            var replayId = replay.GetProperty("sessionId").GetGuid();
            if (expected == 2) await Json(await client.PostAsJsonAsync($"{Sessions}/{replayId}/hint", new { seq = 1 }));
            await Json(await Attempt(client, replayId, 2, "b"));
            await Json(await Attempt(client, replayId, 3, "c"));
            var cleared = await Json(await Attempt(client, replayId, 4, "a"));
            Assert.Equal(expected, cleared.GetProperty("stars").GetInt32());
        }
        var activity = await client.GetFromJsonAsync<JsonElement>(Activity);
        Assert.Equal(3, activity.GetProperty("levels")[0].GetProperty("bestStars").GetInt32());
        Assert.DoesNotContain("items", activity.GetRawText());
        Assert.DoesNotContain("answer", activity.GetRawText());
        Assert.Equal((3, 3), await conn.QuerySingleAsync<(int, int)>(
            "SELECT clears, best_stars FROM progress WHERE child_id = @child", new { child }));
    }

    [Fact]
    public async Task A_resumed_coach_reuses_the_current_items_hint_only()
    {
        var (client, _) = await Player("10.25.0.5");
        var start = await Start(client);
        var id = start.GetProperty("sessionId").GetGuid();
        async Task<bool> Hinted()
        {
            using var response = await client.PostAsJsonAsync(Sessions, new { activityId = "sample", level = 1 });
            response.EnsureSuccessStatusCode();
            return response.Headers.TryGetValues("X-Play-Item-Hinted", out var values) && values.Single() == "1";
        }
        Assert.False(await Hinted());
        await Json(await client.PostAsJsonAsync($"{Sessions}/{id}/hint", new { seq = 1 }));
        await Json(await Attempt(client, id, 2, "a"));
        Assert.True(await Hinted());
        await Json(await Attempt(client, id, 3, "b"));
        Assert.False(await Hinted());
        await Json(await client.PostAsJsonAsync($"{Sessions}/{id}/hint", new { seq = 4 }));
        Assert.True(await Hinted());
    }

    [Fact]
    public async Task Issuing_an_item_uses_the_clock_and_repeating_a_turn_preserves_its_time()
    {
        var (client, _) = await Player("10.25.0.4");
        var start = await Start(client);
        var id = start.GetProperty("sessionId").GetGuid();
        await using var conn = new NpgsqlConnection(db.ConnectionString);
        Task<DateTime> ShownAt() => conn.QuerySingleAsync<DateTime>(
            "SELECT item_shown_at FROM sessions WHERE id = @id", new { id });

        // Postgres timestamps have microsecond precision.
        clock.Now = new DateTimeOffset(clock.Now.UtcDateTime.Date.AddDays(1), TimeSpan.Zero);
        await Start(client);
        Assert.Equal(clock.Now.UtcDateTime, await ShownAt());
        clock.Now += TimeSpan.FromSeconds(8);
        var miss = await Json(await Attempt(client, id, 1, "a"));
        Assert.False(miss.GetProperty("correct").GetBoolean());
        var issued = clock.Now.UtcDateTime;
        Assert.Equal(issued, await ShownAt());
        clock.Now += TimeSpan.FromSeconds(2);
        await Json(await Attempt(client, id, 1, "a"));
        Assert.Equal(issued, await ShownAt());
        await Json(await Attempt(client, id, 2, "b"));
        Assert.Equal(clock.Now.UtcDateTime, await ShownAt());
    }

    [Fact]
    public async Task Hub_points_to_yesterdays_unfinished_game_for_only_that_child()
    {
        var (client, _) = await Player("10.25.8.1");
        var (other, _) = await Player("10.25.8.2");
        async Task<JsonElement> StartShapes() => await Json(await client.PostAsJsonAsync(Sessions,
            new { activityId = "shapes", level = 1 }));
        var start = await StartShapes();
        var id = start.GetProperty("sessionId").GetGuid();
        var second = (await Json(await Attempt(client, id, 1, "b"))).GetProperty("item");
        clock.Now += TimeSpan.FromDays(1);
        var bookmark = (await Json(await client.GetAsync("/api/hub"))).GetProperty("resume");
        Assert.Equal("shapes", bookmark.GetProperty("activityId").GetString());
        Assert.Equal(1, bookmark.GetProperty("level").GetInt32());
        Assert.Equal(2, bookmark.GetProperty("problem").GetInt32());
        Assert.Equal(JsonValueKind.Null, (await Json(await other.GetAsync("/api/hub"))).GetProperty("resume").ValueKind);
        var savedId = bookmark.GetProperty("sessionId").GetGuid();
        Assert.Equal(id, savedId);
        var resumeRequest = new { activityId = "shapes", level = 1, resumeSessionId = savedId };
        Assert.Equal(HttpStatusCode.Conflict, (await other.PostAsJsonAsync(Sessions, resumeRequest)).StatusCode);
        Assert.Equal(JsonValueKind.Null, (await Json(await other.GetAsync("/api/hub"))).GetProperty("resume").ValueKind);
        var resumed = await Json(await client.PostAsJsonAsync(Sessions, resumeRequest));
        Assert.Equal(id, resumed.GetProperty("sessionId").GetGuid());
        Assert.True(JsonElement.DeepEquals(second, resumed.GetProperty("item")));
    }

    [Fact]
    public async Task Expired_attempt_resumes_same_session_and_foreign_players_cannot_write()
    {
        var (client, _) = await Player("10.25.0.2");
        var (other, _) = await Player("10.25.0.3");
        var start = await Start(client);
        var id = start.GetProperty("sessionId").GetGuid();
        Assert.Equal(HttpStatusCode.Forbidden, (await Attempt(other, id, 1, "b")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await other.PostAsJsonAsync($"{Sessions}/{id}/hint", new { seq = 1 })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await other.PostAsync($"{Sessions}/{id}/complete", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await Attempt(client, Guid.NewGuid(), 1, "b")).StatusCode);

        var second = (await Json(await Attempt(client, id, 1, "b"))).GetProperty("item");
        clock.Now += TimeSpan.FromHours(5);
        Assert.Equal(HttpStatusCode.Gone, (await Attempt(client, id, 2, "c")).StatusCode);
        var resumed = await Start(client);
        Assert.Equal(id, resumed.GetProperty("sessionId").GetGuid());
        Assert.True(JsonElement.DeepEquals(second, resumed.GetProperty("item")));
        Assert.True((await Json(await Attempt(client, id, 2, "c"))).GetProperty("correct").GetBoolean());
    }
}
