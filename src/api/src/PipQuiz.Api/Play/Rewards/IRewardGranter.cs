using Npgsql;

namespace PipQuiz.Api.Play.Rewards;

internal sealed record RewardContext(Guid ChildId, Guid SessionId, string ActivityId, int Level, DateTime Now);

internal interface IRewardGranter
{
    Task OnStart(NpgsqlConnection connection, NpgsqlTransaction transaction, RewardContext context, bool hadUnfinishedSession);
    Task OnClear(NpgsqlConnection connection, NpgsqlTransaction transaction, RewardContext context, int stars);
}
