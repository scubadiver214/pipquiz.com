using System.Net;
using Dapper;
using Microsoft.Extensions.Options;
using Npgsql;
using PipQuiz.Api.Email;

namespace PipQuiz.Api.Reports;

internal sealed class WeeklyMail(ReportReader reader, TimeProvider clock, IEmailSender sender, IOptions<EmailOptions> options, IConfiguration? configuration = null)
{
    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    internal static DateTime Next(Preferences prefs, DateTime after)
    {
        var zone = TimeZoneInfo.FindSystemTimeZoneById(prefs.Zone);
        var local = ReportReader.Day(after, zone);
        var day = local.AddDays((prefs.Weekday - (int)local.DayOfWeek + 7) % 7);
        var due = ReportReader.Utc(day, zone, prefs.Minute);
        return due > after ? due : ReportReader.Utc(day.AddDays(7), zone, prefs.Minute);
    }

    // Calendar week ending just before the chosen delivery day. A missed run catches up once.
    private static DateOnly LastDay(TimeZoneInfo zone, DateTime now, Preferences prefs, bool test)
    {
        var day = ReportReader.Day(now, zone);
        if (test) return day.AddDays(-1);
        var scheduled = day.AddDays(-((7 + (int)day.DayOfWeek - prefs.Weekday) % 7));
        if (ReportReader.Utc(scheduled, zone, prefs.Minute) > now) scheduled = scheduled.AddDays(-7);
        return scheduled.AddDays(-1);
    }

    internal async Task<int> Queue(NpgsqlConnection db, Guid household, bool test)
    {
        var now = Now;
        if (test && sender is LogEmailSender) return 0;
        await using var tx = await db.BeginTransactionAsync();
        var revision = await db.ExecuteScalarAsync<Guid?>("""
            SELECT revision FROM report_settings WHERE household_id=@household
            AND (@test OR (enabled AND next_at<=@now)) FOR UPDATE
            """, new { household, test, now }, tx);
        if (revision is null) return 0;
        var prefs = (await ReportEndpoints.Settings(db, household))!;
        if (test && await db.ExecuteScalarAsync<bool>("""
            SELECT EXISTS(SELECT FROM report_mail WHERE household_id=@household AND test
                AND updated>@now-interval '1 minute')
            """, new { household, now }, tx)) return 0;
        var end = LastDay(TimeZoneInfo.FindSystemTimeZoneById(prefs.Zone), now, prefs, test);
        var count = 0;
        if (prefs.Children.Length > 0)
        {
            Guid?[] targets = prefs.Separate ? prefs.Children.Cast<Guid?>().ToArray() : [null];
            foreach (var child in targets)
                count += await db.ExecuteAsync("""
                    INSERT INTO report_mail(id,household_id,revision,child_id,end_day,test,state,due,updated)
                    VALUES(@id,@household,@revision,@child,@end,@test,'pending',@now,@now) ON CONFLICT DO NOTHING
                    """, new { id = Guid.NewGuid(), household, revision, child, end, test, now }, tx);
        }
        if (!test)
            await db.ExecuteAsync("UPDATE report_settings SET next_at=@next WHERE household_id=@household",
                new { household, next = Next(prefs, now) }, tx);
        await tx.CommitAsync();
        return count;
    }

    public async Task<string[]> Preview(NpgsqlConnection db, Guid household, CancellationToken ct)
    {
        var prefs = await ReportEndpoints.Settings(db, household);
        if (prefs is null || prefs.Children.Length == 0) return [];
        var zone = TimeZoneInfo.FindSystemTimeZoneById(prefs.Zone);
        var end = LastDay(zone, Now, prefs, true);
        var previews = new List<string>();
        Guid?[] targets = prefs.Separate ? prefs.Children.Cast<Guid?>().ToArray() : [null];
        foreach (var child in targets)
        {
            var message = await Compose(db, household, prefs, child, end, true, ct);
            if (message is not null) previews.Add(message.TextBody.Split("\nView dashboard")[0]);
        }
        return previews.ToArray();
    }

