using Dapper;
using Npgsql;
using PipQuiz.Api.Auth;

namespace PipQuiz.Api.LearningPath;

internal static class PathEndpoints
{
    internal sealed record Input(Guid Run, Guid ActionId, int Revision, string Kind, int? Choice);
    internal sealed record Visit(Guid Id, Guid Run, string Kind);
    private sealed class Entry
    {
        public Guid ActionId { get; init; }
        public int Revision { get; init; }
        public required string Kind { get; init; }
        public int? Choice { get; init; }
        public int Target { get; init; }
        public int Turn { get; init; }
        public bool Resolved { get; init; }
        public DateTime At { get; init; }
    }

    internal static bool Enabled(IConfiguration? configuration, Guid household) =>
        configuration?["PIPQUIZ_PATH_FAMILIES"] is null || PilotFamily(configuration, household);

    internal static bool PilotFamily(IConfiguration? configuration, Guid household) =>
        configuration?["PIPQUIZ_PATH_FAMILIES"]?.Split(',', StringSplitOptions.TrimEntries)
            .Any(id => Guid.TryParse(id, out var g) && g == household) == true;

    internal static void Map(WebApplication app)
    {
        var group = app.MapGroup("/api/learning-path/{child:guid}").RequireAuthorization().RequireVerifiedEmail();
        group.MapPost("/visits", (Guid child, HttpContext http, NpgsqlDataSource db, Visit visit) => Handle(child,http,db,false,null,visit));
        group.MapGet("/", (Guid child, HttpContext http, NpgsqlDataSource db) => Handle(child,http,db,false,null));
        group.MapPost("/enroll", (Guid child, HttpContext http, NpgsqlDataSource db) => Handle(child,http,db,true,null)).RequireParent();
        group.MapPost("/actions", (Guid child, HttpContext http, NpgsqlDataSource db, Input input) => Handle(child,http,db,false,input));
    }

