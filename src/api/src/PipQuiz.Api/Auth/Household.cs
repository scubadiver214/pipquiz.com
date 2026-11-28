namespace PipQuiz.Api.Auth;

/// <summary>
/// A parent account row. One parent is one household. Children are added in slice 04.
/// The property names map to <c>households</c> columns via Dapper's underscore mapping
/// (set in <c>Program.cs</c>). The <see cref="PasswordHash"/> is produced by
/// <c>PasswordHasher&lt;Household&gt;</c> and is the only password trace that is stored.
/// </summary>
internal sealed class Household
{
    public Guid Id { get; set; }
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public string Plan { get; set; } = "free";
    public bool ShowFamilyStars { get; set; } = true;
    public DateTime ConsentAt { get; set; }
    public DateTime CreatedAt { get; set; }

    /// <summary>
    /// Null until the parent confirms the address through the emailed link. The verify
    /// route sets it once; later verifications keep the first moment.
    /// </summary>
    public DateTime? EmailVerifiedAt { get; set; }
}
