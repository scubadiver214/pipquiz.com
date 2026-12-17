using System.Net;
using System.Security.Claims;
using System.Text.Json;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Npgsql;
using PipQuiz.Api.Children;
using PipQuiz.Api.Email;

namespace PipQuiz.Api.Auth;

/// <summary>
/// Parent auth for PipQuiz. Three static extensions are exposed to <c>Program.cs</c>:
/// <see cref="AddPipQuizAuth"/> for services, <see cref="UsePipQuizAuth"/> for middleware,
/// and <see cref="MapAuthEndpoints"/> for routes. See <c>ai/specs/plan.md</c> section 5 for
/// the HTTP contract and the 2026-11-28 entry in <c>ai/specs/decisions.md</c> for the
/// choices this file follows.
/// </summary>
public static class AuthEndpoints
{
    internal const string AuthRateLimitPolicy = "pq-auth-ip-10pm";

    // One hash we verify against when the email is unknown, so that path takes about the
    // same time as a real verify. Hashed once, on first use.
    private static readonly Lazy<string> DummyPasswordHash = new(() =>
        new PasswordHasher<Household>().HashPassword(new Household(), "pq-dummy-9x!placeholder"));

    public static TBuilder AddPipQuizAuth<TBuilder>(this TBuilder builder)
        where TBuilder : IHostApplicationBuilder
    {
        if (builder.Environment.IsProduction()) KeyRepository.Configure(builder);

        builder.Services.AddSingleton<HouseholdStore>();
        builder.Services.AddSingleton<EmailVerificationStore>();
        builder.Services.AddSingleton<PasswordRecoveryStore>();
        builder.Services.AddSingleton<IPasswordHasher<Household>, PasswordHasher<Household>>();

        // Mail settings, sender selection, and (outside Development) start-up validation
        // live here so AddPipQuizAuth stays the one call Program.cs makes for auth + email.
        builder.AddPipQuizEmail();

        // One hop. The Next server replaces X-Forwarded-For with the client address before
        // it calls us. Trust that header from loopback and from a private-network peer
        // (the web container on Railway). A public peer keeps its own address, so a caller
        // on the internet cannot pick a bucket by sending the header.
        // shortcut: any private-network peer may set the client IP, a second service on Railway's private network can pick a bucket
        builder.Services.Configure<ForwardedHeadersOptions>(options =>
        {
            options.ForwardedHeaders = ForwardedHeaders.XForwardedFor;
            options.ForwardLimit = 1;

            options.KnownProxies.Clear();
            options.KnownProxies.Add(IPAddress.Loopback);
            options.KnownProxies.Add(IPAddress.IPv6Loopback);

            options.KnownIPNetworks.Clear();
            // Qualify the type: there is also a Microsoft.AspNetCore.HttpOverrides.IPNetwork
            // kept for compatibility. KnownIPNetworks is System.Net.IPNetwork.
            foreach (var (address, prefix) in new (string, int)[]
            {
                ("127.0.0.0", 8), ("10.0.0.0", 8), ("172.16.0.0", 12), ("192.168.0.0", 16), ("fc00::", 7),
            })
            {
                options.KnownIPNetworks.Add(new System.Net.IPNetwork(IPAddress.Parse(address), prefix));
            }
            options.KnownIPNetworks.Add(new System.Net.IPNetwork(IPAddress.IPv6Loopback, 128));
        });

        // Shared fixed-window bucket per caller IP for every endpoint that checks or sets a
        // password: register, login, delete, password change. Logout is not limited so a parent
        // can always sign out. Slice 05 will add its own policy with a second AddRateLimiter(...),
        // which is why this is a named policy and not the global limiter.
        builder.Services.AddRateLimiter(options =>
        {
            // The status and the rejection body below apply to every policy in the app,
            // including the ones later slices add, so the wording names no endpoint.
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.OnRejected = async (ctx, ct) =>
            {
                var retryAfterSeconds = 60;
                if (ctx.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
                {
                    retryAfterSeconds = Math.Max(1, (int)Math.Ceiling(retryAfter.TotalSeconds));
                }
                ctx.HttpContext.Response.Headers.RetryAfter =
                    retryAfterSeconds.ToString(System.Globalization.CultureInfo.InvariantCulture);
                await WriteProblem(
                    ctx.HttpContext,
                    StatusCodes.Status429TooManyRequests,
                    "Too many requests",
                    "Too many tries in a short time. Wait a minute and try again.",
                    ct);
            };

            // A shared device can switch roles independently of signups and email traffic.
            options.AddPolicy("parent-switch", ctx => RateLimitPartition.GetFixedWindowLimiter(
                ctx.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "anonymous", _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = 10,
                    Window = TimeSpan.FromMinutes(1),
                    QueueLimit = 0,
                }));

            options.AddPolicy(AuthRateLimitPolicy, httpContext =>
            {
                // No remote IP (test server with nothing set) still partitions into a single
                // "none" bucket so the limit is enforced rather than silently skipped.
                var key = NormalizeIp(httpContext.Connection.RemoteIpAddress)?.ToString() ?? "none";
                return RateLimitPartition.GetFixedWindowLimiter(key, _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = 10,
                    Window = TimeSpan.FromMinutes(1),
                    QueueLimit = 0,
                    AutoReplenishment = true,
                });
            });
        });

