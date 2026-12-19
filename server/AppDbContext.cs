using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace PocketBrief.Api;

// The base class brings Identity's tables (AspNetUsers, AspNetRoles, ...). App tables (expenses, goals) get added here later.
public class AppDbContext(DbContextOptions<AppDbContext> options) : IdentityDbContext<IdentityUser>(options);
