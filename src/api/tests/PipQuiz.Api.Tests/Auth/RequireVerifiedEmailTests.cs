using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using PipQuiz.Api.Auth;

namespace PipQuiz.Api.Tests.Auth;

/// <summary>
/// Exercises <see cref="AuthEndpoints.RequireVerifiedEmail{TBuilder}"/> directly against a
/// built endpoint. Avoids adding a production route used only by the test.
/// </summary>
public sealed class RequireVerifiedEmailTests
{
    [Fact]
    public async Task Filter_blocks_an_unverified_household_with_403_and_the_right_sentence_and_lets_a_verified_one_through()
    {
        // Build a minimal endpoint that has RequireVerifiedEmail wrapped around a 200 handler.
        var builder = WebApplication.CreateBuilder();
        var app = builder.Build();
        app.MapGet("/probe", (HttpContext http) => Results.Ok("ok"))
            .RequireVerifiedEmail();

        var routes = (IEndpointRouteBuilder)app;
        var endpoint = routes.DataSources.SelectMany(s => s.Endpoints).Single();
        var requestDelegate = endpoint.RequestDelegate!;

        // Unverified household on Items: 403 problem details with the exact slice sentence.
        var unverified = BuildContext(endpoint, app.Services, emailVerifiedAt: null);
        await requestDelegate(unverified);
        Assert.Equal(StatusCodes.Status403Forbidden, unverified.Response.StatusCode);
        unverified.Response.Body.Position = 0;
        using (var doc = await JsonDocument.ParseAsync(unverified.Response.Body))
        {
            Assert.Equal(StatusCodes.Status403Forbidden, doc.RootElement.GetProperty("status").GetInt32());
            Assert.Equal("Confirm your email first.", doc.RootElement.GetProperty("detail").GetString());
        }

        // Verified household on Items: handler runs. "ok" is written as JSON.
        var verified = BuildContext(endpoint, app.Services, emailVerifiedAt: DateTime.UtcNow);
        await requestDelegate(verified);
        Assert.Equal(StatusCodes.Status200OK, verified.Response.StatusCode);
        verified.Response.Body.Position = 0;
        using var reader = new StreamReader(verified.Response.Body);
        Assert.Equal("\"ok\"", await reader.ReadToEndAsync());

        // No household on Items at all: also 403. A missing AuthenticatedHousehold must
        // not fall through to the handler (slice 04 attaches this to a route that already
        // has RequireAuthorization, so in production the pair ensures a household exists;
        // the filter must still fail safe if a future route forgets the other half).
        var noHousehold = BuildContext(endpoint, app.Services, household: null);
        await requestDelegate(noHousehold);
        Assert.Equal(StatusCodes.Status403Forbidden, noHousehold.Response.StatusCode);
    }

    private static DefaultHttpContext BuildContext(
        Endpoint endpoint,
        IServiceProvider services,
        DateTime? emailVerifiedAt)
    {
        var household = new Household
        {
            Id = Guid.NewGuid(),
            Email = "parent@pipquiz.test",
            PasswordHash = "n/a",
            DisplayName = "Pat Parent",
            Plan = "free",
            ShowFamilyStars = true,
            ConsentAt = DateTime.UtcNow,
            CreatedAt = DateTime.UtcNow,
            EmailVerifiedAt = emailVerifiedAt,
        };
        return BuildContext(endpoint, services, household);
    }

    private static DefaultHttpContext BuildContext(
        Endpoint endpoint,
        IServiceProvider services,
        Household? household)
    {
        var ctx = new DefaultHttpContext
        {
            RequestServices = services,
        };
        ctx.Response.Body = new MemoryStream();
        ctx.SetEndpoint(endpoint);
        if (household is not null)
        {
            ctx.Items[SessionCookie.HouseholdItemsKey] = household;
        }
        return ctx;
    }
}