    private static async Task<IResult> Handle(Guid child, HttpContext http, NpgsqlDataSource source, bool enroll, Input? input, Visit? visit=null)
    {
        http.Response.Headers.CacheControl = "private, no-store";
        var household = http.HouseholdId();
        if (!Enabled(http.RequestServices.GetRequiredService<IConfiguration>(), household))
            return Results.NotFound();
        if (http.IsChild() && http.User.FindFirst(SessionCookie.ChildClaim)?.Value != child.ToString()) return Results.NotFound();
        if (input != null && (input.Kind is "next-easier" or "next-harder") != !http.IsChild()) return Results.Forbid();
        var ct = http.RequestAborted;
        await using var db = await source.OpenConnectionAsync(ct);
        await using var tx = await db.BeginTransactionAsync(ct);
        if (await db.ExecuteScalarAsync<Guid?>("SELECT id FROM children WHERE id=@child AND household_id=@household FOR UPDATE",
            new {child, household}, tx) == null) return Results.NotFound();
        string[] stops = ["find-it", "look-closer", "sort-it", "switch-it", "new-set"];
        var current = await db.QuerySingleOrDefaultAsync<(Guid Id, int Seed, int Version, string[] Lessons, DateTime EnrolledAt, string Goal)>(
            "SELECT id,seed,version,lessons,enrolled_at,goal FROM path_enrollments WHERE child_id=@child AND active", new {child}, tx);
        var repeat = http.Request.Query["repeat"].ToString();
        if (enroll && (current.Id == Guid.Empty || repeat != ""))
        {
            var goal = current.Goal ?? (http.Request.Query["goal"]=="suggest" ? "suggest" : "look");
            var lessons = stops;
            if (repeat != "")
            {
                if (!Guid.TryParse(http.Request.Query["from"], out var from) || current.Id != from ||
                    await db.ExecuteScalarAsync<int>("SELECT count(*) FROM path_actions WHERE run=@from AND resolved", new {from}, tx) != current.Lessons.Length*5)
                    return Results.Conflict();
                if (repeat != "all" && !stops.Contains(repeat)) return Results.BadRequest();
                if (repeat != "all") lessons = [repeat];
                await db.ExecuteAsync("UPDATE path_enrollments SET active=false WHERE id=@from", new {from}, tx);
            }
            current = await db.QuerySingleAsync<(Guid, int, int, string[], DateTime, string)>("""
                INSERT INTO path_enrollments(id,child_id,version,lessons,seed,goal) VALUES(@id,@child,1,@lessons,@seed,@goal)
                RETURNING id,seed,version,lessons,enrolled_at,goal
                """, new {id=Guid.NewGuid(),child,lessons,goal,seed=current.Id == Guid.Empty ? Random.Shared.Next(100000) : (current.Seed+Random.Shared.Next(1,5))%100000}, tx);
        }
        if (current.Id == Guid.Empty) return input == null ? Results.NoContent() : Results.Conflict();
        if (http.Request.Query.TryGetValue("history", out var archived))
        {
            if (http.IsChild() || enroll || input != null || !Guid.TryParse(archived, out var previousRun))
                return Results.NotFound();
            current = await db.QuerySingleOrDefaultAsync<(Guid,int,int,string[],DateTime,string)>(
                "SELECT id,seed,version,lessons,enrolled_at,goal FROM path_enrollments WHERE child_id=@child AND id=@previousRun AND NOT active",
                new {child,previousRun},tx);
            if (current.Id == Guid.Empty) return Results.NotFound();
        }
        var run = current.Id;
        var history = http.IsChild() ? Array.Empty<dynamic>() : (await db.QueryAsync("""
            SELECT e.id,e.lessons,max(a.at) AS finished,count(*) FILTER (WHERE a.resolved) AS turns
            FROM path_enrollments e JOIN path_actions a ON a.run=e.id
            WHERE e.child_id=@child AND NOT e.active GROUP BY e.id ORDER BY max(a.at) DESC
            """, new {child}, tx)).ToArray();
        var actions = (await db.QueryAsync<Entry>("SELECT * FROM path_actions WHERE run=@run ORDER BY revision", new {run}, tx)).ToList();
        var turn = actions.Count(a => a.Resolved);
        if (visit != null)
        {
            if (visit.Id == Guid.Empty || visit.Run != run || visit.Kind is not ("review" or "open" or "exit")) return Results.BadRequest();
            if ((visit.Kind == "review") == http.IsChild()) return Results.Forbid();
            await db.ExecuteAsync("INSERT INTO path_visits(id,run,kind,turn) VALUES(@id,@run,@kind,@turn) ON CONFLICT DO NOTHING",
                new {visit.Id,run,visit.Kind,turn},tx);
            await tx.CommitAsync(ct);
            return Results.NoContent();
        }
        int Target() => (current.Seed + turn * 3 + turn / 5) % 5;
        int[] Board()
        {
            var level = actions.LastOrDefault(a => a.Kind is "harder" or "easier" ||
                (a.Kind is "next-harder" or "next-easier") && turn / 5 > a.Turn / 5)?.Kind.Replace("next-", "");
            var stop = current.Lessons[Math.Min(turn/5,current.Lessons.Length-1)];
            var distractor = stop == "look-closer" ? Target() ^ 1 : (Target()+1)%5;
            var options = new List<int>{ Target(), distractor };
            var misses = actions.Count(a=>a.Turn==turn && a.Kind=="choose" && !a.Resolved);
            if (misses < 2 && (level == "harder" || level != "easier" && turn >= 5)) options.Add((Target()+3)%5);
            var rotate = (current.Seed+turn) % options.Count;
            return options.Skip(rotate).Concat(options.Take(rotate)).ToArray();
        }
        var paused = actions.LastOrDefault(a=>a.Kind is "pause" or "resume")?.Kind == "pause";
        if (input != null)
        {
            if (input.Run != run) return Results.Conflict();
            var previous = actions.Find(a => a.ActionId == input.ActionId);
            if (previous != null && (previous.Kind != input.Kind || previous.Choice != input.Choice || previous.Revision != input.Revision+1))
                return Results.Conflict();
            if (previous == null)
            {
                if (input.Revision != actions.Count || turn >= current.Lessons.Length * 5) return Results.Conflict();
                var valid = input.Kind switch
                {
                    "start" => !paused && turn % 5 == 0 && !actions.Any(a => a.Turn == turn && a.Kind is "start" or "choose" or "hint"),
                    "choose" => !paused && input.Choice is int choice && Board().Contains(choice),
                    "guide" => !paused && actions.Count(a => a.Turn == turn && a.Kind == "choose") >= 2,
                    "harder" or "easier" => !paused && turn % 5 == 0 && !actions.Any(a => a.Turn == turn && a.Kind is "choose" or "hint"),
                    "next-easier" or "next-harder" => turn/5 + 1 < current.Lessons.Length,
                    "warmup" => !paused && turn >= 5 && turn % 5 == 0 &&
                        actions.Where(a=>a.Turn >= turn-5 && a.Turn < turn && a.Kind is "hint" or "guide").Select(a=>a.Turn).Distinct().Count() >= 3,
                    "warmup-answer" => !paused && input.Choice is 0 or 1 && actions.Any(a=>a.Turn==turn && a.Kind=="warmup"),
                    "hint" or "pause" => !paused,
                    "resume" => paused,
                    _ => false
                };
                if (!valid || input.ActionId == Guid.Empty || (input.Kind is not ("choose" or "warmup-answer") && input.Choice != null)) return Results.BadRequest();
                var resolved = input.Kind == "guide" || input.Kind == "choose" && input.Choice == Target();
                var saved = await db.QuerySingleAsync<Entry>("""
                    INSERT INTO path_actions(run,revision,action_id,kind,choice,target,turn,resolved)
                    VALUES(@run,@revision,@actionId,@kind,@choice,@target,@turn,@resolved) RETURNING *
                    """, new {run, revision = actions.Count+1, input.ActionId, input.Kind, input.Choice, target=Target(), turn, resolved}, tx);
                actions.Add(saved);
                if (resolved) turn++;
            }
        }
        await tx.CommitAsync(ct);
        return Results.Ok(new { run, history, current.Version, current.Goal, current.Lessons, current.EnrolledAt, revision = actions.Count,
            turn, target = Target(), choices = Board(), actions, paused = actions.LastOrDefault(a=>a.Kind is "pause" or "resume")?.Kind == "pause" });
    }
}
