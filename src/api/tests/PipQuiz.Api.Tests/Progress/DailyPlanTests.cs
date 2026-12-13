using PipQuiz.Api.Progress;

namespace PipQuiz.Api.Tests.Progress;

public sealed class DailyPlanTests
{
    private static readonly Guid Child = Guid.Parse("60e11503-44cc-4f8e-ae49-03bcae4c1de6");
    private static readonly DateOnly Day = new(2026, 12, 12);

    [Fact]
    public void Pair_is_distinct_and_independent_of_catalog_order()
    {
        string[] available = ["focus", "memory", "math", "memory"];
        var plan = DailyPlan.Pick(Child, Day, available);
        Assert.Equal(2, plan.Distinct().Count());
        Assert.All(plan, id => Assert.Contains(id, available));
        Assert.Equal(plan, DailyPlan.Pick(Child, Day, available.Reverse()));
    }

    [Fact]
    public void Small_catalog_returns_only_available_skills()
    {
        Assert.Empty(DailyPlan.Pick(Child, Day, []));
        Assert.Equal(["sample"], DailyPlan.Pick(Child, Day, ["sample", "sample"]));
    }
}
