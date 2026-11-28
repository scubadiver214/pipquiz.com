using Microsoft.AspNetCore.Mvc.Testing;
using System.Net;

namespace PipQuiz.Api.Tests;

public sealed class HealthEndpointTests
{
    [Fact]
    public async Task Health_returns_ok_without_a_database()
    {
        await using var factory = new WebApplicationFactory<Program>()
            .WithWebHostBuilder(builder => builder.UseSetting(
                "ConnectionStrings:pipquiz",
                "Host=127.0.0.1;Port=1;Database=pipquiz;Username=test;Password=test"));
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/health");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }
}
