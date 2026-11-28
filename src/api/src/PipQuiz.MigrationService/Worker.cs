using FluentMigrator.Runner;

namespace PipQuiz.MigrationService;

public sealed class Worker(
    IServiceProvider services,
    IHostApplicationLifetime lifetime,
    ILogger<Worker> logger) : BackgroundService
{
    protected override Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            using var scope = services.CreateScope();
            scope.ServiceProvider.GetRequiredService<IMigrationRunner>().MigrateUp();
            logger.LogInformation("Database migrations completed successfully.");
        }
        catch (Exception ex)
        {
            // The AppHost starts the API only when this process exits with 0.
            // A failed migration has to exit non-zero, or the API would start
            // against a database that is missing its tables.
            logger.LogCritical(ex, "Database migrations failed.");
            Environment.ExitCode = 1;
        }
        finally
        {
            lifetime.StopApplication();
        }

        return Task.CompletedTask;
    }
}
