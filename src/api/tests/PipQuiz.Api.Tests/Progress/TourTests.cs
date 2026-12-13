using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using PipQuiz.Api.Auth;
using PipQuiz.Api.Children;
using PipQuiz.Api.Reports;
using PipQuiz.Api.Tests.Auth;
using PipQuiz.Api.Tests.Children;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Progress;

[Collection(PipQuizDbCollection.Name)]
public sealed class TourTests(PipQuizDbFixture db)
{
    [Fact]
    public async Task Alexs_two_games_match_the_tour_and_weekly_preview()
    {
        var today = new DateTimeOffset(2026, 12, 20, 12, 0, 0, TimeSpan.Zero);
        var clock = new TestClock(today.AddDays(-10));
        using var factory = new PipQuizApiFactory(db.ConnectionString, clock: clock);
        // Keep authentication on the HTTP cookie jar's wall clock even when replaying old scenes.
        using var host = factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.PostConfigure<CookieAuthenticationOptions>(SessionCookie.Scheme,
                options => options.TimeProvider = TimeProvider.System)));
        using var client = host.CreateClient();
        var parent = await AuthTestHelpers.RegisterVerified(factory, db.ConnectionString, client, "10.18.1.9", "tour");
        factory.Email.Clear();

        // DailyPlan.Pick uses both the child ID and the date as a seed.
        var alex = new Child
        {
            Id = Guid.Parse("72fb0cbf-ea12-4a87-b8ed-513c79a8610d"),
            HouseholdId = parent.HouseholdId,
            DisplayName = "Alex",
            AgeBand = AgeBands.Sprout,
            CreatedAt = clock.Now.UtcDateTime
        };
        Assert.True(await ChildStore.TryInsertWithLimit(host.Services.GetRequiredService<NpgsqlDataSource>(), alex, default));
        // ActiveChild explicitly sets Expires from the app clock. Select only while it matches the jar.
        clock.Now = DateTimeOffset.UtcNow;
        (await ChildTestHelpers.SelectChild(client, alex.Id)).EnsureSuccessStatusCode();

        clock.Now = today.AddDays(-9);
        var children = await client.GetFromJsonAsync<JsonElement>("/api/children");
        var preferences = await client.GetFromJsonAsync<JsonElement>($"/api/pip/children/{alex.Id}/preferences");
        var hubBefore = await client.GetFromJsonAsync<JsonElement>("/api/hub");
        Assert.Equal(0, hubBefore.GetProperty("totalStars").GetInt32());
        Assert.Equal(2, hubBefore.GetProperty("plan").GetArrayLength());
        var shapes = await Play(client, clock, alex.Id, "shapes", ["a", "b", "c", "a"]);
        clock.Now = today.AddDays(-1);
        var math = await Play(client, clock, alex.Id, "math", ["b", "a", "c"]);

        var hub = await client.GetFromJsonAsync<JsonElement>("/api/hub");
        Assert.Equal(4, hub.GetProperty("totalStars").GetInt32());
        Assert.Contains(hub.GetProperty("badges").EnumerateArray(), badge => badge.GetString() == "first-math");
        var scoreboard = await client.GetFromJsonAsync<JsonElement>("/api/scoreboard");
        var player = Assert.Single(scoreboard.GetProperty("children").EnumerateArray());
        Assert.Equal(4, player.GetProperty("totalStars").GetInt32());

        clock.Now = today;
        var unlock = await Post(client, "/api/reports/unlock", new { password = AuthTestHelpers.ValidPassword });
        client.DefaultRequestHeaders.Add("X-Report-Key", unlock.GetProperty("key").GetString());
        var path = $"/api/reports/summary?period=30&child={alex.Id}&zone=UTC";
        var summary = await client.GetFromJsonAsync<JsonElement>(path);
        Assert.False(summary.GetProperty("settings").GetProperty("enabled").GetBoolean());
        var report = summary.GetProperty("report").Deserialize<ProgressReport>(JsonSerializerOptions.Web)!;
        var m = report.Stats;
        Assert.Equal((2, 2, 2, 6, 7, 86, 1), (m.Games, m.Days, m.Levels, m.Solved, m.Answers, m.Accuracy, m.Hints));
        Assert.Equal((1, 1, 1, 1, 1), (m.Clues, m.Visuals, m.Assisted, m.Breaks, m.Returns));
        Assert.Equal(2, report.Weeks.Length);
        Assert.All(report.Games, game => Assert.Equal((3, 2), (game.Stats.Solved, game.Stars)));

        var settings = new Preferences(true, false, "UTC", 0, 480, [alex.Id]);
        (await client.PutAsJsonAsync("/api/reports/settings", settings)).EnsureSuccessStatusCode();
        var enabled = await client.GetFromJsonAsync<JsonElement>(path);
        Assert.True(enabled.GetProperty("settings").GetProperty("enabled").GetBoolean());
        var preview = await Post(client, "/api/reports/preview", new { });
        (await client.PutAsJsonAsync("/api/reports/settings", settings with { Enabled = false })).EnsureSuccessStatusCode();
        var message = Assert.Single(preview.EnumerateArray()).GetString();
        Assert.Contains("100% accuracy across 3 answers", message);
        Assert.Contains("Pirate Math", message);
        Assert.DoesNotContain("Spatial reasoning", message);
        Assert.Empty(factory.Email.Messages);

        // Opt-in authoring output. Never include the parent account, cookies, report key or mail links.
        if (Environment.GetEnvironmentVariable("PIPQUIZ_TOUR_FIXTURE") is { Length: > 0 } file)
        {
            var data = JsonSerializer.Serialize(new
            {
                children, preferences, hubBefore, hub, scoreboard, shapes, math, summary, enabled, preview
            }, JsonSerializerOptions.Web);
            Assert.DoesNotContain("@", data);
            Assert.DoesNotContain("unsubscribe", data);
            await File.WriteAllTextAsync(file, data);
        }
    }

    private static async Task<JsonElement> Post(HttpClient client, string path, object body)
    {
        using var response = await client.PostAsJsonAsync(path, body);
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    private static async Task<object> Play(HttpClient client, TestClock clock, Guid child, string activityId, string[] choices)
    {
        var levels = await client.GetFromJsonAsync<JsonElement>("/api/play/activities/" + activityId);
        var start = await Post(client, "/api/play/sessions", new { activityId, level = 1 });
        var sessionId = start.GetProperty("sessionId").GetGuid();
        var path = $"/api/play/sessions/{sessionId}";
        var seq = 1;
        var attempts = new List<JsonElement>();
        JsonElement? hint = null;

        async Task Sample(string kind, int seconds)
        {
            var sample = new { id = Guid.NewGuid(), kind, seconds, active = seconds };
            (await client.PostAsJsonAsync($"/api/reports/sessions/{sessionId}", sample)).EnsureSuccessStatusCode();
        }

        if (activityId == "math")
        {
            var itemId = start.GetProperty("item").GetProperty("id").GetString();
            hint = await Post(client, path + "/hint", new { seq = seq++ });
            foreach (var kind in new[] { "clue", "visual" })
            {
                var help = new { sessionId, itemId, kind, stage = "accepted" };
                (await client.PostAsJsonAsync($"/api/pip/children/{child}/assistance", help)).EnsureSuccessStatusCode();
            }
        }
        foreach (var choiceId in choices)
        {
            clock.Now = clock.Now.AddSeconds(6);
            var answer = new { seq = seq++, response = new { choiceId } };
            var turn = await Post(client, path + "/attempts", answer);
            Assert.Equal(activityId != "shapes" || attempts.Count != 0, turn.GetProperty("correct").GetBoolean());
            attempts.Add(turn);
            if (activityId == "math" && attempts.Count == 1)
            {
                await Sample("pause", 6);
                clock.Now = clock.Now.AddSeconds(5);
                await Sample("return", 0);
            }
            else await Sample(turn.GetProperty("levelCleared").GetBoolean() ? "exit" : "pulse", 6);
        }
        Assert.Equal(2, attempts[^1].GetProperty("stars").GetInt32());
        (await client.PostAsync(path + "/complete", null)).EnsureSuccessStatusCode();
        if (hint.HasValue) return new { levels, start, hint, attempts };
        return new { levels, start, attempts };
    }
}
