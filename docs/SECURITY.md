# Security Review and Hardening

This document records an independent verification of a reported security review of ReserveX, against the actual source code, followed by the fixes made and the tests that prove them. Findings were traced through the full request flow (route, middleware, controller, service, model) before any conclusion was drawn.

## 1. Verification results

| # | Finding | Status | Evidence |
|---|---|---|---|
| 1 | JWT expiry and lifecycle | Already handled | Tokens are signed with `expiresIn` (default 7 days) and `jwt.verify()` rejects expired tokens; the error handler returns 401. `protect` reloads the user from MongoDB on every request and `authorize` checks the database role, so role changes and deleted users take effect immediately. Verified by tests. |
| 2 | Booking ownership and authorization | Already handled; one minor robustness fix | Other users receive 404 (not 403) when reading or cancelling a booking, identical to the response for a nonexistent id, so there is no existence leak. Admins are allowed explicitly. `/mine` is filtered by the authenticated user. One latent crash was fixed (see section 2). |
| 3 | Cancellation concurrency | Already handled | Cancellation is an atomic conditional update (`status: "confirmed"` in the filter). Five simultaneous cancels produced exactly one success. Slots are released once, because the cancelled document leaves the partial unique index. |
| 4 | Resource mass assignment | False positive | `validate` runs before the controller and both Zod schemas are `.strict()`, so `createdBy`, `_id` and unknown fields return 400. `createdBy` is set from the authenticated admin after the body is spread. Verified by tests. |
| 5 | Booking rate limiting | Valid improvement (fixed) | Only the global limit (300 requests per 15 minutes per IP) covered booking creation. A per-user limiter was added. |
| 6 | JWT in localStorage | Design limitation (accepted) | Exposure to XSS is real in principle. Mitigations in place: React output escaping, no `dangerouslySetInnerHTML`, `imageUrl` restricted to http(s) and admin-controlled, assistant text rendered as plain text. Moving to httpOnly cookies would require CSRF protection, credentialed CORS and refresh tokens, which was judged unjustified and risky for this scope. |
| 7 | `optionalAuth` | Already handled (acceptable) | Used only on public read routes. An invalid or expired token yields anonymous access, which is the least-privileged view, so a forged token gains nothing. |
| 8 | AI assistant security | Already handled, with accepted limits | The LLM key is read server-side only and never returned. Both tools are read-only and Zod-validated. The model has no function that creates, changes or cancels bookings. The `system` role is rejected in the request schema. The route requires login before the rate limiter. Provider errors are logged server-side and the client only sees a generic notice. `LLM_BASE_URL` comes from the environment, not user input (no SSRF). |
| 9 | Stack traces in error responses (additional finding) | Valid improvement (fixed) | Stack traces were included for 5xx responses whenever `NODE_ENV` was not `production`. |

## 2. Changes made

| File | Change |
|---|---|
| `server/src/controllers/bookingController.js` | `getBooking` read `booking.user._id` after `populate`, which threw a 500 if the booking's user document was missing. The owner id is now read defensively; an orphaned booking counts as "not the owner" (admins can still read it, everyone else gets the same 404). |
| `server/src/middleware/rateLimiter.js` | Added `bookingLimiter`: 20 booking attempts per 10 minutes, keyed per user (falls back to IP). All attempts count, including conflicts and invalid bodies. |
| `server/src/routes/bookingRoutes.js` | `bookingLimiter` applied to `POST /api/bookings` only, after `protect` and before validation. Reading and cancelling are unaffected. |
| `server/src/middleware/errorHandler.js` | Stack traces are included only when `NODE_ENV === "development"` (previously: any value other than `production`). |

No API contract changed and no dependency was added.

## 3. Regression tests

`server/tests/security.test.js` (Vitest and Supertest, real MongoDB, `reservex_test` database only):

| Area | Tests |
|---|---|
| Ownership: reading | Owner can read; another user gets a 404 identical to a nonexistent id; no token gets 401; other users' bookings never appear in `/mine` |
| Ownership: cancelling | A regular user cannot cancel another user's booking; the booking stays confirmed |
| Admin | Admin can read, list and cancel any booking; regular users get 403 on admin routes |
| Cancellation concurrency | 5 simultaneous cancels: exactly one 200 and four 400; slot released and rebookable |
| Mass assignment | `createdBy`, `_id`, `timezone` and unknown fields rejected on create and update; nothing created or changed; `createdBy` comes from the admin; non-admins get 403 |
| Rate limit | 25 rapid booking requests from one user: exactly 20 pass the limiter and 5 get 429; a different user is unaffected |
| JWT | Expired token rejected (401, "Token expired"); wrong-secret token rejected; token of a deleted user rejected; role changes applied to existing tokens immediately |
| Lifecycle | Create, list, conflict (409), cancel, rebook |
| Concurrency | 20 simultaneous booking requests: exactly one 201 and nineteen 409 |

**Recorded run (17 Dec 2026):**

```text
 ✓ tests/security.test.js (15 tests) 44253ms
 ✓ tests/concurrency.test.js (4 tests) 34715ms

 Test Files  2 passed (2)
      Tests  19 passed (19)
   Duration  82.57s
```

## 4. Remaining limitations

- **Token storage:** the JWT is in `localStorage`; there is no refresh-token flow or server-side revocation. Logout is client-side, and a stolen token works until it expires (7 days by default).
- **Rate limiter store:** limits are held in process memory, so they reset on restart and are not shared between multiple server instances. A shared store (for example Redis) would be needed for horizontal scaling.
- **Reverse proxies:** behind a proxy or platform load balancer, Express sees the proxy's IP unless `trust proxy` is configured, which would make the IP-based limiters (login, register, general API, assistant) treat all visitors as one client. This must be checked at deployment (see section 5).
- **Assistant limiter** is keyed by IP, not by user.
- **Prompt injection:** resource descriptions written by admins reach the LLM. Impact is low because the tools are read-only, but replies could be influenced.
- **Account enumeration:** registration reveals when an email is already registered, and login skips the password hash comparison for unknown emails, which is slightly faster. Both are common trade-offs; the authentication rate limiter bounds abuse.
- **Frontend:** no automated tests yet.

## 5. Manual checks before deployment

- [ ] Set `NODE_ENV=production` on the host.
- [ ] Confirm `git check-ignore -v server/.env client/.env` shows both ignored, and that no secret was ever committed.
- [ ] Use a long random `JWT_SECRET` (not the development one) on the deployed server.
- [ ] Replace the Atlas "allow access from anywhere" rule with the host's IP addresses.
- [ ] If the host uses a reverse proxy, configure `trust proxy` and verify the limiters count per client IP.
- [ ] After deployment, send 21 rapid booking requests as one user and confirm the 21st returns 429.
- [ ] Rotate the LLM API key if it was ever pasted anywhere outside `server/.env`.