# PathSathi

Tutor-matching mobile app. Expo SDK 54 + TypeScript + Expo Router frontend, Node.js + Express + PostgreSQL backend.

---

## Repository layout

```
PathSathi/               ← repo root
├── app/                 ← Expo project (run all expo/npm commands from here)
│   ├── app/             ← Expo Router screens
│   │   ├── (auth)/
│   │   ├── (student)/
│   │   ├── (tutor)/
│   │   ├── (admin)/
│   │   └── moderator/
│   ├── components/
│   ├── context/         ← AuthContext
│   ├── services/        ← api.ts (real) + *Api.ts (mock fallbacks)
│   ├── mocks/
│   ├── types/
│   ├── constants/
│   ├── hooks/
│   ├── utils/
│   ├── assets/
│   ├── app.json
│   ├── package.json
│   └── tsconfig.json
└── server/              ← Express API (run all node/npm commands from here)
    ├── lib/             ← db pool, error handler, storage
    ├── middleware/      ← requireAuth, requireRole, validate, validateId
    ├── migrations/      ← SQL files (001 = starter; members use 100-499)
    ├── routes/          ← health, auth, categories, files, student, tutor, moderator, admin
    ├── scripts/         ← migrate.js, seed.js, createdb.js
    ├── uploads/         ← private local storage (dev only, not committed)
    ├── index.js
    └── package.json
```

---

## Team

| Member | GitHub | Responsibility | Migration range |
|--------|--------|---------------|-----------------|
| Argha Ghosh | argha-ghosh | Starter + Tutor features | 001–099, 200–299 |
| Samiul | — | Student / Posts features | 100–199 |
| Shanjidul | — | Moderator features | 300–399 |
| Safin | — | Admin + Announcements | 400–499 |

---

## Prerequisites (clean machine)

| Tool | Version | Install |
|------|---------|---------|
| Node.js | 20 LTS | https://nodejs.org |
| PostgreSQL | 14+ | https://www.postgresql.org/download/ |
| Expo Go | latest | App Store / Play Store |

> **Neon users (cloud Postgres):** Create a free project at https://neon.tech.
> Copy the connection string shown in the dashboard.

---

## 1 — Clone and install

```bash
git clone https://github.com/argha-ghosh/PathSathi.git
cd PathSathi/PathSathi

# App dependencies (run from app/)
cd app
npm install
cd ..

# Server dependencies (run from server/)
cd server
npm install
cd ..
```

---

## 2 — Configure the server

```bash
cd server
cp .env.example .env
```

Open `server/.env` and set:

```
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/pathsathi
JWT_SECRET=any_long_random_string
```

For Neon, replace DATABASE_URL with your Neon connection string:
```
DATABASE_URL=postgresql://user:pass@ep-xxx.us-east-1.aws.neon.tech/neondb?sslmode=require
```

---

## 3 — Create the database (local PostgreSQL only)

```bash
cd server
node scripts/createdb.js
```

Neon users: skip this — the database is created for you.

---

## 4 — Run migrations and seed

```bash
cd server
npm run db:migrate   # creates all 14 tables
npm run seed         # inserts demo data (safe to run multiple times)
```

---

## 5 — Start the server

```bash
cd server
npm run dev
```

Server listens on `http://localhost:3000`.
Quick check: open `http://localhost:3000/api/health` in your browser.

**Uploaded documents:** by default they are saved in `server/uploads/`. Free hosts delete local files on restart, so for a deployed server set `STORAGE_BUCKET`, `STORAGE_ENDPOINT` and the AWS keys in `server/.env` (see `.env.example`) to use S3-compatible cloud storage instead.

---

## 6 — Configure the app

Create `app/.env`:

```
EXPO_PUBLIC_API_URL=http://YOUR_LOCAL_IP:3000
```

Replace `YOUR_LOCAL_IP` with your machine's LAN IP (not `localhost` — the phone can't reach that).

- Windows: `ipconfig` → IPv4 Address under Wi-Fi
- macOS/Linux: `ifconfig` → `inet` under `en0`

Leave this blank to run on mock data with no server needed.

---

## 7 — Start the app

```bash
cd app
npm start
```

Scan the QR code with Expo Go (Android) or the Camera app (iOS).

---

## Demo credentials

| Role | Email | Password |
|------|-------|----------|
| Student | rahim@example.com | password123 |
| Tutor (approved) | arif@example.com | password123 |
| Tutor (pending) | mitu@example.com | password123 |

The seed also creates one moderator and one admin account. Their first passwords
are only for local development. Change both before the server is online:

```bash
cd server
npm run set-password -- admin@pathsathi.com
npm run set-password -- fatima@pathsathi.com
```

---

## Server API overview

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | /api/health | — | Liveness check + DB ping |
| POST | /api/auth/register | — | Register student or tutor |
| POST | /api/auth/login | — | Login all roles (403 if suspended/banned) |
| GET | /api/auth/me | JWT | Current user |
| GET | /api/categories | — | All subjects and class levels |
| GET | /api/files/:token | — | Serve private file by signed token |
| * | /api/posts/* | JWT + student | Samiul's routes |
| * | /api/tutors/* | JWT + tutor | Argha's routes |
| * | /api/moderation/* | JWT + moderator | Shanjidul's routes |
| * | /api/admin/* | JWT + admin | Safin's routes |

---

## Adding routes (for teammates)

Each feature router file already exists and is mounted. Open your file and add routes:

```js
// Example in server/routes/student.js  (Samiul)
const requireAuth  = require('../middleware/requireAuth');
const requireRole  = require('../middleware/requireRole');
const validateId   = require('../middleware/validateId');
const pool         = require('../lib/db');

// Literal paths first
router.get('/mine', requireAuth, requireRole('student'), async (req, res, next) => {
  // GET /api/posts/mine
});

// Param paths after — validateId skips this handler if :id is not a UUID
router.get('/:id', validateId, requireAuth, async (req, res, next) => {
  // GET /api/posts/:id
});
```

Add your migration files in `server/migrations/` using your number range.

---

## Deploying the server (Render, free plan)

Create a **Web Service** from this repository:

| Setting | Value |
|---------|-------|
| Branch | `main` |
| Root directory | `PathSathi/server` |
| Build command | `npm ci` |
| Start command | `npm start` |
| Health check path | `/api/health` |

Environment variables, typed in the Render dashboard and never committed:
`NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET` (a new long random string),
`JWT_EXPIRES_IN=7d`, and the storage values from `.env.example`.

Run `npm run db:migrate` against the same database before each new version.
The free plan sleeps after 15 minutes without use, so the first request can take about a minute.

---

## Building a preview APK (EAS)

```bash
cd app
npx eas-cli@latest build --platform android --profile preview
```

Set `EXPO_PUBLIC_API_URL` in `app/eas.json` → `build.preview.env` to your deployed server URL before building.
