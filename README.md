<<<<<<< HEAD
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
=======
# Bike-Ride-Hailing
Estate Bike Dispatch
A lightweight dispatch system for gated estates that only allow registered motorcycle riders ("bikemen") to operate inside them. Residents request a bike from their street or at the gate, and registered riders accept the job, so nobody has to stand around waiting for a bike to pass.
> **Status:** In planning and early development. Sections marked *(planned)* describe the intended design and will be finalised as each build phase lands. Working name: replace with your final product name.
---
The problem
Only registered riders may enter the estate. That keeps it secure, but residents still wait because riders cruise randomly, with no link between where riders are and where riders are needed.
This is a hub-and-spoke first/last-mile problem:
Hub: the estate gate(s), where residents connect to the main road.
Spokes: the streets inside the estate.
Outbound flow: street to gate. Inbound flow: gate to street.
Demand is directional and time-patterned (mornings mostly outbound, evenings mostly inbound), and riders often return empty after a drop. Estate Bike Dispatch matches demand to supply in real time inside a small, trusted network.
How it works
Resident taps Bike to gate or Bike from gate, sees the fixed fare, and confirms.
Dispatch offers the ride using a fallback cascade:
The resident's favourite rider (short window), if on duty and free.
The next rider in the relevant gate queue, or the nearest on-duty rider.
A broadcast to all on-duty riders. The first to accept wins.
Rider accepts, marks arrived, started and completed.
Estate admin oversees riders, fares, trips, complaints and metrics.
Riders check in to a digital FIFO queue at each gate, so inbound residents find a bike waiting and riders get fair turns.
Roles
Role	What they do
Resident	Requests rides, sees rider name, photo and plate number, keeps favourite riders, views history
Rider	Goes on/off duty, joins a gate queue, accepts or declines offers, completes rides, sees earnings
Estate admin	Registers, verifies and suspends riders; manages gates, streets, zones and fares; reviews trips, complaints and metrics
Gate security (planned)	Verifies a trip code to confirm a rider is on an active job (read-only, minimal access)
Features
MVP
Phone-number OTP login with role-based access
Estate configuration: gates, zones, streets, fixed zone-based fare table with history
Rider registration and verification (ID reference, plate number, guarantor, photo)
Rider on-duty toggle and digital gate queue (FIFO)
Street-to-gate and gate-to-street ride requests with the dispatch cascade
Ride state machine with full event logging
Resident and rider mobile-first PWA, with notifications through an adapter
Admin panel: rider management, trip log with CSV export, complaints, audit trail
Metrics dashboard and a manual pilot mode for coordinators
After the pilot (planned)
"I'm coming" pre-booking so a bike is waiting at the gate
Standing (recurring) bookings for commuters
Empty-leg matching to cut dead return trips
Ratings, favourites as a dispatch preference, peak-hour rider shifts
Trip code or QR verification at the gate
Ride lifecycle
```
REQUESTED -> OFFERED -> ACCEPTED -> ARRIVED -> IN_PROGRESS -> COMPLETED

Terminal alternatives: CANCELLED_BY_RESIDENT, CANCELLED_BY_RIDER, EXPIRED
```
Illegal transitions are rejected, and every transition is timestamped and written to an append-only event log.
Design principles
Configuration, not code. Estates, gates, streets, zones, fares, timeouts and the "riders allowed outside the gate" flag live in the database.
Works on low-end phones. Mobile-first PWA, small payloads, large tap targets, no heavy map libraries in the MVP.
Absorb existing habits. Residents who already have a rider's number can save them as a favourite and request them first.
Auditable by default. Every state change on rides, queues and rider status is logged for analytics and accountability.
Swappable channels. Notifications (web push, SMS, WhatsApp) and the OTP provider sit behind adapters.
Tech stack (default, changeable)
Area	Choice
Language	TypeScript
Framework	Next.js (App Router), mobile-first PWA
Database	PostgreSQL (Supabase or any hosted Postgres)
ORM / migrations	Prisma or Drizzle
Validation	Zod
Styling	Tailwind CSS
Testing	Vitest, plus end-to-end tests for the main flows
Getting started (planned, finalised in Phase 0)
```bash
# 1. Clone the repository
git clone <your-repo-url>
cd <your-project-folder>

# 2. Install dependencies
<package-manager> install

# 3. Configure environment variables
cp .env.example .env

# 4. Run migrations and seed demo data
<migrate-command>
<seed-command>

# 5. Start the development server
<dev-command>
```
The seed script creates one estate, two gates, six streets across three zones, a fare table, one admin, five riders and ten residents.
Environment variables (planned)
Variable	Purpose
`DATABASE_URL`	PostgreSQL connection string
`SESSION_SECRET`	Secret used to sign sessions
`OTP_PROVIDER`	`console` in development, an SMS provider in production
`PUSH_VAPID_PUBLIC_KEY` / `PUSH_VAPID_PRIVATE_KEY`	Web push keys
`STORAGE_*`	Storage adapter settings for rider photos and documents
Project structure (planned)
```
/docs
  ARCHITECTURE.md     Folder structure and ride state machine
  DECISIONS.md        Running log of decisions and reasons
/src
  /app                Routes and screens (resident, rider, admin)
  /server
    /dispatch         Dispatch cascade and ride state machine
    /queue            Gate queue logic
    /notifications    Notification adapter and templates
    /auth             OTP and session handling
  /db                 Schema, migrations, seed
/tests                Unit and end-to-end tests
```
Build roadmap
Phase	Focus
0	Scaffold, conventions and data model
1	Authentication and roles
2	Estate configuration and admin panel (part 1)
3	Rider duty and the gate queue
4	Ride request, dispatch cascade and state machine
5	Resident and rider apps, notifications
6	Admin panel (part 2): trips, complaints, safety
7	Metrics, event logging and pilot support
8	Hardening and launch readiness
9-12	Pre-booking, standing bookings, empty-leg matching, ratings and incentives
Pilot plan
Run the process manually for 2-3 weeks with a WhatsApp group and one coordinator. Log each request: time, street, direction, wait time and rider.
Use the log to set peak windows, the fare table and the number of riders needed on duty at peak.
Start in one estate with 5-10 registered riders and 20-30 willing residents.
Agree peak-hour rider coverage with the estate association before launch.
Expand to the wider estate group only after one estate is proven.
Metrics
Average wait time: street request to pickup, and gate arrival to pickup
Request acceptance rate and time-to-accept
Gate queue length by time of day
Rides by direction by hour (peak imbalance)
Share of rides that are empty-leg returns vs. paid
Share of trips through the system vs. personal numbers
Rider utilisation and earnings per on-duty hour
Security and privacy
Authorization is enforced on the server for every action. Role and estate are always taken from the session, never from client input.
Only admin-registered, active riders can go on duty or receive offers.
Phone numbers and addresses are visible only to the people who need them (the matched rider during an active ride, and admin).
OTP requests and verification attempts are rate-limited.
Critical operations (queue pops, ride acceptance) are protected against race conditions so a ride can never be double-assigned.
Known risks
Riders bypassing the app using personal numbers. Counter with value: steady requests, favourites inside the system, and fewer idle hours.
Too few riders at the busy end. Address with peak-hour commitments and standing bookings.
Estate buy-in. The residents' association is the real customer and the enforcer of the registered-riders rule, so involve them early.
Open details
Number of gates/entrances for the estate (or estate group)
Whether riders may operate only inside the estate or also on the stretch from the gate to the main road (default assumption: inside only, with the handover to outside transport at the gate)
Contributing
Work on one phase at a time and keep changes scoped to it.
Write tests for business rules (state transitions, queue ordering, dispatch cascade, permissions).
Record significant decisions in `docs/DECISIONS.md`.
Open a pull request with a short description of what changed and how to test it.
License
Add your license here.
>>>>>>> 1a02d72d7e5f2eb0dac779e19cd47a5458bb64c1
