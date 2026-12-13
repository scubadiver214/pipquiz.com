namespace PipQuiz.Api.PatternLab;

internal sealed record Pose(int Slot, int Turns);
internal sealed record Run(int Seed, int Tier, bool Timed, int ElapsedMs, Pose[] Board, int Moves, int Hints, bool Turned);
internal sealed record Checkpoint(int Version, bool Sound, bool Calm, bool Tutorial, Run? Active);
internal sealed record SaveRequest(Guid ChildId, int Revision, Checkpoint Save);

internal static class PatternRules
{
    // v1 is shared with the standalone guest generator in pattern-lab/engine.ts.
    // Matching uses the symbols visible after rotation, including arrow direction.
    private static readonly string[] Decks = [
        "ooss ddop ppso 0dd0 xxxs sppp dooo xoxs",
        "0sod pxxd 3d1p ooss 0psd x2do 10sp ppso sx0o d0pd",
        "0sod 1sod 3d1p 3ddp 0psd x2do 10sp p1so sx0o d0pd s1xd 0p3o",
        "0sod 1sod 2sod 3sod 0sdo 1sdo 2sdo 3sdo 0osd 1osd 2osd 3osd",
    ];

    private static string Rotate(string pattern, int turns)
    {
        static char Spin(char c) => c is >= '0' and <= '3' ? (char)('0' + (c - '0' + 1) % 4) : c;
        for (var i = 0; i < turns; i++)
            pattern = new string([Spin(pattern[2]), Spin(pattern[0]), Spin(pattern[3]), Spin(pattern[1])]);
        return pattern;
    }

    internal static bool Valid(Run run, out bool solved)
    {
        solved = false;
        if (run.Seed < 1 || run.Tier is < 0 or > 3 || run.Moves < 0 || run.Hints < 0 ||
            run.ElapsedMs < 0 || (!run.Timed && run.ElapsedMs != 0)) return false;
        int count = run.Tier switch { 0 => 3 - run.Seed % 2, 1 => 4, 2 => 5, _ => 6 + run.Seed % 3 };
        if (run.Board is null || run.Board.Length != count) return false;
        var occupied = new HashSet<int>();
        foreach (var pose in run.Board)
        {
            if (pose is null || pose.Turns is < 0 or > 3 || pose.Slot < -1 || pose.Slot >= count ||
                (pose.Slot >= 0 && !occupied.Add(pose.Slot))) return false;
        }
        if (run.Moves < occupied.Count) return false;
        if (occupied.Count != count) return true;

        uint state = (uint)run.Seed;
        int Draw(int n)
        {
            state = unchecked(state * 1664525u + 1013904223u);
            return (int)(((ulong)state * (uint)n) >> 32);
        }
        string[] Shuffle(string[] values)
        {
            for (int i = values.Length - 1; i > 0; i--)
            {
                int j = Draw(i + 1);
                (values[i], values[j]) = (values[j], values[i]);
            }
            return values;
        }
        var tiles = Shuffle(Decks[run.Tier].Split(' '))[..count];
        var target = Shuffle([..tiles]);
        for (int i = 0; i < count; i++)
            target[i] = Rotate(target[i], i == 0 ? 1 + Draw(3) : run.Tier == 0 ? 0 : Draw(4));
        solved = run.Board.Select((pose,i) => Rotate(tiles[i],pose.Turns) == target[pose.Slot]).All(v => v);
        return true;
    }
}
