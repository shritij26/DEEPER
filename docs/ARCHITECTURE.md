# DEEPER — System Design & Architecture Documentation

## 1. High-Level Design (HLD)

DEEPER is built as a clean **modular monolith** to minimize operational complexity while maintaining strong separation of concerns and a clear horizontal scaling path.

```
┌───────────────────────────┐
│   Next.js 15 App Router   │  (Vercel)
│  React 19 · Tailwind · FM │
└─────────────┬─────────────┘
              │  HTTPS (REST) + WSS (Socket.IO)
              ▼
┌───────────────────────────┐
│   Node.js + Express API   │  (Render)
│  + Socket.IO Event Hub    │
│                           │
│  controllers/             │  HTTP translation & response envelopes
│  services/                │  Domain logic, transactions, timers
│  repositories/            │  Prisma query abstraction
│  algorithms/              │  Normalization & Laplace rarity scoring
│  sockets/                 │  Auth middleware & room event routing
│  middleware/              │  JWT, RBAC, Zod validation, rate limits
└─────────────┬─────────────┘
              │  Prisma ORM (PgBouncer / TLS)
              ▼
┌───────────────────────────┐
│    PostgreSQL Database    │  (Supabase / Docker / Local PG)
└───────────────────────────┘
```

### Communication Flows
- **REST API**: Authentication, dashboard telemetry, Daily Dive lifecycle, room creation/discovery, leaderboards (paginated), profiles, achievements, and Admin question/analytics management.
- **Socket.IO**: Real-time room presence, ready states, host controls (kick/start), synchronized question broadcast, server-time drift offsets (`serverNow` + `endsAt`), submission progress counters, early round closure, and final winner reveals.

---

## 2. Database Entity-Relationship Design

Core relational models in `backend/prisma/schema.prisma`:

- `User` 1─1 `Profile` (XP, level, streak, cumulative rarity sums, wins, avatar)
- `Question` 1─* `AcceptedAnswer` (normalized canonical text + aliases[])
- `Question` 1─* `UnrecognizedAnswer` (pending review queue for admins)
- `DailyChallenge` (`dateKey` unique UTC `YYYY-MM-DD`) 1─* `DailyParticipation` (unique `[challengeId, userId]`)
- `GameRoom` (`code` unique 6-char alphanumeric) 1─* `RoomPlayer` (unique `[roomId, userId]`, host/ready/connected flags)
- `GameRoom` 1─0..1 `GameSession` ─* `GameRound` (unique `[sessionId, roundNumber]`)
- `GameRound` 1─* `Submission` (unique `[roundId, userId]`, stores raw, normalized, validity, rarity, points)
- `GameSession` 1─* `Score` (unique `[sessionId, userId]`, cumulative rank/winner/XP)
- `User` 1─* `GameHistory` (unique `[userId, sessionId]`, indexed for daily/weekly leaderboards)
- `Achievement` 1─* `UserAchievement` (unique `[userId, achievementId]`, prevents duplicate rewards)

---

## 3. Low-Level Design (LLD)

### Authentication Flow
1. Passwords hashed with `bcryptjs` (salt rounds = 10).
2. Successful login/register signs a JWT containing `{ sub, username, role }`.
3. Token is delivered both via an `HttpOnly` cookie (`deeper_token`) and JSON payload for cross-origin Socket.IO handshakes.
4. Both Express `authenticate` middleware and Socket.IO `io.use()` verify the JWT and load user role/profile from PostgreSQL.

### Deterministic Rarity Scoring Algorithm
Zero ML. Zero paid APIs. Zero randomness.

1. **Normalization** (`src/algorithms/normalize.js`):
   - Lowercase, trim, strip diacritics, remove extra punctuation, collapse whitespace.
   - Strip leading articles (`the`, `a`, `an`).
   - Match order: `EXACT` → `ALIAS` → conservative `SPELLING_VARIANT` (bounded Levenshtein distance: 0 for ≤4 chars, 1 for 5–7 chars, 2 for ≥8 chars).
2. **Smoothed Frequency Rarity** (`src/algorithms/rarity.js`):
   $$Rarity(a) = 100 \times \left(1 - \frac{f(a) + \alpha}{N + \alpha K}\right)$$
   - `f(a)`: frequency of the matched canonical answer in the scoring pool.
   - `N`: total valid non-skipped submissions in the pool.
   - `K`: distinct valid answers in the pool.
   - `α = 1`: Laplace smoothing constant.
   - Clamped to `[0, 100]` and rounded to 1 decimal place.
   - In Multiplayer rounds where only 1 explorer answers validly (`N=1, K=1`), rarity is awarded `75.0` rather than `0.0`.
3. **Points**:
   - Valid: `round(100 + Rarity(a) × 2)` (max `300`).
   - Invalid or Skipped: `0`.

### Race Condition & Integrity Guarantees
| Hazard | Mitigation |
|---|---|
| Duplicate answer submission | DB unique constraint `@@unique([roundId, userId])` inside transaction |
| Two simultaneous host starts | Atomic `updateMany({ where: { id, status: 'WAITING' }, data: { status: 'IN_PROGRESS' } })` |
| Timer expires as final player submits | Atomic `updateMany({ where: { id, status: 'ACTIVE' }, data: { status: 'SCORING' } })` — only one caller scores & advances |
| Room capacity overflow | Capacity check runs inside Prisma transaction before `roomPlayer.upsert` |
| Daily Dive replay exploit | `@@unique([challengeId, userId])` on `DailyParticipation` blocks second attempts |
| Client clock tampering | Server stores `GameRound.endsAt` in PostgreSQL; clients display countdown using `serverNow` offset |
| Duplicate achievement XP | `@@unique([userId, achievementId])` and centralized `xpService.applyGameRewardsTx` |

---

## 4. Performance & Indexing Strategy

- `Profile`: indexed on `xp DESC`, `totalWins DESC`.
- `GameHistory`: indexed on `(userId, playedAt DESC)`, `playedAt DESC`, `(mode, playedAt DESC)` for fast Daily/Weekly `groupBy` leaderboards.
- `Submission`: indexed on `(questionId, isValid, normalizedAnswer)` and `(roundId, isValid)` for fast rarity pool aggregations.
- `GameRoom`: indexed on `(status, createdAt DESC)` for public waiting room listings.
- Leaderboards strictly use server-side pagination (`skip`/`take` + `count`).

---

## 5. Scalability Path

**Implemented Now (v1 Modular Monolith):**
- Stateless REST handlers backed by PostgreSQL.
- Clean separation between controllers, services, repositories, and socket transport.
- Dockerized frontend, backend, and PostgreSQL.

**Future Horizontal Scaling Path:**
1. Attach `@socket.io/redis-adapter` so multiple Express instances broadcast across shared rooms.
2. Move round-expiration timers from process-local `Map` to Redis delayed queues / BullMQ workers.
3. Cache hot Daily Dive rarity distributions and top leaderboard pages in Redis with short TTLs.
4. Read replicas for analytics and historical leaderboard queries.

