using System.Net;
using System.Net.Http.Json;
using PipQuiz.Api.Tests.Auth;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests.Children;

[Collection(PipQuizDbCollection.Name)]
public sealed class ChildrenValidationTests : IDisposable
{
    private readonly PipQuizDbFixture _db;
    private readonly PipQuizApiFactory _factory;

    public ChildrenValidationTests(PipQuizDbFixture db)
    {
        _db = db;
        _factory = new PipQuizApiFactory(db.ConnectionString);
    }

    public void Dispose() => _factory.Dispose();

    [Fact]
    public async Task Invalid_names_bands_and_empty_patches_are_each_400()
    {
        var client = _factory.CreateClientWithIp("10.0.14.1");
        await AuthTestHelpers.RegisterVerified(_factory, _db.ConnectionString, client, "10.0.14.2", prefix: "val");

        // Empty name on add.
        Assert.Equal(HttpStatusCode.BadRequest,
            (await ChildTestHelpers.AddChild(client, "", "sprout")).StatusCode);

        // 21-char name on add.
        Assert.Equal(HttpStatusCode.BadRequest,
            (await ChildTestHelpers.AddChild(client, new string('a', 21), "sprout")).StatusCode);

        // Name with '<'.
        Assert.Equal(HttpStatusCode.BadRequest,
            (await ChildTestHelpers.AddChild(client, "A<b", "sprout")).StatusCode);

        // Unknown age band.
        Assert.Equal(HttpStatusCode.BadRequest,
            (await ChildTestHelpers.AddChild(client, "Alex", "teen")).StatusCode);

        // A good add, then an empty patch.
        var add = await ChildTestHelpers.AddChild(client, "Alex", "sprout");
        Assert.Equal(HttpStatusCode.Created, add.StatusCode);
        var alex = (await add.Content.ReadFromJsonAsync<ChildDto>(PipQuizApiFactory.Json))!;

        var empty = await ChildTestHelpers.PatchChild(client, alex.Id, new { });
        Assert.Equal(HttpStatusCode.BadRequest, empty.StatusCode);
        var problem = (await empty.Content.ReadFromJsonAsync<ProblemDetails>(PipQuizApiFactory.Json))!;
        Assert.False(string.IsNullOrWhiteSpace(problem.Detail));

        // 400s are problem+json.
        Assert.Equal("application/problem+json", empty.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task A_curly_apostrophe_in_a_name_is_stored_as_a_straight_apostrophe()
    {
        var client = _factory.CreateClientWithIp("10.0.14.3");
        await AuthTestHelpers.RegisterVerified(_factory, _db.ConnectionString, client, "10.0.14.4", prefix: "apos");

        // U+2019 in the posted name.
        var add = await ChildTestHelpers.AddChild(client, "O\u2019Brien", "sprout");
        Assert.Equal(HttpStatusCode.Created, add.StatusCode);
        var child = (await add.Content.ReadFromJsonAsync<ChildDto>(PipQuizApiFactory.Json))!;

        Assert.Equal("O'Brien", child.DisplayName);
        var row = ChildTestHelpers.GetChildRow(_db.ConnectionString, child.Id)!;
        Assert.Equal("O'Brien", row.DisplayName);
    }

    [Fact]
    public async Task A_patch_with_an_unknown_age_band_is_400_and_the_row_is_unchanged()
    {
        var client = _factory.CreateClientWithIp("10.0.14.5");
        await AuthTestHelpers.RegisterVerified(_factory, _db.ConnectionString, client, "10.0.14.6", prefix: "band-patch");

        var add = await ChildTestHelpers.AddChild(client, "Alex", "sprout");
        var alex = (await add.Content.ReadFromJsonAsync<ChildDto>(PipQuizApiFactory.Json))!;

        var patch = await ChildTestHelpers.PatchChild(client, alex.Id, new { ageBand = "teen" });
        Assert.Equal(HttpStatusCode.BadRequest, patch.StatusCode);

        var row = ChildTestHelpers.GetChildRow(_db.ConnectionString, alex.Id)!;
        Assert.Equal("sprout", row.AgeBand);
    }
}
