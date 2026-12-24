using System.Net;
using System.Net.Http.Json;
using PipQuiz.Api.Tests.Auth;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Children;

[Collection(PipQuizDbCollection.Name)]
public sealed class ChildrenCrudTests : IDisposable
{
    private readonly PipQuizDbFixture _db;
    private readonly PipQuizApiFactory _factory;

    public ChildrenCrudTests(PipQuizDbFixture db)
    {
        _db = db;
        _factory = new PipQuizApiFactory(db.ConnectionString);
    }

    public void Dispose() => _factory.Dispose();

    [Fact]
    public async Task Unverified_parent_cannot_add_a_child_and_no_row_is_written()
    {
        var client = _factory.CreateClientWithIp("10.0.10.1");
        var email = AuthTestHelpers.NewEmail("unverified");
        _factory.Email.Clear();
        await AuthTestHelpers.Register(client, email, AuthTestHelpers.ValidPassword);
        var householdId = AuthTestHelpers.FindHouseholdId(_db.ConnectionString, email)!.Value;

        var response = await ChildTestHelpers.AddChild(client, "Alex", "sprout");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.Equal(0, ChildTestHelpers.CountChildren(_db.ConnectionString, householdId));
    }

    [Fact]
    public async Task Verified_parent_adds_two_children_lists_in_creation_order_and_defaults_enable_sound_and_streak_is_zero()
    {
        var client = _factory.CreateClientWithIp("10.0.10.2");
        var (_, householdId) = await AuthTestHelpers.RegisterVerified(
            _factory, _db.ConnectionString, client, "10.0.10.3", prefix: "two-kids");

        var firstResponse = await ChildTestHelpers.AddChild(client, "Alex", "sprout");
        Assert.Equal(HttpStatusCode.Created, firstResponse.StatusCode);
        Assert.Equal("/api/children", firstResponse.Headers.Location?.ToString());
        var first = await firstResponse.Content.ReadFromJsonAsync<ChildDto>(PipQuizApiFactory.Json);
        Assert.NotNull(first);
        Assert.Equal("Alex", first!.DisplayName);
        Assert.Equal("sprout", first.AgeBand);
        Assert.False(first.CalmMode);
        Assert.True(first.SoundOn);
        Assert.False(first.Active);

        // Second add after a short gap so created_at orders predictably.
        await Task.Delay(5);
        var secondResponse = await ChildTestHelpers.AddChild(client, "Sam", "scout");
        Assert.Equal(HttpStatusCode.Created, secondResponse.StatusCode);
        var second = await secondResponse.Content.ReadFromJsonAsync<ChildDto>(PipQuizApiFactory.Json);
        Assert.NotNull(second);

        // Database state: two rows for this household with the current defaults.
        Assert.Equal(2, ChildTestHelpers.CountChildren(_db.ConnectionString, householdId));
        var firstRow = ChildTestHelpers.GetChildRow(_db.ConnectionString, first.Id);
        Assert.NotNull(firstRow);
        Assert.Equal(householdId, firstRow!.HouseholdId);
        Assert.Equal("Alex", firstRow.DisplayName);
        Assert.Equal("sprout", firstRow.AgeBand);
        Assert.False(firstRow.CalmMode);
        Assert.True(firstRow.SoundOn);
        Assert.Equal(0, firstRow.ClearStreak);

        var list = await client.GetFromJsonAsync<ChildrenListBody>("/api/children", PipQuizApiFactory.Json);
        Assert.NotNull(list);
        Assert.Collection(
            list!.Children,
            c => Assert.Equal(first.Id, c.Id),
            c => Assert.Equal(second!.Id, c.Id));

        // None is yet active: no select has been called.
        Assert.All(list.Children, c => Assert.False(c.Active));
    }

    [Fact]
    public async Task Patch_updates_the_named_fields_only_and_an_empty_patch_is_400()
    {
        var client = _factory.CreateClientWithIp("10.0.10.4");
        await AuthTestHelpers.RegisterVerified(_factory, _db.ConnectionString, client, "10.0.10.5", prefix: "patch");

        var addResponse = await ChildTestHelpers.AddChild(client, "Alex", "sprout");
        var alex = (await addResponse.Content.ReadFromJsonAsync<ChildDto>(PipQuizApiFactory.Json))!;

        // Change calm mode only. The other fields come back unchanged.
        var calm = await ChildTestHelpers.PatchChild(client, alex.Id, new { calmMode = true });
        Assert.Equal(HttpStatusCode.OK, calm.StatusCode);
        var afterCalm = (await calm.Content.ReadFromJsonAsync<ChildDto>(PipQuizApiFactory.Json))!;
        Assert.True(afterCalm.CalmMode);
        Assert.True(afterCalm.SoundOn);
        Assert.Equal("Alex", afterCalm.DisplayName);
        Assert.Equal("sprout", afterCalm.AgeBand);

        // Change name and band together.
        var nameAndBand = await ChildTestHelpers.PatchChild(
            client, alex.Id, new { displayName = "Alexis", ageBand = "scout" });
        Assert.Equal(HttpStatusCode.OK, nameAndBand.StatusCode);
        var afterRename = (await nameAndBand.Content.ReadFromJsonAsync<ChildDto>(PipQuizApiFactory.Json))!;
        Assert.Equal("Alexis", afterRename.DisplayName);
        Assert.Equal("scout", afterRename.AgeBand);
        Assert.True(afterRename.CalmMode); // the earlier change is preserved

        // A parent may still mute audio, and subsequent changes preserve that selection.
        var muted = await ChildTestHelpers.PatchChild(client, alex.Id, new { soundOn = false });
        Assert.Equal(HttpStatusCode.OK, muted.StatusCode);
        Assert.False((await muted.Content.ReadFromJsonAsync<ChildDto>(PipQuizApiFactory.Json))!.SoundOn);
        var afterMute = await ChildTestHelpers.PatchChild(client, alex.Id, new { calmMode = false });
        Assert.False((await afterMute.Content.ReadFromJsonAsync<ChildDto>(PipQuizApiFactory.Json))!.SoundOn);

        // Empty patch is 400.
        var empty = await ChildTestHelpers.PatchChild(client, alex.Id, new { });
        Assert.Equal(HttpStatusCode.BadRequest, empty.StatusCode);
    }

    [Fact]
    public async Task Patch_404_for_an_id_that_exists_nowhere_and_delete_404_too()
    {
        var client = _factory.CreateClientWithIp("10.0.10.6");
        await AuthTestHelpers.RegisterVerified(_factory, _db.ConnectionString, client, "10.0.10.7", prefix: "nowhere");

        var ghost = Guid.NewGuid();

        var patch = await ChildTestHelpers.PatchChild(client, ghost, new { calmMode = true });
        Assert.Equal(HttpStatusCode.NotFound, patch.StatusCode);

        var delete = await ChildTestHelpers.DeleteChild(client, ghost);
        Assert.Equal(HttpStatusCode.NotFound, delete.StatusCode);

        var select = await ChildTestHelpers.SelectChild(client, ghost);
        Assert.Equal(HttpStatusCode.NotFound, select.StatusCode);
        Assert.Null(ChildTestHelpers.ChildSetCookie(select));
    }
}
