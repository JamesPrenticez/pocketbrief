var app = WebApplication.CreateBuilder(args).Build();

app.MapGet("/api/ping", () => new { message = "pong from .NET", time = DateTime.UtcNow });

app.Run();
