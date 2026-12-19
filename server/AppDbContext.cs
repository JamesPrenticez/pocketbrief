using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace PocketBrief.Api;

// The base class brings Identity's tables (AspNetUsers, AspNetRoles, ...). The rest are ours, see Data.cs.
public class AppDbContext(DbContextOptions<AppDbContext> options) : IdentityDbContext<IdentityUser>(options)
{
    public DbSet<Expense> Expenses => Set<Expense>();
    public DbSet<Cost> Costs => Set<Cost>();
    public DbSet<Goal> Goals => Set<Goal>();
    public DbSet<Budget> Budgets => Set<Budget>();
    public DbSet<Profile> Profiles => Set<Profile>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        base.OnModelCreating(b); // Identity's own mappings
        // Every list query filters by UserId, so index it.
        foreach (var t in new[] { typeof(Expense), typeof(Cost), typeof(Goal), typeof(Budget) })
            b.Entity(t).HasIndex(nameof(IOwned.UserId));
    }
}
