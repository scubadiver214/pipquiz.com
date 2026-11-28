#:sdk Aspire.AppHost.Sdk@13.6.4
#:package Aspire.Hosting.PostgreSQL@13.6.4
#:package Aspire.Hosting.JavaScript@13.6.4
#:project api/src/PipQuiz.Api
#:project api/src/PipQuiz.MigrationService
#:property AspireUseCliBundle=true

#pragma warning disable ASPIREJAVASCRIPT001 // AddNextJsApp is experimental in Aspire 13.x.

var builder = DistributedApplication.CreateBuilder(args);

var postgres = builder.AddPostgres("postgres")
    .WithImageTag("17")
    .WithDataVolume("pipquiz-postgres")
    .WithPgWeb();

var database = postgres.AddDatabase("pipquiz");

var migrations = builder.AddProject<Projects.PipQuiz_MigrationService>("migrations")
    .WithReference(database)
    .WaitFor(database);

// The API listens on http://localhost:5088, from its launch profile.
var api = builder.AddProject<Projects.PipQuiz_Api>("api")
    .WithReference(database)
    .WaitForCompletion(migrations)
    .WithHttpHealthCheck("/health");

// Aspire assigns the web port at runtime.
builder.AddNextJsApp("web", "web")
    .WithPnpm()
    .WithReference(api)
    .WaitFor(api)
    .WithEnvironment("API_URL", api.GetEndpoint("http"))
    .WithExternalHttpEndpoints();

builder.Build().Run();
