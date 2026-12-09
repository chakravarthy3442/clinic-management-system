# SREE PRIYA CLINIC — Complete Ayurvedic Clinic Management System

**Tagline:** *Traditional Ayurveda, Holistic Healing.*

A production-ready, full-stack Clinic Management System built with React, TypeScript, Tailwind CSS, Express.js, Prisma ORM, and PostgreSQL. Features three strictly separated, role-based dashboards (**Admin**, **Receptionist**, **Doctor**) operating from one website, one login page, and one central PostgreSQL database with real-time WebSocket synchronization.

---

## Technology Stack

- **Frontend:** React 18, TypeScript, Tailwind CSS v4, Vite, React Router, Lucide React, Recharts, React Hook Form, Zod, jsPDF & AutoTable
- **Backend:** Node.js, Express 5, TypeScript, REST API, WebSockets (`ws`), ExcelJS, PDFKit
- **Database:** PostgreSQL 16 + Prisma ORM (25 normalized models including `Session`)
- **Security:** `bcryptjs` password hashing, HTTP-only secure session cookies backed by PostgreSQL `Session` records, CSRF Origin/Referer guard, Helmet security headers, API & login rate limiting, strict backend RBAC middleware, immutable financial & audit trails.

---

## Project Structure

```
d:\projects\clinic\
├── client/                  # React + Vite + Tailwind frontend
│   └── src/
│       ├── components/      # Reusable UI, layouts, shared clinical/billing forms
│       ├── context/         # AuthContext (with WebSocket sync), ToastContext
│       ├── lib/             # API client, INR/date formatters, PDF generators
│       └── pages/           # Admin, Receptionist, Doctor, and shared pages
├── server/                  # Node + Express + Prisma backend
│   ├── prisma/
│   │   ├── schema.prisma    # Complete relational PostgreSQL schema
│   │   ├── migrations/      # Prisma SQL migration files
│   │   ├── seed.ts          # Idempotent demo data seeder
│   │   └── resetDemo.ts     # Safely resets demo records without deleting real records
│   └── src/
│       ├── config/          # Environment validation
│       ├── lib/             # Prisma client, WebSocket hub, audit & notification helpers
│       ├── middleware/      # Session auth, RBAC guards, CSRF guard, error handler
│       ├── routes/          # Modular REST API endpoints
│       └── tests/e2e.ts     # End-to-end API + PostgreSQL verification suite
├── .env.example             # Environment variable template
└── package.json             # Workspace scripts
```

---

## Development Setup

### 1. Prerequisites
- Node.js 20+
- PostgreSQL 16+ running and accessible via `DATABASE_URL`

### 2. Environment Variables
Copy `.env.example` to `server/.env` and update `DATABASE_URL`, `SESSION_SECRET`, and temporary seed passwords if needed:
```env
DATABASE_URL="postgresql://postgres@localhost:5433/sree_priya_clinic?schema=public"
PORT=4000
NODE_ENV=development
CLIENT_URL="http://localhost:5173"
SESSION_SECRET="replace-with-a-strong-random-secret"
```

### 3. Install Dependencies
```bash
npm run install:all
```

### 4. Run Database Migrations & Seed Demo Data
```bash
cd server
npx prisma migrate dev
npm run db:seed
```
To reset only demo data later without removing real clinic records:
```bash
npm run db:reset-demo
```

### 5. Start Development Servers (API + Web)
From the project root:
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:4000`

---

## Development Test Credentials (Development Only)

All users sign in at the single login page (`/login`). Roles are verified on the backend and redirected automatically:

| Role | Email | Default Dev Password (from `server/.env`) | Redirect Path |
| :--- | :--- | :--- | :--- |
| **ADMIN** | `admin@sreepriyaclinic.com` | `Admin@Clinic2026!` | `/admin/dashboard` |
| **RECEPTIONIST** | `reception@sreepriyaclinic.com` | `Reception@Clinic2026!` | `/receptionist/dashboard` |
| **DOCTOR** | `doctor@sreepriyaclinic.com` | `Doctor@Clinic2026!` | `/doctor/dashboard` |

> **Security Note:** Change all passwords and set a strong `SESSION_SECRET` via environment variables before deploying to production. Never hardcode production credentials.

---

## Running End-to-End Tests
```bash
npm run test:e2e
```
Verifies all 3 login roles, RBAC protections, patient registration, double-booking prevention, live queue check-in, doctor consultation & Ayurvedic prescription creation, billing & partial/full payments, and PostgreSQL persistence.

---

## Online / Production Deployment

The Express backend automatically serves the built React SPA (`client/dist`) and handles WebSocket (`/ws`) and REST API (`/api/*`) traffic on a **single unified origin**.

### Option A: Deploy with Render (`render.yaml`)
1. Push this repository to GitHub/GitLab.
2. Create a new **Blueprint** on Render pointing to the repo — [`render.yaml`](render.yaml) provisions PostgreSQL 16 + the Node web service with health check `/api/health`.
3. Update `CLIENT_URL` in Render env vars to your live `https://...` URL, then run `npx --prefix server prisma db seed` (or create your production admin account) once.

### Option B: Deploy with Docker / Docker Compose (`Dockerfile` + `docker-compose.yml`)
1. Set `POSTGRES_PASSWORD`, `SESSION_SECRET`, and `CLIENT_URL` in your server environment.
2. Start PostgreSQL + the unified production container:
   ```bash
   docker compose up -d --build
   ```
3. Initialize seed data if needed:
   ```bash
   docker compose exec app npm --prefix server run db:seed
   ```

### Option C: Manual VPS / Cloud Node Hosting
1. Provision a managed PostgreSQL instance with TLS enabled and automated encrypted daily backups.
2. Configure production environment variables (`NODE_ENV=production`, HTTPS `CLIENT_URL`, strong `SESSION_SECRET`, and `DATABASE_URL`).
3. Build backend and frontend:
   ```bash
   npm run build
   ```
4. Apply migrations and start:
   ```bash
   npx --prefix server prisma migrate deploy --schema server/prisma/schema.prisma
   npm start
   ```
5. Terminate HTTPS via Nginx / Caddy / Cloud Load Balancer forwarding `/api`, `/ws`, and `/` to port `4000`. (`trust proxy` is enabled so `Secure` HTTP-only cookies and rate limiting work behind TLS proxies.)
