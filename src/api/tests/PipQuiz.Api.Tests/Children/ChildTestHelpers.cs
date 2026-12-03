using System.Net.Http.Json;
using Dapper;
using Npgsql;

namespace PipQuiz.Api.Tests.Children;

/// <summary>
/// Shared shapes and database readers for the child-profile tests. Keeps the test files
/// focused on assertions and off of boilerplate.
/// </summary>
internal static class ChildTestHelpers
{
    public static Task<HttpResponseMessage> AddChild(HttpClient client, string displayName, string ageBand) =>
        client.PostAsJsonAsync("/api/children", new { displayName, ageBand });

    public static Task<HttpResponseMessage> SelectChild(HttpClient client, Guid childId) =>
        client.PostAsync($"/api/children/{childId}/select", content: null);

    public static Task<HttpResponseMessage> PatchChild(HttpClient client, Guid childId, object body) =>
        client.PatchAsJsonAsync($"/api/children/{childId}", body);

    public static Task<HttpResponseMessage> DeleteChild(HttpClient client, Guid childId) =>
        client.DeleteAsync($"/api/children/{childId}");

    public static int CountChildren(string connectionString, Guid householdId)
    {
        using var conn = new NpgsqlConnection(connectionString);
        conn.Open();
        return conn.ExecuteScalar<int>(
            "SELECT COUNT(*) FROM children WHERE household_id = @householdId",
            new { householdId });
    }

    public static ChildRow? GetChildRow(string connectionString, Guid childId)
    {
        using var conn = new NpgsqlConnection(connectionString);
        conn.Open();
        return conn.QuerySingleOrDefault<ChildRow>(
            "SELECT id, household_id AS HouseholdId, display_name AS DisplayName, "
            + "age_band AS AgeBand, calm_mode AS CalmMode, sound_on AS SoundOn, "
            + "clear_streak AS ClearStreak "
            + "FROM children WHERE id = @childId",
            new { childId });
    }

    /// <summary>The whole <c>Set-Cookie</c> line for <c>pq_child</c>, or null if none was set.</summary>
    public static string? ChildSetCookie(HttpResponseMessage response)
    {
        if (!response.Headers.TryGetValues("Set-Cookie", out var cookies))
        {
            return null;
        }
        return cookies.SingleOrDefault(c => c.StartsWith("pq_child=", StringComparison.Ordinal));
    }

    public static string ChildCookiePair(HttpResponseMessage response) =>
        (ChildSetCookie(response) ?? throw new InvalidOperationException("pq_child cookie not set.")).Split(';')[0];

    public static bool IsExpiredPast(string setCookie)
    {
        var expires = PipQuiz.Api.Tests.Auth.AuthTestHelpers.Expires(setCookie);
        return expires is not null && expires.Value < DateTimeOffset.UtcNow;
    }
}

/// <summary>Parsed row from <c>children</c> used by the tests' database asserts.</summary>
internal sealed record ChildRow(
    Guid Id,
    Guid HouseholdId,
    string DisplayName,
    string AgeBand,
    bool CalmMode,
    bool SoundOn,
    int ClearStreak);

/// <summary>Deserialised shape of the API's child DTO.</summary>
internal sealed record ChildDto(
    Guid Id,
    string DisplayName,
    string AgeBand,
    bool CalmMode,
    bool SoundOn,
    bool Active);

/// <summary>Deserialised shape of <c>GET /api/children</c>.</summary>
internal sealed record ChildrenListBody(IReadOnlyList<ChildDto> Children);
