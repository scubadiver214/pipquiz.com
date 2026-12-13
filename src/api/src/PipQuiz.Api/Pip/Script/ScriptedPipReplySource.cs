namespace PipQuiz.Api.Pip.Script;

/// <summary>The only <see cref="IPipReplySource"/>. It returns a catalog id, never free text.</summary>
internal sealed class ScriptedPipReplySource : IPipReplySource
{
    public string Choose(PipReplyRequest request)
    {
        if (request.PipLinesAlready >= PipLimits.MaxPipLines - 1)
        {
            return PipCatalog.GoodbyeId;
        }

        if (!string.IsNullOrEmpty(request.QuickReplyId)
            && PipCatalog.Replies.TryGetValue(request.QuickReplyId, out var reply))
        {
            return reply.NextLineId;
        }

        if (!string.IsNullOrEmpty(request.Keyword))
        {
            return request.Keyword switch
            {
                PipKeyword.Game => "keyword-game",
                PipKeyword.Score => "keyword-score",
                PipKeyword.Tired => "keyword-tired",
                PipKeyword.Secret => "keyword-secret",
                _ => "keyword-other",
            };
        }

        return PickStarter(request);
    }

    private static string PickStarter(PipReplyRequest request)
    {
        var pool = Starters(request.Trigger, request.Progress.AgeBand, request.Recommendations);
        if (pool.Count == 0)
        {
            pool = Starters("manual", request.Progress.AgeBand, recommendations: true);
        }

        if (pool.Count == 0)
        {
            return PipCatalog.GoodbyeId;
        }

        var fresh = pool.Where(line => !request.RecentStarterIds.Contains(line.Id)).ToList();
        if (fresh.Count != 0) return fresh[0].Id;
        // When all lines have appeared, reuse the least recent one.
        return request.RecentStarterIds.FirstOrDefault(id => pool.Any(line => line.Id == id)) ?? pool[0].Id;
    }

    private static List<PipLine> Starters(string trigger, string ageBand, bool recommendations) =>
        PipCatalog.Lines
            .Where(line => line.Trigger == trigger)
            .Where(line => line.AgeBand == "any" || line.AgeBand == ageBand)
            .Where(line => recommendations || line.Trigger != "recommendation")
            .ToList();
}
