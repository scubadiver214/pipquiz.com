using Microsoft.AspNetCore.Mvc;
using Npgsql;
using PipQuiz.Api.Auth;

namespace PipQuiz.Api.Children;

/// <summary>
/// HTTP contract for child profiles. One static entry point, <see cref="MapChildrenEndpoints"/>,
/// is called from <c>Program.cs</c>. No services are registered: the data source is
/// resolved from DI by the handlers and <see cref="ChildStore"/> is static.
///
/// Every route requires a session (<c>RequireAuthorization()</c>), and the household id
/// always comes from <see cref="SessionCookie.HouseholdId"/>. An id in the request body
/// or route is matched against <c>household_id = @householdId</c> in every statement, so
/// a logic slip cannot touch another household's row. See plan.md sections 5 and 7.
/// </summary>
public static class ChildrenEndpoints
{
    public static WebApplication MapChildrenEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/children").RequireAuthorization();

        group.MapGet("/", ListChildren);
        // Only the write path needs a confirmed email. The other routes stay open to a
        // parent who is still unverified so the "no children yet" state keeps working:
        // without a child they cannot read, patch, delete, or select anything anyway.
        group.MapPost("/", AddChild).RequireParent().RequireVerifiedEmail();
        group.MapPatch("/{id:guid}", PatchChild).RequireParent();
        group.MapDelete("/{id:guid}", DeleteChild).RequireParent();
        group.MapPost("/{id:guid}/select", SelectChild);

