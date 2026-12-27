using System.Collections.Concurrent;
using System.Net;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Logging;
using PipQuiz.Api.Email;

namespace PipQuiz.Api.Tests.Fixtures;

/// <summary>
/// WebApplicationFactory wired against the shared test Postgres. The TestServer has no
/// socket peer, so a startup filter sets <c>Connection.RemoteIpAddress</c> from an
/// <c>X-Test-RemoteIP</c> request header. Each test picks its own caller IP so the
/// production rate limiter (loopback-only forwarded headers, one bucket per IP) stays
/// in place instead of being weakened for tests.
/// </summary>
public sealed class PipQuizApiFactory : WebApplicationFactory<Program>
{
    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private readonly string _connectionString;
    private readonly string _environment;
    private readonly TimeProvider? _clock;
    private readonly IReadOnlyDictionary<string, string?>? _emailSettings;
    private readonly bool _encryptKeys;

    /// <summary>The recording sender this factory's API wrote to. One per factory.</summary>
    public RecordingEmailSender Email { get; } = new();

    /// <summary>Set before the first client is created to capture log lines for that host.</summary>
    public ConcurrentQueue<string>? Logs { get; set; }

    // Production test hosts share a database, so they also need the same certificate
    // regardless of which test creates the first key in that database.
    private static readonly Lazy<string> TestCertificate = new(() =>
    {
        using var rsa = RSA.Create(2048);
        var request = new CertificateRequest("CN=PipQuiz Tests", rsa, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
        using var cert = request.CreateSelfSigned(DateTimeOffset.UtcNow.AddDays(-1), DateTimeOffset.UtcNow.AddDays(30));
        return cert.ExportCertificatePem() + "\n" + rsa.ExportPkcs8PrivateKeyPem();
    });

    public PipQuizApiFactory(
        string connectionString,
        string environment = "Development",
        TimeProvider? clock = null,
        IReadOnlyDictionary<string, string?>? emailSettings = null,
        bool encryptKeys = true)
    {
        _connectionString = connectionString;
        _environment = environment;
        _clock = clock;
        _emailSettings = emailSettings;
        _encryptKeys = encryptKeys;
    }

    /// <summary>Standard Email: section that lets a non-Development host start without SMTP settings of its own.</summary>
    public static IReadOnlyDictionary<string, string?> DefaultEmailSettings { get; } = new Dictionary<string, string?>
    {
        ["Email:From"] = "PipQuiz <test@pipquiz.test>",
        ["Email:PublicBaseUrl"] = "http://web.test",
        ["Email:Smtp:Host"] = "smtp.test",
        ["Email:Smtp:Port"] = "587",
        ["Email:Smtp:UseTls"] = "true",
    };

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment(_environment);
        builder.UseSetting("ConnectionStrings:pipquiz", _connectionString);
        // Tests opt in explicitly so development defaults do not change the contact contract.
        builder.ConfigureAppConfiguration((_, config) => config.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Support:Enabled"] = "false",
            ["Support:WorkerEnabled"] = "false",
        }));

        if (_environment == "Production" && _encryptKeys)
            builder.UseSetting("DataProtection:CertificatePem", TestCertificate.Value);

        if (_emailSettings is not null)
        {
            // In-memory settings beat appsettings*.json, so a Production host can be
            // given valid Email:* values without touching any file.
            builder.ConfigureAppConfiguration((_, config) => config.AddInMemoryCollection(_emailSettings));
        }

        builder.ConfigureServices(services =>
        {
            services.AddSingleton<IStartupFilter, TestRemoteIpStartupFilter>();

            // Keep development tests out of the developer's key ring under ~/.aspnet.
            if (_environment != "Production")
                services.AddDataProtection().UseEphemeralDataProtectionProvider();

            // Record the mail that would have gone out and never hit the network. One
            // instance per factory so each test reads only its own captures.
            services.RemoveAll<IEmailSender>();
            services.AddSingleton<IEmailSender>(Email);

            if (_clock is not null)
            {
                services.RemoveAll<TimeProvider>();
                services.AddSingleton(_clock);
            }

            if (Logs is not null)
            {
                services.AddSingleton<ILoggerProvider>(new ListLogProvider(Logs));
            }
        });
    }

    /// <summary>A client with a cookie jar, like one browser, calling from the given IP.</summary>
    public HttpClient CreateClientWithIp(string callerIp) => Create(callerIp, handleCookies: true);

    /// <summary>
    /// A client with no cookie jar. The test sends the exact Cookie header it means to,
    /// which is how a copied or stale cookie is replayed.
    /// </summary>
    public HttpClient CreateBareClientWithIp(string callerIp) => Create(callerIp, handleCookies: false);

    private HttpClient Create(string callerIp, bool handleCookies)
    {
        var client = CreateClient(new WebApplicationFactoryClientOptions
        {
            AllowAutoRedirect = false,
            HandleCookies = handleCookies,
        });
        client.DefaultRequestHeaders.Add(TestRemoteIpStartupFilter.HeaderName, callerIp);
        return client;
    }
}

/// <summary>Keeps every formatted log line so a test can show a message body never landed there.</summary>
file sealed class ListLogProvider(ConcurrentQueue<string> lines) : ILoggerProvider
{
    public ILogger CreateLogger(string categoryName) => new ListLog(lines);

    public void Dispose()
    {
    }

    private sealed class ListLog(ConcurrentQueue<string> lines) : ILogger
    {
        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(
            LogLevel logLevel,
            EventId eventId,
            TState state,
            Exception? exception,
            Func<TState, Exception?, string> formatter)
        {
            lines.Enqueue(formatter(state, exception));
        }
    }
}

/// <summary>A clock the test moves by hand.</summary>
public sealed class TestClock(DateTimeOffset start) : TimeProvider
{
    public DateTimeOffset Now { get; set; } = start;

    public override DateTimeOffset GetUtcNow() => Now;
}

/// <summary>
/// The <see cref="IEmailSender"/> used by the test host. Captures every message that
/// would have gone out. Set <see cref="ThrowOnNextSend"/> to make exactly the next send
/// fail (so a test that proves "registration still succeeds when mail fails" can observe
/// both the error branch and the following happy path).
/// </summary>
public sealed class RecordingEmailSender : IEmailSender
{
    private readonly ConcurrentQueue<EmailMessage> _messages = new();

    public bool ThrowOnNextSend { get; set; }

    public IReadOnlyCollection<EmailMessage> Messages => _messages.ToArray();

    public int Count => _messages.Count;

    public void Clear() => _messages.Clear();

    public Task SendAsync(EmailMessage message, CancellationToken cancellationToken)
    {
        if (ThrowOnNextSend)
        {
            ThrowOnNextSend = false;
            throw new InvalidOperationException("Recording sender: configured to throw.");
        }
        _messages.Enqueue(message);
        return Task.CompletedTask;
    }
}

internal sealed class TestRemoteIpStartupFilter : IStartupFilter
{
    public const string HeaderName = "X-Test-RemoteIP";

    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) =>
        app =>
        {
            app.Use(async (ctx, nextMw) =>
            {
                if (ctx.Request.Headers.TryGetValue(HeaderName, out var raw)
                    && IPAddress.TryParse(raw.ToString(), out var parsed))
                {
                    ctx.Connection.RemoteIpAddress = parsed;
                }
                await nextMw();
            });

            next(app);
        };
}