    private async Task<EmailMessage?> Compose(NpgsqlConnection db, Guid household, Preferences prefs, Guid? child,
        DateOnly end, bool test, CancellationToken ct)
    {
        var parent = await db.QuerySingleOrDefaultAsync<(string Email, string Name, Guid Token)>("""
            SELECT h.email,h.display_name,s.unsubscribe FROM households h JOIN report_settings s ON s.household_id=h.id
            WHERE h.id=@household AND email_verified_at IS NOT NULL
            """, new { household });
        var selected = (await ReportEndpoints.Children(db, household))
            .Where(c => prefs.Children.Contains(c.Id) && (child is null || child == c.Id)).ToArray();
        if (parent == default || selected.Length == 0) return null;
        var zone = TimeZoneInfo.FindSystemTimeZoneById(prefs.Zone);
        var report = await reader.Read(db, household, selected.Select(c => c.Id).ToArray(), zone, end.AddDays(-6), end, ct);
        var m = report.Stats;
        var title = (test ? "[Test] " : "") + "Your weekly PipQuiz learning report";
        var root = options.Value.PublicBaseUrl.TrimEnd('/');
        var links = new[] {
            ("View dashboard", $"{root}/account/reports?end={end:yyyy-MM-dd}" + (child.HasValue ? $"&child={child}" : "&selected=true")),
            ("Manage preferences", $"{root}/account/reports#preferences"),
            ("Unsubscribe", $"{root}/reports/unsubscribe#{parent.Token}")
        };
        static string Count(int n, string unit) => $"{n} {unit}{(n == 1 ? "" : "s")}";
        var lines = new List<string> {
            $"Hi {parent.Name},", "",
            $"{string.Join(", ", selected.Select(c => c.Name))} · {report.From:MMM d} – {end:MMM d, yyyy} ({zone.Id})",
            "", "This week at a glance"
        };
        if (report.Partial) lines.Add("This report covers a partial week.");
        var pathTurns = 0;
        if (LearningPath.PathEndpoints.Enabled(configuration, household))
        {
            pathTurns = await db.ExecuteScalarAsync<int>("""
                SELECT count(*) FROM path_actions a JOIN path_enrollments e ON e.id=a.run
                JOIN children c ON c.id=e.child_id WHERE c.household_id=@household AND c.id=ANY(@children)
                AND a.resolved AND a.at>=@start AND a.at<@until
                """, new { household, children=selected.Select(c=>c.Id).ToArray(),
                    start=ReportReader.Utc(end.AddDays(-6),zone), until=ReportReader.Utc(end.AddDays(1),zone) });
            if (pathTurns > 0)
            {
                lines.Add($"{Count(pathTurns, "learning path turn")} completed this week.");
                links = [..links, ("Review learning path", root+"/account/learning-path"+(child.HasValue ? "?child="+child : ""))];
            }
        }
        if (m.Days == 0 && pathTurns == 0) lines.Add("A quiet week. Whenever you’re ready, a short game is a lovely way to begin again.");
        else if (m.Days > 0)
        {
            lines.Add($"{Count(m.Days, "learning day")} · {Count(m.Games, "game session")} · {Count(m.Solved, "puzzle")} solved · {Count(m.Levels, "level")} completed");
            if (m.Accuracy.HasValue) lines.Add($"{m.Accuracy}% accuracy across {Count(m.Answers, "answer")}.");
            if (m.Active.HasValue) lines.Add($"Recorded active time was {m.Active / 60} min {m.Active % 60} sec.");
            lines.Add("Skills practiced include " + string.Join(", ", report.Games.Select(g => g.Skill.Category).Distinct()) + ".");
            if (report.Rewards.Length > 0) lines.Add("New rewards include " + string.Join(", ", report.Rewards.Select(r => r.Name).Distinct().Take(4)) + ".");
            lines.Add($"{Count(m.WithoutHints, "question")} solved without a game hint.");
        }
        if (report.Previous is { } before)
        {
            lines.Add($"The previous week included {Count(before.Days, "learning day")} and {Count(before.Solved, "puzzle")} solved.");
            if (before.Accuracy is int previous && m.Accuracy is int current && current > previous)
                lines.Add($"Accuracy grew from {previous}% to {current}%.");
        }
        else lines.Add("There’s no recorded play for the previous week to compare yet.");
        if (m.Clues + m.Visuals + m.Assisted > 0)
            lines.Add($"Pip shared {Count(m.Clues, "clue")} and {Count(m.Visuals, "demonstration")}. Problems solved after help · {m.Assisted}.");
        lines.AddRange(["", "What to practice next", report.Practice, "", "The PipQuiz team", ""]);
        var body = string.Join("\n", lines);
        var text = body + string.Join("\n", links.Select(l => $"{l.Item1} · {l.Item2}"));
        var html = "<div style='max-width:560px;font:16px/1.65 sans-serif;color:#272443'><h2>PipQuiz · Weekly progress</h2>"
            + WebUtility.HtmlEncode(body).Replace("\n", "<br>") + "<p>"
            + string.Join(" · ", links.Select(l => $"<a href='{WebUtility.HtmlEncode(l.Item2)}'>{l.Item1}</a>")) + "</p></div>";
        return new(parent.Email, title, text, html);
    }

