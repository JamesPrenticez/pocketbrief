using System.Security.Claims;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using PocketBrief.Api;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<AppDbContext>((sp, o) =>
    o.UseSqlite(sp.GetRequiredService<IConfiguration>().GetConnectionString("Default")));

builder.Services.AddAuthorization();

// Identity = UserManager (users, password hashing, lockout) + SignInManager (cookies) + the stores that talk to EF.
// AddIdentityApiEndpoints is the SPA-friendly flavour: it also registers what MapIdentityApi needs below.
builder.Services
    .AddIdentityApiEndpoints<IdentityUser>(o =>
    {
        o.User.RequireUniqueEmail = true;
        o.Password.RequiredLength = 8; // default is 6
        // The built-in flags are all-or-nothing (each one is required), so "digit OR symbol" is DigitOrSymbolValidator below.
        o.Password.RequireDigit = o.Password.RequireNonAlphanumeric = o.Password.RequireUppercase = o.Password.RequireLowercase = false;
    })
    .AddPasswordValidator<DigitOrSymbolValidator>()
    .AddEntityFrameworkStores<AppDbContext>();

builder.Services.ConfigureApplicationCookie(o =>
{
    o.Cookie.Name = "pocketbrief.auth";
    o.Cookie.SameSite = SameSiteMode.Strict; // CSRF defence: the browser never sends it on cross-site requests
    o.Cookie.SecurePolicy = builder.Environment.IsDevelopment() ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;
});

// Per-IP brake on /api/auth/*. Identity's own lockout is per-account; this stops one IP spraying many accounts.
// ponytail: behind a reverse proxy add UseForwardedHeaders, or every user shares the proxy's IP and one bucket.
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddPolicy("auth", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1) }));
});

var app = builder.Build();

// Dev convenience. In production run `dotnet ef database update` as a deploy step instead.
if (app.Environment.IsDevelopment())
{
    using var scope = app.Services.CreateScope();
    scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.Migrate();
}

// Order matters: authenticate (who are you?) before authorize (are you allowed?).
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

var auth = app.MapGroup("/api/auth").RequireRateLimiting("auth");
// /register /login /refresh /confirmEmail /forgotPassword /resetPassword /manage/info /manage/2fa ...
// Log in with ?useCookies=true to get the HttpOnly cookie; without it you get bearer tokens instead.
auth.MapIdentityApi<IdentityUser>();
// MapIdentityApi has no logout, so this is ours.
auth.MapPost("/logout", async (SignInManager<IdentityUser> signIn) =>
{
    await signIn.SignOutAsync();
    return Results.NoContent();
});

// Sits outside the rate-limited group: the SPA calls it on every page load to ask "am I logged in?".
// onboarded tells the client whether to show the setup tutorial.
app.MapGet("/api/me", async (ClaimsPrincipal user, AppDbContext db) =>
{
    var uid = user.Uid();
    return new { email = user.FindFirstValue(ClaimTypes.Email), onboarded = await db.Profiles.AnyAsync(p => p.UserId == uid) };
}).RequireAuthorization();

app.MapPost("/api/setup/complete", async (ClaimsPrincipal user, AppDbContext db) =>
{
    var uid = user.Uid();
    if (!await db.Profiles.AnyAsync(p => p.UserId == uid))
    {
        db.Profiles.Add(new Profile { UserId = uid, CompletedAt = DateTimeOffset.UtcNow });
        await db.SaveChangesAsync();
    }
    return Results.NoContent();
}).RequireAuthorization();

app.MapCrud<Expense>("/api/expenses");
app.MapCrud<Cost>("/api/costs");
app.MapCrud<Goal>("/api/goals");
app.MapCrud<Budget>("/api/budgets");

app.MapGet("/api/ping", () => new { message = "pong from .NET", time = DateTime.UtcNow });

app.Run();

// Needs at least one character that isn't a letter: anything that isn't a letter is a digit or a symbol.
class DigitOrSymbolValidator : IPasswordValidator<IdentityUser>
{
    public Task<IdentityResult> ValidateAsync(UserManager<IdentityUser> manager, IdentityUser user, string? password) =>
        Task.FromResult(password!.Any(c => !char.IsLetter(c))
            ? IdentityResult.Success
            : IdentityResult.Failed(new IdentityError
            {
                Code = "PasswordRequiresDigitOrSymbol",
                Description = "Passwords must have at least one digit or symbol.",
            }));
}

public partial class Program; // lets the integration tests (WebApplicationFactory<Program>) see the entry point
