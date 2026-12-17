# ReserveX Architecture

## 1. Overview

```text
React SPA (Vite)  --HTTP/JSON + Bearer JWT-->  Express API  -->  Mongoose  -->  MongoDB Atlas
                                                    |
                                                    +--> Agent service --> LLM provider (server-side only)
```

The frontend never talks to the database or the LLM provider directly. All rules (availability, validation, authorization, conflict prevention) are enforced on the server.

## 2. Backend structure

Request flow: `route -> middleware (auth, validate) -> controller -> service -> model`.

| Folder | Responsibility |
|---|---|
| `config/` | MongoDB connection |
| `models/` | Mongoose schemas, validators and indexes (User, Resource, Booking) |
| `validators/` | Zod schemas for bodies, query strings and params (`.strict()`, unknown fields rejected) |
| `middleware/` | `protect`, `authorize`, `optionalAuth`, `validate`, rate limiters, central error handler |
| `services/` | Business logic: availability, bookings, admin reports, LLM provider, agent |
| `controllers/`, `routes/` | Thin HTTP layer |
| `utils/` | Timezone helpers, `AppError`, `asyncHandler`, token helper, admin seed script |

`app.js` builds the Express app and `server.js` starts it, so tests can import the app without opening a port. `server.js` waits for `User.init()`, `Resource.init()` and `Booking.init()` before listening, so indexes (notably the booking uniqueness index) exist before any request is served.

## 3. Authentication and authorization

- **Registration** accepts only `name`, `email`, `password` (strict schema). The role is never read from the request, so new accounts are always `user`.
- **Admin accounts** are created only by `npm run seed:admin`, which reads `ADMIN_EMAIL`/`ADMIN_PASSWORD` from `server/.env`, hashes through the User model, never overwrites an existing account, and never prints the password.
- **Passwords** are hashed with bcrypt (cost 12) in a `pre("save")` hook; the field is `select: false` and stripped from JSON output.
- **Login** returns the same error for an unknown email and a wrong password.
- **JWT** contains the user id and role, signed with `JWT_SECRET`, default expiry 7 days. `protect` verifies the token and reloads the user from the database on every request, so a deleted user is rejected immediately. `authorize(...roles)` checks the role loaded from the database, not the token claim.
- **`optionalAuth`** is used on public browsing routes: no token means anonymous; a valid token unlocks admin visibility of inactive resources.
- **Ownership:** a booking belonging to someone else returns 404 (not 403) so ids cannot be probed. Admins may read and cancel any booking.
- **Rate limits:** 20 attempts per 15 minutes on login/register, 300 requests per 15 minutes on the API in general, 20 messages per 10 minutes on the assistant.

## 4. Time handling

Resource schedules and blackout dates are expressed in the resource's local timezone (default `Asia/Kolkata`). Slots are generated per local date, converted to UTC for storage and for the API (`start`/`end` as ISO strings), and converted back for display. Conversion uses the built-in `Intl` API, not a manual offset, so it stays correct for other timezones.

## 5. Booking flow

1. The client requests `GET /api/resources/:id/slots?date=...`. The server generates the day's slots from weekly availability and blackout dates, then marks each as `available`, `booked` or `past` using confirmed bookings from MongoDB.
2. The user selects a continuous range and submits `POST /api/bookings` with `resource`, `start`, `end` (UTC) and `purpose`. The client cannot supply status, user or slot keys.
3. The booking service checks: resource exists and is active; the range sits in one local calendar day; at most 16 slots; every slot exists in the regenerated day and is `available` (this covers alignment, schedule, blackout dates and past times).
4. The booking is inserted as one document containing its `slotKeys`. The unique partial index rejects a conflicting insert atomically; error code 11000 becomes HTTP 409.
5. Cancelling is a conditional update (`status: "confirmed"` in the filter), so concurrent cancels cannot both succeed, and the slots are released.

The pre-check in step 3 only produces friendly errors. Correctness under simultaneous requests comes from step 4 (see README, "Booking concurrency").

## 6. Validation and errors

Zod validates every body, query and param before controllers run. Mongoose validators protect the data layer. A central error handler maps duplicate keys to 409, validation and cast errors to 400, JWT errors to 401, and hides internals for unexpected errors (stack traces only outside production).

## 7. Database design

See the README for collections and fields. Indexes: `User.email` (unique); Resource text/category/capacity/location indexes; Booking `uniq_confirmed_slotkeys` (unique, partial on `status: "confirmed"`, multikey on `slotKeys`) plus query indexes on user, resource and status.

## 8. Frontend architecture

- React Router with three route groups: public (landing, login, register, resources), authenticated (dashboard, bookings, assistant) and admin-only (`ProtectedRoute roles={["admin"]}`).
- `AuthContext` stores the user, restores the session on load via `/auth/me`, and exposes `login`, `register`, `logout`.
- A single Axios instance attaches the Bearer token and, on a 401 for an existing session, clears the token and signs the user out.
- Pages talk to the real API only; there is no mock data.
- The booking page re-fetches slots after every attempt, so a conflict (409) immediately shows the up-to-date availability.

## 9. AI assistant

```text
Chat page -> POST /api/agent/chat (auth, rate limit, Zod) -> agentService
                                                          -> llmProvider (OpenAI-compatible HTTP)
                                                          -> validated tool calls:
                                                               search_resources
                                                               get_availability
```

- **Provider abstraction:** `llmProvider.js` is the only file that calls the LLM. It uses the OpenAI-compatible chat-completions format, configured by `LLM_BASE_URL`, `LLM_MODEL` and `LLM_API_KEY`. The key is read on the server and never sent to the browser. Timeouts, HTTP errors and malformed responses raise a controlled `LLMError`.
- **Tools are read-only.** Arguments are validated with Zod; results come from the same Mongoose queries and `getResourceSlots` service the application uses. The model can neither create nor cancel bookings and has no database access.
- **No fabricated availability:** the suggestion cards sent to the UI are built from tool results recorded server-side (resources whose availability was actually checked and found open), not from the model's text.
- **Booking confirmation:** the card links to the normal booking page with the date preselected. The booking is then made by the user through the authenticated API and the database conflict check.
- **Limits:** at most 5 reasoning steps and 4 tool calls per step; tool output is size-capped; the last 8 messages of at most 500 characters are accepted; the system prompt tells the model to ignore instructions embedded in user messages or tool output.
- **Fallback:** if the LLM is not configured or fails, the endpoint answers with a deterministic parser (category, capacity, "today/tomorrow/ISO date") over the same tools and sets `mode: "basic"` with a notice.

**Limitations:** model quality varies by provider and model; relative dates and time-of-day words are interpreted by the model, so replies can occasionally be wrong or ask for clarification; replies may contain light markdown (the UI strips the common markers); free-tier quotas can change; the assistant does not remember anything between sessions.

## 10. Security summary

Password hashing, JWT verification with a database lookup, role-based authorization, ownership checks, strict input validation, Helmet, CORS restricted to `CLIENT_URL`, request size limit (10 kb), rate limiting, central error handling without leaking internals, secrets only in `.env` (not committed).