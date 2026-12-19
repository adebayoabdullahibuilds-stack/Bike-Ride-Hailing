# Estate Ride

A mobile-first foundation for a gated-estate bike ride service. The current phase
includes the database, development seed accounts, phone OTP authentication, and
role-specific empty home screens. Ride requests, dispatch, rider administration,
and duty controls are not implemented yet.

## Requirements

- Node.js 20.9 or newer
- npm

## Run locally

1. Copy `.env.example` to `.env`.
2. Replace `OTP_HASH_SECRET` and `SESSION_SECRET` with different random secrets,
   each at least 32 characters long.
3. Install dependencies:

   ```sh
   npm install
   ```

4. Generate the Prisma client and apply migrations:

   ```sh
   npm run db:generate
   npm run db:migrate
   ```

5. Add the sample estate and development accounts:

   ```sh
   npm run db:seed
   ```

6. Start the app:

   ```sh
   npm run dev
   ```

Open `http://localhost:3000`. Enter one of the seeded phone numbers below and
request a code. In development, the six-digit OTP is printed in the server
console. Enter it to reach that account's role home.

| Role | Development phone |
| --- | --- |
| Admin | `+2348000000001` |
| Marshal | `+2348000000002` |
| Rider 1 | `+2348000000003` |
| Rider 2 | `+2348000000004` |
| Rider 3 | `+2348000000005` |
| Resident 1 | `+2348000000006` |
| Resident 2 | `+2348000000007` |
| Resident 3 | `+2348000000008` |

These are development-only accounts. OTP delivery outside development is
intentionally disabled until a provider is configured.

## Checks

```sh
npm test
npm run lint
npm run build
```

The database is SQLite at `prisma/dev.db`. `GET /api/health` checks that the
application can reach its database and returns HTTP 503 if it cannot.
