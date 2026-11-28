using Dapper;
using PipQuiz.Api.Auth;

var builder = WebApplication.CreateBuilder(args);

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

app.Run();

public partial class Program;
