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
    [InlineData("low", 90)]
    [InlineData("normal", 45)]
    [InlineData("high", 20)]
    public async Task Dismiss_sets_until_from_the_server_clock_and_the_frequency(string frequency, int minutes)
    {
        var client = _factory.CreateClientWithIp("10.9.1." + minutes);
        await AuthTestHelpers.RegisterVerified(
            _factory, _db.ConnectionString, client, "10.9.2." + minutes, prefix: "dismiss-" + frequency);
        var childId = await PipTestHelpers.AddAndSelect(client, "Alex", "sprout");
        var put = await client.PutAsJsonAsync($"/api/pip/children/{childId}/preferences", new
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
