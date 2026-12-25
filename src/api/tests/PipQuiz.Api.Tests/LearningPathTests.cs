using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using PipQuiz.Api.Tests.Auth;
using PipQuiz.Api.Tests.Children;
using PipQuiz.Api.Tests.Fixtures;

namespace PipQuiz.Api.Tests;

[Collection(PipQuizDbCollection.Name)]
public sealed class LearningPathTests(PipQuizDbFixture db)
{
    [Fact]
    public async Task Another_device_resumes_an_acknowledged_hint_and_wrong_first_choice()
    {
        var clock = new TestClock(DateTimeOffset.UtcNow);
        using var factory = new PipQuizApiFactory(db.ConnectionString, clock:clock);
        using var parent = factory.CreateClientWithIp("10.62.1.1");
        var (email, household) = await AuthTestHelpers.RegisterVerified(factory, db.ConnectionString, parent, "10.62.1.2");
        var added = await ChildTestHelpers.AddChild(parent,"Alex","sprout");
        var child = (await added.Content.ReadFromJsonAsync<ChildDto>())!.Id;
        var path = "/api/learning-path/"+child;
        Assert.Equal(HttpStatusCode.NoContent,(await parent.GetAsync(path)).StatusCode);
        factory.Services.GetRequiredService<IConfiguration>()["PIPQUIZ_PATH_FAMILIES"] = Guid.NewGuid().ToString();
        Assert.Equal(HttpStatusCode.NotFound,(await parent.GetAsync(path)).StatusCode);
        factory.Services.GetRequiredService<IConfiguration>()["PIPQUIZ_PATH_FAMILIES"] = household.ToString();
        var siblingResponse = await ChildTestHelpers.AddChild(parent,"Sam","seedling");
        siblingResponse.EnsureSuccessStatusCode();
        var sibling = (await siblingResponse.Content.ReadFromJsonAsync<ChildDto>())!.Id;
        (await parent.PostAsync(path+"/enroll",null)).EnsureSuccessStatusCode();
        var state = await parent.GetFromJsonAsync<JsonElement>(path);
        var run = state.GetProperty("run").GetGuid();
        int wrong = state.GetProperty("choices").EnumerateArray().Select(v => v.GetInt32()).Single(v => v != state.GetProperty("target").GetInt32());
        async Task<HttpClient> Device(string ip)
        {
            var client = factory.CreateClientWithIp(ip);
            (await AuthTestHelpers.Login(client,email,AuthTestHelpers.ValidPassword)).EnsureSuccessStatusCode();
            (await ChildTestHelpers.SelectChild(client,child)).EnsureSuccessStatusCode();
            return client;
        }
        var hint = new {run,actionId=Guid.NewGuid(),revision=1,kind="hint"};
        using (var first = await Device("10.62.1.3"))
        {
            (await first.PostAsJsonAsync(path+"/actions",new {run,actionId=Guid.NewGuid(), revision=0,kind="choose",choice=wrong})).EnsureSuccessStatusCode();
            (await first.PostAsJsonAsync(path+"/actions",hint)).EnsureSuccessStatusCode();
        }
        using var second = await Device("10.62.1.4");
        Assert.Equal(HttpStatusCode.NotFound,(await second.GetAsync("/api/learning-path/"+sibling)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden,(await second.PostAsync(path+"/enroll",null)).StatusCode);
        (await second.PostAsJsonAsync(path+"/actions",hint)).EnsureSuccessStatusCode();
        var resumed = await second.GetFromJsonAsync<JsonElement>(path);
        Assert.Equal(2,resumed.GetProperty("revision").GetInt32());
        Assert.Equal(state.GetProperty("choices").GetRawText(),resumed.GetProperty("choices").GetRawText());
        Assert.Equal(wrong,resumed.GetProperty("actions")[0].GetProperty("choice").GetInt32());
        Assert.Equal("hint",resumed.GetProperty("actions")[1].GetProperty("kind").GetString());
        Assert.Equal(HttpStatusCode.Conflict,(await second.PostAsJsonAsync(path+"/actions",new {run,actionId=Guid.NewGuid(),revision=1,kind="pause"})).StatusCode);
        for (int i=0;i<25;i++)
        {
            var answer = await second.PostAsJsonAsync(path+"/actions",new {run,actionId=Guid.NewGuid(),revision=2+i,kind="choose",choice=resumed.GetProperty("target").GetInt32()});
            answer.EnsureSuccessStatusCode();
            resumed = await answer.Content.ReadFromJsonAsync<JsonElement>();
        }
        Assert.Equal(25,(await parent.GetFromJsonAsync<JsonElement>(path)).GetProperty("turn").GetInt32());
        (await parent.PostAsync(path+"/enroll?repeat=sort-it&from="+run,null)).EnsureSuccessStatusCode();
        var practice = await parent.GetFromJsonAsync<JsonElement>(path);
        Assert.Equal(0,practice.GetProperty("turn").GetInt32());
        Assert.Equal("sort-it",practice.GetProperty("lessons")[0].GetString());
        Assert.Single(practice.GetProperty("history").EnumerateArray());
        var original = await parent.GetFromJsonAsync<JsonElement>(path+"?history="+run);
        Assert.Equal(resumed.GetProperty("actions").GetRawText(), original.GetProperty("actions").GetRawText());
        Assert.Equal(HttpStatusCode.Conflict,(await second.PostAsJsonAsync(path+"/actions",hint)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent,(await parent.GetAsync("/api/learning-path/"+sibling)).StatusCode);
        clock.Now = clock.Now.AddDays(1);
        async Task<string> Preview(Guid selected)
        {
            (await parent.PutAsJsonAsync("/api/reports/settings", new Reports.Preferences(false,false,"UTC",0,480,[selected]))).EnsureSuccessStatusCode();
            var response = await parent.PostAsync("/api/reports/preview", null);
            response.EnsureSuccessStatusCode();
            return Assert.Single((await response.Content.ReadFromJsonAsync<string[]>())!);
        }
        Assert.Contains("25 learning path turns completed", await Preview(child));
        Assert.DoesNotContain("learning path turns completed", await Preview(sibling));
    }
}
