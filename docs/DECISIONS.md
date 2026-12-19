# Decisions

## Phase 1 foundation

- **Next.js App Router with TypeScript:** gives the PWA a small server-rendered baseline and server-side API handlers without introducing a separate web server.
- **Prisma with SQLite for local development:** provides a typed relational model that can be used locally; deployment can move to a server database in a later phase.
- **Estate ownership is explicit in the schema:** all estate-domain records include `estateId`, including queue entries and the append-only domain event log. User phone identity is global so one person can belong to more than one estate through memberships.
- **Phone OTP uses a provider interface:** development prints codes through a console provider. Production intentionally fails until a real OTP provider is configured; no vendor integration is assumed.
- **OTP records store keyed hashes, not plaintext codes:** codes expire after five minutes and verification is limited to five attempts. Request throttling and an external delivery provider remain deployment concerns.
- **Sessions are signed, HTTP-only cookies:** authorization reads the user's estate membership and role from the database instead of trusting a role claim supplied by the browser.
- **Fares use minor currency units:** this avoids floating-point amounts; each origin/destination zone pair has a fixed fare row in NGN.
- **Ride status history is append-only:** ride status operations in a later phase must write `RideEvent` rows; SQLite triggers reject event updates and deletes.
- **Role homes are estate-scoped:** a user must have the matching estate membership to view that role's home route.
- **Development accounts are seeded explicitly:** OTP verification only authenticates users provisioned with an estate membership; it does not create accounts from arbitrary phone numbers.
