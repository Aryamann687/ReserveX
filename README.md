# ReserveX

A shared resource booking and management system built with the MERN stack. ReserveX gives organizations one place to discover resources (meeting rooms, laboratories, equipment), check real availability, book 30-minute slots and administer everything, with **double bookings prevented at the database level**.

## Problem statement

Organizations, colleges and offices share rooms, labs and equipment. Informal booking (messages, spreadsheets) leads to scheduling conflicts, double bookings and poor visibility. ReserveX centralizes discovery, availability, booking and administration, and guarantees that two people can never hold the same slot, even when they book at the same instant.

## Features

**Users**
- Register, log in, and stay signed in across refreshes
- Browse, search and filter resources (category, capacity, text)
- View resource details, weekly availability and blackout dates
- See open 30-minute slots for any date, select a continuous range and book with a purpose
- View upcoming, past and cancelled bookings; cancel future bookings
- **AI Assistant**: describe a need in natural language and get recommendations based on real availability

**Admins**
- Create, edit, deactivate and reactivate resources (weekly availability windows, blackout dates)
- View and filter all bookings; cancel any future booking
- Dashboard: total/active resources, total/confirmed/cancelled bookings, recent bookings, per-resource utilization

**Rules enforced by the server**
- Fixed 30-minute slots, one resource per booking, single calendar day (max 16 slots)
- Timezone Asia/Kolkata for resource schedules; all timestamps stored in UTC
- Past bookings rejected; availability windows and blackout dates respected
- Overlapping bookings rejected (see concurrency below)

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | React (Vite), JavaScript, Tailwind CSS v3, React Router, Axios, Lucide React, React Context |
| Backend | Node.js, Express 5, MongoDB Atlas, Mongoose 9 |
| Security | JWT, bcryptjs, Zod, Helmet, CORS, express-rate-limit |
| Testing | Vitest, Supertest |
| AI | Any OpenAI-compatible chat API with tool calling (developed against Groq) |

## Architecture

```text
React SPA (Vite) --HTTP/JSON--> Express API --> Mongoose --> MongoDB Atlas
                                    |
                                    +--> Agent service --> LLM provider (server-side only)
```

```text
server/src
  config/       database connection
  models/       User, Resource, Booking
  validators/   Zod schemas
  middleware/   auth, validation, rate limiting, error handling
  services/     availability, booking, admin reports, LLM provider, agent
  controllers/  HTTP handlers
  routes/       route definitions
  utils/        time/timezone helpers, AppError, token helper, admin seed
client/src
  pages/ components/ context/ services/ utils/
```

Controllers stay thin. Business rules live in services, so the slots endpoint and booking validation share the same availability logic.

## Database design

**User**: `name`, `email` (unique), `password` (bcrypt hash, never returned), `role` (`user` | `admin`).

**Resource**: `name`, `description`, `category` (`meeting-room`, `laboratory`, `equipment`, `other`), `location`, `capacity`, `imageUrl`, `isActive`, `timezone`, `weeklyAvailability[]` (`dayOfWeek`, `startTime`, `endTime`; local `HH:mm` on 30-minute boundaries, non-overlapping), `blackoutDates[]` (`date` as `YYYY-MM-DD`, `reason`). Indexes: text, `isActive+category`, `isActive+capacity`, `location`.

**Booking**: `user`, `resource`, `date` (local), `startTime`/`endTime` (UTC), `purpose`, `status` (`confirmed` | `cancelled`), `slotKeys[]`, `cancelledAt`, `cancelledBy`.

## Booking concurrency (double-booking prevention)

Application-level "is it free?" checks are not enough: two simultaneous requests can both see a free slot. ReserveX makes the **database** the final authority.

1. Every 30-minute slot of a resource has a deterministic key: `<resourceId>:<UTC slot start ISO>`.
2. A booking stores all the keys it covers in `slotKeys` (de-duplicated, since a unique index only compares across documents, not within one).
3. A **unique, partial, multikey index** on `slotKeys` applies only where `status` is `confirmed`:

   ```js
   bookingSchema.index(
     { slotKeys: 1 },
     { unique: true, partialFilterExpression: { status: "confirmed" }, name: "uniq_confirmed_slotkeys" }
   );
   ```
4. A booking is a single document, so it receives all of its slots or none of them. A duplicate key error (code 11000) is translated to **HTTP 409 Conflict**.
5. Cancelling sets `status: "cancelled"`; the document leaves the partial index, which frees its slots immediately, so rebooking works.
6. The server calls `Booking.init()` before listening, so the index exists before any booking is accepted.

