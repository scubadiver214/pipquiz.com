using System.Numerics;
using System.Text.Json;

namespace PipQuiz.Api.Play;

internal sealed class PathTraceScorer : IItemScorer
{
    public string Renderer => "path-trace";

    public ItemScore Score(PlayItem item, JsonElement answer, JsonElement response, DateTime shownAt, DateTime now)
    {
        if (!response.TryGetProperty("points", out var points) || points.ValueKind != JsonValueKind.Array ||
            points.GetArrayLength() is < 2 or > 80) return new(false);
        var stroke = new List<Vector2>();
        foreach (var p in points.EnumerateArray())
        {
            if (p.ValueKind != JsonValueKind.Array || p.GetArrayLength() != 2
                || p[0].ValueKind != JsonValueKind.Number || p[1].ValueKind != JsonValueKind.Number
                || !p[0].TryGetSingle(out var x) || !p[1].TryGetSingle(out var y)
                || x is < 0 or > 100 || y is < 0 or > 100) return new(false);
            stroke.Add(new(x, y));
        }
        var target = answer.GetProperty("points").EnumerateArray()
            .Select(p => new Vector2(p[0].GetSingle(), p[1].GetSingle())).ToList();
        if (answer.TryGetProperty("closed", out var closed) && closed.GetBoolean()) target.Add(target[0]);
        // The purple guide has radius 6 and the drawn line has radius 2.
        for (var i = 1; i < stroke.Count; i++)
        {
            var steps = Math.Max(1, (int)Math.Ceiling(Vector2.Distance(stroke[i - 1], stroke[i]) * 2));
            for (var step = 0; step <= steps; step++)
            {
                var point = Vector2.Lerp(stroke[i - 1], stroke[i], (float)step / steps);
                if (!Enumerable.Range(1, target.Count - 1).Any(j => DistanceToSegment(point, target[j - 1], target[j]) <= 4))
                    return new(false);
            }
        }
        var tolerance = answer.GetProperty("tolerance").GetSingle();
        var covered = 0;
        var samples = 0;
        // Sample by distance so extra vertices on short segments do not skew coverage.
        for (var i = 1; i < target.Count; i++)
        {
            var length = Vector2.Distance(target[i - 1], target[i]);
            for (var d = 0; d < length; d++)
            {
                samples++;
                var point = Vector2.Lerp(target[i - 1], target[i], d / length);
                for (var j = 1; j < stroke.Count; j++)
                {
                    var start = stroke[j - 1];
                    var segment = stroke[j] - start;
                    var t = segment == Vector2.Zero ? 0 :
                        Math.Clamp(Vector2.Dot(point - start, segment) / segment.LengthSquared(), 0, 1);
                    if (Vector2.Distance(point, start + segment * t) > tolerance) continue;
                    covered++;
                    break;
                }
            }
        }
        return new(samples > 0 && covered >= samples * answer.GetProperty("coverage").GetDouble());
    }

    private static float DistanceToSegment(Vector2 point, Vector2 start, Vector2 end)
    {
        var segment = end - start;
        var t = segment == Vector2.Zero ? 0 : Math.Clamp(Vector2.Dot(point - start, segment) / segment.LengthSquared(), 0, 1);
        return Vector2.Distance(point, start + segment * t);
    }
}
