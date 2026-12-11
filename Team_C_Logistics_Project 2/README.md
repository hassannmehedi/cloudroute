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

## Included workflows
- Public no-login parcel tracking
- Dispatcher board and driver status updates
- Failed-delivery proof notes and daily reports
- Partner daily manifest CSV import with duplicate tracking ID protection
- Event idempotency and notification delivery audit log
- Three client acceptance scenarios

## Production hardening still required
Add authentication and role-based access control, request rate limits, consent/opt-out management, phone/email validation, proof-image object storage, webhook-based delivery receipts, durable offline driver sync, monitoring, backups and load tests before real commercial use. The current app is a student project prototype and should not be used for sensitive customer data without those controls.
