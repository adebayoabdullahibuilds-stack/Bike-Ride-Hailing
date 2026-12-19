# Estate Bike Dispatch

A lightweight dispatch foundation for residents and registered motorcycle riders in one or more gated estates.

## Phase 1

This phase adds the Next.js + TypeScript app shell, Prisma/SQLite data model, estate memberships and authorization helpers, and phone OTP request/verification scaffolding. OTP codes are printed to the development server console. No real SMS provider, estate administration, rider queue behavior, dispatch, or trip operations are included yet.

## Requirements

- Node.js 20.9 or newer
- npm

## Run locally

1. Copy `.env.example` to `.env` and set `OTP_HASH_SECRET` and `SESSION_SECRET` to distinct random values of at least 32 characters.
2. Install packages: `npm install`
3. Generate the Prisma client and create the local database: `npm run db:migrate`
4. Start the app: `npm run dev`
5. Run checks: `npm test`, `npm run lint`, and `npm run build`

The local database is stored at `prisma/dev.db`. Request an OTP with `POST /api/auth/otp/request` using JSON such as `{"phone":"+2348012345678"}`; read the code in the server console and submit it to `POST /api/auth/otp/verify` with `{"phone":"+2348012345678","code":"123456"}`.

## Project notes

- `prisma/schema.prisma` contains estate-scoped domain tables. User phone identities are global; estate access is controlled through `EstateMembership`.
- Server authorization helpers are in `src/lib/auth/session.ts`. Add server-side membership checks to every protected action in later phases.
- Provider and domain decisions are recorded in [docs/DECISIONS.md](./docs/DECISIONS.md).
