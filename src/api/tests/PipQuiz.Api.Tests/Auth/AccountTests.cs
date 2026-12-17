using System.Net;
using System.Net.Http.Json;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Auth;

[Collection(PipQuizDbCollection.Name)]
public sealed class AccountTests : IDisposable
{
    private readonly PipQuizDbFixture _db;
    private readonly PipQuizApiFactory _factory;

    public AccountTests(PipQuizDbFixture db)
    {
        _db = db;
        _factory = new PipQuizApiFactory(db.ConnectionString);
    }

    public void Dispose() => _factory.Dispose();

    [Fact]
    public async Task Delete_account_with_the_right_password_removes_the_row()
    {
        var client = _factory.CreateClientWithIp("10.0.3.1");
        var email = AuthTestHelpers.NewEmail("delete");
        await AuthTestHelpers.Register(client, email, AuthTestHelpers.ValidPassword);
        var id = AuthTestHelpers.FindHouseholdId(_db.ConnectionString, email);
        Assert.NotNull(id);

        var request = new HttpRequestMessage(HttpMethod.Delete, "/api/account")
        {
            Content = JsonContent.Create(new { password = AuthTestHelpers.ValidPassword }),
        };
        var response = await client.SendAsync(request);
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(0, AuthTestHelpers.CountHouseholds(_db.ConnectionString, id!.Value));

        // The same cookie is cleared, and me is now 401.
        var me = await client.GetAsync("/api/auth/me");
        Assert.Equal(HttpStatusCode.Unauthorized, me.StatusCode);
    }

    [Fact]
    public async Task Delete_account_with_the_wrong_password_is_401_and_keeps_the_row()
    {
        var client = _factory.CreateClientWithIp("10.0.3.2");
        var email = AuthTestHelpers.NewEmail("delete-wrong");
        await AuthTestHelpers.Register(client, email, AuthTestHelpers.ValidPassword);
        var id = AuthTestHelpers.FindHouseholdId(_db.ConnectionString, email);
        Assert.NotNull(id);

        var request = new HttpRequestMessage(HttpMethod.Delete, "/api/account")
        {
            Content = JsonContent.Create(new { password = "wrong-pass-12345" }),
        };
        var response = await client.SendAsync(request);
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal(1, AuthTestHelpers.CountHouseholds(_db.ConnectionString, id!.Value));
    }

    [Fact]
    public async Task Password_change_with_the_right_current_password_updates_the_hash()
    {
        var client = _factory.CreateClientWithIp("10.0.3.3");
        var email = AuthTestHelpers.NewEmail("change");
        await AuthTestHelpers.Register(client, email, AuthTestHelpers.ValidPassword);
        var id = AuthTestHelpers.FindHouseholdId(_db.ConnectionString, email);
        var before = AuthTestHelpers.GetPasswordHash(_db.ConnectionString, id!.Value);

        var newPassword = "fresh-password-77";
        var change = await client.PostAsJsonAsync("/api/account/password", new
        {
            currentPassword = AuthTestHelpers.ValidPassword,
            newPassword,
        });
        Assert.Equal(HttpStatusCode.NoContent, change.StatusCode);

        var after = AuthTestHelpers.GetPasswordHash(_db.ConnectionString, id!.Value);
        Assert.NotEqual(before, after);

        // The old password no longer logs in.
        var oldLogin = await AuthTestHelpers.Login(_factory.CreateClientWithIp("10.0.3.4"), email, AuthTestHelpers.ValidPassword);
        Assert.Equal(HttpStatusCode.Unauthorized, oldLogin.StatusCode);

        // The new one does.
        var newLogin = await AuthTestHelpers.Login(_factory.CreateClientWithIp("10.0.3.5"), email, newPassword);
        Assert.Equal(HttpStatusCode.NoContent, newLogin.StatusCode);
    }

    [Fact]
    public async Task Password_change_with_the_wrong_current_password_is_401_and_keeps_the_hash()
    {
        var client = _factory.CreateClientWithIp("10.0.3.6");
        var email = AuthTestHelpers.NewEmail("change-wrong");
        await AuthTestHelpers.Register(client, email, AuthTestHelpers.ValidPassword);
        var id = AuthTestHelpers.FindHouseholdId(_db.ConnectionString, email);
        var before = AuthTestHelpers.GetPasswordHash(_db.ConnectionString, id!.Value);

        var response = await client.PostAsJsonAsync("/api/account/password", new
        {
            currentPassword = "nope-nope-nope-1",
            newPassword = "fresh-password-77",
        });
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);

        var after = AuthTestHelpers.GetPasswordHash(_db.ConnectionString, id!.Value);
        Assert.Equal(before, after);
    }

    [Fact]
    public async Task Password_change_with_a_short_new_password_is_400()
    {
        var client = _factory.CreateClientWithIp("10.0.3.7");
        await AuthTestHelpers.Register(client, AuthTestHelpers.NewEmail("short-new"), AuthTestHelpers.ValidPassword);

        var response = await client.PostAsJsonAsync("/api/account/password", new
        {
            currentPassword = AuthTestHelpers.ValidPassword,
            newPassword = "tooshort",
        });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Password_change_without_the_current_password_is_401_and_keeps_the_hash()
    {
        var client = _factory.CreateClientWithIp("10.0.3.8");
        var email = AuthTestHelpers.NewEmail("change-missing");
        await AuthTestHelpers.Register(client, email, AuthTestHelpers.ValidPassword);
        var id = AuthTestHelpers.FindHouseholdId(_db.ConnectionString, email);
        var before = AuthTestHelpers.GetPasswordHash(_db.ConnectionString, id!.Value);

        var response = await client.PostAsJsonAsync("/api/account/password", new { newPassword = "fresh-password-77" });
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal(before, AuthTestHelpers.GetPasswordHash(_db.ConnectionString, id!.Value));
    }

    [Fact]
    public async Task Delete_account_with_only_the_word_DELETE_is_401_and_keeps_the_row()
    {
        var client = _factory.CreateClientWithIp("10.0.3.9");
        var email = AuthTestHelpers.NewEmail("delete-word");
        await AuthTestHelpers.Register(client, email, AuthTestHelpers.ValidPassword);
        var id = AuthTestHelpers.FindHouseholdId(_db.ConnectionString, email);

        var request = new HttpRequestMessage(HttpMethod.Delete, "/api/account")
        {
            Content = JsonContent.Create(new { confirmation = "DELETE" }),
        };
        var response = await client.SendAsync(request);
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal(1, AuthTestHelpers.CountHouseholds(_db.ConnectionString, id!.Value));
    }
}