        builder.Services
            .AddAuthentication(SessionCookie.Scheme)
            .AddCookie(SessionCookie.Scheme, options =>
            {
                options.Cookie.Name = SessionCookie.Name;
                options.Cookie.HttpOnly = true;
                options.Cookie.SameSite = SameSiteMode.Lax;
                options.Cookie.Path = "/";
                options.Cookie.SecurePolicy = builder.Environment.IsProduction()
                    ? CookieSecurePolicy.Always
                    : CookieSecurePolicy.None;
                options.Cookie.IsEssential = true;

                options.ExpireTimeSpan = SessionCookie.Lifetime;
                options.SlidingExpiration = true;

                options.Events = new CookieAuthenticationEvents
                {
                    // 401 and 403 are problem details, never a redirect to a login page.
                    OnRedirectToLogin = ctx => WriteProblem(
                        ctx.HttpContext,
                        StatusCodes.Status401Unauthorized,
                        "Unauthorized",
                        "Sign in to continue.",
                        ctx.HttpContext.RequestAborted),
                    OnRedirectToAccessDenied = ctx => WriteProblem(
                        ctx.HttpContext,
                        StatusCodes.Status403Forbidden,
                        "Forbidden",
                        "You do not have access to this.",
                        ctx.HttpContext.RequestAborted),

                    // Re-check the cookie against the row on every authenticated request. A
                    // deleted account or a changed password makes the stamp no longer match.
                    OnValidatePrincipal = async ctx =>
                    {
                        var idClaim = ctx.Principal?.FindFirstValue(ClaimTypes.NameIdentifier);
                        var stampClaim = ctx.Principal?.FindFirstValue(SessionCookie.StampClaim);
                        if (!Guid.TryParse(idClaim, out var householdId) || string.IsNullOrEmpty(stampClaim))
                        {
                            ctx.RejectPrincipal();
                            await ctx.HttpContext.SignOutAsync(SessionCookie.Scheme);
                            return;
                        }

                        var store = ctx.HttpContext.RequestServices.GetRequiredService<HouseholdStore>();
                        var household = await store.GetById(householdId, ctx.HttpContext.RequestAborted);
                        if (household is null)
                        {
                            ctx.RejectPrincipal();
                            await ctx.HttpContext.SignOutAsync(SessionCookie.Scheme);
                            return;
                        }

                        var currentStamp = SessionCookie.ComputeStamp(household.PasswordHash);
                        if (!string.Equals(stampClaim, currentStamp, StringComparison.Ordinal))
                        {
                            ctx.RejectPrincipal();
                            await ctx.HttpContext.SignOutAsync(SessionCookie.Scheme);
                            return;
                        }

                        // Stash the row the cookie check already loaded so RequireVerifiedEmail,
                        // GET /api/auth/me, and later routes that need the whole row read it
                        // without a second database round-trip.
                        ctx.HttpContext.Items[SessionCookie.HouseholdItemsKey] = household;

                        // Upgrade an existing player selection on first use. A new ticket
                        // carries the mode even if the separate profile cookie disappears.
                        var user = ctx.Principal!;
                        if (!user.HasClaim(c => c.Type == SessionCookie.ChildClaim) &&
                            ctx.Request.Cookies.TryGetValue(SessionCookie.ChildCookieName, out var legacy))
                        {
                            var source = ctx.HttpContext.RequestServices.GetRequiredService<NpgsqlDataSource>();
                            if (Guid.TryParse(legacy, out var legacyId) &&
                                await ChildStore.GetForHousehold(source, household.Id, legacyId, ctx.HttpContext.RequestAborted) is not null)
                            {
                                ((ClaimsIdentity)user.Identity!).AddClaim(new Claim(SessionCookie.ChildClaim, legacyId.ToString()));
                                ctx.ShouldRenew = true;
                            }
                            else
                            {
                                ActiveChild.ClearChildCookie(ctx.HttpContext);
                            }
                        }
                    },
                };
            });

