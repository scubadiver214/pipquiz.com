using Dapper;
using Npgsql;

namespace PipQuiz.Api.Auth;

internal static class AdminAccess
{
    internal static bool Listed(IConfiguration config, string key, string email) =>
        (config[key] ?? "").Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries)
            .Contains(email, StringComparer.OrdinalIgnoreCase);

    internal static async Task<bool> IsAdmin(NpgsqlDataSource db, IConfiguration config, string email, string configKey)
    {
        if (Listed(config, configKey, email)) return true;
        await using var connection = await db.OpenConnectionAsync();
        return await connection.ExecuteScalarAsync<bool>(
            "SELECT EXISTS(SELECT 1 FROM admin_emails WHERE email=lower(@email))",
            new { email });
    }
}
