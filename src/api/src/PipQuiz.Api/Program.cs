using Dapper;
using PipQuiz.Api.Auth;
using PipQuiz.Api.Avatar;
using PipQuiz.Api.Children;
using PipQuiz.Api.Contact;
using PipQuiz.Api.PatternLab;
using PipQuiz.Api.Pip;
using PipQuiz.Api.Play;
using PipQuiz.Api.Progress;
using PipQuiz.Api.Reports;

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
// The rate-limit policy has to be registered before the app is built. MapPipEndpoints
// only attaches routes. AddPip does not replace the auth rejection handler.
builder.AddPip();
builder.AddPlay();
builder.AddReports();
if (builder.Configuration.GetValue<bool>("Support:Enabled") && builder.Configuration.GetValue<bool>("Support:WorkerEnabled"))
    builder.Services.AddHostedService<PipQuiz.Api.Support.SupportWorker>();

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
PipQuiz.Api.Support.SupportEndpoints.Map(app);
app.MapChildrenEndpoints();
app.MapPipEndpoints();
app.MapPlayEndpoints();
app.MapPatternLab();
PipQuiz.Api.LearningPath.PathEndpoints.Map(app);
app.MapProgressEndpoints();
app.MapAvatarEndpoints();
app.MapReports();
PipQuiz.Api.HintFeedback.FeedbackEndpoints.MapHintFeedback(app);
await PipQuiz.Api.StarWatch.WatchEndpoints.MapAsync(app);

app.Run();

public partial class Program;
