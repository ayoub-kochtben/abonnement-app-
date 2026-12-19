# Abonex — Subscription Management Platform

Abonex is a standalone, reusable **subscription management module** made of three parts:

| Part | Stack | Who uses it |
|---|---|---|
| [`backend/`](backend/) | Node.js · Express · TypeScript · Prisma (PostgreSQL) · BullMQ (Redis) | REST API under `/v1` |
| [`backoffice/`](backoffice/) | React 18 · TypeScript · Vite | Administrators and supervisors |
| [`mobile/`](mobile/) | Flutter (Android / iOS / Web) | Beneficiaries (subscribers) and field managers |

The platform covers the whole subscription lifecycle: offer catalogue and pricing, promotions, subscription requests and payments (online and offline cash collection), daily reconciliation, field-manager recruitment and mentoring, zones and saturation analysis, loyalty points and referrals, group subscriptions, notifications and a full audit log.

---

## Screenshots

### Sign-in
![Back-office sign-in](docs/screenshots/login.png)

### Administrator — Dashboard
Real-time indicators: managers, supervisors, trainees, applications, requests, active subscriptions, pending payments, offers and zones.

![Administrator dashboard](docs/screenshots/admin-dashboard.png)

### Administrator — Offers & pricing
Create, edit and archive subscription types; every price change is kept in a price history.

![Offers and pricing](docs/screenshots/admin-offers.png)

### Administrator — Field managers
![Field managers](docs/screenshots/admin-managers.png)

### Administrator — Subscription requests
![Subscription requests](docs/screenshots/admin-requests.png)

### Administrator — Zones & saturation
![Zones and saturation](docs/screenshots/admin-zones.png)

### Administrator — Audit log
![Audit log](docs/screenshots/admin-audit.png)

### Supervisor — Dashboard
![Supervisor dashboard](docs/screenshots/supervisor-dashboard.png)

### Supervisor — Daily reconciliation of offline payments
![Supervisor reconciliation](docs/screenshots/supervisor-reconciliation.png)

---

## Features

**Administrator (back-office)**
- Dashboard with platform-wide KPIs, recent requests and applications
- Offer catalogue: create, edit, archive, add a new price while keeping the price history
- Promotions
- Field-manager and supervisor accounts, mentor assignment
- Manager applications review and exceptional assignment arbitration
- Zones: create, split, saturation analysis
- Audit log of every sensitive action

**Supervisor (back-office)**
- Team-scoped dashboard and team view
- Applications and requests of the team
- Zone saturation reporting
- Daily reconciliation of offline cash collections

**Beneficiary (mobile)**
- Browse offers and subscribe
- View and manage the current subscription
- Group subscriptions, loyalty points and referral codes
- Notifications
- Apply to become a field manager

**Field manager (mobile)**
- Portfolio of subscribers
- Offline cash collection with geolocation
- Co-opt candidates, mentoring, applications

**Backend**
- Layered / hexagonal architecture, one module per domain (`offres`, `gestionnaires`, `demandes`, `fidelite`, `notifications`, `audit`, `backoffice`, `auth`)
- JWT authentication with scrypt-hashed passwords and role-based middleware
- Scheduled jobs with BullMQ: request expiry, D-3 reminders, grace period, trial end, downgrades, pause resume, weekly zone saturation, daily reconciliation, mentoring deadlines
- Jest tests for business rules

---

## Project structure

```
abonnement-app/
├── backend/        # REST API (Express + Prisma)
│   ├── prisma/     # schema, migrations, demo seed
│   └── src/
│       ├── common/     # auth middleware, error handler, audit, pagination
│       ├── modules/    # domain modules (routes + services)
│       └── jobs/       # BullMQ scheduler
├── backoffice/     # React admin / supervisor web app
├── mobile/         # Flutter app for beneficiaries and field managers
└── docs/screenshots/
```

---

## Getting started

### Prerequisites
- Node.js ≥ 18
- PostgreSQL ≥ 14
- Redis ≥ 6
- Flutter SDK ≥ 3.3 (only for the mobile app)

The quickest way to get PostgreSQL and Redis is Docker:

```bash
docker run -d --name abonex-pg -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=abonnements -p 5432:5432 postgres:16-alpine
docker run -d --name abonex-redis -p 6379:6379 redis:7-alpine
```

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env        # adjust DATABASE_URL, JWT_SECRET, REDIS_URL
npx prisma generate
npx prisma migrate deploy
npm run prisma:seed         # loads the demo data set
npm run dev                 # http://localhost:4000/v1  (GET /v1/health)
```

### 2. Back-office

```bash
cd backoffice
npm install
npm run dev                 # http://localhost:5173
```

Set `VITE_API_URL` to point to another API (default `http://localhost:4000/v1`).

### 3. Mobile app

```bash
cd mobile
flutter pub get
flutter run
```

See [`mobile/README.md`](mobile/README.md) for the API URL and geolocation permission setup.

### Tests

```bash
cd backend
npm test
```

---

## Demo accounts

Created by `npm run prisma:seed` (can be customised through the `SEED_*` variables in `backend/.env`):

| Role | E-mail | Password |
|---|---|---|
| Administrator | `admin@abonnements.local` | `Admin@12345` |
| Supervisor | `superviseur@abonnements.local` | `Super@12345` |
| Beneficiary | `beneficiaire-demo@abonnements.local` | `Beneficiaire@123` |
| Field manager | `gestionnaire-demo@abonnements.local` | `Gestionnaire@123` |

> These credentials are for local demos only — change them and `JWT_SECRET` before any real deployment.

---

## More documentation (French)
- [`backend/README.md`](backend/README.md) — API, authentication, architecture
- [`BACKOFFICE_GUIDE.md`](BACKOFFICE_GUIDE.md) — back-office guide
- [`DEMO_DATA_GUIDE.md`](DEMO_DATA_GUIDE.md) — demo data set
- [`NEXT_STEPS.md`](NEXT_STEPS.md) — roadmap
