using System.Net;
using System.Net.Http.Json;
using PipQuiz.Api.Tests.Auth;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Children;

[Collection(PipQuizDbCollection.Name)]
public sealed class ChildrenSelectAndCookieTests : IDisposable
{
    private readonly PipQuizDbFixture _db;
    private readonly PipQuizApiFactory _factory;

    public ChildrenSelectAndCookieTests(PipQuizDbFixture db)
    {
        _db = db;
        _factory = new PipQuizApiFactory(db.ConnectionString);
    }

    public void Dispose() => _factory.Dispose();

    [Fact]
    public async Task Select_sets_pq_child_marks_active_and_switching_moves_it()
    {
        var client = _factory.CreateClientWithIp("10.0.11.1");
        await AuthTestHelpers.RegisterVerified(_factory, _db.ConnectionString, client, "10.0.11.2", prefix: "switch");

        var alex = await AddAndRead(client, "Alex", "sprout");
        var sam = await AddAndRead(client, "Sam", "scout");

        var selectAlex = await ChildTestHelpers.SelectChild(client, alex.Id);
        Assert.Equal(HttpStatusCode.NoContent, selectAlex.StatusCode);
        var alexCookie = ChildTestHelpers.ChildSetCookie(selectAlex);
        Assert.NotNull(alexCookie);

        // Attributes: HttpOnly, SameSite=Lax, Path=/, ~14-day Expires, no Secure (Development).
        Assert.Contains("HttpOnly", alexCookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("samesite=lax", alexCookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("path=/", alexCookie, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("secure", alexCookie, StringComparison.OrdinalIgnoreCase);
        var expires = AuthTestHelpers.Expires(alexCookie!);
        Assert.NotNull(expires);
        var delta = expires!.Value - DateTimeOffset.UtcNow;
        Assert.InRange(
            delta.TotalMinutes,
            TimeSpan.FromDays(14).TotalMinutes - 5,
            TimeSpan.FromDays(14).TotalMinutes + 5);

        // active flag now follows the selection.
        var list = (await client.GetFromJsonAsync<ChildrenListBody>("/api/children", PipQuizApiFactory.Json))!;
        Assert.True(list.Children.Single(c => c.Id == alex.Id).Active);
        Assert.False(list.Children.Single(c => c.Id == sam.Id).Active);

        // Switch.
        var selectSam = await ChildTestHelpers.SelectChild(client, sam.Id);
        Assert.Equal(HttpStatusCode.NoContent, selectSam.StatusCode);
        Assert.NotNull(ChildTestHelpers.ChildSetCookie(selectSam));

        var listAfter = (await client.GetFromJsonAsync<ChildrenListBody>("/api/children", PipQuizApiFactory.Json))!;
        Assert.False(listAfter.Children.Single(c => c.Id == alex.Id).Active);
        Assert.True(listAfter.Children.Single(c => c.Id == sam.Id).Active);
    }

    [Fact]
    public async Task Pq_child_is_Secure_in_Production()
    {
        // Production refuses to start without the mail settings; the defaults in the
        // factory satisfy the validator but never connect to a real host.
        await using var factory = new PipQuizApiFactory(
            _db.ConnectionString,
            "Production",
            emailSettings: PipQuizApiFactory.DefaultEmailSettings);

        // In Production the session cookie is also Secure, and the TestServer runs over
        // HTTP; HttpClient's jar drops Secure cookies on a plain-http request and the
        // follow-up calls would be 401. Capture the session cookie at register time and
        // send it by hand through a bare client, the same trick the slice-03 tests use.
        var email = AuthTestHelpers.NewEmail("prod-cookie");
        factory.Email.Clear();
        var register = await AuthTestHelpers.Register(
            factory.CreateClientWithIp("10.0.11.3"), email, AuthTestHelpers.ValidPassword);
        Assert.Equal(HttpStatusCode.Created, register.StatusCode);
        var sessionCookiePair = AuthTestHelpers.SessionCookiePair(register);

        var token = AuthTestHelpers.ExtractTokenFromMessage(
            factory.Email.Messages.Single(m => m.To == email).TextBody);
        var verify = await factory.CreateBareClientWithIp("10.0.11.4")
            .PostAsJsonAsync("/api/auth/verify", new { token });
        Assert.Equal(HttpStatusCode.NoContent, verify.StatusCode);

        // Add through a bare client with the captured session cookie.
        var addRequest = new HttpRequestMessage(HttpMethod.Post, "/api/children")
        {
            Content = JsonContent.Create(new { displayName = "Alex", ageBand = "sprout" }),
        };
        addRequest.Headers.Add("Cookie", sessionCookiePair);
        var addResponse = await factory.CreateBareClientWithIp("10.0.11.3").SendAsync(addRequest);
        Assert.Equal(HttpStatusCode.Created, addResponse.StatusCode);
        var alex = (await addResponse.Content.ReadFromJsonAsync<ChildDto>(PipQuizApiFactory.Json))!;

        // Select the child.
        var selectRequest = AuthTestHelpers.WithCookie(
            HttpMethod.Post, $"/api/children/{alex.Id}/select", sessionCookiePair);
        var select = await factory.CreateBareClientWithIp("10.0.11.3").SendAsync(selectRequest);
        Assert.Equal(HttpStatusCode.NoContent, select.StatusCode);

        var cookie = ChildTestHelpers.ChildSetCookie(select);
        Assert.NotNull(cookie);
        Assert.Contains("secure", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("HttpOnly", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("samesite=lax", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("path=/", cookie, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Returning_to_parent_mode_clears_the_selection_and_allows_deletion()
    {
        var client = _factory.CreateClientWithIp("10.0.11.5");
        await AuthTestHelpers.RegisterVerified(_factory, _db.ConnectionString, client, "10.0.11.6", prefix: "del-active");
        var alex = await AddAndRead(client, "Alex", "sprout");
        var sam = await AddAndRead(client, "Sam", "scout");

        var selectAlex = await ChildTestHelpers.SelectChild(client, alex.Id);
        Assert.Equal(HttpStatusCode.NoContent, selectAlex.StatusCode);

        await AuthTestHelpers.SwitchToParent(client);
        var delete = await ChildTestHelpers.DeleteChild(client, alex.Id);
        Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);

        var list = (await client.GetFromJsonAsync<ChildrenListBody>("/api/children", PipQuizApiFactory.Json))!;
        Assert.Single(list.Children);
        Assert.Equal(sam.Id, list.Children[0].Id);
        Assert.False(list.Children[0].Active);
    }

    [Fact]
    public async Task Deleting_a_sibling_in_another_browser_does_not_touch_the_active_child()
    {
        var client = _factory.CreateClientWithIp("10.0.11.13");
        var (email, _) = await AuthTestHelpers.RegisterVerified(_factory, _db.ConnectionString, client, "10.0.11.14", prefix: "keep-cookie");
        var parent = _factory.CreateClient();
        (await AuthTestHelpers.Login(parent, email, AuthTestHelpers.ValidPassword)).EnsureSuccessStatusCode();
        var alex = await AddAndRead(client, "Alex", "sprout");
        var sam = await AddAndRead(client, "Sam", "scout");

        var selectSam = await ChildTestHelpers.SelectChild(client, sam.Id);
        Assert.Equal(HttpStatusCode.NoContent, selectSam.StatusCode);

        var delete = await ChildTestHelpers.DeleteChild(parent, alex.Id);
        Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);
        Assert.Null(ChildTestHelpers.ChildSetCookie(delete));

        // Sam is still the active child.
        var list = (await client.GetFromJsonAsync<ChildrenListBody>("/api/children", PipQuizApiFactory.Json))!;
        Assert.Single(list.Children);
        Assert.True(list.Children[0].Active);
        Assert.Equal(sam.Id, list.Children[0].Id);
    }

    [Fact]
    public async Task A_second_browser_still_pointing_at_a_deleted_child_gets_no_active_and_a_cleared_cookie()
    {
        // Browser 1 selects Alex; browser 2 replays the same session+child pair.
        var browserOne = _factory.CreateClientWithIp("10.0.11.7");

        // Capture browser 1's session cookie so browser 2 can impersonate the same jar.
        var email = AuthTestHelpers.NewEmail("two-tabs");
        _factory.Email.Clear();
        var register = await AuthTestHelpers.Register(browserOne, email, AuthTestHelpers.ValidPassword);
        Assert.Equal(HttpStatusCode.Created, register.StatusCode);

        var token = AuthTestHelpers.ExtractTokenFromMessage(
            _factory.Email.Messages.Single(m => m.To == email).TextBody);
        var verifyResponse = await _factory.CreateBareClientWithIp("10.0.11.8")
            .PostAsJsonAsync("/api/auth/verify", new { token });
        Assert.Equal(HttpStatusCode.NoContent, verifyResponse.StatusCode);

        var alex = await AddAndRead(browserOne, "Alex", "sprout");
        var selectAlex = await ChildTestHelpers.SelectChild(browserOne, alex.Id);
        Assert.Equal(HttpStatusCode.NoContent, selectAlex.StatusCode);
        var sessionCookiePair = AuthTestHelpers.SessionCookiePair(selectAlex);
        var childCookiePair = ChildTestHelpers.ChildCookiePair(selectAlex);

        // Browser 1 deletes Alex. Browser 2 does not know yet.
        await AuthTestHelpers.SwitchToParent(browserOne);
        var delete = await ChildTestHelpers.DeleteChild(browserOne, alex.Id);
        Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);

        // Browser 2 (bare, no cookie jar) asks for the list with both cookies.
        var browserTwo = _factory.CreateBareClientWithIp("10.0.11.9");
        var request = AuthTestHelpers.WithCookie(
            HttpMethod.Get, "/api/children", $"{sessionCookiePair}; {childCookiePair}");
        var listResponse = await browserTwo.SendAsync(request);

        Assert.Equal(HttpStatusCode.OK, listResponse.StatusCode);
        var body = (await listResponse.Content.ReadFromJsonAsync<ChildrenListBody>(PipQuizApiFactory.Json))!;
        Assert.Empty(body.Children);

        // A deleted player should never turn a shared device into an unlocked parent browser.
        var reports = AuthTestHelpers.WithCookie(HttpMethod.Get, "/api/reports/summary", sessionCookiePair);
        Assert.Equal(HttpStatusCode.Forbidden, (await browserTwo.SendAsync(reports)).StatusCode);

        var setCookie = ChildTestHelpers.ChildSetCookie(listResponse);
        Assert.NotNull(setCookie);
        Assert.True(ChildTestHelpers.IsExpiredPast(setCookie!));
    }

    [Fact]
    public async Task A_malformed_pq_child_cookie_clears_itself_on_the_next_read()
    {
        var email = AuthTestHelpers.NewEmail("malformed");
        _factory.Email.Clear();
        var register = await AuthTestHelpers.Register(
            _factory.CreateClientWithIp("10.0.11.10"), email, AuthTestHelpers.ValidPassword);
        Assert.Equal(HttpStatusCode.Created, register.StatusCode);
        var sessionCookiePair = AuthTestHelpers.SessionCookiePair(register);

        // No need to verify: GET /api/children does not require a verified email.
        var bare = _factory.CreateBareClientWithIp("10.0.11.12");

        // "not-a-guid" is not parseable; the accessor should clear the cookie.
        var request = AuthTestHelpers.WithCookie(
            HttpMethod.Get, "/api/children", $"{sessionCookiePair}; pq_child=not-a-guid");
        var response = await bare.SendAsync(request);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var setCookie = ChildTestHelpers.ChildSetCookie(response);
        Assert.NotNull(setCookie);
        Assert.True(ChildTestHelpers.IsExpiredPast(setCookie!));
    }

    private static async Task<ChildDto> AddAndRead(HttpClient client, string name, string band)
    {
        var response = await ChildTestHelpers.AddChild(client, name, band);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<ChildDto>(PipQuizApiFactory.Json);
        Assert.NotNull(body);
        // A short gap so creation order is unambiguous when the list is read.
        await Task.Delay(3);
        return body!;
    }
}
