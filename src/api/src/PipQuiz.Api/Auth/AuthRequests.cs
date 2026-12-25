using System.Text.Json.Serialization;

namespace PipQuiz.Api.Auth;

// Fields are nullable so that a missing JSON key becomes a normal 400, not a 415 from
// the model binder. The handlers validate each field explicitly.

internal sealed record RegisterRequest(
    string? Email,
    string? Password,
    string? DisplayName,
    bool? ParentConfirmed);

internal sealed record LoginRequest(string? Email, string? Password);

internal sealed record ChangePasswordRequest(string? CurrentPassword, string? NewPassword);

internal sealed record ParentRequest(string? Password);

internal sealed record DeleteAccountRequest(string? Confirmation, string? Password);

/// <summary>Body for <c>POST /api/auth/verify</c>. The token from the emailed link.</summary>
internal sealed record VerifyEmailRequest(string? Token);

/// <summary>Body for <c>POST /api/auth/recover</c>.</summary>
internal sealed record RecoverPasswordRequest(string? Email);

/// <summary>Body for <c>POST /api/auth/recover/reset</c>.</summary>
internal sealed record ResetPasswordRequest(string? Token, string? NewPassword);

/// <summary>
/// Response body for <c>GET /api/auth/me</c>. No password hash, ever.
/// <paramref name="EmailVerified"/> is true once the parent has confirmed the address
/// through the emailed link; later slices refuse to add a child until it is true.
/// </summary>
public sealed record MeResponse(Guid Id, string Email, string DisplayName, string Plan, bool EmailVerified,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)] bool CanReviewHints = false,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)] bool SupportEnabled = false,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingDefault)] bool CanReviewSupport = false);
