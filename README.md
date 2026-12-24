# DEEPER

> **Explore the unknown. Think beyond the obvious.**

DEEPER is a competitive, full-stack cosmic exploration trivia platform built on open-ended rarity scoring. Players don't just answer correctly — they search beyond obvious answers to earn higher rarity scores, unlock deeper sectors of space, and climb global leaderboards.

---

## Features

- **Daily Dive**: One shared 7-round challenge per UTC date (25s per round), deterministic rarity against the daily population, full refresh/disconnect recovery, strict single-attempt enforcement.
- **Multiplayer Arena (2–5 players)**: Private rooms with 6-character codes, optional passwords, host controls (ready/kick/start), synchronized questions, server-authoritative timers, early round closing, live round reveals, and animated winner announcements over Socket.IO.
- **Deterministic Rarity Engine (No ML / No Paid APIs)**: Answer normalization, curated alias & conservative spelling variant matching, Laplace-smoothed frequency scoring:
  `Rarity(a) = 100 × (1 − (f(a) + α) / (N + αK))`, `Points = 100 + 2 × Rarity(a)` (max 300).
- **Cosmic Progression & Gamification**: 6 unlockable space sectors, XP/leveling, Daily Dive streaks, 8 database-backed achievements, player profiles, and avatars.
- **Global Leaderboards**: Daily, Weekly, and All-Time tabs with server-side pagination and current-player rank highlight.
- **Admin Mission Control**: Question bank CRUD, accepted answers & aliases management, unrecognized answer review queue, and Recharts analytics.
- **80 Curated Questions** across 10 categories (Animals, Geography, Science, Technology, History, Entertainment, Sports, Food, Nature, General Knowledge).

---

## Tech Stack

- **Frontend**: Next.js 15 (App Router, JavaScript), React 19, Tailwind CSS, Framer Motion, Lucide React, Recharts, Socket.IO Client
- **Backend**: Node.js, Express, JavaScript, Socket.IO, JWT, bcryptjs, Zod, Helmet, express-rate-limit
- **Database**: PostgreSQL + Prisma ORM
- **Testing**: Jest, Supertest, Socket.IO integration tests, Playwright E2E
- **Infrastructure**: Docker & Docker Compose, GitHub Actions CI, Vercel (frontend), Render (backend), Supabase PostgreSQL (DB)

---

## Local Development

### Option 1: Docker Compose (recommended for clean setup)

```bash
docker compose up --build
```

Then seed the database once:

```bash
docker compose exec backend node prisma/seed.js
```

### Option 2: Run Frontend & Backend Directly

Prerequisites: Node.js 20+ and PostgreSQL 15+.

1. **Backend**
   ```bash
   cd backend
   cp .env.example .env   # edit DATABASE_URL as needed
   npm install
   npx prisma generate
   npx prisma migrate deploy
   node prisma/seed.js
   npm run dev
   ```
   API runs at `http://localhost:5000` (health check: `http://localhost:5000/api/health`).

2. **Frontend**
   ```bash
   cd frontend
   cp .env.example .env.local
   npm install
   npm run dev
   ```
   App runs at `http://localhost:3000`.

### Seeded Demo Accounts (Development)
- **Admin**: `admin@deeper.game` / `Admin@Deeper2026!`
- **Explorer**: `nova@deeper.game` / `Explorer@2026!`

---

## Running Tests

```bash
# Backend unit + REST integration + Socket.IO real-time tests
cd backend && npm test

# Frontend production build check
cd frontend && npm run build

# Playwright E2E smoke tests (with frontend + backend running)
cd frontend && npm run test:e2e
```

---

## Free-Tier Deployment Guide

1. **Database (Supabase PostgreSQL)**
   - Create a free project on Supabase.
   - Copy the Transaction Pooler URL into `DATABASE_URL` and Direct Connection URL into `DIRECT_URL`.
2. **Backend (Render)**
   - Deploy using the included `render.yaml` (`rootDir: backend`).
   - Set env vars: `DATABASE_URL`, `DIRECT_URL`, `FRONTEND_URL`, `CORS_ORIGINS`, `JWT_SECRET`.
   - Note: Render free tier spins down after inactivity; cold starts take ~30–50 seconds.
   - Run seed once from Render Shell: `node prisma/seed.js`.
3. **Frontend (Vercel)**
   - Import repository, set Root Directory to `frontend`.
   - Set `NEXT_PUBLIC_API_URL=https://<your-render-url>/api` and `NEXT_PUBLIC_SOCKET_URL=https://<your-render-url>`.

---

## Documentation

See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) for HLD, LLD, ER design, race-condition handling, indexing strategy, and horizontal scaling path.

