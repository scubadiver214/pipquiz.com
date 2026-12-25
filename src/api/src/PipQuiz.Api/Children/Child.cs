namespace PipQuiz.Api.Children;

/// <summary>
/// A child profile row. Owned by exactly one household. Property names map to the
/// <c>children</c> columns through Dapper's underscore mapping (set in <c>Program.cs</c>).
/// <see cref="ClearStreak"/> and <see cref="Avatar"/> exist in the table from slice 04 but
/// are never returned to the browser in this slice; slice 16's reward granter is the only
/// later writer of <see cref="ClearStreak"/>, and slice 16 is the only writer of
/// <see cref="Avatar"/>.
/// </summary>
internal sealed class Child
{
    public Guid Id { get; set; }
    public Guid HouseholdId { get; set; }
    public string DisplayName { get; set; } = string.Empty;
    public string AgeBand { get; set; } = string.Empty;
    public bool CalmMode { get; set; }
    public bool SoundOn { get; set; }
    public int ClearStreak { get; set; }
    public string? Avatar { get; set; }
    public DateTime CreatedAt { get; set; }
}

/// <summary>
/// Shape of the <c>children</c> field in <c>GET /api/children</c>, and the body of
/// <c>POST /api/children</c> and <c>PATCH /api/children/{id}</c>. Never includes
/// <c>household_id</c>, <c>clear_streak</c> or <c>avatar</c>: the parent id is already in
/// the session and the other two are not slice 04's business. <c>active</c> is true for
/// the child selected in the current browser session.
/// </summary>
public sealed record ChildDto(
    Guid Id,
    string DisplayName,
    string AgeBand,
    bool CalmMode,
    bool SoundOn,
    bool Active);

/// <summary>The body of <c>GET /api/children</c>.</summary>
public sealed record ChildrenListResponse(IReadOnlyList<ChildDto> Children);

/// <summary>The body of <c>POST /api/children</c>. Fields nullable so a missing key is a 400, not a 415.</summary>
internal sealed record CreateChildRequest(string? DisplayName, string? AgeBand, bool? SoundOn = null, string? AvatarColor = null);

/// <summary>
/// The body of <c>PATCH /api/children/{id}</c>. Any subset of these four fields is a
/// valid request; an empty body (no field present) is 400. Fields nullable both because
/// they are optional and so a bad shape surfaces as a 400 in the handler.
/// </summary>
internal sealed record PatchChildRequest(
    string? DisplayName,
    string? AgeBand,
    bool? CalmMode,
    bool? SoundOn);

/// <summary>
/// Age band constants. The two allowed values represent Sprout (ages 7–9) and
/// Scout (ages 10–12) and the <c>children_age_band_check</c> constraint on the table.
/// </summary>
internal static class AgeBands
{
    public const string Sprout = "sprout";
    public const string Scout = "scout";
    public const int MaxPerHousehold = 6;
}
