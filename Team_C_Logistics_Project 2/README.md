# CloudRoute — Smart Logistics & Parcel Delivery

**Team C – Mehedi & Friends**

CloudRoute is a responsive logistics operations workspace for courier admins, dispatchers, drivers, and parcel recipients. The application uses Next.js App Router, React, TypeScript, Tailwind CSS, PostgreSQL, Prisma, Recharts, and OpenStreetMap.

## Features

- Role based accounts: Admin, Dispatcher, and Driver. Passwords use bcrypt; sessions use random high entropy tokens stored as hashes in PostgreSQL and secure HTTP only cookies.
- Operations dashboard with current shipment totals, activity, and status charts.
- Public read-only Overview and Analytics & reports pages show parcel status totals and daily event counts without recipient or driver details. Video academy is public; shipment changes and staff tools still require the appropriate role.
- Dispatcher board with stop assignments, failed delivery proof notes, and fresh driver GPS locations on an OpenStreetMap view.
- Driver portal to progress assigned parcels, record failed attempt notes, retry a failed parcel, and opt in or out of location sharing.
- Public home page at `/` opens parcel tracking immediately, with staff sign-in at `/login`. Customers can enter a tracking ID without an account; while the parcel is In Transit, its page shows a rounded, approximate courier location when a fresh driver fix (under two minutes old) is available. Tracking pages refresh every 20 seconds and omit recipient name, exact address, email, and phone.
- The public home page introduces the platform and links to distinct `/driver`, `/dispatcher`, and `/overview` workspaces. All workspaces use the same shipment records and API; role-based access limits each user to their permitted tools.
- Shipment creation, status history, event-level idempotency, customer notification log, and duplicate event protection.
- Shipment creation generates a unique tracking ID automatically; staff do not need to type one.
- Admins and dispatchers can edit pending/in-transit/failed shipment details or cancel them. Cancellation is recorded as a customer-visible status event, removes active driver location, and preserves the parcel history; delivered or already-cancelled shipments cannot be edited or cancelled.
- Daily partner manifest CSV import with quoted field support, duplicate detection, row-level results, persisted import history, and existing parcel status preservation.
- Daily performance report, CSV export, and failed attempt evidence.
- Video academy with the full four-minute website demonstration and narrated story advertisement. The voice is AI-generated US English; demonstration footage uses sample records, with recipient fields blurred in the walkthrough.

## Technology and project layout

- `src/app`: App Router pages, route handlers, page metadata, and global styling.
- `src/components`: responsive operations dashboard and public tracking UI.
- `src/lib`: Prisma singleton, authentication, validation, status rules, CSV parser, and notification mode.
- `prisma/schema.prisma`: relational data model.
- `prisma/migrations`: additive migration that retains the existing PostgreSQL parcel/event tables.
- `videos`: tutorial and advertisement media served through the range-capable `/media/*` route. `scripts/render-cloudroute-videos.py` regenerates the two US English AI voice-over assets on macOS.
- `render.yaml`: Render web service and PostgreSQL Blueprint.

## Requirements

- Node.js 22.12 or later.
- npm 10 or later.
- PostgreSQL 14 or later.

## Local setup

1. Install dependencies:

   ```bash
   npm ci
   ```

2. Create `.env` from `.env.example` and set `DATABASE_URL`, `ADMIN_PASSWORD`, and optionally `ADMIN_EMAIL` / `ADMIN_NAME`. Use a private PostgreSQL database. Do not commit `.env` or credentials.

   ```bash
   cp .env.example .env
   ```

3. Generate Prisma Client, apply database migrations, and optionally seed demo parcels:

   ```bash
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   ```

   `db:seed` creates sample parcels only when the parcel table is empty. It creates the initial admin account using the private bootstrap credentials if no account exists for `ADMIN_EMAIL`.

4. Run the development server:

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000). The home page has customer tracking; staff sign-in is at `/login`. Health is available at `/api/health`.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL URL. Use Render's internal connection URL for Render hosted services. |
| `ADMIN_PASSWORD` | Yes for first admin bootstrap | Initial admin password; use at least 16 characters. Never put it in source control. |
| `ADMIN_EMAIL` | No | Bootstrap admin email; defaults to `admin@cloudroute.local`. |
| `ADMIN_NAME` | No | Bootstrap administrator display name. |
| `PUBLIC_BASE_URL` | No | Public app URL for notification links. |

