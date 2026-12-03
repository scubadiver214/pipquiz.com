using System.Net;
using System.Net.Http.Json;
using PipQuiz.Api.Tests.Auth;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Children;

[Collection(PipQuizDbCollection.Name)]
public sealed class ChildrenScopingTests : IDisposable
{
    private readonly PipQuizDbFixture _db;
    private readonly PipQuizApiFactory _factory;

    public ChildrenScopingTests(PipQuizDbFixture db)
    {
        _db = db;
        _factory = new PipQuizApiFactory(db.ConnectionString);
    }

    public void Dispose() => _factory.Dispose();

    [Fact]
    public async Task Parent_A_cannot_select_patch_or_delete_parent_B_s_child_and_B_still_sees_the_row()
    {
        var a = _factory.CreateClientWithIp("10.0.12.1");
        var b = _factory.CreateClientWithIp("10.0.12.2");
        await AuthTestHelpers.RegisterVerified(_factory, _db.ConnectionString, a, "10.0.12.3", prefix: "a-scope");
        await AuthTestHelpers.RegisterVerified(_factory, _db.ConnectionString, b, "10.0.12.4", prefix: "b-scope");

        var bAdd = await ChildTestHelpers.AddChild(b, "Bea", "sprout");
        Assert.Equal(HttpStatusCode.Created, bAdd.StatusCode);
        var beatrice = (await bAdd.Content.ReadFromJsonAsync<ChildDto>(PipQuizApiFactory.Json))!;

        var rowBefore = ChildTestHelpers.GetChildRow(_db.ConnectionString, beatrice.Id)!;

        // A: select on B's id.
        var select = await ChildTestHelpers.SelectChild(a, beatrice.Id);
        Assert.Equal(HttpStatusCode.Forbidden, select.StatusCode);
        Assert.Null(ChildTestHelpers.ChildSetCookie(select));

        // A: patch on B's id.
        var patch = await ChildTestHelpers.PatchChild(a, beatrice.Id, new { displayName = "Beatrice" });
        Assert.Equal(HttpStatusCode.Forbidden, patch.StatusCode);

        // A: delete on B's id.
        var delete = await ChildTestHelpers.DeleteChild(a, beatrice.Id);
        Assert.Equal(HttpStatusCode.Forbidden, delete.StatusCode);

        // The row did not change.
        var rowAfter = ChildTestHelpers.GetChildRow(_db.ConnectionString, beatrice.Id)!;
        Assert.Equal(rowBefore, rowAfter);

        // B can still see Bea.
        var list = (await b.GetFromJsonAsync<ChildrenListBody>("/api/children", PipQuizApiFactory.Json))!;
        Assert.Contains(list.Children, c => c.Id == beatrice.Id);
    }

    [Fact]
    public async Task Parent_A_s_cookie_pointing_at_B_s_child_does_not_make_that_child_active_for_A_and_the_cookie_is_cleared()
    {
        var a = _factory.CreateClientWithIp("10.0.12.5");
        var b = _factory.CreateClientWithIp("10.0.12.6");

        // Capture A's session cookie so a bare client can send a crafted pair.
        var aEmail = AuthTestHelpers.NewEmail("a-cross");
        _factory.Email.Clear();
        var aRegister = await AuthTestHelpers.Register(a, aEmail, AuthTestHelpers.ValidPassword);
        var aSessionCookie = AuthTestHelpers.SessionCookiePair(aRegister);
        var aToken = AuthTestHelpers.ExtractTokenFromMessage(
            _factory.Email.Messages.Single(m => m.To == aEmail).TextBody);
        await _factory.CreateBareClientWithIp("10.0.12.7").PostAsJsonAsync("/api/auth/verify", new { token = aToken });

        await AuthTestHelpers.RegisterVerified(_factory, _db.ConnectionString, b, "10.0.12.8", prefix: "b-cross");
        var bAdd = await ChildTestHelpers.AddChild(b, "Bea", "sprout");
        var bea = (await bAdd.Content.ReadFromJsonAsync<ChildDto>(PipQuizApiFactory.Json))!;

        // A also adds a child, then selects it, so A has a legitimate active child.
        var aAdd = await ChildTestHelpers.AddChild(a, "Alex", "sprout");
        var alex = (await aAdd.Content.ReadFromJsonAsync<ChildDto>(PipQuizApiFactory.Json))!;

        // Craft a pair for a bare client: A's session + B's child id.
        var bare = _factory.CreateBareClientWithIp("10.0.12.9");
        var crafted = AuthTestHelpers.WithCookie(
            HttpMethod.Get, "/api/children", $"{aSessionCookie}; pq_child={bea.Id}");
        var response = await bare.SendAsync(crafted);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = (await response.Content.ReadFromJsonAsync<ChildrenListBody>(PipQuizApiFactory.Json))!;

        // Only A's own children are listed, and none is active: the forged cookie did
        // not make Bea the active child for A.
        Assert.Single(body.Children);
        Assert.Equal(alex.Id, body.Children[0].Id);
        Assert.False(body.Children[0].Active);

        // The response cleared the stale cookie.
        var setCookie = ChildTestHelpers.ChildSetCookie(response);
        Assert.NotNull(setCookie);
        Assert.True(ChildTestHelpers.IsExpiredPast(setCookie!));
    }

    [Fact]
    public async Task Deleting_the_account_deletes_its_children()
    {
        var client = _factory.CreateClientWithIp("10.0.12.10");
        var (_, householdId) = await AuthTestHelpers.RegisterVerified(
            _factory, _db.ConnectionString, client, "10.0.12.11", prefix: "cascade");

        await ChildTestHelpers.AddChild(client, "Alex", "sprout");
        await ChildTestHelpers.AddChild(client, "Sam", "scout");
        Assert.Equal(2, ChildTestHelpers.CountChildren(_db.ConnectionString, householdId));

        var delete = await client.SendAsync(new HttpRequestMessage(HttpMethod.Delete, "/api/account")
        {
            Content = JsonContent.Create(new { password = AuthTestHelpers.ValidPassword }),
        });
        Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);
        Assert.Equal(0, ChildTestHelpers.CountChildren(_db.ConnectionString, householdId));
    }
}
