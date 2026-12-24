using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Dapper;
using Npgsql;
using PipQuiz.Api.PatternLab;
using PipQuiz.Api.Tests.Auth;
using PipQuiz.Api.Tests.Children;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.PatternLab;

[Collection(PipQuizDbCollection.Name)]
public sealed class PatternLabTests(PipQuizDbFixture db)
{
    [Theory]
    [InlineData(0,"201003")]
    [InlineData(1,"13022230")]
    [InlineData(2,"0110432333")]
    [InlineData(3,"132350423301")]
    public void Browser_seed_42_solutions_match_the_api(int tier, string poses)
    {
        var board = poses.Chunk(2).Select(pair => new Pose(pair[0]-'0',pair[1]-'0')).ToArray();
        var input = new Run(42,tier,false,0,board,20,0,true);
        Assert.True(PatternRules.Valid(input, out var solved));
        Assert.True(solved);
        board[0] = board[0] with { Turns = (board[0].Turns + 1) % 4 };
        Assert.True(PatternRules.Valid(input, out solved));
        Assert.False(solved);
        board[0] = board[1];
        Assert.False(PatternRules.Valid(input, out _));
    }

    [Fact]
    public async Task Checkpoint_is_private_and_a_retried_finish_grants_badges_once()
    {
        using var factory = new PipQuizApiFactory(db.ConnectionString);
        using var first = factory.CreateClientWithIp("10.61.1.1");
        using var second = factory.CreateClientWithIp("10.61.1.2");
        var id = Guid.NewGuid();
        string PathFor(Guid child) => "/api/pattern-lab/" + child;
        Assert.Equal(HttpStatusCode.Unauthorized, (await first.GetAsync(PathFor(id))).StatusCode);
        await AuthTestHelpers.RegisterVerified(factory, db.ConnectionString, first, "10.61.1.3", "laba");
        await AuthTestHelpers.RegisterVerified(factory, db.ConnectionString, second, "10.61.1.4", "labb");
        async Task<Guid> Add(HttpClient client, string name)
        {
            var response = await ChildTestHelpers.AddChild(client,name,"scout");
            var player = (await response.Content.ReadFromJsonAsync<ChildDto>())!;
            (await ChildTestHelpers.SelectChild(client,player.Id)).EnsureSuccessStatusCode();
            return player.Id;
        }
        var alex = await Add(first,"Alex");
        var other = await Add(second,"Jo");
        var path = PathFor(alex);
        var defaults = await first.GetFromJsonAsync<JsonElement>(path);
        Assert.True(defaults.GetProperty("save").GetProperty("sound").GetBoolean());
        Run run = new(42,0,false,0,[new(2,0),new(1,0),new(-1,3)],3,0,true);
        SaveRequest Request(int revision) => new(alex, revision, new(1,false,true,true,run));
        Assert.Equal(HttpStatusCode.Forbidden,(await second.GetAsync(path)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden,(await second.PutAsJsonAsync(path,Request(0))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden,(await first.PutAsJsonAsync(path,Request(0) with { ChildId=other })).StatusCode);
        (await first.PutAsJsonAsync(path,Request(0))).EnsureSuccessStatusCode();
        var initial = await first.GetFromJsonAsync<JsonElement>(path);
        Assert.Equal(-1, initial.GetProperty("save").GetProperty("active").GetProperty("board")[2].GetProperty("slot").GetInt32());
        Assert.Equal(0,initial.GetProperty("wins").GetArrayLength());
        Assert.False(initial.GetProperty("save").GetProperty("sound").GetBoolean());
        run.Board[2] = new(2,0);
        Assert.Equal(HttpStatusCode.BadRequest,(await first.PutAsJsonAsync(path,Request(1))).StatusCode);
        run.Board[2] = new(0,3);
        Assert.Equal(HttpStatusCode.Conflict,(await first.PutAsJsonAsync(path,Request(0))).StatusCode);
        await Task.WhenAll(Enumerable.Range(0,2).Select(async _ =>
            (await first.PutAsJsonAsync(path,Request(1))).EnsureSuccessStatusCode()));
        (await first.PutAsJsonAsync(path,Request(2))).EnsureSuccessStatusCode();
        var final = await first.GetFromJsonAsync<JsonElement>(path);
        Assert.Equal(3,final.GetProperty("revision").GetInt32());
        Assert.Equal(1,final.GetProperty("wins").GetArrayLength());
        await using var conn = new NpgsqlConnection(db.ConnectionString);
        Assert.Equal(2,await conn.ExecuteScalarAsync<int>("SELECT count(*) FROM unlocks WHERE child_id=@alex AND code LIKE 'lab-%'",new {alex}));
        Assert.Equal(0,await conn.ExecuteScalarAsync<int>("SELECT count(*) FROM progress WHERE child_id=@alex",new {alex}));
        await AuthTestHelpers.SwitchToParent(first);
        await Add(first,"Sam");
        Assert.Equal(HttpStatusCode.Forbidden,(await first.PutAsJsonAsync(path,Request(3))).StatusCode);
        await AuthTestHelpers.SwitchToParent(first);
        (await ChildTestHelpers.DeleteChild(first,alex)).EnsureSuccessStatusCode();
        Assert.Equal(0,await conn.ExecuteScalarAsync<int>("SELECT count(*) FROM pattern_finishes WHERE child_id=@alex",new {alex}));
    }
}