`DATABASE_URL` is the only runtime database setting. Prisma uses the connection parameters in the URL; production database TLS configuration should be supplied by Render's PostgreSQL URL.

## Role access

The first admin account is bootstrapped on a successful login request using `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Additional Admin, Dispatcher, and Driver accounts are created from **Team access** by an Admin. A Driver account must include a driver display name matching the parcel assignment.

## Manifest format

CSV headers are case insensitive. Required fields: `trackingId`, `customer` (or `recipient`), and `address` (or `destination`). Optional fields: `driver`, `status`, `email`, `phone`.

```csv
trackingId,customer,address,driver,status,email,phone
CR-3001,Ayesha Karim,"Bashundhara R/A, Dhaka",Driver A,Pending,ayesha@example.com,+8801712345678
```

A manifest can contain up to 500 parcels. Duplicate IDs in a file and IDs already in the database are reported as skipped. Existing parcel state and details are never overwritten by a duplicate import.

## Scenario walkthroughs

Follow [docs/Scenario_Workflows.md](docs/Scenario_Workflows.md) for detailed customer, driver, dispatcher, and admin steps.

1. **Parcel delivery & live tracking:** Open a shipment's secure link or enter its tracking ID signed out, then progress Pending → In Transit → Delivered from Driver portal. When the assigned driver shares location, the customer sees an approximate map position from either entry point. The customer page refreshes and shows event history plus one simulated notification. Replaying the same event key creates no duplicate event or notification.
2. **Failed delivery & proof:** Record Failed with a required note. The customer page highlights the failed attempt and note; dispatcher board and daily report include the timestamp, note, failed count, and proof count. A retry preserves the earlier failed event.
3. **Daily manifest & status progression:** Import a partner CSV and review the persisted import history, row issues, and imported/skipped totals. New rows appear in the shipment table and dispatcher board with shareable customer links. Re-imported IDs are skipped while existing status and parcel details remain unchanged.

## Security notes

- All administrative and operational APIs enforce authenticated role checks on the server.
- Public tracking returns only the tracking ID, status timeline, a coarse destination area, delivery note, and notification state. Do not put sensitive details in proof notes.
- Driver coordinates require an authenticated assigned driver account (or Admin). Public customers can view coordinates rounded to three decimal places by tracking ID or secure link, only while In Transit and only when the latest fix is under two minutes old. Customer and dispatcher maps omit stale locations. Stop sharing to delete the active fix.
- Status updates and notification records share a unique event key. Database constraints prevent retries from duplicating the same event.
- User input is validated server side with Zod; database queries use Prisma parameterization.
- Use HTTPS in production, strong bootstrap passwords, least privilege, and private provider credentials.

## Tests and build

```bash
npm test
npm run lint
npm run build
```

Unit tests cover manifest CSV parsing, parcel validation, permitted status transitions, and simulated notification content. Database integration walkthroughs need a reachable PostgreSQL instance with migrations applied.

## Render deployment

1. Connect the repository to Render and use `render.yaml` as the Blueprint. Link the service to the existing `cloudroute-db` PostgreSQL instance when prompted; avoid creating a second database for a deployment of an existing workspace.
2. Set a private `ADMIN_PASSWORD` in the Render service environment. `ADMIN_EMAIL` defaults to `admin@cloudroute.local`; set it to an address controlled by your team before the first login.
3. Render uses Node 22, runs `npm ci && npm run build`, prepares migrations in the service `prestart` step, and checks `/api/health` before routing traffic. On the existing CloudRoute database, the prestart step applies the additive schema and baselines that migration in Prisma; on a new empty database, it uses `prisma migrate deploy`.
4. Verify `/api/health`, then sign in and complete the three scenario walkthroughs.

The migration is additive and keeps the existing parcel, event, notification, and GPS tables. On the existing database, prestart applies the SQL inside a transaction before recording the Prisma baseline, so existing parcels remain available. Render's current database has an empty external IP allowlist, so database reads should be performed through its private service connection; do not widen the allowlist just for external inspection.

## Existing media and artifacts

Project tutorials, advertisement video files, presentation files, and reports are retained in the repository. The Video Academy streams the full narrated MP4s from `/media/tutorial-voiceover.mp4` and `/media/advertisement-voiceover.mp4` (HTTP range requests are supported for playback). Voice-over scripts are in `docs/CloudRoute_Video_Voiceover_Scripts.md`.
