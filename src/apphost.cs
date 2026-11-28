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

// Local mail catcher. axllent/mailpit v1.34 exposes its web UI on 8025 and SMTP on 1025.
// Declared as a plain container so no extra NuGet package is pulled in; the API talks to
// it over SMTP from the endpoint below. Slice 03b only.
var mailpit = builder.AddContainer("mailpit", "axllent/mailpit", "v1.34")
    .WithHttpEndpoint(targetPort: 8025, name: "web")
    .WithEndpoint(targetPort: 1025, scheme: "tcp", name: "smtp");
var mailpitSmtp = mailpit.GetEndpoint("smtp");

// The API listens on http://localhost:5088, from its launch profile.
var api = builder.AddProject<Projects.PipQuiz_Api>("api")
    .WithReference(database)
    .WaitForCompletion(migrations)
    .WaitFor(mailpit)
    .WithEnvironment("Email__Smtp__Host", mailpitSmtp.Property(EndpointProperty.Host))
    .WithEnvironment("Email__Smtp__Port", mailpitSmtp.Property(EndpointProperty.Port))
    .WithEnvironment("Email__From", "PipQuiz <hello@pipquiz.test>")
    .WithHttpHealthCheck("/health");

// Aspire assigns the web port at runtime. Keep the resource so the API can read its
// http endpoint for Email__PublicBaseUrl: that URL is configuration, never derived from
// the request.
var web = builder.AddNextJsApp("web", "web")
    .WithPnpm()
    .WithReference(api)
    .WaitFor(api)
    .WithEnvironment("API_URL", api.GetEndpoint("http"))
    .WithExternalHttpEndpoints();

api.WithEnvironment("Email__PublicBaseUrl", web.GetEndpoint("http"));

builder.Build().Run();
