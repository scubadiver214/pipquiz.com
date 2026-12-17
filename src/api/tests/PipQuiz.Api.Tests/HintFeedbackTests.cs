using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using PipQuiz.Api.Tests.Auth;
using PipQuiz.Api.Tests.Children;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests;

[Collection(PipQuizDbCollection.Name)]
public sealed class HintFeedbackTests(PipQuizDbFixture db)
{
    [Fact]
    public async Task Changing_a_vote_updates_one_rating_and_only_a_verified_admin_parent_can_review()
    {
        using var factory = new PipQuizApiFactory(db.ConnectionString);
        using var client = factory.CreateClientWithIp("10.65.2.1");
        const string dashboard = "/api/admin/hint-feedback?days=7";
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync(dashboard)).StatusCode);
        var path = "/api/hint-feedback/" + Guid.NewGuid();
        const string clue = "Look at spot 1 in the target.";
        foreach (var helpful in new[] { true, true, false })
            Assert.Equal(HttpStatusCode.NoContent, (await client.PutAsJsonAsync(path,
                new { activity = "pattern", surface = "game", clue, helpful })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PutAsJsonAsync(path,
            new { activity = "pattern", surface = "game", clue = "arbitrary input", helpful = true })).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await client.PutAsJsonAsync(path,
            new { activity = "pattern", surface = "game", clue = "Look at spot 2 in the target.", helpful = true })).StatusCode);
        var (email, _) = await AuthTestHelpers.RegisterVerified(factory, db.ConnectionString, client, "10.65.2.2");
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync(dashboard)).StatusCode);
        factory.Services.GetRequiredService<IConfiguration>()["Admin:Emails"] = email;
        var rows = await client.GetFromJsonAsync<JsonElement[]>(dashboard);
        var row = Assert.Single(rows!, r => r.GetProperty("clue").GetString() == clue);
        Assert.Equal(0, row.GetProperty("helpful").GetInt32());
        Assert.Equal(1, row.GetProperty("unhelpful").GetInt32());
        var child = await (await ChildTestHelpers.AddChild(client, "Alex", "sprout")).Content.ReadFromJsonAsync<ChildDto>();
        (await ChildTestHelpers.SelectChild(client, child!.Id)).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync(dashboard)).StatusCode);
    }
}