    private sealed record Job(Guid Id, Guid Household, Guid Revision, Guid? Child, DateTime EndDay, bool Test, int Attempts);

    internal async Task<bool> Deliver(NpgsqlConnection db, CancellationToken ct)
    {
        // Commit the claim before I/O. An unknown provider outcome must never trigger a second automatic send.
        var job = await db.QuerySingleOrDefaultAsync<Job>("""
            UPDATE report_mail SET state='sending',updated=@now,attempts=attempts+1
            WHERE id=(SELECT id FROM report_mail WHERE state='pending' AND due<=@now
                ORDER BY due LIMIT 1 FOR UPDATE SKIP LOCKED)
            RETURNING id,household_id AS household,revision,child_id AS child,end_day::timestamp AS EndDay,test,attempts
            """, new { now = Now });
        if (job is null) return false;
        var prefs = await ReportEndpoints.Settings(db, job.Household);
        var state = "canceled";
        var sending = false;
        try
        {
            var message = sender is LogEmailSender || prefs is null || (!job.Test && !prefs.Enabled) ? null :
                await Compose(db, job.Household, prefs, job.Child, DateOnly.FromDateTime(job.EndDay), job.Test, ct);
            if (message is not null && await db.ExecuteScalarAsync<bool>("""
                SELECT EXISTS(SELECT FROM report_settings s JOIN households h ON h.id=s.household_id
                    WHERE h.id=@household AND h.email_verified_at IS NOT NULL AND h.email=@to
                    AND s.revision=@revision AND (s.enabled OR @test)
                    AND (SELECT count(*) FROM report_children WHERE household_id=h.id)=@count
                    AND EXISTS(SELECT FROM report_mail WHERE id=@id AND state='sending'))
                """, new { job.Id, job.Household, job.Revision, job.Test, message.To, count = prefs!.Children.Length }))
            {
                sending = true;
                await sender.SendAsync(message, ct);
                state = "sent";
            }
        }
        catch (Exception error) when (!ct.IsCancellationRequested)
        {
            var rejected = error is HttpRequestException { StatusCode: not null }
                or MailKit.Net.Smtp.SmtpCommandException
                or System.Net.Sockets.SocketException { SocketErrorCode: System.Net.Sockets.SocketError.ConnectionRefused }
                or HttpRequestException { HttpRequestError: HttpRequestError.NameResolutionError };
            state = sending && !rejected ? "unknown" : job.Attempts < 4 ? "pending" : "failed";
        }
        await db.ExecuteAsync("""
            UPDATE report_mail SET state=@state,updated=@now,due=@due WHERE id=@id AND state='sending'
            """, new { job.Id, state, now = Now, due = Now.AddMinutes(Math.Pow(3, job.Attempts - 1)) });
        return true;
    }
}

internal sealed class ReportWorker(NpgsqlDataSource source, WeeklyMail mail, TimeProvider clock,
    ILogger<ReportWorker> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(10), clock);
        DateTime cleanup = DateTime.MinValue;
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                var now = clock.GetUtcNow().UtcDateTime;
                await using var db = await source.OpenConnectionAsync(stoppingToken);
                if (cleanup <= now)
                {
                    await db.ExecuteAsync("""
                        DELETE FROM report_samples WHERE at < @now - interval '90 days';
                        DELETE FROM report_mail WHERE updated < @now - interval '90 days';
                        UPDATE report_mail SET state='unknown' WHERE state='sending' AND updated<@now-interval '10 minutes';
                        """, new { now });
                    cleanup = now.AddHours(1);
                }
                var due = await db.QueryAsync<Guid>("SELECT household_id FROM report_settings WHERE enabled AND next_at<=@now ORDER BY next_at LIMIT 50",
                    new { now });
                foreach (var household in due) await mail.Queue(db, household, false);
                for (var i = 0; i < 50 && !stoppingToken.IsCancellationRequested; i++)
                    if (!await mail.Deliver(db, stoppingToken)) break;
            }
            catch (Exception) when (!stoppingToken.IsCancellationRequested)
            {
                log.LogWarning("Report worker could not finish this pass. Pending jobs will be checked again.");
            }
        }
    }
}
