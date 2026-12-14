using System.Net;
using System.Net.Http.Json;
using PipQuiz.Api.Pip;
using PipQuiz.Api.Tests.Auth;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Pip;

[Collection(PipQuizDbCollection.Name)]
public sealed class PipDismissTests : IDisposable
{
    private readonly PipQuizDbFixture _db;
    private readonly PipQuizApiFactory _factory;
    private readonly DateTimeOffset _start;

    public PipDismissTests(PipQuizDbFixture db)
    {
        _db = db;
        _start = DateTimeOffset.UtcNow;
        _factory = new PipQuizApiFactory(db.ConnectionString, clock: new TestClock(_start));
    }

    public void Dispose() => _factory.Dispose();

    [Theory]
    [InlineData("later", true)]
    [InlineData("quiet", false)]
    [InlineData(null, false)]
    public async Task Declining_in_chat_blocks_automatic_offers_but_allows_manual_requests(string? choice, bool persist)
    {
        var client = _factory.CreateClientWithIp("10.9.3.10");
        var (email, _) = await AuthTestHelpers.RegisterVerified(_factory, _db.ConnectionString, client, "10.9.3.11", prefix: "pip-decline");
        using var parent = _factory.CreateClient();
        (await AuthTestHelpers.Login(parent, email, AuthTestHelpers.ValidPassword)).EnsureSuccessStatusCode();
        var id = await PipTestHelpers.AddAndSelect(client, "Alex", "sprout");
        var path = $"/api/pip/children/{id}";
        var settings = new PutPipPreferencesRequest(true, true, true, true, persist, "full", "normal",
            Preset: "friendly", FreeText: choice is null);
        (await parent.PutAsJsonAsync(path + "/preferences", settings)).EnsureSuccessStatusCode();
        var start = await client.PostAsJsonAsync(path + "/conversations", new { trigger = "return" });
        var chat = await start.Content.ReadFromJsonAsync<PipTurnResponse>();
        var reply = new PipMessageRequest(choice, choice is null ? "Maybe later" : null);
        var sent = await client.PostAsJsonAsync(path + $"/conversations/{chat!.ConversationId}/messages", reply);
        var turn = await sent.Content.ReadFromJsonAsync<PipTurnResponse>();
        Assert.True(turn!.Done);
        Assert.Equal("dismissal", turn.Intent);
        var prefs = await client.GetFromJsonAsync<PipPreferencesResponse>(path + "/preferences");
        Assert.Equal(_start.AddMinutes(45), prefs!.DismissedUntil);
        Assert.Equal(HttpStatusCode.Forbidden,
            (await client.PostAsJsonAsync(path + "/conversations", new { trigger = "return" })).StatusCode);
        Assert.Equal(HttpStatusCode.Created,
            (await client.PostAsJsonAsync(path + "/conversations", new { trigger = "manual" })).StatusCode);
        if (!persist) Assert.Equal(0, PipTestHelpers.Count(_db.ConnectionString, "pip_messages", id));
    }

    [Theory]
    [InlineData("low", 90)]
    [InlineData("normal", 45)]
    [InlineData("high", 20)]
    public async Task Dismiss_sets_until_from_the_server_clock_and_the_frequency(string frequency, int minutes)
    {
        var client = _factory.CreateClientWithIp("10.9.1." + minutes);
        var (email, _) = await AuthTestHelpers.RegisterVerified(
            _factory, _db.ConnectionString, client, "10.9.2." + minutes, prefix: "dismiss-" + frequency);
        using var parent = _factory.CreateClient();
        (await AuthTestHelpers.Login(parent, email, AuthTestHelpers.ValidPassword)).EnsureSuccessStatusCode();
        var childId = await PipTestHelpers.AddAndSelect(client, "Alex", "sprout");
        var put = await parent.PutAsJsonAsync($"/api/pip/children/{childId}/preferences", new
        {
            enabled = true,
            randomAppearances = true,
            gameRecommendations = true,
            achievementCelebrations = true,
            persistHistory = true,
            animations = "full",
            frequency,
        });
        Assert.Equal(HttpStatusCode.OK, put.StatusCode);

        var dismissed = await client.PostAsync($"/api/pip/children/{childId}/dismiss", content: null);
        Assert.Equal(HttpStatusCode.NoContent, dismissed.StatusCode);

        var prefs = await client.GetFromJsonAsync<PipPreferencesResponse>(
            $"/api/pip/children/{childId}/preferences", PipQuizApiFactory.Json);
        Assert.Equal(_start.AddMinutes(minutes), prefs!.DismissedUntil);
    }
}
