using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Dapper;
using Npgsql;
using PipQuiz.Api.Pip;
using PipQuiz.Api.Tests.Auth;
using PipQuiz.Api.Tests.Children;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Pip;

[Collection(PipQuizDbCollection.Name)]
public sealed class PipLearningTests : IDisposable
{
    private readonly PipQuizDbFixture db;
    private readonly TestClock clock = new(DateTimeOffset.UtcNow);
    private readonly PipQuizApiFactory factory;
    private readonly HttpClient client;
    private const string Password = AuthTestHelpers.ValidPassword;
    private const string FirstItem = "math-sprout-1-1";
    private Guid childId;
    private string Path => $"/api/pip/children/{childId}";

    public PipLearningTests(PipQuizDbFixture fixture)
    {
        db = fixture;
        factory = new PipQuizApiFactory(db.ConnectionString, clock: clock);
        client = factory.CreateClientWithIp("10.9.6.1");
    }

    public void Dispose() => factory.Dispose();

    private async Task Register()
    {
        await AuthTestHelpers.RegisterVerified(factory, db.ConnectionString, client, "10.9.6.2", prefix: "pip-learning");
        childId = await PipTestHelpers.AddAndSelect(client, "Alex", "sprout");
    }

    private async Task<Guid> Play()
    {
        var result = await client.PostAsJsonAsync("/api/play/sessions", new { activityId = "math", level = 1 });
        result.EnsureSuccessStatusCode();
        return (await result.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("sessionId").GetGuid();
    }

    private async Task<PipPreferencesResponse> Preferences() =>
        (await client.GetFromJsonAsync<PipPreferencesResponse>(Path + "/preferences"))!;

    private async Task<PipConversationListResponse> History(string range = "") =>
        (await client.GetFromJsonAsync<PipConversationListResponse>(Path + "/conversations" + range))!;

    private Task<HttpResponseMessage> Save(PutPipPreferencesRequest values) =>
        client.PutAsJsonAsync(Path + "/preferences", values);

    private static readonly PutPipPreferencesRequest Settings = new(true, true, true, true, true, "full", "low");

    private async Task<HttpStatusCode> Help(Guid sessionId, string stage, string kind = "visual", string itemId = FirstItem)
    {
        var response = await client.PostAsJsonAsync(Path + "/assistance", new { sessionId, itemId, stage, kind });
        return response.StatusCode;
    }

    [Fact]
    public async Task Presets_are_safe_by_default_and_cannot_grant_permissions()
    {
        await Register();
        var initial = await Preferences();
        Assert.Equal("coach", initial.Preset);
        Assert.Equal("low", initial.Frequency);
        Assert.True(initial.EducationalHints && initial.InstructionalAnimations);
        Assert.False(initial.FriendlyCheckIns || initial.FreeText || initial.AiConversations || initial.Microphone);
        Assert.Equal(30, initial.RetentionDays);

        var quiet = Settings with { Preset = "quiet" };
        (await Save(quiet)).EnsureSuccessStatusCode();
        var prefs = await Preferences();
        Assert.False(prefs.RandomAppearances || prefs.FriendlyCheckIns || prefs.BreakReminders);
        (await Save(Settings with { Preset = "friendly" })).EnsureSuccessStatusCode();
        prefs = await Preferences();
        Assert.True(prefs.RandomAppearances && prefs.FriendlyCheckIns);
        Assert.False(prefs.FreeText || prefs.Microphone || prefs.AiConversations);
        (await Save(Settings with { EducationalHints = false })).EnsureSuccessStatusCode();
        Assert.Equal("custom", (await Preferences()).Preset);
        Assert.Equal(HttpStatusCode.BadRequest, (await Save(Settings with { RetentionDays = 1000 })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Save(Settings with { Preset = "anything" })).StatusCode);
    }

    [Fact]
    public async Task Sensitive_permissions_require_the_parent_and_revocation_is_immediate()
    {
        await Register();
        var typing = Settings with { FreeText = true };
        Assert.Equal(HttpStatusCode.Forbidden, (await Save(typing)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await Save(typing with { ParentPassword = "no" })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Save(Settings with { Microphone = true })).StatusCode);
        (await Save(typing with { ParentPassword = Password })).EnsureSuccessStatusCode();
        Assert.True((await Preferences()).FreeText);
        Assert.Equal(HttpStatusCode.Forbidden, (await Save(typing with { Microphone = true })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await Save(typing with { AiConversations = true })).StatusCode);
        (await Save(typing with { Microphone = true, AiConversations = true, ParentPassword = Password })).EnsureSuccessStatusCode();
        (await Save(Settings)).EnsureSuccessStatusCode(); // An old client omits all of these fields.
        var prefs = await Preferences();
        Assert.True(prefs.FreeText && prefs.Microphone && prefs.AiConversations);
        (await Save(Settings with { FreeText = false })).EnsureSuccessStatusCode();
        prefs = await Preferences();
        Assert.False(prefs.FreeText || prefs.Microphone || prefs.AiConversations);
        var response = await client.PostAsJsonAsync(Path + "/conversations", new { trigger = "manual" });
        var chat = await response.Content.ReadFromJsonAsync<PipTurnResponse>();
        var blocked = await client.PostAsJsonAsync(Path + $"/conversations/{chat!.ConversationId}/messages", new { text = "Hi" });
        Assert.Equal(HttpStatusCode.Forbidden, blocked.StatusCode);
    }

    [Fact]
    public async Task Only_a_correct_play_turn_can_record_success_and_deletion_forgets_it()
    {
        await Register();
        var session = await Play();
        Assert.Equal(HttpStatusCode.Conflict, await Help(session, "accepted", itemId: "math-sprout-1-2"));
        Assert.Equal(HttpStatusCode.BadRequest, await Help(session, "accepted", kind: "anything"));
        Assert.Equal(HttpStatusCode.NoContent, await Help(session, "offered"));
        Assert.Equal(HttpStatusCode.NoContent, await Help(session, "accepted"));
        Assert.Equal(HttpStatusCode.NoContent, await Help(session, "accepted"));
        Assert.Equal(HttpStatusCode.Conflict, await Help(session, "solved"));
        var url = $"/api/play/sessions/{session}/attempts";
        (await client.PostAsJsonAsync(url, new { seq = 1, response = new { choiceId = "a" } })).EnsureSuccessStatusCode();
        Assert.Null(Assert.Single((await History()).Assistance).SolvedAt);
        Assert.Null((await Preferences()).PreferredHelp);
        (await client.PostAsJsonAsync(url, new { seq = 2, response = new { choiceId = "b" } })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.NoContent, await Help(session, "solved"));
        Assert.Equal(HttpStatusCode.Conflict, await Help(session, "accepted", kind: "clue"));
        var row = Assert.Single((await History()).Assistance);
        Assert.Equal("Pirate Math", row.Title);
        Assert.Equal("visual", row.Kind);
        Assert.NotNull(row.OfferedAt);
        Assert.NotNull(row.AcceptedAt);
        Assert.NotNull(row.SolvedAt);
        Assert.Equal("visual", (await Preferences()).PreferredHelp);
        Assert.Empty((await History("?from=2000-01-01&to=2000-01-02")).Assistance);
        (await client.DeleteAsync(Path + "/conversations")).EnsureSuccessStatusCode();
        Assert.Empty((await History()).Assistance);
        Assert.Null((await Preferences()).PreferredHelp);
    }

    [Fact]
    public async Task Assistance_requires_the_active_profile_and_respects_history_off_and_profile_deletion()
    {
        await Register();
        var session = await Play();
        (await Save(Settings with { PersistHistory = false })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.NoContent, await Help(session, "accepted"));
        Assert.Empty((await History()).Assistance);
        (await Save(Settings with { InstructionalAnimations = false })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Conflict, await Help(session, "accepted"));
        Assert.Equal(HttpStatusCode.NoContent, await Help(session, "declined", "clue"));
        var other = await PipTestHelpers.AddAndSelect(client, "Sam", "sprout");
        Assert.Equal(HttpStatusCode.Conflict, await Help(session, "accepted", "clue"));
        var first = childId;
        childId = other;
        Assert.Equal(HttpStatusCode.Conflict, await Help(session, "accepted"));
        Assert.Empty((await History()).Assistance);
        (await ChildTestHelpers.DeleteChild(client, first)).EnsureSuccessStatusCode();
        using var conn = new NpgsqlConnection(db.ConnectionString);
        Assert.Equal(0, await conn.ExecuteScalarAsync<int>("SELECT count(*) FROM pip_assistance WHERE session_id = @session", new { session }));
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task Retention_purges_conversations_messages_and_learning_records(bool shorten)
    {
        await Register();
        if (!shorten) (await Save(Settings with { RetentionDays = 7 })).EnsureSuccessStatusCode();
        (await client.PostAsJsonAsync(Path + "/conversations", new { trigger = "manual" })).EnsureSuccessStatusCode();
        var session = await Play();
        Assert.Equal(HttpStatusCode.NoContent, await Help(session, "accepted"));
        Assert.Single((await History()).Conversations);
        Assert.Single((await History()).Assistance);
        clock.Now = clock.Now.AddDays(8);
        if (shorten) (await Save(Settings with { RetentionDays = 7 })).EnsureSuccessStatusCode();
        var history = await History();
        Assert.Empty(history.Conversations);
        Assert.Empty(history.Assistance);
        Assert.Equal(0, PipTestHelpers.Count(db.ConnectionString, "pip_messages", childId));
    }
}
