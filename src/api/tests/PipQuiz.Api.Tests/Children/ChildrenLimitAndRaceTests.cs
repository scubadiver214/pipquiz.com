using System.Net;
using System.Net.Http.Json;
using Dapper;
using Npgsql;
using PipQuiz.Api.Tests.Auth;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Children;

[Collection(PipQuizDbCollection.Name)]
public sealed class ChildrenLimitAndRaceTests : IDisposable
{
    private readonly PipQuizDbFixture _db;
    private readonly PipQuizApiFactory _factory;

    public ChildrenLimitAndRaceTests(PipQuizDbFixture db)
    {
        _db = db;
        _factory = new PipQuizApiFactory(db.ConnectionString);
    }

    public void Dispose() => _factory.Dispose();

    [Fact]
    public async Task The_seventh_child_is_400_with_the_exact_sentence_and_the_count_stays_six()
    {
        var client = _factory.CreateClientWithIp("10.0.13.1");
        var (_, householdId) = await AuthTestHelpers.RegisterVerified(
            _factory, _db.ConnectionString, client, "10.0.13.2", prefix: "six");

        for (var i = 1; i <= 6; i++)
        {
            var add = await ChildTestHelpers.AddChild(client, $"Kid{i}", i % 2 == 0 ? "scout" : "sprout");
            Assert.Equal(HttpStatusCode.Created, add.StatusCode);
        }
        Assert.Equal(6, ChildTestHelpers.CountChildren(_db.ConnectionString, householdId));

        var seventh = await ChildTestHelpers.AddChild(client, "Seven", "sprout");
        Assert.Equal(HttpStatusCode.BadRequest, seventh.StatusCode);
        var problem = (await seventh.Content.ReadFromJsonAsync<ProblemDetails>(PipQuizApiFactory.Json))!;
        Assert.Equal("A family can have up to six child profiles.", problem.Detail);
        Assert.Equal(6, ChildTestHelpers.CountChildren(_db.ConnectionString, householdId));
    }

    [Fact]
    public async Task Eight_concurrent_adds_against_a_household_with_five_children_leave_exactly_six_rows()
    {
        // Register directly so this test can capture the pq_session cookie line, which
        // bare clients below reuse to race against each other.
        var email = AuthTestHelpers.NewEmail("race");
        _factory.Email.Clear();
        var register = await AuthTestHelpers.Register(
            _factory.CreateClientWithIp("10.0.13.3"), email, AuthTestHelpers.ValidPassword);
        Assert.Equal(HttpStatusCode.Created, register.StatusCode);
        var sessionCookiePair = AuthTestHelpers.SessionCookiePair(register);
        var householdId = AuthTestHelpers.FindHouseholdId(_db.ConnectionString, email)!.Value;

        // Confirm the email through a bare client with its own IP so neither cookie nor
        // rate bucket is touched on the one that owns pq_session.
        var token = AuthTestHelpers.ExtractTokenFromMessage(
            _factory.Email.Messages.Single(m => m.To == email).TextBody);
        var verify = await _factory.CreateBareClientWithIp("10.0.13.4")
            .PostAsJsonAsync("/api/auth/verify", new { token });
        Assert.Equal(HttpStatusCode.NoContent, verify.StatusCode);

        // Seed with five children via five bare clients, each on its own IP, so the
        // 10/min bucket is not what caps the later 8 adds.
        for (var i = 0; i < 5; i++)
        {
            var seedResponse = await SendAddWithCookie(
                $"10.0.13.{100 + i}", sessionCookiePair, new { displayName = $"Seed{i}", ageBand = "sprout" });
            Assert.Equal(HttpStatusCode.Created, seedResponse.StatusCode);
        }
        Assert.Equal(5, ChildTestHelpers.CountChildren(_db.ConnectionString, householdId));

        // Left alone, eight requests reach the database a few milliseconds apart and never
        // overlap, so the test would pass with no protection at all. To make them overlap,
        // hold a lock that lets a transaction read `children` but not insert into it. Each
        // add can then count, and stops at its insert. Without the household row lock all
        // eight count five and all eight insert. With it, one counts and waits, and the
        // other seven wait to count.
        await using var holder = new NpgsqlConnection(_db.ConnectionString);
        await holder.OpenAsync();
        var hold = await holder.BeginTransactionAsync();
        await holder.ExecuteAsync("LOCK TABLE children IN SHARE ROW EXCLUSIVE MODE", transaction: hold);

        // Eight concurrent adds, each from its own caller IP so the shared bucket is irrelevant.
        var tasks = new Task<HttpResponseMessage>[8];
        for (var i = 0; i < tasks.Length; i++)
        {
            var callerIp = $"10.0.13.{200 + i}";
            var body = new { displayName = $"Race{i}", ageBand = "sprout" };
            tasks[i] = SendAddWithCookie(callerIp, sessionCookiePair, body);
        }

        // Release only once all eight are blocked inside the database.
        var deadline = DateTime.UtcNow.AddSeconds(15);
        long waiting = 0;
        while (DateTime.UtcNow < deadline)
        {
            await using var probe = new NpgsqlConnection(_db.ConnectionString);
            await probe.OpenAsync();
            waiting = await probe.ExecuteScalarAsync<long>(
                "SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'");
            if (waiting >= tasks.Length) break;
            await Task.Delay(25);
        }
        Assert.Equal(tasks.Length, waiting);
        await hold.RollbackAsync();

        var responses = await Task.WhenAll(tasks);

        // Exactly one more insert won; the other seven are 400.
        var created = responses.Count(r => r.StatusCode == HttpStatusCode.Created);
        var rejected = responses.Count(r => r.StatusCode == HttpStatusCode.BadRequest);
        Assert.Equal(1, created);
        Assert.Equal(7, rejected);

        Assert.Equal(6, ChildTestHelpers.CountChildren(_db.ConnectionString, householdId));
    }

    private async Task<HttpResponseMessage> SendAddWithCookie(string callerIp, string cookiePair, object body)
    {
        var bare = _factory.CreateBareClientWithIp(callerIp);
        var request = new HttpRequestMessage(HttpMethod.Post, "/api/children")
        {
            Content = JsonContent.Create(body),
        };
        request.Headers.Add("Cookie", cookiePair);
        return await bare.SendAsync(request);
    }
}
