using System.Net;
using System.Net.Http.Json;
using Microsoft.Extensions.DependencyInjection;
using PipQuiz.Api.Pip;
using PipQuiz.Api.Tests.Auth;
using PipQuiz.Api.Tests.Children;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Pip;

[Collection(PipQuizDbCollection.Name)]
public sealed class PipScopingTests : IDisposable
{
    private readonly PipQuizDbFixture _db;
    private readonly PipQuizApiFactory _factory;

    public PipScopingTests(PipQuizDbFixture db)
    {
        _db = db;
        _factory = new PipQuizApiFactory(db.ConnectionString);
    }

    public void Dispose() => _factory.Dispose();

    [Fact]
    public async Task Household_A_cannot_read_or_delete_household_B_and_an_unknown_id_is_404()
    {
        var a = _factory.CreateClientWithIp("10.9.4.1");
        var b = _factory.CreateClientWithIp("10.9.4.2");
        await AuthTestHelpers.RegisterVerified(_factory, _db.ConnectionString, a, "10.9.4.3", prefix: "pip-a");
        await AuthTestHelpers.RegisterVerified(_factory, _db.ConnectionString, b, "10.9.4.4", prefix: "pip-b");
        var bChild = await PipTestHelpers.AddAndSelect(b, "Bea", "sprout");
        var start = await b.PostAsJsonAsync($"/api/pip/children/{bChild}/conversations", new { trigger = "manual" });
        var turn = (await start.Content.ReadFromJsonAsync<PipTurnResponse>(PipQuizApiFactory.Json))!;

        Assert.Equal(HttpStatusCode.Forbidden, (await a.GetAsync($"/api/pip/children/{bChild}/preferences")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await a.GetAsync($"/api/pip/children/{bChild}/conversations")).StatusCode);
        Assert.Equal(
            HttpStatusCode.Forbidden,
            (await a.DeleteAsync($"/api/pip/children/{bChild}/conversations/{turn.ConversationId}")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await a.GetAsync($"/api/pip/children/{bChild}/events")).StatusCode);

        var missing = Guid.NewGuid();
        Assert.Equal(HttpStatusCode.NotFound, (await a.GetAsync($"/api/pip/children/{missing}/preferences")).StatusCode);

        await AuthTestHelpers.SwitchToParent(b);
        var still = await b.GetFromJsonAsync<PipConversationDetail>(
            $"/api/pip/children/{bChild}/conversations/{turn.ConversationId}", PipQuizApiFactory.Json);
        Assert.Equal(turn.ConversationId, still!.Id);
    }

    [Fact]
    public async Task A_parent_can_read_a_child_who_is_not_playing_and_cannot_append_to_that_chat()
    {
        var client = _factory.CreateClientWithIp("10.9.4.5");
        await AuthTestHelpers.RegisterVerified(_factory, _db.ConnectionString, client, "10.9.4.6", prefix: "pip-two");
        var playing = await PipTestHelpers.AddAndSelect(client, "Alex", "sprout");
        await AuthTestHelpers.SwitchToParent(client);
        var otherAdd = await ChildTestHelpers.AddChild(client, "Sam", "scout");
        var other = (await otherAdd.Content.ReadFromJsonAsync<ChildDto>(PipQuizApiFactory.Json))!;

        var list = await client.GetAsync($"/api/pip/children/{other.Id}/conversations");
        Assert.Equal(HttpStatusCode.OK, list.StatusCode);

        (await ChildTestHelpers.SelectChild(client, playing)).EnsureSuccessStatusCode();
        var post = await client.PostAsJsonAsync(
            $"/api/pip/children/{other.Id}/conversations", new { trigger = "manual" });
        Assert.Equal(HttpStatusCode.Conflict, post.StatusCode);
        Assert.Contains("Pick who is playing", await post.Content.ReadAsStringAsync(), StringComparison.Ordinal);

        var playingPost = await client.PostAsJsonAsync(
            $"/api/pip/children/{playing}/conversations", new { trigger = "manual" });
        Assert.Equal(HttpStatusCode.Created, playingPost.StatusCode);
    }

    [Fact]
    public async Task Deleting_the_child_removes_preferences_conversations_and_events()
    {
        var client = _factory.CreateClientWithIp("10.9.4.7");
        await AuthTestHelpers.RegisterVerified(_factory, _db.ConnectionString, client, "10.9.4.8", prefix: "pip-del");
        var childId = await PipTestHelpers.AddAndSelect(client, "Alex", "sprout");
        var start = await client.PostAsJsonAsync(
            $"/api/pip/children/{childId}/conversations", new { trigger = "manual" });
        start.EnsureSuccessStatusCode();

        var sink = _factory.Services.GetRequiredService<IPipEventSink>();
        await sink.RecordAsync(childId, "game_completed", "focus", CancellationToken.None);
        Assert.Equal(1, PipTestHelpers.Count(_db.ConnectionString, "pip_events", childId));

        await AuthTestHelpers.SwitchToParent(client);
        var deleted = await ChildTestHelpers.DeleteChild(client, childId);
        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        Assert.Equal(0, PipTestHelpers.Count(_db.ConnectionString, "pip_preferences", childId));
        Assert.Equal(0, PipTestHelpers.Count(_db.ConnectionString, "pip_conversations", childId));
        Assert.Equal(0, PipTestHelpers.Count(_db.ConnectionString, "pip_messages", childId));
        Assert.Equal(0, PipTestHelpers.Count(_db.ConnectionString, "pip_events", childId));
    }
}
