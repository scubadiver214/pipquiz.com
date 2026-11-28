using FluentMigrator.Runner;
using PipQuiz.Migrations;
using PipQuiz.MigrationService;

var builder = Host.CreateApplicationBuilder(args);

builder.AddServiceDefaults();

var connectionString = builder.Configuration.GetConnectionString("pipquiz")
    ?? throw new InvalidOperationException(
        "Connection string 'pipquiz' was not provided.");

builder.Services.AddFluentMigratorCore()
    .ConfigureRunner(runner => runner
        .AddPostgres()
        .WithGlobalConnectionString(connectionString)
        .ScanIn(typeof(MigrationAssembly).Assembly).For.Migrations())
    .AddLogging(logging => logging.AddFluentMigratorConsole());

builder.Services.AddHostedService<Worker>();

var host = builder.Build();
host.Run();
