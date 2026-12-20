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

## Resident app foundation

- **The resident dashboard stays on the authenticated estate-role route:** its server-side data is loaded only after `requireEstatePageRole` confirms resident membership for that estate.
- **Journey options come from estate configuration:** a resident's registered `STREET` home zone is paired with configured `GATE` and `MAIN_ROAD` zones; only an active fare for the exact direction is shown.
- **Booking remains unavailable in this phase:** the dashboard previews configured routes and fares but does not create ride requests or imply rider availability.

## Biker app Phase 1

- **The biker home is a separate estate-scoped route:** rider membership and profile data are checked independently from the resident experience.
- **Duty, availability, approval, coverage and operating zone remain separate state:** going on duty never marks a rider free; turning duty off preserves a busy rider's active assignment.
- **Coverage is persisted on the rider profile:** `ASSIGNED_ZONE` is the default; `ENTIRE_ESTATE` is still restricted to the rider's estate. Coverage and zone changes are blocked while on duty or during an active trip.
- **Incoming dispatch is not implemented:** server-side eligibility is available for future dispatch use, but this phase does not deliver requests or manage active trips.
