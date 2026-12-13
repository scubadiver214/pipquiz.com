namespace PipQuiz.Api.Pip;

/// <summary>
/// Picks the next catalog id. The only registration is <see cref="ScriptedPipReplySource"/>.
/// A later model would replace that registration on the server. The client never sends Pip's words.
/// </summary>
public interface IPipReplySource
{
    string Choose(PipReplyRequest request);
}

public sealed record PipReplyRequest(
    string Trigger,
    PipProgressSnapshot Progress,
    IReadOnlyList<string> RecentStarterIds,
    string? QuickReplyId,
    string? Keyword,
    int PipLinesAlready,
    bool Recommendations);
