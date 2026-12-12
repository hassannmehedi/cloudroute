# CloudRoute — Team C Cloud Computing Project

Responsive courier logistics and parcel tracking application.

## Run locally
1. Install Node.js 20+ and PostgreSQL.
2. Copy `.env.example` to `.env` and set `DATABASE_URL`.
3. Run `npm install` and `npm start`.
4. Open `http://localhost:3000`; health endpoint: `/api/health`.

## Real notification setup
The API supports real email through SMTP (e.g. Resend SMTP or Brevo) and SMS through Twilio. Configure these environment variables in the hosting provider's secret/environment settings:

- `ENABLE_REAL_NOTIFICATIONS=true`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`
- `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`
- `PUBLIC_BASE_URL`

Never commit `.env` or expose provider secrets in the browser. For each parcel, supply the recipient's email and/or phone number when creating the parcel or importing the manifest. Phone numbers must be in E.164 format. A unique event key and unique `(event_key, channel)` database constraint prevent repeat sends for the same status event. Provider delivery results and failures are recorded in `notification_deliveries`.

If providers are not configured, notifications remain simulated. Real sends are disabled by default until provider credentials and sender identities are verified.

## Render deployment
`render.yaml` describes a Node web service and PostgreSQL database in Singapore. Connect a Git repository containing this project to Render, review current plan availability and any charges, then create/sync the Blueprint. Add SMTP/Twilio secrets in Render Environment settings, verify sender identities and test using consenting test recipients, then set `ENABLE_REAL_NOTIFICATIONS=true`.

## Secure dispatcher reports and shared driver GPS
Configure these secrets in the Render service environment before using the admin report or shared GPS features:

- `ADMIN_PASSWORD`: admin sign-in password, at least 16 characters.
- `ADMIN_SESSION_SECRET`: random session-signing secret, at least 32 characters.
- `DRIVER_LOCATION_TOKENS`: JSON object mapping each exact driver name to a unique token of at least 32 characters, for example `{"Driver A":"replace-with-a-private-token-1234567890"}`.

Generate private values with a password manager or `openssl rand -hex 32`. Do not put real secrets in source control. The Render Blueprint declares these values as `sync: false`, so they must be supplied in the service dashboard.

After redeploying, an admin signs in from Overview to view today's failed-attempt proof and the dispatcher GPS map. Each driver enters their assigned token in Driver Portal, selects one of their in-transit parcels, and explicitly starts location sharing. The server verifies that the token's driver owns the selected parcel. GPS is removed immediately when sharing is stopped; unattended fixes are hidden after two minutes and purged after 15 minutes (within one cleanup interval). Customer tracking links remain no-login.

## Included workflows
- Public no-login parcel tracking
- Dispatcher board and driver status updates
- Failed-delivery proof notes and daily reports
- Partner daily manifest CSV import with duplicate tracking ID protection
- Event idempotency and notification delivery audit log
- Three client acceptance scenarios

## Production hardening still required
Expand account lifecycle management and role-based access for all operational roles; add broader request rate limits, consent/opt-out management, phone/email validation, proof-image object storage, webhook-based delivery receipts, durable offline driver sync, monitoring, backups and load tests before real commercial use. The current app is a student project prototype and should not be used for sensitive customer data without those controls.
