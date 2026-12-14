using Microsoft.Extensions.Caching.Memory;

namespace PipQuiz.Api.Pip;

/// <summary>
/// When retention is off, a client must still present a server-issued conversation ID
/// for the active child. Remember only a turn count and an approved topic, never text.
/// </summary>
internal sealed class PipChatSessions : IDisposable
{
    private readonly MemoryCache _sessions = new(new MemoryCacheOptions { SizeLimit = 4096 });

    internal sealed class Chat(bool persisted)
    {
        internal bool Persisted { get; } = persisted;
        internal int Lines = 1;
        internal string? Topic { get; set; }
        internal SemaphoreSlim Gate { get; } = new(1, 1);
    }

    public void Start(Guid childId, Guid conversationId, bool persisted) =>
        _sessions.Set((childId, conversationId), new Chat(persisted), new MemoryCacheEntryOptions
        {
            AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(15),
            Size = 1,
        });

    public Chat? Find(Guid childId, Guid conversationId) => _sessions.Get<Chat>((childId, conversationId));

    public static string? Topic(string question)
    {
        var words = question.Split(' ');
        // A specific skill takes precedence over a general topic such as "math".
        foreach (var word in words)
        {
            switch (word)
            {
                case "count" or "counting": return "counting";
                case "add" or "plus" or "addition": return "addition";
                case "subtract" or "minus" or "subtraction": return "subtraction";
                case "multiply" or "multiplication": return "multiplication";
                case "divide" or "division": return "division";
            }
        }
        return words.FirstOrDefault(word => word is "rainbow" or "rainbows" or "sky" or "octopus" or "octopuses"
            or "dinosaur" or "dinosaurs" or "animals" or "stars" or "moon" or "earth" or "sun" or "plants"
            or "math" or "shapes");
    }

    public void Dispose() => _sessions.Dispose();
}
