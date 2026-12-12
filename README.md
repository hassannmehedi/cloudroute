# cloudroute-local

## Secure dispatcher reports and shared driver GPS

Configure these secrets in the Render service environment before using the admin report or shared GPS features:

- `ADMIN_PASSWORD`: admin sign-in password, at least 16 characters.
- `ADMIN_SESSION_SECRET`: random session-signing secret, at least 32 characters.
- `DRIVER_LOCATION_TOKENS`: JSON object mapping each exact driver name to a unique token of at least 32 characters, for example `{"Driver A":"replace-with-a-private-token-1234567890"}`.
- `DATABASE_URL`: PostgreSQL connection string. Render supplies this when the Postgres database is linked.

Generate private values with a password manager or `openssl rand -hex 32`. Do not put real secrets in source control. The Render Blueprint declares these values as `sync: false`, so they must be supplied in the service dashboard.

After redeploying, an admin signs in from Overview to view today's failed-attempt proof and the dispatcher GPS map. Each driver enters their assigned token in Driver Portal, selects one of their in-transit parcels, and explicitly starts location sharing. The server verifies that the token's driver owns the selected parcel. GPS is removed immediately when sharing is stopped; unattended fixes are hidden after two minutes and purged after 15 minutes (within one cleanup interval). Customer tracking links remain no-login.
