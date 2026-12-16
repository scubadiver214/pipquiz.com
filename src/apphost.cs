// Aspire 17. The host is a plain file-based app with package directives: there is no
// Aspire.AppHost.Sdk line, which 17 marks obsolete. The dashboard and the orchestrator
// come from the installed Aspire CLI, so the CLI has to be 17 as well. The same version
// is in aspire.config.json and on Aspire.Npgsql in the API project. Change them together
// with `aspire update`.
#:package Aspire.Hosting.AppHost@17.0.0
#:package Aspire.Hosting.Dotnet@17.0.0
#:package Aspire.Hosting.PostgreSQL@17.0.0
#:package Aspire.Hosting.JavaScript@17.0.0
// A file-based C# app is set up for Native AOT publishing unless told otherwise, and that
// brings in the AOT compiler package. This host only ever runs on a developer machine.
#:property PublishAot=false

var builder = DistributedApplication.CreateBuilder(args);

// Keep the opt-in integration sandbox separate from the normal local family database.
var mode = Environment.GetEnvironmentVariable("PIPQUIZ_FOCUS_PILOT");
var pilot = mode is "1" or "read";
var design = Environment.GetEnvironmentVariable("PIPQUIZ_REVIEW_DESIGN");
var review = design is "classic" or "nori";
if (review && !File.Exists(Path.Combine(builder.AppHostDirectory, "web", ".next", "standalone", "server.js")))
    throw new InvalidOperationException("Run pnpm build in src/web before starting either review site.");

var postgres = builder.AddPostgres("postgres").WithImageTag("17").WithPgWeb();
// Independent review sites have disposable databases. Keep normal family and pilot data separate.
if (!review) postgres.WithDataVolume(pilot ? "pipquiz-focus-sandbox" : "pipquiz-postgres");

var database = postgres.AddDatabase("pipquiz");

// .NET projects are added by path, relative to this file. Aspire builds them before it
// starts them, so this file needs no project reference to either one.
var migrations = builder.AddDotnetProject("migrations", "api/src/PipQuiz.MigrationService/PipQuiz.MigrationService.csproj")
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
var api = builder.AddDotnetProject("api", "api/src/PipQuiz.Api/PipQuiz.Api.csproj")
    .WithReference(database)
    .WaitForCompletion(migrations)
    .WaitFor(mailpit)
    .WithEnvironment("Email__Smtp__Host", mailpitSmtp.Property(EndpointProperty.Host))
    .WithEnvironment("Email__Smtp__Port", mailpitSmtp.Property(EndpointProperty.Port))
    .WithEnvironment("Email__From", "PipQuiz <hello@pipquiz.test>")
    .WithHttpHealthCheck("/health");

// Use distinct hosts as well as ports. Browsers share cookies across ports on the same host.
if (review)
{
    var hostname = design == "classic" ? "localhost" : "127.0.0.1";
    var port = design == "classic" ? "3426" : "3428";
    api.WithEnvironment("Email__PublicBaseUrl", $"http://{hostname}:{port}");
    builder.AddExecutable("web", "node", "web", ".next/standalone/server.js")
        .WaitFor(api)
        .WithEnvironment("API_URL", api.GetEndpoint("http"))
        .WithEnvironment("PIPQUIZ_SITE_DESIGN", design!)
        .WithEnvironment("HOSTNAME", hostname)
        .WithEnvironment("PORT", port);
    builder.Build().Run();
    return;
}

// Aspire assigns the web port at runtime. Keep the resource so the API can read its
// http endpoint for Email__PublicBaseUrl: that URL is configuration, never derived from
// the request.
var web = builder.AddNextJsApp("web", "web")
    .WithPnpm()
    .WithReference(api)
    .WaitFor(api)
    .WithEnvironment("API_URL", api.GetEndpoint("http"))
    .WithExternalHttpEndpoints();

if (pilot)
{
    api.WithEnvironment("PIPQUIZ_FOCUS_PILOT", mode!);
    web.WithEnvironment("PIPQUIZ_FOCUS_PILOT", mode!);
}

api.WithEnvironment("Email__PublicBaseUrl", web.GetEndpoint("http"));

builder.Build().Run();
