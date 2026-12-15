using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using PipQuiz.Api.Tests.Auth;
using PipQuiz.Api.Tests.Children;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests;

[Collection(PipQuizDbCollection.Name)]
public sealed class StarWatchTests(PipQuizDbFixture db)
{
    private static readonly object Allow = new { allow = true, pilotConfirmed = true, zone = "UTC", device = "Tablet" };
    private static object Start(Guid id) => new { id, input = "Touch", practice = new[] { true,false,false,true,true,false } };

    [Fact]
    public async Task Only_the_authorized_player_can_start_and_only_the_parent_can_see_or_clear_history()
    {
        var clock = new TestClock(DateTimeOffset.UtcNow.Date.AddHours(12));
        using var factory = new PipQuizApiFactory(db.ConnectionString, clock: clock,
            emailSettings: new Dictionary<string,string?> { ["PIPQUIZ_FOCUS_PILOT"] = "1" });
        using var client = factory.CreateClient();
        using var other = factory.CreateClient();
        await AuthTestHelpers.RegisterVerified(factory, db.ConnectionString, client, "10.9.8.7");
        await AuthTestHelpers.RegisterVerified(factory, db.ConnectionString, other, "10.9.8.8");
        async Task<Guid> Add(string name) =>
            (await (await ChildTestHelpers.AddChild(client, name, "sprout")).Content.ReadFromJsonAsync<ChildDto>())!.Id;
        var child = await Add("Sam");
        var sibling = await Add("Taylor");
        var older = (await (await ChildTestHelpers.AddChild(client, "Alex", "scout")).Content.ReadFromJsonAsync<ChildDto>())!;
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PutAsJsonAsync($"/api/star-watch/{older.Id}", Allow)).StatusCode);
        var url = $"/api/star-watch/{child}";
        Assert.Equal(HttpStatusCode.NotFound, (await other.GetAsync(url)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.PutAsJsonAsync(url, Allow)).StatusCode);
        (await client.PutAsJsonAsync(url, Allow)).EnsureSuccessStatusCode();
        var id = Guid.NewGuid();
        Task<HttpResponseMessage> Issue(Guid key) => client.PostAsJsonAsync(url+"/start", Start(key));
        Assert.Equal(HttpStatusCode.Forbidden, (await Issue(id)).StatusCode);
        await ChildTestHelpers.SelectChild(client, sibling);
        Assert.Equal(HttpStatusCode.NotFound, (await Issue(id)).StatusCode);
        await ChildTestHelpers.SelectChild(client, child);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync(url)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.DeleteAsync(url)).StatusCode);
        (await client.GetAsync(url+"/player")).EnsureSuccessStatusCode();
        var retry = await Task.WhenAll(Issue(id), Issue(id));
        Assert.All(retry, r => r.EnsureSuccessStatusCode());
        Assert.Equal(HttpStatusCode.Conflict, (await Issue(Guid.NewGuid())).StatusCode);
        var path = url+"/runs/"+id;
        var answers = new { presses = "SMMSSMSMMSMSMSSMMSMSMSSMMSMSMSSMMSMSSMMS".Select(x => x=='S').ToArray() };
        Assert.Equal(HttpStatusCode.Conflict, (await client.PutAsJsonAsync(path, answers)).StatusCode);
        clock.Now = clock.Now.AddSeconds(91);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PutAsJsonAsync(path, new { stars = 20 })).StatusCode);
        (await client.PutAsJsonAsync(path, answers)).EnsureSuccessStatusCode();
        (await client.PutAsJsonAsync(path, answers)).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Conflict, (await client.PutAsJsonAsync(path, new { reason = "help" })).StatusCode);
        await AuthTestHelpers.SwitchToParent(client);
        var report = await client.GetFromJsonAsync<JsonElement>(url);
        var run = Assert.Single(report.GetProperty("runs").EnumerateArray());
        Assert.Equal(10, run.GetProperty("counts").GetProperty("first").GetProperty("stars").GetInt32());
        Assert.Equal(clock.Now.AddDays(2).ToString("yyyy-MM-dd"), report.GetProperty("due").GetString());
        await ChildTestHelpers.SelectChild(client, child);
        clock.Now = clock.Now.AddDays(1);
        var next = Guid.NewGuid();
        Assert.Equal(HttpStatusCode.Conflict, (await Issue(next)).StatusCode);
        clock.Now = clock.Now.AddDays(1);
        (await Issue(next)).EnsureSuccessStatusCode();
        await AuthTestHelpers.SwitchToParent(client);
        (await client.PutAsJsonAsync(url, new { allow = false })).EnsureSuccessStatusCode();
        (await client.PutAsJsonAsync(url, Allow)).EnsureSuccessStatusCode();
        await ChildTestHelpers.SelectChild(client, child);
        clock.Now = clock.Now.AddSeconds(91);
        Assert.Equal(HttpStatusCode.Conflict, (await client.PutAsJsonAsync(url+"/runs/"+next, answers)).StatusCode);
        await AuthTestHelpers.SwitchToParent(client);
        (await client.DeleteAsync(url)).EnsureSuccessStatusCode();
        Assert.Empty((await client.GetFromJsonAsync<JsonElement>(url)).GetProperty("runs").EnumerateArray());
    }

    [Fact]
    public async Task The_schedule_and_alternating_forms_preserve_the_original_baseline_and_example_history()
    {
        var clock = new TestClock(DateTimeOffset.UtcNow);
        using var factory = new PipQuizApiFactory(db.ConnectionString, clock: clock,
            emailSettings: new Dictionary<string,string?> { ["PIPQUIZ_FOCUS_PILOT"] = "1" });
        using var client = factory.CreateClient();
        await AuthTestHelpers.RegisterVerified(factory, db.ConnectionString, client, "10.9.8.9");
        var child = (await (await ChildTestHelpers.AddChild(client, "Sam", "sprout")).Content.ReadFromJsonAsync<ChildDto>())!.Id;
        var url = $"/api/star-watch/{child}";
        (await client.PutAsJsonAsync(url, Allow)).EnsureSuccessStatusCode();
        await ChildTestHelpers.SelectChild(client, child);
        var first = clock.Now;
        int[][] sample = [
            [8,1,5,1], [8,1,7,2], [8,0,6,1], [9,1,7,2], [8,1,6,1],
            [], [8,1,8,1], [9,1,8,1], [8,1,8,0], [9,1,9,2]
        ];
        const string order = "SMMSSMSMMS" + "MSMSSMMSMS" + "MSSMMSMSMS" + "SMMSMSSMMS";
        for (var index = 0; index < sample.Length; index++)
        {
            clock.Now = first.AddDays(index switch { 0 => 0, 1 => 3, _ => 6 + 7 * (index - 2) });
            var key = Guid.NewGuid();
            var start = await client.PostAsJsonAsync(url+"/start", Start(key));
            start.EnsureSuccessStatusCode();
            var form = (await start.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("form").GetString();
            Assert.Equal(index % 2 == 0 ? "A" : "B", form);
            var remaining = sample[index].ToArray();
            var path = url+"/runs/"+key;
            if (remaining.Length == 0)
            {
                (await client.PutAsJsonAsync(path, new { reason = "hidden" })).EnsureSuccessStatusCode();
                Assert.Equal(HttpStatusCode.Conflict, (await client.PostAsJsonAsync(url+"/start", Start(Guid.NewGuid()))).StatusCode);
                continue;
            }
            var presses = Enumerable.Range(0, 40).Select(i =>
                remaining[i / 20 * 2 + (order[form == "A" ? i : 39 - i] == 'S' ? 0 : 1)]-- > 0).ToArray();
            clock.Now = clock.Now.AddSeconds(91);
            (await client.PutAsJsonAsync(path, new { presses })).EnsureSuccessStatusCode();
            if (index == 2)
            {
                clock.Now = clock.Now.AddDays(6);
                Assert.Equal(HttpStatusCode.Conflict, (await client.PostAsJsonAsync(url+"/start", Start(Guid.NewGuid()))).StatusCode);
            }
        }
        await AuthTestHelpers.SwitchToParent(client);
        var report = await client.GetFromJsonAsync<JsonElement>(url);
        var rows = report.GetProperty("runs").EnumerateArray().ToArray();
        Assert.Equal(sample.Length, rows.Length);
        for (var i = 0; i < rows.Length; i++)
        {
            if (sample[i].Length == 0)
            {
                Assert.Equal("hidden", rows[i].GetProperty("excluded").GetString());
                Assert.False(rows[i].TryGetProperty("counts", out _));
                continue;
            }
            var counts = rows[i].GetProperty("counts");
            Assert.Equal(sample[i], new[] { "first", "last" }.SelectMany(half =>
                new[] { "stars", "moons" }.Select(key => counts.GetProperty(half).GetProperty(key).GetInt32())));
        }
    }

    [Fact]
    public async Task Pausing_collection_revokes_open_rounds_and_keeps_history_available_for_deletion()
    {
        var clock = new TestClock(DateTimeOffset.UtcNow);
        PipQuizApiFactory Host(string mode) => new(db.ConnectionString, clock: clock,
            emailSettings: new Dictionary<string,string?> { ["PIPQUIZ_FOCUS_PILOT"] = mode });
        using var enabled = Host("1");
        using var client = enabled.CreateClient();
        var (email, _) = await AuthTestHelpers.RegisterVerified(enabled, db.ConnectionString, client, "10.9.8.10");
        var child = (await (await ChildTestHelpers.AddChild(client, "Casey", "sprout")).Content.ReadFromJsonAsync<ChildDto>())!.Id;
        var url = $"/api/star-watch/{child}";
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PutAsJsonAsync(url, new { allow = true })).StatusCode);
        (await client.PutAsJsonAsync(url, Allow)).EnsureSuccessStatusCode();
        await ChildTestHelpers.SelectChild(client, child);
        var id = Guid.NewGuid();
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PostAsJsonAsync(url+"/start",
            new { id, input = "Touch", practice = new bool[6] })).StatusCode);
        (await client.PostAsJsonAsync(url+"/start", Start(id))).EnsureSuccessStatusCode();
        clock.Now = clock.Now.AddMinutes(6);
        Assert.Equal(HttpStatusCode.Conflict, (await client.PutAsJsonAsync(url+"/runs/"+id, new { presses = new bool[40] })).StatusCode);
        clock.Now = clock.Now.AddDays(1);
        var next = Guid.NewGuid();
        (await client.PostAsJsonAsync(url+"/start", Start(next))).EnsureSuccessStatusCode();

        using var paused = Host("read");
        using var parent = paused.CreateClient();
        (await AuthTestHelpers.Login(parent, email, AuthTestHelpers.ValidPassword)).EnsureSuccessStatusCode();
        var report = await parent.GetFromJsonAsync<JsonElement>(url);
        Assert.False(report.GetProperty("collecting").GetBoolean());
        Assert.Equal(2, report.GetProperty("runs").GetArrayLength());
        Assert.Equal(HttpStatusCode.NotFound, (await parent.PutAsJsonAsync(url, Allow)).StatusCode);
        clock.Now = clock.Now.AddSeconds(91);
        Assert.Equal(HttpStatusCode.Conflict, (await client.PutAsJsonAsync(url+"/runs/"+next, new { presses = new bool[40] })).StatusCode);
        (await parent.DeleteAsync(url)).EnsureSuccessStatusCode();
        Assert.Empty((await parent.GetFromJsonAsync<JsonElement>(url)).GetProperty("runs").EnumerateArray());
    }

    [Fact]
    public async Task Default_host_does_not_expose_the_pilot()
    {
        using var factory = new PipQuizApiFactory(db.ConnectionString,
            emailSettings: new Dictionary<string,string?> { ["PIPQUIZ_FOCUS_PILOT"] = "" });
        using var client = factory.CreateClient();
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/star-watch/{Guid.NewGuid()}")).StatusCode);
    }
}
