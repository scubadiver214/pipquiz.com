using Dapper;
using PipQuiz.Api.Auth;
using PipQuiz.Api.Children;
using PipQuiz.Api.Contact;

var builder = WebApplication.CreateBuilder(args);

// Railway (and most hosts) inject PORT. Bind to it when set so the public
// proxy can reach the process. Local Aspire / launchSettings keep their URLs.
var port = Environment.GetEnvironmentVariable("PORT");
if (!string.IsNullOrWhiteSpace(port))
{
    builder.WebHost.UseUrls($"http://+:{port}");
}

builder.AddServiceDefaults();
builder.AddNpgsqlDataSource("pipquiz");
builder.Services.AddProblemDetails();
builder.AddPipQuizAuth();

DefaultTypeMap.MatchNamesWithUnderscores = true;

if (builder.Environment.IsDevelopment())
{
    builder.Services.AddOpenApi();
}

var app = builder.Build();

app.UseExceptionHandler();
app.UsePipQuizAuth();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.MapDefaultEndpoints();
app.MapAuthEndpoints();
app.MapContactEndpoints();
app.MapChildrenEndpoints();

app.Run();

public partial class Program;