        return app;
    }

    // -------- handlers --------

    private static async Task<IResult> ListChildren(
        HttpContext http,
        NpgsqlDataSource source,
        CancellationToken ct)
    {
        var householdId = http.HouseholdId();
        var rows = await ChildStore.ListForHousehold(source, householdId, ct);

        // The accessor runs on every GET /api/children so a stale cookie is cleared
        // without a special endpoint. It uses the same WHERE scope as the rest of this
        // file, so a cookie pointing at another household's child is treated as absent.
        var active = await http.ActiveChildAsync(source, ct);

        var dtos = new List<ChildDto>(rows.Count);
        foreach (var child in rows)
        {
            dtos.Add(ToDto(child, active?.Id));
        }

        // Children lists are per-household and never useful to cache at a proxy.
        http.Response.Headers.CacheControl = "no-store";
        return Results.Ok(new ChildrenListResponse(dtos));
    }

    private static async Task<IResult> AddChild(
        HttpContext http,
        CreateChildRequest? body,
        NpgsqlDataSource source,
        TimeProvider time,
        CancellationToken ct)
    {
        if (body is null)
        {
            return Problem(StatusCodes.Status400BadRequest, "Invalid request", "Send a JSON body.");
        }

        if (!ChildValidation.TryNormalizeDisplayName(body.DisplayName, out var displayName, out var nameError))
        {
            return Problem(StatusCodes.Status400BadRequest, "Invalid name", nameError);
        }

        if (!ChildValidation.TryNormalizeAgeBand(body.AgeBand, out var ageBand, out var bandError,
            LearningPath.PathEndpoints.PilotFamily(http.RequestServices.GetRequiredService<IConfiguration>(),http.HouseholdId())))
        {
            return Problem(StatusCodes.Status400BadRequest, "Invalid age band", bandError);
        }

        var householdId = http.HouseholdId();
        if (body.AvatarColor is not (null or "#FFD23F" or "#3DB7FF" or "#F15F25" or "#6754E9"))
            return Results.BadRequest();
        var child = new Child
        {
            Id = Guid.NewGuid(),
            HouseholdId = householdId,
            DisplayName = displayName,
            AgeBand = ageBand,
            CalmMode = false,
            SoundOn = body.SoundOn ?? true,
            ClearStreak = 0,
            Avatar = body.AvatarColor == null ? null : System.Text.Json.JsonSerializer.Serialize(
                new Avatar.Appearance("smile","none",body.AvatarColor,"none","none","none","none"), System.Text.Json.JsonSerializerOptions.Web),
            CreatedAt = time.GetUtcNow().UtcDateTime,
        };

        var inserted = await ChildStore.TryInsertWithLimit(source, child, ct);
        if (!inserted)
        {
            // One sentence the parent can act on. No count in the message: the 400 is a
            // ceiling, not a running tally, and the account page already shows how many
            // children exist.
            return Problem(
                StatusCodes.Status400BadRequest,
                "Too many children",
                "A family can have up to six child profiles.");
        }

        return Results.Created("/api/children", ToDto(child, null));
    }

    private static async Task<IResult> PatchChild(
        HttpContext http,
        Guid id,
        PatchChildRequest? body,
        NpgsqlDataSource source,
        CancellationToken ct)
    {
        if (body is null)
        {
            return Problem(StatusCodes.Status400BadRequest, "Invalid request", "Send a JSON body.");
        }

        if (body.DisplayName is null && body.AgeBand is null && body.CalmMode is null && body.SoundOn is null)
        {
            return Problem(
                StatusCodes.Status400BadRequest,
                "Nothing to change",
                "Change at least one of name, age band, calm mode, or sound.");
        }

        string? normalizedName = null;
        if (body.DisplayName is not null)
        {
            if (!ChildValidation.TryNormalizeDisplayName(body.DisplayName, out var displayName, out var nameError))
            {
                return Problem(StatusCodes.Status400BadRequest, "Invalid name", nameError);
            }
            normalizedName = displayName;
        }

        string? normalizedBand = null;
        if (body.AgeBand is not null)
        {
            if (!ChildValidation.TryNormalizeAgeBand(body.AgeBand, out var ageBand, out var bandError,
            LearningPath.PathEndpoints.PilotFamily(http.RequestServices.GetRequiredService<IConfiguration>(),http.HouseholdId())))
            {
                return Problem(StatusCodes.Status400BadRequest, "Invalid age band", bandError);
            }
            normalizedBand = ageBand;
        }

        var householdId = http.HouseholdId();
        var patch = new PatchedFields(normalizedName, normalizedBand, body.CalmMode, body.SoundOn);
        var updated = await ChildStore.UpdateForHousehold(source, householdId, id, patch, ct);
        if (updated is null)
        {
            // Not in my household. Pick 403 vs 404 without ever touching the row.
            return await NotMineOutcome(source, id, ct);
        }

        return Results.Ok(ToDto(updated, null));
    }

    private static async Task<IResult> DeleteChild(
        HttpContext http,
        Guid id,
        NpgsqlDataSource source,
        CancellationToken ct)
    {
        var householdId = http.HouseholdId();
        var existing = await ChildStore.GetForHousehold(source, householdId, id, ct);
        if (existing is null)
        {
            return await NotMineOutcome(source, id, ct);
        }

        await ChildStore.DeleteForHousehold(source, householdId, id, ct);

        return Results.NoContent();
    }

    private static async Task<IResult> SelectChild(
        HttpContext http,
        Guid id,
        NpgsqlDataSource source,
        IHostEnvironment environment,
        TimeProvider time,
        CancellationToken ct)
    {
        var householdId = http.HouseholdId();
        var child = await ChildStore.GetForHousehold(source, householdId, id, ct);
        if (child is null)
        {
            // 403 for another household, 404 for an id that is nowhere. No Set-Cookie
            // either way: the brief requires that an out-of-household select sets no
            // pq_child.
            return await NotMineOutcome(source, id, ct);
        }

        await SessionCookie.SignInBrowser(http, http.AuthenticatedHousehold()!, child.Id);
        ActiveChild.SetChildCookie(http, child.Id, environment, time);
        return Results.NoContent();
    }

    // -------- helpers --------

    /// <summary>
    /// Picks the response for an id that is not in this household. An id that belongs to
    /// another household is 403 with a plain sentence; an id that exists nowhere is 404.
    /// Both answers are problem details.
    /// </summary>
    private static async Task<IResult> NotMineOutcome(
        NpgsqlDataSource source, Guid id, CancellationToken ct)
    {
        var existsElsewhere = await ChildStore.ExistsAnywhere(source, id, ct);
        if (existsElsewhere)
        {
            return Problem(
                StatusCodes.Status403Forbidden,
                "Not your child",
                "That child profile belongs to another account.");
        }
        return Problem(
            StatusCodes.Status404NotFound,
            "No such child",
            "No child profile with that id.");
    }

    private static ChildDto ToDto(Child child, Guid? activeId) => new(
        child.Id,
        child.DisplayName,
        child.AgeBand,
        child.CalmMode,
        child.SoundOn,
        child.Id == activeId);

    private static IResult Problem(int status, string title, string detail) =>
        Results.Problem(detail: detail, statusCode: status, title: title);
}
