using Microsoft.AspNetCore.Mvc.Testing;

namespace PocketBrief.Api.Tests;

// xUnit builds a fresh instance per test, so each test gets its own host and throwaway SQLite file.
// That keeps lockout state and the per-IP rate limiter from leaking between tests.
public abstract class ApiTestBase : IDisposable
{
    protected const string Password = "Correct-Horse-9";

    readonly string _db = Path.Combine(Path.GetTempPath(), $"pocketbrief-test-{Guid.NewGuid():N}.db");
    protected readonly WebApplicationFactory<Program> _factory;
    protected readonly HttpClient _http; // keeps cookies between calls, like a browser

    protected ApiTestBase()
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
}
