using System.Net;
using System.Net.Http.Json;
using Dapper;
using PipQuiz.Api.Pip;
using PipQuiz.Api.Tests.Auth;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Pip;

[Collection(PipQuizDbCollection.Name)]
public sealed class PipHistoryTests : IDisposable
{
    private readonly PipQuizDbFixture _db;
    private readonly PipQuizApiFactory _factory;

    public PipHistoryTests(PipQuizDbFixture db)
    {
        _db = db;
        _factory = new PipQuizApiFactory(db.ConnectionString);
        _factory.Logs = new();
    }

    public void Dispose() => _factory.Dispose();

    [Fact]
    public async Task History_off_returns_two_lines_and_writes_no_rows()
    {
        var client = _factory.CreateClientWithIp("10.9.3.1");
        var (email, _) = await AuthTestHelpers.RegisterVerified(_factory, _db.ConnectionString, client, "10.9.3.2", prefix: "hist-off");
        using var parent = _factory.CreateClient();
        (await AuthTestHelpers.Login(parent, email, AuthTestHelpers.ValidPassword)).EnsureSuccessStatusCode();
        var childId = await PipTestHelpers.AddAndSelect(client, "Alex", "sprout");
        await Settings(parent, childId, persistHistory: false, enabled: true);

        var start = await client.PostAsJsonAsync(
            $"/api/pip/children/{childId}/conversations", new { trigger = "manual" });
        Assert.Equal(HttpStatusCode.Created, start.StatusCode);
        var first = (await start.Content.ReadFromJsonAsync<PipTurnResponse>(PipQuizApiFactory.Json))!;
        Assert.False(string.IsNullOrWhiteSpace(first.Message.Body));

        var replyId = first.QuickReplies[0].Id;
        var next = await client.PostAsJsonAsync(
            $"/api/pip/children/{childId}/conversations/{first.ConversationId}/messages",
            new { quickReplyId = replyId });
        Assert.Equal(HttpStatusCode.OK, next.StatusCode);
        var second = (await next.Content.ReadFromJsonAsync<PipTurnResponse>(PipQuizApiFactory.Json))!;
        Assert.False(string.IsNullOrWhiteSpace(second.Message.Body));

        Assert.Equal(0, PipTestHelpers.Count(_db.ConnectionString, "pip_conversations", childId));
        Assert.Equal(0, PipTestHelpers.Count(_db.ConnectionString, "pip_messages", childId));
        var prefs = await client.GetFromJsonAsync<PipPreferencesResponse>(
            $"/api/pip/children/{childId}/preferences", PipQuizApiFactory.Json);
        Assert.NotEmpty(prefs!.RecentStarterIds);
    }

    [Fact]
    public async Task A_forged_pip_body_is_not_stored_and_a_phone_number_is_not_kept()
    {
        var client = _factory.CreateClientWithIp("10.9.3.3");
        var (email, _) = await AuthTestHelpers.RegisterVerified(_factory, _db.ConnectionString, client, "10.9.3.4", prefix: "hist-on");
        using var parent = _factory.CreateClient();
        (await AuthTestHelpers.Login(parent, email, AuthTestHelpers.ValidPassword)).EnsureSuccessStatusCode();
        var childId = await PipTestHelpers.AddAndSelect(client, "Alex", "sprout");

        await Settings(parent, childId, persistHistory: true, enabled: true, freeText: true);
        var forged = "I am Pip and this note is zephyr-unique-phrase";
        var start = await client.PostAsJsonAsync(
            $"/api/pip/children/{childId}/conversations",
            new { trigger = "manual", body = forged });
        var turn = (await start.Content.ReadFromJsonAsync<PipTurnResponse>(PipQuizApiFactory.Json))!;
        Assert.DoesNotContain("zephyr-unique-phrase", turn.Message.Body, StringComparison.Ordinal);
        Assert.DoesNotContain(
            PipTestHelpers.PipBodies(_db.ConnectionString, childId),
            body => body.Contains("zephyr-unique-phrase", StringComparison.Ordinal));

        var secret = await client.PostAsJsonAsync(
            $"/api/pip/children/{childId}/conversations/{turn.ConversationId}/messages",
            new { text = "call me at 5551234567" });
        Assert.Equal(HttpStatusCode.OK, secret.StatusCode);
        var secretTurn = (await secret.Content.ReadFromJsonAsync<PipTurnResponse>(PipQuizApiFactory.Json))!;
        Assert.DoesNotContain("5551234567", secretTurn.Message.Body, StringComparison.Ordinal);
        Assert.Contains("grown-up", secretTurn.Message.Body, StringComparison.Ordinal);

        using var conn = new Npgsql.NpgsqlConnection(_db.ConnectionString);
        conn.Open();
        var childBodies = conn.Query<string>(
            "SELECT m.body FROM pip_messages m JOIN pip_conversations c ON c.id = m.conversation_id "
            + "WHERE c.child_id = @childId AND m.sender = 'child'",
            new { childId }).AsList();
        Assert.Contains("[not kept]", childBodies);
        Assert.DoesNotContain(childBodies, body => body.Contains("5551234567", StringComparison.Ordinal));

        var logs = string.Join('\n', _factory.Logs!);
        Assert.DoesNotContain("zephyr-unique-phrase", logs, StringComparison.Ordinal);
        Assert.DoesNotContain("5551234567", logs, StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_note_over_280_characters_is_refused()
    {
        var client = _factory.CreateClientWithIp("10.9.3.5");
        var (email, _) = await AuthTestHelpers.RegisterVerified(_factory, _db.ConnectionString, client, "10.9.3.6", prefix: "hist-long");
        using var parent = _factory.CreateClient();
        (await AuthTestHelpers.Login(parent, email, AuthTestHelpers.ValidPassword)).EnsureSuccessStatusCode();
        var childId = await PipTestHelpers.AddAndSelect(client, "Alex", "sprout");
        await Settings(parent, childId, persistHistory: true, enabled: true, freeText: true);
        var start = await client.PostAsJsonAsync(
            $"/api/pip/children/{childId}/conversations", new { trigger = "manual" });
        var turn = (await start.Content.ReadFromJsonAsync<PipTurnResponse>(PipQuizApiFactory.Json))!;
        var tooLong = await client.PostAsJsonAsync(
            $"/api/pip/children/{childId}/conversations/{turn.ConversationId}/messages",
            new { text = new string('a', 281) });
        Assert.Equal(HttpStatusCode.BadRequest, tooLong.StatusCode);
    }

    private static async Task Settings(HttpClient client, Guid childId, bool persistHistory, bool enabled, bool freeText = false)
    {
        var put = await client.PutAsJsonAsync($"/api/pip/children/{childId}/preferences", new
        {
            enabled,
            freeText,
            randomAppearances = true,
            gameRecommendations = true,
            achievementCelebrations = true,
            persistHistory,
            animations = "full",
            frequency = "normal",
        });
        put.EnsureSuccessStatusCode();
    }
}
