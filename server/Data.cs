using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;

namespace PocketBrief.Api;

// Every row belongs to one user. [JsonIgnore] keeps UserId out of requests and responses: Crud stamps it from the cookie,
// so a client can't write into (or read from) someone else's data by sending a different id.
public interface IOwned
{
    int Id { get; set; }
    string UserId { get; set; }
}

public class Expense : IOwned
{
    public int Id { get; set; }
    [JsonIgnore] public string UserId { get; set; } = "";
    [Required, StringLength(80)] public string Name { get; set; } = "";
    [Required, StringLength(40)] public string Category { get; set; } = "";
    [Range(0.01, 1e9)] public decimal Amount { get; set; }
    public DateTimeOffset At { get; set; } // an instant, so the client can bucket it by its own local day/hour
}

// A bill or subscription that repeats.
public class Cost : IOwned
{
    public int Id { get; set; }
    [JsonIgnore] public string UserId { get; set; } = "";
    [Required, StringLength(80)] public string Name { get; set; } = "";
    [Required, StringLength(40)] public string Category { get; set; } = "";
    [Range(0.01, 1e9)] public decimal Amount { get; set; }
    [AllowedValues("week", "month", "year")] public string Every { get; set; } = "month";
    public DateOnly Start { get; set; } // first due date; the client works out the next one from it
    [StringLength(7)] public string? PaidMonth { get; set; } // "2026-12" once paid, so it un-pays itself next month
}

public class Goal : IOwned
{
    public int Id { get; set; }
    [JsonIgnore] public string UserId { get; set; } = "";
    [Required, StringLength(80)] public string Name { get; set; } = "";
    [Range(0.01, 1e9)] public decimal Target { get; set; }
    [Range(0, 1e9)] public decimal Saved { get; set; }
    [Range(0, 1e9)] public decimal Monthly { get; set; }
    public DateOnly? Due { get; set; }
}

// A monthly spending limit for one category.
public class Budget : IOwned
{
    public int Id { get; set; }
    [JsonIgnore] public string UserId { get; set; } = "";
    [Required, StringLength(40)] public string Category { get; set; } = "";
    [Range(0.01, 1e9)] public decimal Limit { get; set; }
}

// A row means "this user has finished (or skipped) the setup tutorial".
public class Profile
{
    [Key] public string UserId { get; set; } = "";
    public DateTimeOffset CompletedAt { get; set; }
}

public static class Crud
{
    public static string Uid(this ClaimsPrincipal user) => user.FindFirstValue(ClaimTypes.NameIdentifier)!;

    // GET list, POST create, PUT replace, DELETE: all scoped to the signed-in user. Someone else's id is just a 404.
    public static void MapCrud<T>(this IEndpointRouteBuilder app, string path) where T : class, IOwned
    {
        var g = app.MapGroup(path).RequireAuthorization();

        g.MapGet("/", async (ClaimsPrincipal user, AppDbContext db) =>
        {
            var uid = user.Uid();
            return await db.Set<T>().Where(x => x.UserId == uid).OrderBy(x => x.Id).ToListAsync();
        });

        g.MapPost("/", async (T item, ClaimsPrincipal user, AppDbContext db) =>
        {
            if (Invalid(item) is { } bad) return bad;
            item.Id = 0;
            item.UserId = user.Uid();
            db.Add(item);
            await db.SaveChangesAsync();
            return Results.Created($"{path}/{item.Id}", item);
        });

        g.MapPut("/{id:int}", async (int id, T item, ClaimsPrincipal user, AppDbContext db) =>
        {
            if (Invalid(item) is { } bad) return bad;
            var uid = user.Uid();
            var current = await db.Set<T>().FirstOrDefaultAsync(x => x.Id == id && x.UserId == uid);
            if (current is null) return Results.NotFound();
            item.Id = id;
            item.UserId = uid;
            db.Entry(current).CurrentValues.SetValues(item);
            await db.SaveChangesAsync();
            return Results.Ok(current);
        });

        g.MapDelete("/{id:int}", async (int id, ClaimsPrincipal user, AppDbContext db) =>
        {
            var uid = user.Uid();
            var gone = await db.Set<T>().Where(x => x.Id == id && x.UserId == uid).ExecuteDeleteAsync();
            return gone == 0 ? Results.NotFound() : Results.NoContent();
        });
    }

    // Minimal APIs don't run DataAnnotations by themselves, so check them here. Same { errors: { Field: [...] } } shape
    // that Identity's register endpoint returns, which is what the client already knows how to show.
    static IResult? Invalid(object item)
    {
        var problems = new List<ValidationResult>();
        if (Validator.TryValidateObject(item, new ValidationContext(item), problems, validateAllProperties: true)) return null;
        return Results.ValidationProblem(problems
            .GroupBy(p => p.MemberNames.FirstOrDefault() ?? "")
            .ToDictionary(p => p.Key, p => p.Select(v => v.ErrorMessage ?? "Invalid.").ToArray()));
    }
}
