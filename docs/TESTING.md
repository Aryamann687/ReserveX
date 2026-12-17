# Testing

## How to run

```bash
cd server
npm test
```

Tests run against a separate database named `reservex_test` on the configured Atlas cluster. `tests/helpers/testDb.js` refuses to run if the connected database has any other name, and clears all collections between tests. Nothing is mocked: requests go through the real Express app (Supertest) to a real MongoDB.

## 1. Automated tests (19 tests, 2 files)

### `server/tests/concurrency.test.js` (4 tests)

| Test | Expected |
|---|---|
| Unique partial index `uniq_confirmed_slotkeys` exists | `unique: true`, partial filter `{ status: "confirmed" }` |
| 20 simultaneous bookings, same slot, 20 different users | exactly one `201`, nineteen `409`, one confirmed booking in the database |
| Simultaneous overlapping multi-slot bookings (slots 1-2 vs 2-3) | exactly one `201`, the rest `409`, one confirmed booking |
| Cancel, then rebook | slot released; another user can book it; a further attempt gets `409` |

### `server/tests/security.test.js` (15 tests)

| Area | Tests |
|---|---|
| Ownership: reading | Owner can read; another user gets a 404 identical to a nonexistent id; no token gets 401; other users' bookings never appear in `/mine` |
| Ownership: cancelling | A regular user cannot cancel another user's booking; it stays confirmed |
| Admin | Admin can read, list and cancel any booking (`cancelledBy` recorded); regular users get 403 on admin routes |
| Cancellation concurrency | 5 simultaneous cancels: exactly one 200, four 400; slot released and rebookable |
| Mass assignment | `createdBy`, `_id`, `timezone` and unknown fields rejected (400) on create and update, with nothing created or changed; `createdBy` comes from the authenticated admin; non-admins get 403 |
| Rate limit | 25 rapid booking requests from one user: exactly 20 pass the limiter, 5 get 429; a different user is unaffected |
| JWT | Expired token rejected (401); wrong-secret token rejected; token of a deleted user rejected; role changes in the database apply to existing tokens immediately |
| Lifecycle | Create, list in `/mine`, conflict (409), cancel, rebook |
| Concurrency | 20 simultaneous booking requests: exactly one 201 and nineteen 409 |

### Recorded results

**Run of 17 Dec 2026 (both files):**

```text
 ✓ tests/security.test.js (15 tests) 44253ms
 ✓ tests/concurrency.test.js (4 tests) 34715ms

 Test Files  2 passed (2)
      Tests  19 passed (19)
   Duration  82.57s
```

**Earlier concurrency run (16 Dec 2026), before the `findOneAndUpdate` deprecation fix:** 4 of 4 passed (31.4 s). The deprecation warning (`{ new: true }`) was removed by switching to `returnDocument: "after"`.

**Repeat runs** (to rule out timing flukes):

- [ ] Additional run: _date, result_
- [ ] Additional run: _date, result_

## 2. Manual test log

Performed by the author against the running application and the real MongoDB database.

| Area | Check | Result |
|---|---|---|
| Auth | Register returns token and user without a password field | Passed |
| Auth | Registration with `role: "admin"` is rejected (400) | Passed |
| Auth | Login returns a token; `GET /auth/me` returns the user with role `user` | Passed |
| Admin seed | First run creates the admin; second run changes nothing | Passed |
| Bookings (API) | Slots listed; booking created; same slots again and an overlapping slot return `409`; past time `400`; no token `401` | Passed |
| Bookings (API) | My bookings; slots show as booked; cancel; rebook the same slots | Passed |
| UI | Landing page, signup, session survives refresh, logout, login | Passed |
| UI | Resource list with filters; booking a range of slots; My Bookings with cancel | Passed |
| UI | Admin dashboard, resource create/edit/deactivate/reactivate, booking filters and cancel | Passed (author's report: everything working) |
| AI assistant (API) | "Find a meeting room for 8 people tomorrow afternoon" returned `mode: "ai"`, a recommendation, and a suggestion with a real resource id and the 12:00-17:00 range | Passed |
| AI assistant (UI) | Chat reply and suggestion card correct; card opens the booking page with the date preselected | Passed (author's report) |

## 3. Known gaps

- No automated tests for the frontend (React Testing Library is not set up).
- The assistant's fallback path (`mode: "basic"`, with `LLM_*` unset or failing) has not been exercised in an automated test or a recorded manual run.
- Not covered by automated tests: registration validation details (for example role injection on `/auth/register`), resource availability-window validation, and the utilization report. These were checked manually or not at all.
- No load testing beyond 20 simultaneous requests.
- The booking rate-limit test depends on in-memory limiter state, so it is meaningful only for a single server process.

See `docs/SECURITY.md` for the security verification table and the reasoning behind each change.