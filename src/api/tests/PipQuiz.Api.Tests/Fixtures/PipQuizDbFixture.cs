using FluentMigrator.Runner;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using PipQuiz.Migrations;
using Testcontainers.PostgreSql;

namespace PipQuiz.Api.Tests.Fixtures;

/// <summary>
/// One Postgres 17 container per test collection. Runs the real FluentMigrator migrations
/// from <c>PipQuiz.Migrations</c> once at startup, the same way
/// <c>PipQuiz.MigrationService/Program.cs</c> configures its runner. A broken migration
/// fails every test in the collection (that is the point).
/// </summary>
public sealed class PipQuizDbFixture : IAsyncLifetime
{
    // Pass the image to the constructor (the parameterless form is obsolete in Testcontainers 4.17+).
    private readonly PostgreSqlContainer _container = new PostgreSqlBuilder("postgres:17")
        .WithDatabase("pipquiz")
        .WithUsername("pipquiz")
        .WithPassword("pipquiz")
        .Build();

    public string ConnectionString { get; private set; } = string.Empty;

    public async Task InitializeAsync()
    {
        await _container.StartAsync();
        ConnectionString = _container.GetConnectionString();

        // Same configuration as PipQuiz.MigrationService/Program.cs so that a broken
        // migration surfaces as a failing test rather than a passing one.
        await using var services = new ServiceCollection()
            .AddFluentMigratorCore()
            .ConfigureRunner(runner => runner
                .AddPostgres()
                .WithGlobalConnectionString(ConnectionString)
                .ScanIn(typeof(MigrationAssembly).Assembly).For.Migrations())
            .AddLogging(logging => logging.ClearProviders())
            .BuildServiceProvider(validateScopes: false);

        using var scope = services.CreateScope();
        scope.ServiceProvider.GetRequiredService<IMigrationRunner>().MigrateUp();
    }

    public Task DisposeAsync() => _container.DisposeAsync().AsTask();
}

[CollectionDefinition(Name)]
public sealed class PipQuizDbCollection : ICollectionFixture<PipQuizDbFixture>
{
    public const string Name = "pipquiz-db";
}
