using System.Text.Json;

namespace PipQuiz.Api.Play;

internal sealed class GridPathScorer : IItemScorer
{
    public string Renderer => "grid-path";

    public ItemScore Score(PlayItem item, JsonElement answer, JsonElement response, DateTime shownAt, DateTime now)
    {
        if (!response.TryGetProperty("path", out var path) || path.ValueKind != JsonValueKind.Array ||
            path.GetArrayLength() < 2) return new(false);
        var cols = item.Config.GetProperty("cols").GetInt32();
        var cells = cols * item.Config.GetProperty("rows").GetInt32();
        var walls = answer.GetProperty("walls").EnumerateArray().Select(w => w.GetInt32()).ToHashSet();
        int? last = null;
        foreach (var step in path.EnumerateArray())
        {
            if (step.ValueKind != JsonValueKind.Number || !step.TryGetInt32(out var cell)
                || cell < 0 || cell >= cells || walls.Contains(cell)) return new(false);
            if (last is int previous
                ? Math.Abs(previous % cols - cell % cols) + Math.Abs(previous / cols - cell / cols) != 1
                : cell != item.Config.GetProperty("start").GetInt32()) return new(false);
            last = cell;
        }
        return new(last == answer.GetProperty("goal").GetInt32());
    }
}