A friendly pre-check in the booking service produces clear error messages in the common case; the index is what guarantees correctness in the race case.

**Verification:** `server/tests/concurrency.test.js` runs against a real MongoDB database and checks that 20 simultaneous requests for one slot produce exactly one `201` and nineteen `409`s, that overlapping multi-slot requests allow exactly one winner, and that cancel-then-rebook works. See `docs/TESTING.md` for recorded results.

## AI Assistant

A chat assistant (backend-side, provider behind a small abstraction) that interprets requests like "a meeting room for 8 people tomorrow afternoon". It can only call two **read-only** tools, `search_resources` and `get_availability`, which query MongoDB through the same services the app uses. It **cannot create or cancel bookings**: it returns suggestions, and the user confirms on the normal booking page, which goes through authentication, validation and the database conflict check. If the LLM is not configured or fails, the same endpoint falls back to a deterministic keyword search. Details and limitations are in `docs/ARCHITECTURE.md`.

## API routes

| Method | Route | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Register (role is always `user`) |
| POST | `/api/auth/login` | Public | Log in |
| GET | `/api/auth/me` | User | Current user |
| GET | `/api/resources` | Public | List/search/filter (admins also see inactive) |
| GET | `/api/resources/:id` | Public | Resource details |
| GET | `/api/resources/:id/slots?date=YYYY-MM-DD` | Public | Slots with status |
| POST | `/api/resources` | Admin | Create resource |
| PATCH | `/api/resources/:id` | Admin | Update resource |
| DELETE | `/api/resources/:id` | Admin | Deactivate resource |
| POST | `/api/bookings` | User | Create booking |
| GET | `/api/bookings/mine` | User | Own bookings |
| GET | `/api/bookings/:id` | Owner/Admin | One booking |
| PATCH | `/api/bookings/:id/cancel` | Owner/Admin | Cancel booking |
| GET | `/api/admin/stats` | Admin | Dashboard counts and recent bookings |
| GET | `/api/admin/bookings` | Admin | All bookings with filters |
| GET | `/api/admin/reports/utilization` | Admin | Utilization report |
| POST | `/api/agent/chat` | User | AI assistant |

## Installation

Requirements: Node.js 20+ and a MongoDB Atlas cluster.

```bash
git clone <repository-url>
cd ReserveX

cd server && npm install
cd ../client && npm install
```

## Environment setup

Copy `.env.example` into `server/.env` (and optionally `client/.env`) and fill in the values. Generate a JWT secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

In Atlas, add your IP address under Network Access.

Create the admin account (reads `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `server/.env`; safe to re-run):

```bash
cd server
npm run seed:admin
```

## Running

```bash
# terminal 1
cd server && npm run dev      # http://localhost:5000

# terminal 2
cd client && npm run dev      # http://localhost:5173
```

## Testing

```bash
cd server
npm test
```

Tests use a separate database named `reservex_test` on the same cluster (your real data is not touched, and the helper refuses to run against any other database name).

## Screenshots

_Add screenshots here:_ landing page, resource list, booking page, My Bookings, admin dashboard, AI assistant.

## Deployment

- **Database:** MongoDB Atlas. Before going live, replace any "allow access from anywhere" rule with the host's IP addresses.
- **Backend:** any Node host. Set `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL` (the deployed frontend origin) and the optional `LLM_*` variables. Start command: `npm start`.
- **Frontend:** `npm run build` in `client`, then host `dist/` on a static host. Set `VITE_API_URL` to the deployed API URL at build time, and configure the host to rewrite unknown paths to `index.html` (single-page app routing).

## Limitations

- JWT is stored in `localStorage`, so it is exposed to XSS if one is ever introduced; there is no refresh-token or server-side token revocation (logout is client-side).
- No email verification, password reset or notifications.
- Resource schedules default to Asia/Kolkata; the time utilities support other timezones, but the UI is only tested with the default.
- A booking is limited to 16 consecutive slots on one day; no recurring bookings.
- The AI assistant depends on an external provider, its quality varies by model, its free-tier limits can change, and it only searches/recommends (it never books).
- Frontend component tests (React Testing Library) are not implemented yet.

## Future improvements

Recurring bookings, email/calendar notifications, waitlists, per-user booking limits, refresh tokens with httpOnly cookies, frontend and end-to-end tests, richer utilization analytics.