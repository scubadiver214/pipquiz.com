using Dapper;
using FluentMigrator.Runner;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Npgsql;
using PipQuiz.Migrations;
using Testcontainers.PostgreSql;

namespace PipQuiz.Api.Tests.Pip;

public sealed class TeachingSoundMigrationTests : IAsyncLifetime
{
    private readonly PostgreSqlContainer _container = new PostgreSqlBuilder("postgres:17")
        .WithDatabase("pipquiz")
        .WithUsername("pipquiz")
        .WithPassword("pipquiz")
        .Build();

    public Task InitializeAsync() => _container.StartAsync();

    public Task DisposeAsync() => _container.DisposeAsync().AsTask();

    [Fact]
    public async Task Existing_muted_profiles_are_turned_on_and_new_defaults_stay_on()
    {
        var connectionString = _container.GetConnectionString();
        Migrate(connectionString, 202612230000);

        var childId = Guid.NewGuid();
        await using (var conn = new NpgsqlConnection(connectionString))
        {
            await conn.ExecuteAsync("""
                INSERT INTO households (id, email, password_hash, display_name, consent_at, created_at)
                VALUES (@householdId, 'sound-backfill@example.test', 'hash', 'Parent', now(), now());
                INSERT INTO children (id, household_id, display_name, age_band, calm_mode, sound_on, clear_streak, created_at)
                VALUES (@childId, @householdId, 'Heide', 'sprout', false, false, 0, now());
                INSERT INTO pip_preferences (child_id, updated_at, sound, narration)
                VALUES (@childId, now(), false, false);
                """, new { householdId = Guid.NewGuid(), childId });
        }

        Migrate(connectionString, 202612240000);

        await using (var conn = new NpgsqlConnection(connectionString))
        {
            Assert.True(await conn.ExecuteScalarAsync<bool>(
                "SELECT sound_on FROM children WHERE id = @childId", new { childId }));
            Assert.True(await conn.ExecuteScalarAsync<bool>(
                "SELECT sound FROM pip_preferences WHERE child_id = @childId", new { childId }));
            Assert.True(await conn.ExecuteScalarAsync<bool>(
                "SELECT narration FROM pip_preferences WHERE child_id = @childId", new { childId }));

            var freshId = Guid.NewGuid();
            var householdId = await conn.ExecuteScalarAsync<Guid>("SELECT id FROM households LIMIT 1");
            await conn.ExecuteAsync("""
                INSERT INTO children (id, household_id, display_name, age_band, calm_mode, clear_streak, created_at)
                VALUES (@freshId, @householdId, 'Greta', 'sprout', false, 0, now());
                INSERT INTO pip_preferences (child_id, updated_at)
                VALUES (@freshId, now());
                """, new { freshId, householdId });
            Assert.True(await conn.ExecuteScalarAsync<bool>(
                "SELECT sound_on FROM children WHERE id = @freshId", new { freshId }));
            Assert.True(await conn.ExecuteScalarAsync<bool>(
                "SELECT sound AND narration FROM pip_preferences WHERE child_id = @freshId", new { freshId }));
        }
    }

    private static void Migrate(string connectionString, long version)
    {
        using var services = new ServiceCollection()
            .AddFluentMigratorCore()
            .ConfigureRunner(runner => runner
                .AddPostgres()
                .WithGlobalConnectionString(connectionString)
                .ScanIn(typeof(MigrationAssembly).Assembly).For.Migrations())
            .AddLogging(logging => logging.ClearProviders())
            .BuildServiceProvider(validateScopes: false);
        using var scope = services.CreateScope();
        scope.ServiceProvider.GetRequiredService<IMigrationRunner>().MigrateUp(version);
    }
}