        builder.Services.AddAuthorization();
        return builder;
    }

    public static WebApplication UsePipQuizAuth(this WebApplication app)
    {
        // The parent switch is limited per authenticated household. The other auth
        // routes still use the caller address after trusted forwarded headers.
        app.UseForwardedHeaders();
        app.UseAuthentication();
        app.UseRateLimiter();
        app.UseAuthorization();
        return app;
    }

    public static WebApplication MapAuthEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api");

        group.MapPost("/auth/register", Register).RequireRateLimiting(AuthRateLimitPolicy);
        group.MapPost("/auth/login", Login).RequireRateLimiting(AuthRateLimitPolicy);
        // Logout's single HttpContext parameter is ambiguous between the Delegate and
        // RequestDelegate overloads of MapPost; the cast picks the Delegate overload so
        // the returned IResult is written to the response.
        group.MapPost("/auth/logout", (Delegate)Logout);
        group.MapGet("/auth/me", Me).RequireAuthorization();
        group.MapPost("/auth/parent", SwitchToParent)
            .RequireAuthorization().RequireRateLimiting("parent-switch");

        // Verify is public: a parent may open the link in a browser that has no session
        // (phone, other device). The route sets no cookie and signs no one in. It draws
        // on the same shared auth bucket so a flood of token guesses hits the 10/min limit.
        group.MapPost("/auth/verify", VerifyEmail).RequireRateLimiting(AuthRateLimitPolicy);
        group.MapPost("/auth/verify/resend", ResendVerification)
            .RequireParent()
            .RequireRateLimiting(AuthRateLimitPolicy);

        group.MapDelete("/account", DeleteAccount)
            .RequireParent()
            .RequireRateLimiting(AuthRateLimitPolicy);
        group.MapPost("/account/password", ChangePassword)
            .RequireParent()
            .RequireRateLimiting(AuthRateLimitPolicy);

        // Public. The same answer whether or not the address has an account. The
        // three-address pause is enforced inside the handler, on top of this bucket.
        group.MapPost("/auth/recover", RequestPasswordReset).RequireRateLimiting(AuthRateLimitPolicy);
        group.MapPost("/auth/recover/reset", ResetPassword).RequireRateLimiting(AuthRateLimitPolicy);

        return app;
    }

    // -------- handlers --------

    private static async Task<IResult> Register(
        HttpContext http,
        RegisterRequest? req,
        HouseholdStore store,
        EmailVerificationStore verifications,
        IEmailSender emailSender,
        IOptions<EmailOptions> emailOptions,
        ILoggerFactory loggers,
        IPasswordHasher<Household> hasher,
        TimeProvider time,
        CancellationToken ct)
    {
        if (req is null)
        {
            return Problem(StatusCodes.Status400BadRequest, "Invalid request", "Send a JSON body.");
        }

        if (req.ParentConfirmed != true)
        {
            return Problem(
                StatusCodes.Status400BadRequest,
                "Confirm you are the parent",
                "Check the box that says you are the parent or guardian.");
        }

        if (!AuthValidation.TryNormalizeEmail(req.Email, out var email, out var emailError))
        {
            return Problem(StatusCodes.Status400BadRequest, "Invalid email", emailError);
        }

        if (!AuthValidation.TryNormalizeDisplayName(req.DisplayName, out var displayName, out var nameError))
        {
            return Problem(StatusCodes.Status400BadRequest, "Invalid name", nameError);
        }

        if (!AuthValidation.IsPasswordShape(req.Password, out var passwordError))
        {
            return Problem(StatusCodes.Status400BadRequest, "Invalid password", passwordError);
        }

        var now = time.GetUtcNow().UtcDateTime;
        var household = new Household
        {
            Id = Guid.NewGuid(),
            Email = email,
            DisplayName = displayName,
            Plan = "free",
            ShowFamilyStars = true,
            ConsentAt = now,
            CreatedAt = now,
        };
        household.PasswordHash = hasher.HashPassword(household, req.Password!);

        var inserted = await store.TryInsert(household, ct);
        if (!inserted)
        {
            return Problem(
                StatusCodes.Status409Conflict,
                "Email already in use",
                "That email is already registered. Try logging in instead.");
        }

        await SessionCookie.SignInBrowser(http, household);

        // Make the first link and send it. Neither step may fail the registration: the
        // account exists and the parent is signed in, so if the mail or the token write
        // fails they land on /account and use "Send it again".
        var logger = loggers.CreateLogger("PipQuiz.Auth.Register");
        try
        {
            await IssueAndSendVerification(
                household, verifications, emailSender, emailOptions.Value, logger, now, ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "No verification link was made for household {HouseholdId}.", household.Id);
        }

        // The contract is 201 and the cookie. Location names the route that reads the account.
        return Results.Created("/api/auth/me", value: null);
    }

    private static async Task<IResult> Login(
        HttpContext http,
        LoginRequest? req,
        HouseholdStore store,
        IPasswordHasher<Household> hasher,
        CancellationToken ct)
    {
        var invalid = Problem(
            StatusCodes.Status401Unauthorized,
            "Wrong email or password",
            "The email or password did not match.");

        if (req is null)
        {
            // Burn a hash check so the shapes match even on malformed JSON.
            _ = hasher.VerifyHashedPassword(new Household(), DummyPasswordHash.Value, string.Empty);
            return invalid;
        }

        var password = req.Password ?? string.Empty;
        if (!AuthValidation.TryNormalizeEmail(req.Email, out var email, out _) || string.IsNullOrEmpty(password))
        {
            _ = hasher.VerifyHashedPassword(new Household(), DummyPasswordHash.Value, password);
            return invalid;
        }

        var household = await store.GetByEmail(email, ct);
        if (household is null)
        {
            _ = hasher.VerifyHashedPassword(new Household(), DummyPasswordHash.Value, password);
            return invalid;
        }

        var result = hasher.VerifyHashedPassword(household, household.PasswordHash, password);
        if (result == PasswordVerificationResult.Failed)
        {
            return invalid;
        }

        // Rehash on login if the stored format is old (iteration count bumped, etc.).
        if (result == PasswordVerificationResult.SuccessRehashNeeded)
        {
            household.PasswordHash = hasher.HashPassword(household, password);
            await store.UpdatePasswordHash(household.Id, household.PasswordHash, ct);
        }

        await SessionCookie.SignInBrowser(http, household);
        return Results.NoContent();
    }

    private static async Task<IResult> SwitchToParent(
        HttpContext http, ParentRequest? req, IPasswordHasher<Household> hasher)
    {
        var household = http.AuthenticatedHousehold()!;
        if (!http.IsChild()) return Results.NoContent();
        if (req?.Password is not { Length: > 0 and <= 1024 } password ||
            hasher.VerifyHashedPassword(household, household.PasswordHash, password) == PasswordVerificationResult.Failed)
        {
            return Problem(403, "Wrong password", "Check your parent password and try again.");
        }

        await SessionCookie.SignInBrowser(http, household);
        return Results.NoContent();
    }

    private static async Task<IResult> Logout(HttpContext http)
    {
        // Clear pq_session via the auth scheme (uses the cookie's own options).
        await http.SignOutAsync(SessionCookie.Scheme);

        ActiveChild.ClearChildCookie(http);

        return Results.NoContent();
    }

    private static IResult Me(HttpContext http, IConfiguration config)
    {
        // OnValidatePrincipal loaded the row and attached it to HttpContext.Items. No
        // second database query here. If it is not present the request is not authorized
        // and this handler should not have been reached.
        var household = http.AuthenticatedHousehold();
        if (household is null)
        {
            return Problem(StatusCodes.Status401Unauthorized, "Unauthorized", "Sign in to continue.");
        }

        // The body holds the parent's email. No browser or proxy should keep a copy.
        http.Response.Headers.CacheControl = "no-store";
        if (http.IsChild())
        {
            return Results.Ok(new { household.Id, childMode = true, emailVerified = household.EmailVerifiedAt is not null });
        }
        return Results.Ok(new MeResponse(
            household.Id,
            household.Email,
            household.DisplayName,
            household.Plan,
            household.EmailVerifiedAt is not null,
            PipQuiz.Api.HintFeedback.FeedbackEndpoints.CanReview(http, config)));
    }

    private static async Task<IResult> DeleteAccount(
        HttpContext http,
        // DELETE does not infer a body in Minimal API; the attribute is required.
        [FromBody] DeleteAccountRequest? req,
        HouseholdStore store,
        IPasswordHasher<Household> hasher,
        CancellationToken ct)
    {
        var household = http.AuthenticatedHousehold()!;
        // Existing clients send the password. The parent UI now uses a deliberate
        // typed confirmation instead of prompting for the credential again.
        if (req?.Password is { } password)
        {
            if (hasher.VerifyHashedPassword(household, household.PasswordHash, password) == PasswordVerificationResult.Failed)
                return Problem(401, "Wrong password", "The password did not match.");
        }
        else if (req?.Confirmation != "DELETE")
        {
            return Problem(400, "Confirmation needed", "Type DELETE to confirm.");
        }

        await store.Delete(household.Id, ct);
        return await Logout(http);
    }

    private static async Task<IResult> ChangePassword(
        HttpContext http,
        ChangePasswordRequest? req,
        HouseholdStore store,
        IPasswordHasher<Household> hasher,
        CancellationToken ct)
    {
        if (req is null)
        {
            return Problem(StatusCodes.Status400BadRequest, "Invalid request", "Send a JSON body.");
        }

        if (!AuthValidation.IsPasswordShape(req.NewPassword, out var error))
        {
            return Problem(StatusCodes.Status400BadRequest, "Invalid new password", error);
        }

        var household = http.AuthenticatedHousehold()!;
        // Honor an explicit current password sent by an older client.
        if (req.CurrentPassword is not null &&
            hasher.VerifyHashedPassword(household, household.PasswordHash, req.CurrentPassword) == PasswordVerificationResult.Failed)
        {
            return Problem(
                StatusCodes.Status401Unauthorized,
                "Wrong current password",
                "The current password did not match.");
        }

        household.PasswordHash = hasher.HashPassword(household, req.NewPassword!);
        await store.UpdatePasswordHash(household.Id, household.PasswordHash, ct);

        // Sign this browser in again so its cookie matches the new stamp; other browsers'
        // cookies carry the old stamp and get 401 on their next call.
        await SessionCookie.SignInBrowser(http, household);
        return Results.NoContent();
    }

    private static async Task<IResult> RequestPasswordReset(
        HttpContext http,
        RecoverPasswordRequest? req,
        HouseholdStore store,
        PasswordRecoveryStore recovery,
        IEmailSender emailSender,
        IOptions<EmailOptions> emailOptions,
        ILoggerFactory loggers,
        TimeProvider time,
        CancellationToken ct)
    {
        if (!AuthValidation.TryNormalizeEmail(req?.Email, out var email, out var emailError))
        {
            return Problem(StatusCodes.Status400BadRequest, "Check the email", emailError);
        }

        var now = time.GetUtcNow().UtcDateTime;
        var caller = CallerKey(http);
        var pausedUntil = await recovery.NoteSubmission(caller, email, now, ct);
        if (pausedUntil is DateTime until)
        {
            var seconds = Math.Max(1, (int)Math.Ceiling((until - now).TotalSeconds));
            http.Response.Headers.RetryAfter =
                seconds.ToString(System.Globalization.CultureInfo.InvariantCulture);
            var minutes = Math.Max(1, (int)Math.Ceiling(seconds / 60d));
            var unit = minutes == 1 ? "minute" : "minutes";
            return Problem(
                StatusCodes.Status429TooManyRequests,
                "Recovery paused",
                $"Password recovery is paused. Try again in {minutes} {unit}.");
        }

        var household = await store.GetByEmail(email, ct);
        if (household is null || !await recovery.ShouldSend(household.Id, now, ct))
        {
            return Results.NoContent();
        }

        var token = VerificationToken.NewToken();
        var tokenHash = VerificationToken.HashToken(token);
        var expiresAt = now + PasswordRecoveryStore.TokenLifetime;
        await recovery.InsertToken(household.Id, tokenHash, now, expiresAt, ct);

        var url = $"{emailOptions.Value.PublicBaseUrl.TrimEnd('/')}/reset-password?token={Uri.EscapeDataString(token)}";
        try
        {
            await emailSender.SendAsync(
                PasswordResetMessage.Build(household.Email, household.DisplayName, url),
                ct);
        }
        catch (Exception ex)
        {
            loggers.CreateLogger("PipQuiz.Auth.Recover").LogWarning(
                ex, "Password reset mail failed for household {HouseholdId}.", household.Id);
            await recovery.DeleteByHash(tokenHash, CancellationToken.None);
            return Problem(
                StatusCodes.Status503ServiceUnavailable,
                "Mail not sent",
                "We could not send the email. Try again in a minute.");
        }

        return Results.NoContent();
    }

    private static async Task<IResult> ResetPassword(
        HttpContext http,
        ResetPasswordRequest? req,
        HouseholdStore store,
        PasswordRecoveryStore recovery,
        IPasswordHasher<Household> hasher,
        TimeProvider time,
        CancellationToken ct)
    {
        var invalid = Problem(
            StatusCodes.Status400BadRequest,
            "Link no longer works",
            "This reset link no longer works. Request a new one.");

        if (req is null || string.IsNullOrWhiteSpace(req.Token) || req.Token.Length > VerificationToken.MaxLength)
        {
            return invalid;
        }

        if (!AuthValidation.IsPasswordShape(req.NewPassword, out var passwordError))
        {
            return Problem(StatusCodes.Status400BadRequest, "Invalid new password", passwordError);
        }

        var now = time.GetUtcNow().UtcDateTime;
        var householdId = await recovery.Consume(
            VerificationToken.HashToken(req.Token),
            hasher.HashPassword(new Household(), req.NewPassword!),
            now,
            ct);
        if (householdId is null)
        {
            return invalid;
        }

        var household = await store.GetById(householdId.Value, ct);
        if (household is null)
        {
            return invalid;
        }

        await SessionCookie.SignInBrowser(http, household);
        return Results.NoContent();
    }

    private static string CallerKey(HttpContext http)
    {
        var ip = NormalizeIp(http.Connection.RemoteIpAddress);
        return ip?.ToString() ?? "none";
    }

    private static async Task<IResult> VerifyEmail(
        VerifyEmailRequest? req,
        EmailVerificationStore verifications,
        TimeProvider time,
        CancellationToken ct)
    {
        // One sentence the parent can act on. The same sentence covers an unknown token,
        // one already used, and one that expired: we never say which so a caller cannot
        // tell a stale URL from a guessed one.
        var invalid = Problem(
            StatusCodes.Status400BadRequest,
            "Link no longer works",
            "This confirmation link no longer works. Log in and send yourself a new one.");

        // A real token is 43 characters. Anything far longer is not one, and is not hashed.
        if (req is null || string.IsNullOrWhiteSpace(req.Token) || req.Token.Length > VerificationToken.MaxLength)
        {
            return invalid;
        }

        var tokenHash = VerificationToken.HashToken(req.Token);
        var now = time.GetUtcNow().UtcDateTime;

        var ok = await verifications.ConsumeToken(tokenHash, now, ct);
        if (!ok)
        {
            return invalid;
        }

        return Results.NoContent();
    }

    private static async Task<IResult> ResendVerification(
        HttpContext http,
        HouseholdStore store,
        EmailVerificationStore verifications,
        IEmailSender emailSender,
        IOptions<EmailOptions> emailOptions,
        ILoggerFactory loggers,
        TimeProvider time,
        CancellationToken ct)
    {
        var household = http.AuthenticatedHousehold();
        if (household is null)
        {
            // OnValidatePrincipal already rejects a deleted or stale cookie.
            return Problem(StatusCodes.Status401Unauthorized, "Unauthorized", "Sign in to continue.");
        }

        // Already confirmed: 204 and no message. The test "resend when verified is 204
        // with no message" checks both halves, so an accidental send would surface.
        if (household.EmailVerifiedAt is not null)
        {
            return Results.NoContent();
        }

        var now = time.GetUtcNow().UtcDateTime;

        // Clean the household's expired tokens first so the count-of-live check is
        // meaningful and the table does not grow unboundedly for a parent who never
        // confirms.
        await verifications.DeleteExpired(household.Id, now, ct);

        var stats = await verifications.GetLiveStats(household.Id, now, ct);

        if (stats.NewestCreatedAt is DateTime newest)
        {
            var elapsed = now - newest;
            if (elapsed < TimeSpan.FromSeconds(60))
            {
                var retryAfter = Math.Max(1, (int)Math.Ceiling(60 - elapsed.TotalSeconds));
                http.Response.Headers.RetryAfter =
                    retryAfter.ToString(System.Globalization.CultureInfo.InvariantCulture);
                return Problem(
                    StatusCodes.Status429TooManyRequests,
                    "Too soon",
                    $"Wait {retryAfter} seconds before asking for another email.");
            }
        }

        if (stats.LiveCount >= 5)
        {
            return Problem(
                StatusCodes.Status429TooManyRequests,
                "Too many links",
                "You have five confirmation links waiting. Open one of them or wait for them to expire.");
        }

        var sent = await IssueAndSendVerification(
            household,
            verifications,
            emailSender,
            emailOptions.Value,
            loggers.CreateLogger("PipQuiz.Auth.Resend"),
            now,
            ct);

        // The parent asked for a mail and is waiting for it. Saying 204 when nothing went
        // out would leave them watching an empty inbox.
        return sent
            ? Results.NoContent()
            : Problem(
                StatusCodes.Status503ServiceUnavailable,
                "Mail not sent",
                "We could not send the email. Try again in a minute.");
    }

    /// <summary>
    /// Endpoint filter for routes that need a verified parent. Attach after
    /// <c>RequireAuthorization()</c>. Unverified: 403 with a plain sentence. No route
    /// uses it in this slice; slice 04 attaches it to <c>POST /api/children</c>.
    /// </summary>
    public static TBuilder RequireVerifiedEmail<TBuilder>(this TBuilder builder)
        where TBuilder : IEndpointConventionBuilder
    {
        builder.AddEndpointFilter(async (context, next) =>
        {
            var household = context.HttpContext.AuthenticatedHousehold();
            if (household is null || household.EmailVerifiedAt is null)
            {
                return Problem(
                    StatusCodes.Status403Forbidden,
                    "Confirm your email",
                    "Confirm your email first.");
            }
            return await next(context);
        });
        return builder;
    }

    // -------- helpers --------

    /// <summary>
    /// Stores a new token and sends the message. Returns whether the message went out.
    /// A send failure is logged without the token or the link, and the token is removed:
    /// nobody received that link, and leaving it would count against the one-a-minute and
    /// five-live limits for a mail that never arrived.
    /// </summary>
    private static async Task<bool> IssueAndSendVerification(
        Household household,
        EmailVerificationStore verifications,
        IEmailSender emailSender,
        EmailOptions emailOptions,
        ILogger logger,
        DateTime now,
        CancellationToken ct)
    {
        var token = VerificationToken.NewToken();
        var tokenHash = VerificationToken.HashToken(token);
        var expiresAt = now + VerificationToken.Lifetime;

        await verifications.Insert(household.Id, tokenHash, now, expiresAt, ct);

        var url = BuildConfirmUrl(emailOptions.PublicBaseUrl, token);
        var message = VerificationMessage.Build(household.Email, household.DisplayName, url);

        try
        {
            await emailSender.SendAsync(message, ct);
            return true;
        }
        catch (Exception ex)
        {
            // No token and no link in the log: both are secrets.
            logger.LogWarning(ex, "Verification mail failed for household {HouseholdId}.", household.Id);

            // The request may be the thing that was cancelled, so this does not use its token.
            await verifications.DeleteByHash(tokenHash, CancellationToken.None);
            return false;
        }
    }

    internal static string BuildConfirmUrl(string publicBaseUrl, string token)
    {
        // Trim trailing slashes so "http://localhost:3000/" and "http://localhost:3000"
        // both give one slash before /verify.
        var trimmed = publicBaseUrl.TrimEnd('/');
        return $"{trimmed}/verify?token={Uri.EscapeDataString(token)}";
    }

    private static IPAddress? NormalizeIp(IPAddress? ip)
    {
        if (ip is null)
        {
            return null;
        }
        return ip.IsIPv4MappedToIPv6 ? ip.MapToIPv4() : ip;
    }

    private static IResult Problem(int status, string title, string detail) =>
        Results.Problem(detail: detail, statusCode: status, title: title);

    private static async Task WriteProblem(
        HttpContext ctx,
        int status,
        string title,
        string detail,
        CancellationToken ct)
    {
        if (ctx.Response.HasStarted)
        {
            return;
        }

        ctx.Response.StatusCode = status;
        ctx.Response.ContentType = "application/problem+json";
        var body = JsonSerializer.Serialize(new { title, status, detail });
        await ctx.Response.WriteAsync(body, ct);
    }
}
