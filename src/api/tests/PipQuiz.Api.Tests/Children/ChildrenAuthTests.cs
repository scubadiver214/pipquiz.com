using System.Net;
using System.Net.Http.Json;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Children;

[Collection(PipQuizDbCollection.Name)]
public sealed class ChildrenAuthTests : IDisposable
{
    private readonly PipQuizDbFixture _db;
    private readonly PipQuizApiFactory _factory;

    public ChildrenAuthTests(PipQuizDbFixture db)
    {
        _db = db;
        _factory = new PipQuizApiFactory(db.ConnectionString);
    }

    public void Dispose() => _factory.Dispose();

    [Fact]
    public async Task Every_child_route_without_a_session_is_401()
    {
        var client = _factory.CreateBareClientWithIp("10.0.15.1");
        var someGuid = Guid.NewGuid();

        var list = await client.GetAsync("/api/children");
        Assert.Equal(HttpStatusCode.Unauthorized, list.StatusCode);

        var add = await client.PostAsJsonAsync("/api/children", new { displayName = "Alex", ageBand = "sprout" });
        Assert.Equal(HttpStatusCode.Unauthorized, add.StatusCode);

        var patch = await client.PatchAsJsonAsync($"/api/children/{someGuid}", new { calmMode = true });
        Assert.Equal(HttpStatusCode.Unauthorized, patch.StatusCode);

        var delete = await client.DeleteAsync($"/api/children/{someGuid}");
        Assert.Equal(HttpStatusCode.Unauthorized, delete.StatusCode);

        var select = await client.PostAsync($"/api/children/{someGuid}/select", content: null);
        Assert.Equal(HttpStatusCode.Unauthorized, select.StatusCode);

        // All of the above should be problem+json, not a redirect.
        foreach (var r in new[] { list, add, patch, delete, select })
        {
            Assert.Null(r.Headers.Location);
            Assert.Equal("application/problem+json", r.Content.Headers.ContentType?.MediaType);
        }
    }
}
