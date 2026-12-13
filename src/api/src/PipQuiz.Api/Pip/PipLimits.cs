namespace PipQuiz.Api.Pip;

/// <summary>
/// Caps shared with the web config. The server is the authority for anything it stores.
/// Dismiss holds match the slice prompt: low 90 minutes, normal 45, high 20.
/// </summary>
internal static class PipLimits
{
    public const int MessageMaxChars = 280;
    public const int MaxPipLines = 4;
    public const int HardPipLines = 8;
    public const int HardMessages = 40;
    public const int RecentStarterMemory = 12;
    public const int MaxUnconsumedEvents = 3;
    public const int MaxRangeDays = 366;

    public static readonly string[] Triggers =
        ["return", "manual", "idle", "recommendation", "celebrate", "milestone"];

    public static TimeSpan DismissHold(string frequency) => frequency switch
    {
        "low" => TimeSpan.FromMinutes(90),
        "high" => TimeSpan.FromMinutes(20),
        _ => TimeSpan.FromMinutes(45),
    };
}
