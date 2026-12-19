# Authentication in PocketBrief

This explains what we built, how ASP.NET Core Identity works underneath it, and where it stops. Everything marked "verified" was checked against the running app, not just read from docs.

## 1. What we built

Email + password accounts, stored in our own SQLite database, using **ASP.NET Core Identity** with a **cookie** session.

```
Browser (React)                Vite dev proxy              .NET API (:5000)
  fetch('/api/me')  ───────►   :3000/api/*  ───────────►   /api/me
        ▲                      (same origin, so no CORS)        │
        │                                                       ▼
        └──────────  Set-Cookie: pocketbrief.auth  ◄──── Identity + SQLite
                     (HttpOnly, SameSite=Strict)
```

The important idea: **after login the browser holds a cookie, and JavaScript can't read it.** React never sees a token or a password hash. It only asks `/api/me` "who am I?" and gets either `{ email, onboarded }` or `401`. (`onboarded` is whether they've finished the setup tutorial; see [server/Data.cs](../server/Data.cs).)

| Where | What |
|---|---|
| [server/Program.cs](../server/Program.cs) | All the wiring: Identity, cookie settings, rate limiter, endpoints |
| [server/AppDbContext.cs](../server/AppDbContext.cs) | EF Core context. Inheriting `IdentityDbContext` is what creates the user tables |
| [server/Migrations/](../server/Migrations/) | The migration that creates those tables |
| [server.tests/AuthTests.cs](../server.tests/AuthTests.cs) | Integration tests: register → login → me → logout, weak passwords, lockout |
| [client/src/auth.ts](../client/src/auth.ts) | `useMe`, `useLogin`, `useLogout` (react-query) |
| [client/src/pages/login.tsx](../client/src/pages/login.tsx) | Sign in / create account form |
| [client/src/App.tsx](../client/src/App.tsx) | Shows the login form unless `useMe` returns a user |

## 2. Identity in five minutes

Identity is a library of **building blocks** for accounts. It is not a service. Everything lives in your app and your database. The pieces:

| Piece | Job | Analogy |
|---|---|---|
| `IdentityUser` | The user row: `Id`, `UserName`, `Email`, `PasswordHash`, `SecurityStamp`, lockout counters | The model |
| `UserManager<IdentityUser>` | Create users, check/change passwords, lockout counters, tokens | The "users" service |
| `SignInManager<IdentityUser>` | Verify a password and issue or clear the login cookie | The "session" service |
| `IPasswordHasher` | Turns a password into a salted hash and checks it later | Crypto, so we don't write any |
| `IdentityDbContext` | An EF Core context that already maps all the Identity tables | The database layer |
| `AddIdentityApiEndpoints` | Registers all of the above plus cookie **and** bearer auth | Setup call |
| `MapIdentityApi` | Adds ready-made HTTP endpoints on top of the managers | Optional convenience |

Two ways to use it:

- **Full Identity UI** (Razor pages scaffold): server-rendered login pages. Not for a React SPA.
- **Identity API endpoints** (what we use, new in .NET 8): JSON endpoints for a SPA. `MapIdentityApi` is a thin layer over `UserManager` and `SignInManager`. If you ever need custom behaviour, you can write the same endpoints yourself using those two classes.

### Endpoints we get from `MapIdentityApi`

All sit under `/api/auth` (the group in Program.cs). Request body for the first two is `{ "email": "...", "password": "..." }`.

