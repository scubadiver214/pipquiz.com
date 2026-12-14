using System.Security.Cryptography;
using System.Text;
using System.Threading.RateLimiting;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;

namespace PipQuiz.Api.Pip;

/// <summary>One limit per active child, shared across conversations. No user data is logged.</summary>
internal sealed class PipModelBroker(
    IPipLanguageModel model,
    IOptions<PipModelSettings> settings,
    ILogger<PipModelBroker> logger) : IDisposable
{
    private readonly MemoryCache _cache = new(new MemoryCacheOptions { SizeLimit = 256 });
    private readonly PartitionedRateLimiter<Guid> _limits = PartitionedRateLimiter.Create<Guid, Guid>(id =>
        RateLimitPartition.GetFixedWindowLimiter(id, _ => new FixedWindowRateLimiterOptions
        {
            Window = TimeSpan.FromMinutes(1),
            PermitLimit = Math.Clamp(settings.Value.RequestsPerMinute, 1, 8),
            QueueLimit = 0,
        }));

    public async Task<PipDirective?> Ask(PipPreferencesRow prefs, PipModelInput input, CancellationToken ct)
    {
        var options = settings.Value;
        ct.ThrowIfCancellationRequested();
        if (!options.Ready || prefs.ChildId == Guid.Empty || !prefs.Enabled || !prefs.FreeText || !prefs.AiConversations) return null;

        // Only validated directives are cached per profile. Personal progress is computed after cache lookup.
        var digest = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(input.Question)));
        var key = (prefs.ChildId, input.AgeBand, input.Topic, digest);
        if (_cache.TryGetValue(key, out PipDirective? saved))
        {
            logger.LogInformation("Pip model cache hit");
            return saved;
        }
        using var lease = _limits.AttemptAcquire(prefs.ChildId);
        if (!lease.IsAcquired)
        {
            logger.LogInformation("Pip model budget exhausted");
            return null;
        }
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeout.CancelAfter(TimeSpan.FromSeconds(options.TimeoutSeconds));
        try
        {
            var completion = await model.Complete(input, timeout.Token).WaitAsync(timeout.Token);
            var directive = PipDirective.Parse(completion.Json, input.AgeBand);
            logger.LogInformation("Pip model returned {Tokens} tokens, estimated USD {EstimatedCostUsd}, accepted {Accepted}",
                completion.Tokens, completion.EstimatedCostUsd, directive is not null);
            if (directive is not null)
                _cache.Set(key, directive, new MemoryCacheEntryOptions
                {
                    AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(10),
                    Size = 1,
                });
            return directive;
        }
        catch (Exception) when (!ct.IsCancellationRequested)
        {
            // The exception can include provider data. Never log it or send it to the child.
            logger.LogWarning("Pip model unavailable, using local response");
            return null;
        }
    }

    public void Dispose()
    {
        _cache.Dispose();
        _limits.Dispose();
    }
}
