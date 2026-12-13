using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Dapper;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using PipQuiz.Api.Reports;
using PipQuiz.Api.Email;
using Microsoft.Extensions.Options;
using PipQuiz.Api.Tests.Auth;
using PipQuiz.Api.Tests.Children;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Progress;

[Collection(PipQuizDbCollection.Name)]
public sealed class ReportTests(PipQuizDbFixture db) : IDisposable
{
    private const string Root = "/api/reports";
    private readonly TestClock clock = new(DateTimeOffset.UtcNow);
    private PipQuizApiFactory factory = null!;
    public void Dispose() => factory?.Dispose();

    private async Task<(HttpClient Client, Guid Household, Guid Child)> Family()
    {
        factory = new PipQuizApiFactory(db.ConnectionString, clock: clock);
        var client = factory.CreateClient();
        var account = await AuthTestHelpers.RegisterVerified(factory, db.ConnectionString, client, "10.18.1.2");
        var response = await ChildTestHelpers.AddChild(client, "Alex", "sprout");
        var child = (await response.Content.ReadFromJsonAsync<ChildDto>())!.Id;
        (await ChildTestHelpers.SelectChild(client, child)).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync(Root + "/summary")).StatusCode);
        var unlock = await client.PostAsJsonAsync(Root + "/unlock", new { password = AuthTestHelpers.ValidPassword });
        var key = (await unlock.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("key").GetString();
        client.DefaultRequestHeaders.Add("X-Report-Key", key);
        return (client, account.HouseholdId, child);
    }

    [Fact]
    public async Task Summary_uses_verified_turns_and_the_same_window_as_email()
    {
        var (client, _, child) = await Family();
        await using var conn = new NpgsqlConnection(db.ConnectionString);
        await conn.OpenAsync();
        var session = Guid.NewGuid();
        var at = clock.Now.UtcDateTime.Date.AddDays(-1).AddHours(12);
        await conn.ExecuteAsync("""
            INSERT INTO sessions(id,child_id,activity_id,age_band,level,item_shown_at,status,started_at,expires_at)
            VALUES(@session,@child,'math','sprout',1,@at,'active',@at,@at+interval '3 days');
            INSERT INTO attempts(id,session_id,client_seq,kind,response,correct,result,created_at)
            SELECT gen_random_uuid(),@session,n,CASE WHEN n=2 THEN 'hint' ELSE 'attempt' END,'{}',n>=3,'{}',@at
            FROM generate_series(1,4) n;
            INSERT INTO pip_preferences(child_id,updated_at) VALUES(@child,@at) ON CONFLICT DO NOTHING;
            INSERT INTO pip_assistance(session_id,item_id,kind,created_at,accepted_at,solved_at)
            VALUES(@session,'one','clue',@at,@at,@at),(@session,'one','visual',@at,@at,@at);
            INSERT INTO report_samples VALUES(@session,gen_random_uuid(),@at,'pause',20,11),
                (@session,gen_random_uuid(),@at,'return',0,0);
            """, new { session, child, at });
        var sample = new { id = Guid.NewGuid(), seconds = 2, active = 1, kind = "pulse" };
        (await client.PostAsJsonAsync($"{Root}/sessions/{session}", sample)).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Conflict, (await client.PostAsJsonAsync($"{Root}/sessions/{session}", sample)).StatusCode);
        var to = at.Date;
        var url = $"{Root}/summary?period=custom&from={to.AddDays(-6):yyyy-MM-dd}&to={to:yyyy-MM-dd}";
        var data = await client.GetFromJsonAsync<JsonElement>(url);
        var report = data.GetProperty("report").Deserialize<ProgressReport>(JsonSerializerOptions.Web)!;
        var m = report.Stats;
        Assert.Equal((1, 3, 2, 67, 1, 1, 3), (m.Games, m.Answers, m.Correct, m.Accuracy, m.Hints, m.WithoutHints, m.AttemptsToSolve));
        Assert.Equal((20, 11, 1, 1, 1, 1, 1), (m.Seconds, m.Active, m.Breaks, m.Returns, m.Clues, m.Visuals, m.Assisted));
        Assert.Null(report.Previous);
        var week = Assert.Single(report.Weeks);
        Assert.Equal((2, 1, 1), (week.Solved, week.Hints, week.Days));
        Assert.Equal(week.Solved, Assert.Single(report.Days).Solved);
        Assert.False(data.GetProperty("settings").GetProperty("enabled").GetBoolean());
        (await client.PutAsJsonAsync(Root + "/settings", new Preferences(false, false, "UTC", 0, 480, [child]))).EnsureSuccessStatusCode();
        var preview = await client.PostAsync(Root + "/preview", null);
        Assert.Contains("67% accuracy across 3 answers", await preview.Content.ReadAsStringAsync());
        await conn.ExecuteAsync("UPDATE pip_preferences SET persist_history=false WHERE child_id=@child", new { child });
        var updated = await client.GetFromJsonAsync<JsonElement>(url);
        Assert.Equal(0, updated.GetProperty("report").GetProperty("stats").GetProperty("assisted").GetInt32());
    }

    [Fact]
    public async Task Weekly_delivery_is_unique_and_unsubscribe_cancels_pending_jobs()
    {
        var (client, household, child) = await Family();
        var mail = factory.Services.GetRequiredService<WeeklyMail>();
        await using var conn = new NpgsqlConnection(db.ConnectionString);
        await conn.OpenAsync();
        var settings = new Preferences(true, false, "America/Detroit", 0, 480, [child]);
        (await client.PutAsJsonAsync(Root + "/settings", settings)).EnsureSuccessStatusCode();
        Assert.Equal(0, await mail.Queue(conn, household, false));
        clock.Now = clock.Now.AddDays(7);
        Assert.Equal(1, await mail.Queue(conn, household, false));
        Assert.Equal(0, await mail.Queue(conn, household, false));
        factory.Email.Clear();
        Assert.True(await mail.Deliver(conn, default));
        Assert.False(await mail.Deliver(conn, default));
        var message = Assert.Single(factory.Email.Messages);
        Assert.Contains("quiet week", message.TextBody);
        Assert.Contains("/reports/unsubscribe#", message.TextBody);
        var token = await conn.ExecuteScalarAsync<Guid>("SELECT unsubscribe FROM report_settings WHERE household_id=@household", new { household });
        clock.Now = clock.Now.AddDays(7);
        Assert.Equal(1, await mail.Queue(conn, household, false));
        using var other = factory.CreateClient();
        (await other.PostAsJsonAsync(Root + "/unsubscribe", new { token })).EnsureSuccessStatusCode();
        Assert.False(await mail.Deliver(conn, default));
        Assert.False((await ReportEndpoints.Settings(conn, household))!.Enabled);
    }

    [Fact]
    public async Task Foreign_profiles_and_unverified_access_are_rejected()
    {
        var (client, _, child) = await Family();
        using var other = factory.CreateClient();
        var (_, household) = await AuthTestHelpers.RegisterVerified(factory, db.ConnectionString, other, "10.18.1.3");
        other.DefaultRequestHeaders.Add("X-Report-Key", client.DefaultRequestHeaders.GetValues("X-Report-Key"));
        Assert.Equal(HttpStatusCode.Forbidden, (await other.GetAsync(Root + "/summary")).StatusCode);
        var id = (await (await ChildTestHelpers.AddChild(other, "Sam", "scout")).Content.ReadFromJsonAsync<ChildDto>())!.Id;
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync(Root + "/summary?child=" + id)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PutAsJsonAsync(Root + "/settings",
            new Preferences(true, false, "UTC", 0, 480, [child, id]))).StatusCode);
        using var unverified = factory.CreateClient();
        await AuthTestHelpers.Register(unverified, AuthTestHelpers.NewEmail(), AuthTestHelpers.ValidPassword);
        Assert.Equal(HttpStatusCode.Forbidden, (await unverified.PostAsJsonAsync(Root + "/unlock", new { password = AuthTestHelpers.ValidPassword })).StatusCode);
    }

    [Fact]
    public async Task History_expiration_removes_pip_details_and_retains_regular_timing()
    {
        var (client, household, child) = await Family();
        await using var conn = new NpgsqlConnection(db.ConnectionString);
        await conn.OpenAsync();
        var session = Guid.NewGuid();
        var at = clock.Now.UtcDateTime.AddDays(-8);
        await conn.ExecuteAsync("""
            INSERT INTO sessions(id,child_id,activity_id,age_band,level,item_shown_at,status,started_at,expires_at)
            VALUES(@session,@child,'memory','sprout',1,@at,'active',@at,@at+interval '4 hours');
            INSERT INTO pip_preferences(child_id,updated_at,retention_days) VALUES(@child,@at,7)
                ON CONFLICT(child_id) DO UPDATE SET retention_days=7;
            INSERT INTO pip_assistance(session_id,item_id,kind,created_at,accepted_at) VALUES(@session,'a','clue',@at,@at);
            INSERT INTO report_samples VALUES(@session,gen_random_uuid(),@at,'encourage',0,0),
                (@session,gen_random_uuid(),@at,'pulse',15,6);
            """, new { session, child, at });
        var response = await client.GetFromJsonAsync<JsonElement>(Root + "/summary?period=all");
        var report = response.GetProperty("report").Deserialize<ProgressReport>(JsonSerializerOptions.Web)!;
        Assert.True(report.PipLimited);
        Assert.Equal((0, 0, 6, 1), (report.Stats.Encouragements, report.Stats.Clues, report.Stats.Active, report.Stats.Abandoned));
        await PipQuiz.Api.Pip.PipRetention.Purge(conn, child, clock.Now.UtcDateTime, default);
        Assert.Equal("pulse", await conn.QuerySingleAsync<string>("SELECT kind FROM report_samples WHERE session_id=@session", new { session }));
        Assert.Equal(0, await conn.ExecuteScalarAsync<int>("SELECT count(*) FROM pip_assistance WHERE session_id=@session", new { session }));
    }

    [Fact]
    public async Task Combined_scope_excludes_unselected_profiles_and_uses_local_calendar_dates()
    {
        var (client, _, child) = await Family();
        var other = (await (await ChildTestHelpers.AddChild(client, "Sam", "scout")).Content.ReadFromJsonAsync<ChildDto>())!.Id;
        await using var conn = new NpgsqlConnection(db.ConnectionString);
        var midnight = clock.Now.UtcDateTime.Date.AddDays(-2);
        await conn.ExecuteAsync("""
            INSERT INTO pattern_finishes(child_id,tier,seed,result,finished_at)
            VALUES(@child,1,101,'{}',@midnight+interval '1 hour'),
                (@child,2,102,'{}',@midnight+interval '8 hours'),(@other,0,103,'{}',@midnight+interval '9 hours')
            """, new { child, other, midnight });
        (await client.PutAsJsonAsync(Root + "/settings", new Preferences(false, false, "America/Detroit", 0, 480, [child]))).EnsureSuccessStatusCode();
        var path = $"{Root}/summary?period=custom&from={midnight:yyyy-MM-dd}&to={midnight:yyyy-MM-dd}";
        var selected = await client.GetFromJsonAsync<JsonElement>(path + "&selected=true");
        var report = selected.GetProperty("report").Deserialize<ProgressReport>(JsonSerializerOptions.Web)!;
        Assert.Equal(1, report.Stats.Solved);
        Assert.Equal(1, report.Previous?.Solved);
        Assert.Null(report.Stats.Accuracy);
        Assert.Null(report.Stats.Active);
        Assert.Equal(3, Assert.Single(report.Games).Highest);
        var all = await client.GetFromJsonAsync<JsonElement>(path);
        Assert.Equal(2, all.GetProperty("report").GetProperty("stats").GetProperty("solved").GetInt32());
    }

    private sealed class TemporaryFailure : IEmailSender
    {
        public int Calls { get; private set; }
        public Task SendAsync(EmailMessage message, CancellationToken ct)
        {
            if (++Calls == 1) throw new HttpRequestException("Temporary failure", null, HttpStatusCode.ServiceUnavailable);
            return Task.CompletedTask;
        }
    }

    [Fact]
    public async Task Retry_waits_for_due_time_and_never_resends_an_uncertain_delivery()
    {
        var (client, household, child) = await Family();
        var sender = new TemporaryFailure();
        var mail = new WeeklyMail(factory.Services.GetRequiredService<ReportReader>(), clock, sender,
            Options.Create(new EmailOptions { PublicBaseUrl = "http://web.test" }));
        await using var conn = new NpgsqlConnection(db.ConnectionString);
        await conn.OpenAsync();
        (await client.PutAsJsonAsync(Root + "/settings", new Preferences(false, false, "UTC", 0, 480, [child]))).EnsureSuccessStatusCode();
        Assert.Equal(1, await mail.Queue(conn, household, true));
        Assert.True(await mail.Deliver(conn, default));
        Assert.False(await mail.Deliver(conn, default));
        clock.Now = clock.Now.AddMinutes(2);
        Assert.True(await mail.Deliver(conn, default));
        Assert.Equal(2, sender.Calls);
        clock.Now = clock.Now.AddMinutes(2);
        Assert.Equal(1, await mail.Queue(conn, household, true));
        factory.Email.ThrowOnNextSend = true;
        var real = factory.Services.GetRequiredService<WeeklyMail>();
        Assert.True(await real.Deliver(conn, default));
        clock.Now = clock.Now.AddHours(1);
        Assert.False(await real.Deliver(conn, default));
        Assert.Equal("unknown", await conn.ExecuteScalarAsync<string>(
            "SELECT state FROM report_mail WHERE household_id=@household ORDER BY updated DESC LIMIT 1", new { household }));
    }

    [Fact]
    public async Task Removing_a_child_or_verification_cancels_queued_delivery()
    {
        var (client, household, child) = await Family();
        var mail = factory.Services.GetRequiredService<WeeklyMail>();
        var second = (await (await ChildTestHelpers.AddChild(client, "Sam", "scout")).Content.ReadFromJsonAsync<ChildDto>())!.Id;
        await using var conn = new NpgsqlConnection(db.ConnectionString);
        await conn.OpenAsync();
        (await client.PutAsJsonAsync(Root + "/settings", new Preferences(true, true, "UTC", 0, 480, [child, second]))).EnsureSuccessStatusCode();
        Assert.Equal(2, await mail.Queue(conn, household, true));
        await conn.ExecuteAsync("DELETE FROM children WHERE id=@child; UPDATE households SET email_verified_at=NULL WHERE id=@household", new { child, household });
        factory.Email.Clear();
        Assert.True(await mail.Deliver(conn, default));
        Assert.False(await mail.Deliver(conn, default));
        Assert.Empty(factory.Email.Messages);
        Assert.Equal("canceled", await conn.QuerySingleAsync<string>("SELECT state FROM report_mail WHERE household_id=@household", new { household }));
    }

    [Theory]
    [InlineData("2026-03-08T04:00:00Z", 150, "2026-03-08T07:00:00Z")]
    [InlineData("2026-11-01T04:00:00Z", 90, "2026-11-01T06:30:00Z")]
    [InlineData("2026-11-01T06:30:00Z", 90, "2026-11-08T06:30:00Z")]
    public void Schedules_once_across_clock_changes(string start, int minute, string expected)
    {
        var result = WeeklyMail.Next(new(false, false, "America/Detroit", 0, minute, []), DateTimeOffset.Parse(start).UtcDateTime);
        Assert.Equal(DateTimeOffset.Parse(expected).UtcDateTime, result);
    }
}
