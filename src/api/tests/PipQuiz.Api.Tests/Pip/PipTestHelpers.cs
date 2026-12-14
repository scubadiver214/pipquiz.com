using System.Net.Http.Json;
using Dapper;
using Npgsql;
using PipQuiz.Api.Tests.Children;

namespace PipQuiz.Api.Tests.Pip;

internal static class PipTestHelpers
{
    public static async Task<Guid> AddAndSelect(HttpClient client, string name, string band, HttpClient? parent = null)
    {
        var added = await ChildTestHelpers.AddChild(parent ?? client, name, band);
        added.EnsureSuccessStatusCode();
        var child = (await added.Content.ReadFromJsonAsync<ChildDto>(Fixtures.PipQuizApiFactory.Json))!;
        var selected = await ChildTestHelpers.SelectChild(client, child.Id);
        selected.EnsureSuccessStatusCode();
        return child.Id;
    }

    public static int Count(string connectionString, string table, Guid childId)
    {
        var column = table == "pip_messages" ? "conversation_id" : "child_id";
        var sql = table == "pip_messages"
            ? "SELECT COUNT(*) FROM pip_messages m JOIN pip_conversations c ON c.id = m.conversation_id WHERE c.child_id = @childId"
            : $"SELECT COUNT(*) FROM {table} WHERE {column} = @childId";
        using var conn = new NpgsqlConnection(connectionString);
        conn.Open();
        return conn.ExecuteScalar<int>(sql, new { childId });
    }

    public static IReadOnlyList<string> PipBodies(string connectionString, Guid childId)
    {
        using var conn = new NpgsqlConnection(connectionString);
        conn.Open();
        return conn.Query<string>(
            "SELECT m.body FROM pip_messages m JOIN pip_conversations c ON c.id = m.conversation_id "
            + "WHERE c.child_id = @childId AND m.sender = 'pip'",
            new { childId }).AsList();
    }
}
