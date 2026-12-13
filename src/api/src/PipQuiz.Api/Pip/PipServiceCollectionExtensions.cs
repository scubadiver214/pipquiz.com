using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;
using PipQuiz.Api.Pip.Script;

namespace PipQuiz.Api.Pip;

internal static class PipServiceCollectionExtensions
{
    public const string RateLimitPolicy = "pip";

    /// <summary>
    /// Registers the reply source, the event sink, and the <c>pip</c> rate-limit policy.
    /// This only adds a policy. It does not replace the rejection handler auth already set.
    /// </summary>
    public static WebApplicationBuilder AddPip(this WebApplicationBuilder builder)
    {
        builder.Services.AddSingleton<IPipReplySource, ScriptedPipReplySource>();
        builder.Services.AddSingleton<IPipEventSink, PipEventSink>();
        builder.Services.AddSingleton<PipChatSessions>();
        builder.Services.AddHostedService<PipRetention>();
        builder.Services.Configure<PipModelSettings>(builder.Configuration.GetSection("Pip:AI"));
        builder.Services.AddHttpClient(nameof(ChatCompletionModel))
            .RemoveAllLoggers()
            .ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false });
        builder.Services.AddSingleton<IPipLanguageModel, ChatCompletionModel>();
        builder.Services.AddSingleton<PipModelBroker>();
        builder.Services.AddSingleton<PipDialogue>();
        builder.Services.Configure<RateLimiterOptions>(options =>
        {
            options.AddPolicy(RateLimitPolicy, httpContext =>
            {
                var address = httpContext.Connection.RemoteIpAddress;
                if (address is { IsIPv4MappedToIPv6: true })
                {
                    address = address.MapToIPv4();
                }

                var key = address?.ToString() ?? "none";
                return RateLimitPartition.GetFixedWindowLimiter(key, _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = 30,
                    Window = TimeSpan.FromMinutes(1),
                    QueueLimit = 0,
                    AutoReplenishment = true,
                });
            });
        });
        return builder;
    }
}
