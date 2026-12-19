using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;

namespace PocketBrief.Api.Tests;

// xUnit builds a fresh instance per test, so each test gets its own host and throwaway SQLite file.
// That keeps lockout state and the per-IP rate limiter from leaking between tests.
public sealed class AuthTests : IDisposable
{
    const string Email = "sam@example.com";
    const string Password = "Correct-Horse-9";

    readonly string _db = Path.Combine(Path.GetTempPath(), $"pocketbrief-test-{Guid.NewGuid():N}.db");
    readonly WebApplicationFactory<Program> _factory;
    readonly HttpClient _http; // keeps cookies between calls, like a browser

    public AuthTests()
    {
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            b.UseSetting("ConnectionStrings:Default", $"Data Source={_db};Pooling=False"));
        _http = _factory.CreateClient();
    }

    public void Dispose()
    {
        _http.Dispose();
        _factory.Dispose();
        File.Delete(_db);
    }

    Task<HttpResponseMessage> Post(string path, string password = Password) =>
        _http.PostAsJsonAsync($"/api/auth/{path}", new { email = Email, password });

    [Fact]
    public async Task Me_requires_login() =>
        Assert.Equal(HttpStatusCode.Unauthorized, (await _http.GetAsync("/api/me")).StatusCode);

    [Fact]
    public async Task Register_login_me_logout()
    {
        Assert.Equal(HttpStatusCode.OK, (await Post("register")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await Post("login?useCookies=true")).StatusCode);

        var me = await _http.GetFromJsonAsync<Me>("/api/me");
        Assert.Equal(Email, me!.Email);

        Assert.Equal(HttpStatusCode.NoContent, (await _http.PostAsync("/api/auth/logout", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await _http.GetAsync("/api/me")).StatusCode);
    }

    [Fact]
    public async Task Weak_password_is_rejected() =>
        Assert.Equal(HttpStatusCode.BadRequest, (await Post("register", "short")).StatusCode);

    [Theory]
    [InlineData("onlyletterswithnodigit", HttpStatusCode.BadRequest)]
    [InlineData("lettersandadigit1", HttpStatusCode.OK)]
    [InlineData("letters-and-a-symbol", HttpStatusCode.OK)]
    [InlineData("abcdef1", HttpStatusCode.BadRequest)] // 7 chars
    [InlineData("abcdefg1", HttpStatusCode.OK)] // 8 chars
    public async Task Password_needs_a_digit_or_symbol(string password, HttpStatusCode expected) =>
        Assert.Equal(expected, (await Post("register", password)).StatusCode);

    [Fact]
    public async Task Five_bad_logins_lock_the_account()
    {
        await Post("register");
        for (var i = 0; i < 5; i++) await Post("login?useCookies=true", "Wrong-Password-1A!");

        // The correct password now fails too: the account is locked, not just the guesses.
        // The client reads "LockedOut" from the ProblemDetails body to show its message (client/src/auth.ts).
        var locked = await Post("login?useCookies=true");
        Assert.Equal(HttpStatusCode.Unauthorized, locked.StatusCode);
        Assert.Contains("LockedOut", await locked.Content.ReadAsStringAsync());
    }

    // "Remember me" on = persistent cookie (has an expiry). Off = session cookie (browser drops it on close).
    [Theory]
    [InlineData("useCookies=true", true)]
    [InlineData("useSessionCookies=true", false)]
    public async Task Remember_me_controls_cookie_lifetime(string query, bool persistent)
    {
        await Post("register");
        var login = await Post($"login?{query}");

        var cookie = Assert.Single(login.Headers.GetValues("Set-Cookie"));
        Assert.Equal(persistent, cookie.Contains("expires=", StringComparison.OrdinalIgnoreCase));
    }

    record Me(string Email);
}
