using System.Net;
using System.Net.Http.Json;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Auth;

[Collection(PipQuizDbCollection.Name)]
public sealed class CrossHouseholdTests : IDisposable
{
    private const string BobPassword = "bobs-own-secret-88";

    private readonly PipQuizDbFixture _db;
    private readonly PipQuizApiFactory _factory;

    public CrossHouseholdTests(PipQuizDbFixture db)
    {
        _db = db;
        _factory = new PipQuizApiFactory(db.ConnectionString);
    }

    public void Dispose() => _factory.Dispose();

    [Fact]
    public async Task Each_cookie_only_reads_its_own_household()
    {
        var alice = _factory.CreateClientWithIp("10.0.4.1");
        var bob = _factory.CreateClientWithIp("10.0.4.2");

        var aliceEmail = AuthTestHelpers.NewEmail("alice");
        var bobEmail = AuthTestHelpers.NewEmail("bob");
        await AuthTestHelpers.Register(alice, aliceEmail, AuthTestHelpers.ValidPassword, "Alice");
        await AuthTestHelpers.Register(bob, bobEmail, BobPassword, "Bob");

        var aliceMe = await alice.GetFromJsonAsync<MeResponse>("/api/auth/me", PipQuizApiFactory.Json);
        var bobMe = await bob.GetFromJsonAsync<MeResponse>("/api/auth/me", PipQuizApiFactory.Json);

        Assert.NotNull(aliceMe);
        Assert.NotNull(bobMe);
        Assert.Equal("Alice", aliceMe!.DisplayName);
        Assert.Equal(aliceEmail, aliceMe.Email);
        Assert.Equal("Bob", bobMe!.DisplayName);
        Assert.Equal(bobEmail, bobMe.Email);
        Assert.NotEqual(aliceMe.Id, bobMe.Id);
    }

    [Fact]
    public async Task Household_A_s_cookie_cannot_delete_or_change_household_B()
    {
        var alice = _factory.CreateClientWithIp("10.0.4.7");
        var bob = _factory.CreateClientWithIp("10.0.4.8");

        var aliceEmail = AuthTestHelpers.NewEmail("alice-reach");
        var bobEmail = AuthTestHelpers.NewEmail("bob-safe");
        await AuthTestHelpers.Register(alice, aliceEmail, AuthTestHelpers.ValidPassword, "Alice");
        await AuthTestHelpers.Register(bob, bobEmail, BobPassword, "Bob");
        var aliceId = AuthTestHelpers.FindHouseholdId(_db.ConnectionString, aliceEmail)!.Value;
        var bobId = AuthTestHelpers.FindHouseholdId(_db.ConnectionString, bobEmail)!.Value;
        var bobHashBefore = AuthTestHelpers.GetPasswordHash(_db.ConnectionString, bobId);

        // Alice knows Bob's password and sends it with her own cookie. The route acts on
        // the household in the cookie, so the password does not match and nothing is deleted.
        var delete = await alice.SendAsync(new HttpRequestMessage(HttpMethod.Delete, "/api/account")
        {
            Content = JsonContent.Create(new { password = BobPassword }),
        });
        Assert.Equal(HttpStatusCode.Unauthorized, delete.StatusCode);

        var change = await alice.PostAsJsonAsync("/api/account/password", new
        {
            currentPassword = BobPassword,
            newPassword = "alice-wrote-this-1",
        });
        Assert.Equal(HttpStatusCode.Unauthorized, change.StatusCode);

        Assert.Equal(1, AuthTestHelpers.CountHouseholds(_db.ConnectionString, aliceId));
        Assert.Equal(1, AuthTestHelpers.CountHouseholds(_db.ConnectionString, bobId));
        Assert.Equal(bobHashBefore, AuthTestHelpers.GetPasswordHash(_db.ConnectionString, bobId));
    }

