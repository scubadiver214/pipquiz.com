using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Dapper;
using Npgsql;
using PipQuiz.Api.Avatar;
using PipQuiz.Api.Tests.Auth;
using PipQuiz.Api.Tests.Children;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Progress;

[Collection(PipQuizDbCollection.Name)]
public sealed class FamilyTests(PipQuizDbFixture db)
{
    [Fact]
    public async Task Family_board_and_avatar_are_private_and_enforce_unlocks()
    {
        using var factory = new PipQuizApiFactory(db.ConnectionString);
        using var a = factory.CreateClientWithIp("10.29.1.1");
        using var b = factory.CreateClientWithIp("10.29.1.2");
        await AuthTestHelpers.RegisterVerified(factory, db.ConnectionString, a, "10.29.1.3", "boarda");
        await AuthTestHelpers.RegisterVerified(factory, db.ConnectionString, b, "10.29.1.4", "boardb");
        async Task<Guid> Player(HttpClient client, string name)
        {
            var res = await ChildTestHelpers.AddChild(client, name, "sprout");
            var player = (await res.Content.ReadFromJsonAsync<ChildDto>())!;
            (await ChildTestHelpers.SelectChild(client, player.Id)).EnsureSuccessStatusCode();
            return player.Id;
        }
        await Player(a, "Sam");
        await AuthTestHelpers.SwitchToParent(a);
        var alex = await Player(a, "Alex");
        var other = await Player(b, "Jo");
        var smile = new Appearance("smile","none","#FFD23F","none","none","none","none");
        var wink = smile with { Face = "wink" };
        var hat = smile with { Hat = "hat-captain" };
        async Task Save(Appearance look, HttpStatusCode expected = HttpStatusCode.OK)
        {
            var result = await a.PutAsJsonAsync("/api/avatar", look);
            Assert.Equal(expected, result.StatusCode);
        }
        await Save(wink);
        await Save(smile);
        await Save(smile with { ChildId = other }, HttpStatusCode.Forbidden);
        await using var conn = new NpgsqlConnection(db.ConnectionString);
        await conn.ExecuteAsync("""
            INSERT INTO progress VALUES (@alex, 'math', 1, 2, 1, now(), now())
            """, new { alex });
        await Save(hat, HttpStatusCode.Forbidden);
        for (var n = 0; n < 2; n++)
        {
            var start = await a.PostAsJsonAsync("/api/play/sessions", new { activityId = "math", level = 1 });
            var session = (await start.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("sessionId").GetGuid();
            var seq = 0;
            foreach (var choiceId in new[] { "b", "a", "c" })
            {
                var attempt = await a.PostAsJsonAsync($"/api/play/sessions/{session}/attempts",
                    new { seq = ++seq, response = new { choiceId } });
                attempt.EnsureSuccessStatusCode();
                if (seq == 3) Assert.Equal(3, (await attempt.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("stars").GetInt32());
            }
        }
        await Save(hat);
        var board = await a.GetFromJsonAsync<JsonElement>("/api/scoreboard");
        Assert.Equal(2, board.GetProperty("children").GetArrayLength());
        var first = board.GetProperty("children")[0];
        Assert.Equal("first-math", Assert.Single(first.GetProperty("badges").EnumerateArray()).GetString());
        Assert.Equal(3, first.GetProperty("totalStars").GetInt32());
        var theirs = Assert.Single((await b.GetFromJsonAsync<JsonElement>("/api/scoreboard")).GetProperty("children").EnumerateArray());
        Assert.Equal(other, theirs.GetProperty("id").GetGuid());
        Assert.Empty(theirs.GetProperty("badges").EnumerateArray());
        await AuthTestHelpers.SwitchToParent(a);
        (await a.PatchAsJsonAsync("/api/account", new { showFamilyStars=false })).EnsureSuccessStatusCode();
        (await ChildTestHelpers.SelectChild(a, alex)).EnsureSuccessStatusCode();
        var only = Assert.Single((await a.GetFromJsonAsync<JsonElement>("/api/scoreboard")).GetProperty("children").EnumerateArray());
        Assert.Equal(alex, only.GetProperty("id").GetGuid());
        Assert.Equal(2,(await a.GetFromJsonAsync<JsonElement>("/api/children")).GetProperty("children").GetArrayLength());
        await conn.ExecuteAsync("""
            INSERT INTO progress SELECT @alex, skill, level, 3, 1, now(), now() FROM
                (VALUES ('math',2),('math',3),('memory',1),('memory',2),('memory',3),('focus',1),('focus',2)) AS seed(skill,level)
            """,new { alex });
        await Save(smile with { Hat = "crown" }, HttpStatusCode.Forbidden);
        await conn.ExecuteAsync("UPDATE progress SET activity_id='kindness',best_stars=2 WHERE child_id=@alex AND activity_id='focus' AND level=1",new { alex });
        await Save(smile with { Hat = "crown" }, HttpStatusCode.Forbidden);
        await conn.ExecuteAsync("UPDATE progress SET best_stars=3 WHERE child_id=@alex AND activity_id='kindness'",new { alex });
        await Save(wink);
        Assert.Equal("wink",(await a.GetFromJsonAsync<JsonElement>("/api/hub")).GetProperty("avatar").GetProperty("face").GetString());
        Assert.NotEmpty((await a.GetFromJsonAsync<JsonElement>($"/api/pip/children/{alex}/events")).EnumerateArray());
    }
}
