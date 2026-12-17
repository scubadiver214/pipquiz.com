using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Dapper;
using Npgsql;
using PipQuiz.Api.Tests.Children;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Auth;

[Collection(PipQuizDbCollection.Name)]
public sealed class ParentModeTests(PipQuizDbFixture db)
{
    [Fact]
    public async Task Selecting_a_child_locks_parent_data_and_actions_until_one_correct_password()
    {
        using var factory = new PipQuizApiFactory(db.ConnectionString);
        using var browser = factory.CreateClient();
        var (email, _) = await AuthTestHelpers.RegisterVerified(factory, db.ConnectionString, browser, "10.4.1.1");
        async Task<Guid> Add(string name) =>
            (await (await ChildTestHelpers.AddChild(browser, name, "sprout")).Content.ReadFromJsonAsync<ChildDto>())!.Id;
        var alex = await Add("Alex");
        var sam = await Add("Sam");
        (await browser.GetAsync("/api/reports/summary")).EnsureSuccessStatusCode();
        (await ChildTestHelpers.SelectChild(browser, alex)).EnsureSuccessStatusCode();
        (await ChildTestHelpers.SelectChild(browser, sam)).EnsureSuccessStatusCode();
        var me = await browser.GetFromJsonAsync<JsonElement>("/api/auth/me");
        Assert.True(me.GetProperty("childMode").GetBoolean());
        Assert.False(me.TryGetProperty("email", out _));
        Assert.False(me.TryGetProperty("displayName", out _));
        Assert.Equal(HttpStatusCode.Forbidden,
            (await browser.PostAsJsonAsync("/api/auth/parent", new { password = "wrong" })).StatusCode);

        var pip = $"/api/pip/children/{sam}";
        foreach (var (method, path) in new[]
        {
            (HttpMethod.Get, "/api/reports/summary"), (HttpMethod.Put, "/api/reports/settings"),
            (HttpMethod.Post, "/api/reports/test"), (HttpMethod.Post, "/api/reports/preview"),
            (HttpMethod.Get, pip + "/conversations"), (HttpMethod.Delete, pip + "/conversations"),
            (HttpMethod.Put, pip + "/preferences"), (HttpMethod.Delete, pip + $"/assistance/{Guid.NewGuid()}"),
            (HttpMethod.Post, "/api/children"), (HttpMethod.Patch, $"/api/children/{sam}"),
            (HttpMethod.Delete, $"/api/children/{alex}"), (HttpMethod.Patch, "/api/account"),
            (HttpMethod.Post, "/api/account/password"), (HttpMethod.Delete, "/api/account"),
        })
        {
            using var request = new HttpRequestMessage(method, path);
            if (method != HttpMethod.Get)
                request.Content = JsonContent.Create(new { confirmation = "DELETE", newPassword = "password-new-99" });
            Assert.Equal(HttpStatusCode.Forbidden, (await browser.SendAsync(request)).StatusCode);
        }
        var hub = await browser.GetFromJsonAsync<JsonElement>("/api/hub");
        Assert.Equal(sam, hub.GetProperty("child").GetProperty("id").GetGuid());

        var unlock = await browser.PostAsJsonAsync("/api/auth/parent", new { password = AuthTestHelpers.ValidPassword });
        Assert.Equal(HttpStatusCode.NoContent, unlock.StatusCode);
        Assert.True(ChildTestHelpers.IsExpiredPast(ChildTestHelpers.ChildSetCookie(unlock)!));
        Assert.Equal(email, (await browser.GetFromJsonAsync<MeResponse>("/api/auth/me"))!.Email);
        (await browser.GetAsync("/api/reports/summary")).EnsureSuccessStatusCode();
        (await browser.GetAsync(pip + "/conversations")).EnsureSuccessStatusCode();
        (await ChildTestHelpers.SelectChild(browser, alex)).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Forbidden, (await browser.GetAsync("/api/reports/summary")).StatusCode);
    }

    [Fact]
    public async Task A_renewed_session_alone_remembers_the_player_and_cannot_grant_parent_access()
    {
        var start = DateTimeOffset.UtcNow;
        var clock = new TestClock(start);
        using var factory = new PipQuizApiFactory(db.ConnectionString, clock: clock);
        using var browser = factory.CreateClient();
        await AuthTestHelpers.RegisterVerified(factory, db.ConnectionString, browser, "10.4.1.2");
        var added = await ChildTestHelpers.AddChild(browser, "Alex", "sprout");
        var id = (await added.Content.ReadFromJsonAsync<ChildDto>())!.Id;
        var first = AuthTestHelpers.SessionCookiePair(await ChildTestHelpers.SelectChild(browser, id));
        using var bare = factory.CreateBareClientWithIp("10.4.1.3");
        clock.Now = start.AddDays(8);
        var day8 = await bare.SendAsync(AuthTestHelpers.WithCookie(HttpMethod.Get, "/api/auth/me", first));
        var renewed = AuthTestHelpers.SessionCookiePair(day8);
        clock.Now = start.AddDays(15);
        var hub = await bare.SendAsync(AuthTestHelpers.WithCookie(HttpMethod.Get, "/api/hub", renewed));
        Assert.Equal(id, (await hub.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("child").GetProperty("id").GetGuid());
        var blocked = await bare.SendAsync(AuthTestHelpers.WithCookie(HttpMethod.Get, "/api/reports/summary", renewed));
        Assert.Equal(HttpStatusCode.Forbidden, blocked.StatusCode);
        clock.Now = start.AddDays(23);
        var expired = await bare.SendAsync(AuthTestHelpers.WithCookie(HttpMethod.Get, "/api/auth/me", renewed));
        Assert.Equal(HttpStatusCode.Unauthorized, expired.StatusCode);
    }

    [Fact]
    public async Task An_existing_session_with_a_valid_player_is_upgraded_without_signing_in_again()
    {
        using var factory = new PipQuizApiFactory(db.ConnectionString);
        using var browser = factory.CreateClient();
        var (email, _) = await AuthTestHelpers.RegisterVerified(factory, db.ConnectionString, browser, "10.4.1.6");
        var added = await ChildTestHelpers.AddChild(browser, "Alex", "sprout");
        var id = (await added.Content.ReadFromJsonAsync<ChildDto>())!.Id;
        using var bare = factory.CreateBareClientWithIp("10.4.1.7");
        var old = AuthTestHelpers.SessionCookiePair(await AuthTestHelpers.Login(bare, email, AuthTestHelpers.ValidPassword));
        var me = await bare.SendAsync(AuthTestHelpers.WithCookie(HttpMethod.Get, "/api/auth/me", $"{old}; pq_child={id}"));
        Assert.True((await me.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("childMode").GetBoolean());
        var ticket = AuthTestHelpers.SessionCookiePair(me);
        var protectedPage = await bare.SendAsync(AuthTestHelpers.WithCookie(HttpMethod.Get, "/api/reports/summary", ticket));
        Assert.Equal(HttpStatusCode.Forbidden, protectedPage.StatusCode);
    }

    [Fact]
    public async Task Parent_must_send_the_current_password_to_change_it_or_delete_the_account()
    {
        using var factory = new PipQuizApiFactory(db.ConnectionString);
        using var browser = factory.CreateClient();
        await AuthTestHelpers.Register(browser, AuthTestHelpers.NewEmail(), AuthTestHelpers.ValidPassword);
        Assert.Equal(HttpStatusCode.Unauthorized,
            (await browser.PostAsJsonAsync("/api/account/password", new { newPassword = "replacement-777" })).StatusCode);
        var changed = await browser.PostAsJsonAsync("/api/account/password", new
        {
            currentPassword = AuthTestHelpers.ValidPassword,
            newPassword = "replacement-777",
        });
        Assert.Equal(HttpStatusCode.NoContent, changed.StatusCode);
        var word = new HttpRequestMessage(HttpMethod.Delete, "/api/account")
        {
            Content = JsonContent.Create(new { confirmation = "DELETE" }),
        };
        Assert.Equal(HttpStatusCode.Unauthorized, (await browser.SendAsync(word)).StatusCode);
        var deleted = new HttpRequestMessage(HttpMethod.Delete, "/api/account")
        {
            Content = JsonContent.Create(new { password = "replacement-777" }),
        };
        Assert.Equal(HttpStatusCode.NoContent, (await browser.SendAsync(deleted)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await browser.GetAsync("/api/auth/me")).StatusCode);
    }

    [Fact]
    public async Task A_new_production_host_accepts_the_previous_hosts_cookie_with_shared_encrypted_keys()
    {
        PipQuizApiFactory Host() => new(db.ConnectionString, "Production",
            emailSettings: PipQuizApiFactory.DefaultEmailSettings);
        var email = AuthTestHelpers.NewEmail("restart");
        string cookie;
        await using (var original = Host())
        {
            using var first = original.CreateBareClientWithIp("10.4.1.4");
            var registered = await AuthTestHelpers.Register(first, email, AuthTestHelpers.ValidPassword);
            cookie = AuthTestHelpers.SessionCookiePair(registered);
        }

        await using var conn = new NpgsqlConnection(db.ConnectionString);
        var keys = await conn.QueryAsync<string>("SELECT element FROM data_protection_keys");
        Assert.Contains(keys, xml => xml.Contains("encryptedSecret"));
        await using var replacement = Host();
        using var second = replacement.CreateBareClientWithIp("10.4.1.5");
        var me = await second.SendAsync(AuthTestHelpers.WithCookie(HttpMethod.Get, "/api/auth/me", cookie));
        Assert.Equal(email, (await me.Content.ReadFromJsonAsync<MeResponse>())!.Email);
    }

    [Fact]
    public void Production_does_not_start_without_a_data_protection_certificate()
    {
        using var factory = new PipQuizApiFactory(db.ConnectionString, "Production",
            emailSettings: PipQuizApiFactory.DefaultEmailSettings, encryptKeys: false);
        var ex = Assert.ThrowsAny<Exception>(() => factory.CreateClient());
        Assert.Contains("CertificatePem", ex.ToString(), StringComparison.Ordinal);
    }
}
