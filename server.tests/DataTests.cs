using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace PocketBrief.Api.Tests;

public sealed class DataTests : ApiTestBase
{
    // A signed-in browser: each client has its own cookie jar.
    async Task<HttpClient> SignIn(string email)
    {
        var browser = _factory.CreateClient();
        await browser.PostAsJsonAsync("/api/auth/register", new { email, password = Password });
        (await browser.PostAsJsonAsync("/api/auth/login?useCookies=true", new { email, password = Password })).EnsureSuccessStatusCode();
        return browser;
    }

    static object Expense(decimal amount = 9.5m) =>
        new { name = "Cafe", category = "Eating out", amount, at = DateTimeOffset.UtcNow };

    [Fact]
    public async Task Data_requires_login() =>
        Assert.Equal(HttpStatusCode.Unauthorized, (await _http.GetAsync("/api/expenses")).StatusCode);

    [Fact]
    public async Task Each_user_only_sees_and_touches_their_own_rows()
    {
        var sam = await SignIn("sam@example.com");
        var kim = await SignIn("kim@example.com");

        // userId in the body is ignored: the owner always comes from the cookie.
        var created = await sam.PostAsJsonAsync("/api/expenses", new { name = "Cafe", category = "Eating out", amount = 9.5, at = DateTimeOffset.UtcNow, userId = "someone-else" });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var row = await created.Content.ReadFromJsonAsync<JsonElement>();
        Assert.False(row.TryGetProperty("userId", out _));
        var url = $"/api/expenses/{row.GetProperty("id").GetInt32()}";

        Assert.Single((await sam.GetFromJsonAsync<JsonElement[]>("/api/expenses"))!);
        Assert.Empty((await kim.GetFromJsonAsync<JsonElement[]>("/api/expenses"))!);

        Assert.Equal(HttpStatusCode.NotFound, (await kim.PutAsJsonAsync(url, Expense())).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await kim.DeleteAsync(url)).StatusCode);

        var updated = await sam.PutAsJsonAsync(url, Expense(12m));
        Assert.Equal(12m, (await updated.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("amount").GetDecimal());

        Assert.Equal(HttpStatusCode.NoContent, (await sam.DeleteAsync(url)).StatusCode);
        Assert.Empty((await sam.GetFromJsonAsync<JsonElement[]>("/api/expenses"))!);
    }

    [Fact]
    public async Task Every_kind_of_row_round_trips()
    {
        var sam = await SignIn("sam@example.com");
        // Dates are plain "yyyy-MM-dd" strings, which is what <input type="date"> gives the client.
        var cost = await sam.PostAsJsonAsync("/api/costs", new { name = "Rent", category = "Housing", amount = 1850, every = "month", start = "2026-12-03", paidMonth = (string?)null });
        var goal = await sam.PostAsJsonAsync("/api/goals", new { name = "Japan", target = 4500, saved = 0, monthly = 250, due = "2027-09-01" });
        var noDue = await sam.PostAsJsonAsync("/api/goals", new { name = "Fund", target = 6000, saved = 0, monthly = 0, due = (string?)null });
        var budget = await sam.PostAsJsonAsync("/api/budgets", new { category = "Groceries", limit = 500 });

        foreach (var r in new[] { cost, goal, noDue, budget }) Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        Assert.Equal("2027-09-01", (await goal.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("due").GetString());
        Assert.Equal("2026-12-03", (await cost.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("start").GetString());
    }

    [Theory]
    [InlineData("/api/expenses", """{"name":"x","category":"Fun","amount":-5,"at":"2026-12-20T10:00:00Z"}""")]
    [InlineData("/api/expenses", """{"name":"","category":"Fun","amount":5,"at":"2026-12-20T10:00:00Z"}""")]
    [InlineData("/api/costs", """{"name":"x","category":"Fun","amount":5,"every":"daily","start":"2026-12-20"}""")]
    [InlineData("/api/goals", """{"name":"x","target":0,"saved":0,"monthly":0}""")]
    [InlineData("/api/budgets", """{"category":"Fun","limit":0}""")]
    public async Task Bad_input_is_rejected(string url, string json)
    {
        var sam = await SignIn("sam@example.com");
        var res = await sam.PostAsync(url, new StringContent(json, System.Text.Encoding.UTF8, "application/json"));
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        Assert.Contains("errors", await res.Content.ReadAsStringAsync()); // the shape client/src/api.ts reads
    }

    [Fact]
    public async Task Setup_is_remembered_per_user()
    {
        var sam = await SignIn("sam@example.com");
        var kim = await SignIn("kim@example.com");
        async Task<bool> Onboarded(HttpClient c) => (await c.GetFromJsonAsync<JsonElement>("/api/me")).GetProperty("onboarded").GetBoolean();

        Assert.False(await Onboarded(sam));
        Assert.Equal(HttpStatusCode.NoContent, (await sam.PostAsync("/api/setup/complete", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await sam.PostAsync("/api/setup/complete", null)).StatusCode); // idempotent
        Assert.True(await Onboarded(sam));
        Assert.False(await Onboarded(kim));
    }
}