| Endpoint | Does |
|---|---|
| `POST /register` | Creates the user. The email is also used as the username. `200` or `400` with `errors` |
| `POST /login?useCookies=true` or `?useSessionCookies=true` | Checks the password, sets the cookie: persistent, or session-only (see "Remember me" below). `200` or `401` |
| `POST /refresh` | Bearer-token mode only (we don't use it) |
| `GET /manage/info`, `POST /manage/info` | Read/update the signed-in user's email and password |
| `POST /manage/2fa` | Enable authenticator-app two-factor |
| `/confirmEmail`, `/resendConfirmationEmail`, `/forgotPassword`, `/resetPassword` | Email flows. They exist but do nothing useful yet (see "Known limits") |

We wrote two more: `POST /api/auth/logout` (Identity doesn't provide one) and `GET /api/me`.

## 3. The flows, step by step

**Register** (`POST /register`)
1. Email format is checked.
2. `UserManager.CreateAsync` runs the password rules (we require 8+ chars and at least one digit or symbol; no upper/lower-case rule) and the unique-email rule.
3. The password is hashed and a row is inserted into `AspNetUsers`. Nothing is logged in yet, so the client calls login next.

**Login** (`POST /login?useCookies=true`, or `?useSessionCookies=true` when "Remember me" is off)
1. `SignInManager.PasswordSignInAsync` finds the user by normalised (upper-cased) username.
2. If the account is locked out, it stops here: `401` with `detail: "LockedOut"`.
3. The hasher checks the password. A wrong password increments the failed-attempt counter. The 5th wrong attempt locks the account for 5 minutes. A right one resets the counter.
4. It builds the user's claims, wraps them in an auth ticket, encrypts and signs the ticket, and sends it as the `pocketbrief.auth` cookie.

**Every later request**
1. The browser attaches the cookie automatically.
2. `UseAuthentication()` decrypts it and turns it back into `HttpContext.User`. No database hit for a normal request.
3. `UseAuthorization()` + `.RequireAuthorization()` on `/api/me` reject anonymous callers with `401`.
4. Every ~30 minutes Identity re-checks the user's **security stamp** against the database. Changing a password or other sensitive details rotates the stamp, which signs that user out everywhere.

**Logout** (`POST /logout`) clears the cookie. Because the cookie is the whole session, there is nothing to revoke server-side.

## 4. What's actually stored

**Database** (`server/pocketbrief.db`, created on first run in Development): Identity creates 7 tables (`AspNetUsers`, `AspNetRoles`, `AspNetUserRoles`, `AspNetUserClaims`, `AspNetRoleClaims`, `AspNetUserLogins`, `AspNetUserTokens`). We only use `AspNetUsers` so far. The others are for roles, claims and external logins later.

**Password hash** (verified by decoding a real one). The `PasswordHash` column is base64 of 61 bytes:

| Bytes | Meaning |
|---|---|
| 1 | Format marker `0x01` ("V3") |
| 4 | Hash algorithm: `2` = PBKDF2 with HMAC-SHA512 |
| 4 | Iterations: `100000` |
| 4 | Salt length: `16` |
| 16 | Random salt, unique per user |
| 32 | The derived key |

Because the parameters live inside the hash, Identity can raise the iteration count in a later .NET version and **re-hash a user's password transparently the next time they log in**. Comparisons are constant-time. We never store or log the password itself.

**Cookie** (verified from the real `Set-Cookie`):

```
pocketbrief.auth=CfDJ8...; expires=<14 days>; path=/; samesite=strict; httponly
```

- `HttpOnly`: JavaScript can't read it, so an XSS bug can't steal the session.
- `SameSite=Strict`: the browser doesn't send it on cross-site requests, which is our CSRF protection.
- `Secure`: on outside Development (HTTPS only). In dev it follows the request scheme because we're on plain `http://localhost`.
- The value is an **encrypted, signed** ticket made by ASP.NET Core Data Protection. The `CfDJ8` prefix is just that format's header.
- **Remember me** is just which query string the login uses. There is no server code for it; Identity's `isPersistent` flag does the work:
  - Ticked → `?useCookies=true` → the cookie above, with an `expires` 14 days out. It's sliding, so it renews as you use the app, and it survives closing the browser.
  - Unticked (the default) → `?useSessionCookies=true` → the same cookie with **no** `expires`, so the browser drops it when it closes. The ticket inside still carries the normal 14-day limit.
  - `AuthTests.Remember_me_controls_cookie_lifetime` checks both cases by looking for `expires` in `Set-Cookie`.

> **Production gotcha:** Data Protection keeps its encryption keys on disk (on Windows, `%LOCALAPPDATA%\ASP.NET\DataProtection-Keys`). If you deploy somewhere those keys aren't persisted or shared, every restart or extra server instance invalidates all cookies. You'd configure `AddDataProtection().PersistKeysTo...` at that point.

## 5. What Identity gives us, what we configured, what's missing

**Free from Identity:** salted PBKDF2 hashing with embedded parameters, constant-time compare, account lockout (5 failed attempts → 5 minutes), unique/normalised usernames, security-stamp revalidation, encrypted cookie tickets, parameterised queries through EF Core.

**We configured** (all in [Program.cs](../server/Program.cs)):

- Minimum password length 8 (default is 6), plus a custom `DigitOrSymbolValidator`: at least one digit or symbol. Identity's built-in flags can only *require* each class, not "either", so its upper/lower/digit/symbol flags are all switched off.
- Unique email required.
- Cookie: custom name, `SameSite=Strict`, `Secure` outside Development.
- Per-IP rate limit on `/api/auth/*`: 10 requests/minute. Lockout is per account; this stops one IP trying many accounts.
- The logout endpoint.

**Known limits.** These are deliberate gaps, not oversights:

1. **User enumeration on register.** Registering an existing email returns `Username 'x' is already taken` (verified). Anyone can probe which emails have accounts. Fixing it means always answering "check your email", which needs email sending.
2. **Login timing.** For an unknown email, Identity skips the hash computation, so it answers slightly faster. The response text is identical either way. The rate limiter is the only mitigation.
3. **No email sending.** `AddIdentityApiEndpoints` registers a no-op email sender, so confirm-email and forgot-password do nothing, and emails aren't verified. Before launch, implement `IEmailSender<IdentityUser>` and set `SignIn.RequireConfirmedEmail = true`.
4. **CSRF relies on `SameSite=Strict` alone.** No antiforgery tokens. That's solid for a same-site SPA in modern browsers, but it's the only layer.
5. **Rate limiter behind a proxy.** Without `UseForwardedHeaders`, every user behind a reverse proxy looks like one IP and shares one bucket.
6. ~~**Cached data survives logout.**~~ Fixed: `useLogout` in [auth.ts](../client/src/auth.ts) removes every cached query except `['me']`, so the next person to sign in on the same tab never sees the previous user's expenses.
7. **Bearer tokens are also accepted.** `AddIdentityApiEndpoints` enables both cookie and bearer auth, so `login` without `useCookies` or `useSessionCookies` returns an opaque bearer token. We don't use it. It's off the UI path but still there.
8. **No breached-password check and no MFA yet.** MFA is already supported by `POST /manage/2fa`; it needs UI.

## 6. Running it

```bash
# API (creates server/pocketbrief.db and applies the migration on startup in Development)
dotnet run --project server --launch-profile http     # http://localhost:5000

# Client (proxies /api to :5000)
cd client && npm run dev                              # http://localhost:3000

# Tests (each test gets its own temp SQLite file)
dotnet test server.tests

# Reset all accounts: stop the API, delete server/pocketbrief.db*
```

**Changing the schema** (e.g. adding a field to the user, or an `Expense` table):

```bash
dotnet tool restore                                   # installs dotnet-ef from dotnet-tools.json
cd server
dotnet ef migrations add WhatYouChanged
# Development applies it on next start. In production run: dotnet ef database update
```

Commit the generated files in `server/Migrations/`.

## 7. Where to go next

1. **Email confirmation + password reset**: the endpoints exist; add an `IEmailSender<IdentityUser>` and a couple of client pages.
2. **Two-factor auth**: wire a settings screen to `POST /manage/2fa`.
3. **Own user class**: `class AppUser : IdentityUser { public string? DisplayName { get; set; } }` and swap it in everywhere `IdentityUser` appears, then add a migration.
4. **Roles / policies** if the app ever needs admin features.
5. **External sign-in** (Google, Microsoft) via `AddAuthentication().AddGoogle(...)`.

## 8. Talking about it in an interview

- **Why Identity and not hand-rolled?** Password hashing, lockout, and token/cookie handling are exactly where home-grown code goes wrong. Identity is reviewed by Microsoft, and I can explain every layer it sits on: the hash format, the cookie ticket, the security stamp.
- **Why a cookie and not JWTs?** Our SPA and API are one origin and one team. An HttpOnly cookie keeps credentials out of JavaScript entirely, and there's no token storage or refresh logic on the client. JWTs make sense for third-party API consumers or separate services.
- **What would you improve?** Section 5: email verification, enumeration-safe registration, MFA, persisted Data Protection keys. Naming your own gaps is the strong move.
- **How did you test it?** Integration tests drive the real pipeline through `WebApplicationFactory` against a throwaway database, including the lockout path.