    [Fact]
    public async Task After_household_A_is_deleted_A_s_old_cookie_is_401_and_B_is_untouched()
    {
        var alice = _factory.CreateClientWithIp("10.0.4.3");
        var bob = _factory.CreateClientWithIp("10.0.4.4");

        var aliceEmail = AuthTestHelpers.NewEmail("alice-del");
        var bobEmail = AuthTestHelpers.NewEmail("bob-keep");
        var aliceRegister = await AuthTestHelpers.Register(alice, aliceEmail, AuthTestHelpers.ValidPassword, "Alice");
        await AuthTestHelpers.Register(bob, bobEmail, BobPassword, "Bob");
        var bobId = AuthTestHelpers.FindHouseholdId(_db.ConnectionString, bobEmail);

        // Keep a copy of Alice's cookie. The jar in `alice` drops it when the delete
        // response clears it, so the copy is the only way to send the old cookie again.
        var aliceOldCookie = AuthTestHelpers.SessionCookiePair(aliceRegister);
        var replay = _factory.CreateBareClientWithIp("10.0.4.9");
        var beforeDelete = await replay.SendAsync(
            AuthTestHelpers.WithCookie(HttpMethod.Get, "/api/auth/me", aliceOldCookie));
        Assert.Equal(HttpStatusCode.OK, beforeDelete.StatusCode);

        var delete = await alice.SendAsync(new HttpRequestMessage(HttpMethod.Delete, "/api/account")
        {
            Content = JsonContent.Create(new { password = AuthTestHelpers.ValidPassword }),
        });
        Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);

        // The copied cookie still decrypts, and it is refused because the row is gone.
        var afterDelete = await replay.SendAsync(
            AuthTestHelpers.WithCookie(HttpMethod.Get, "/api/auth/me", aliceOldCookie));
        Assert.Equal(HttpStatusCode.Unauthorized, afterDelete.StatusCode);

        // The refusal comes from the cookie check that runs before every authenticated
        // route, not from this one route's own lookup: that check is the only one that
        // also tells the browser to drop the dead cookie. Routes in later slices get the
        // same protection without writing it again.
        var cleared = AuthTestHelpers.SessionSetCookie(afterDelete);
        Assert.True(AuthTestHelpers.Expires(cleared) < DateTimeOffset.UtcNow);

        // Bob is still fine.
        var bobMeAfter = await bob.GetFromJsonAsync<MeResponse>("/api/auth/me", PipQuizApiFactory.Json);
        Assert.NotNull(bobMeAfter);
        Assert.Equal(bobId, bobMeAfter!.Id);
    }

    [Fact]
    public async Task After_a_password_change_an_older_session_is_401_and_the_new_one_still_works()
    {
        var olderBrowser = _factory.CreateClientWithIp("10.0.4.5");
        var activeBrowser = _factory.CreateClientWithIp("10.0.4.6");

        var email = AuthTestHelpers.NewEmail("stamp");
        await AuthTestHelpers.Register(olderBrowser, email, AuthTestHelpers.ValidPassword);
        await AuthTestHelpers.Login(activeBrowser, email, AuthTestHelpers.ValidPassword);

        // Both start authenticated.
        Assert.Equal(HttpStatusCode.OK, (await olderBrowser.GetAsync("/api/auth/me")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await activeBrowser.GetAsync("/api/auth/me")).StatusCode);

        var change = await activeBrowser.PostAsJsonAsync("/api/account/password", new
        {
            currentPassword = AuthTestHelpers.ValidPassword,
            newPassword = "after-change-33",
        });
        Assert.Equal(HttpStatusCode.NoContent, change.StatusCode);

        // The browser that made the change kept its cookie (re-signed with the new stamp).
        Assert.Equal(HttpStatusCode.OK, (await activeBrowser.GetAsync("/api/auth/me")).StatusCode);

        // The older browser's cookie carries the old stamp and is now rejected.
        Assert.Equal(HttpStatusCode.Unauthorized, (await olderBrowser.GetAsync("/api/auth/me")).StatusCode);
    }
}
