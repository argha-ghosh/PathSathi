# PathSathi

Tutor-matching mobile app built with Expo SDK 54 + TypeScript + Expo Router.
Backend: Node.js + Express + PostgreSQL.

---

## Team

| Member | GitHub | Responsibility | Migration range |
|--------|--------|---------------|-----------------|
| Argha Ghosh | argha-ghosh | Starter + Tutor features | 001–099, 200–299 |
| Samiul | — | Student features | 100–199 |
| Shanjidul | — | Moderator features | 300–399 |
| Safin | — | Admin + Announcements | 400–499 |

---

## Prerequisites (clean machine)

| Tool | Version | Install |
|------|---------|---------|
| Node.js | 20 LTS | https://nodejs.org |
| npm | bundled with Node | — |
| PostgreSQL | 14+ | https://www.postgresql.org/download/ |
| Expo Go | latest | App Store / Play Store |

> **Neon users (cloud Postgres):** Create a free project at https://neon.tech.
> Copy the connection string shown in the dashboard.

---

## 1 — Clone and install

```bash
git clone https://github.com/argha-ghosh/PathSathi.git
cd PathSathi
git checkout feature/starter

# App dependencies
npm install

# Server dependencies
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

For Neon, replace the DATABASE_URL with the connection string from the Neon dashboard.
It will look like:
```
DATABASE_URL=postgresql://user:pass@ep-xxx.us-east-1.aws.neon.tech/neondb?sslmode=require
```

---

## 3 — Create the database (local PostgreSQL only)

```bash
cd server
node scripts/createdb.js
```

Neon users: skip this step — the database already exists.

---

## 4 — Run migrations and seed

```bash
cd server
npm run db:migrate   # creates all 14 tables
npm run db:seed      # inserts demo data (safe to run multiple times)
```

---

## 5 — Start the server

```bash
cd server
npm run dev          # starts with --watch for auto-restart
```

The server listens on `http://localhost:3000`.
Test it: `curl http://localhost:3000/api/health`

---

## 6 — Configure the app

Create a `.env` file in the **repo root** (next to `package.json`):

```
EXPO_PUBLIC_API_URL=http://YOUR_LOCAL_IP:3000
```

Replace `YOUR_LOCAL_IP` with your machine's local network IP (not `localhost`),
because the phone/emulator can't reach `localhost` on your laptop.

Find your IP:
- Windows: `ipconfig` → look for IPv4 Address under your Wi-Fi adapter
- macOS/Linux: `ifconfig` → look for `inet` under `en0`

If you leave this blank, the app runs on mock data with no server needed.

---

## 7 — Start the app

```bash
# From the repo root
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
| Moderator | fatima@pathsathi.com | mod123 |
| Admin | admin@pathsathi.com | admin123 |

---

## Server API overview

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | /api/health | — | Liveness check |
| POST | /api/auth/register | — | Register student or tutor |
| POST | /api/auth/login | — | Login (all roles) |
| GET | /api/auth/me | JWT | Current user |
| GET | /api/categories | — | All subjects and class levels |
| GET | /api/files/:token | — | Serve private file by signed token |
| * | /api/student/* | JWT + student | Samiul's routes |
| * | /api/tutor/* | JWT + tutor | Argha's routes |
| * | /api/moderator/* | JWT + moderator | Shanjidul's routes |
| * | /api/admin/* | JWT + admin | Safin's routes |

---

## Building a preview APK (EAS)

```bash
npx eas-cli@latest build --platform android --profile preview
```

Set `EXPO_PUBLIC_API_URL` in `eas.json` → `build.preview.env` to your deployed server URL before building.

---

## Project structure

```
PathSathi/               ← repo root (also the Expo app)
├── app/                 ← Expo Router screens
│   ├── (auth)/          ← login, register
│   ├── (student)/       ← student tabs + tutor detail
│   ├── (tutor)/         ← tutor tabs
│   ├── (admin)/         ← admin tabs
│   └── moderator/       ← moderator tabs
├── components/          ← shared UI components
├── context/             ← AuthContext (login state)
├── services/            ← API layer (api.ts = real, *Api.ts = mock fallback)
├── mocks/               ← in-memory mock data stores
├── types/               ← TypeScript types
├── constants/           ← theme, colours
└── server/              ← Express API
    ├── index.js         ← entry point
    ├── lib/             ← db pool, error handler, storage
    ├── middleware/       ← requireAuth, requireRole, validate
    ├── migrations/       ← SQL migration files
    ├── routes/          ← health, auth, categories, files, student, tutor, moderator, admin
    ├── scripts/         ← migrate.js, seed.js, createdb.js
    └── uploads/         ← private local file storage (dev only)
```
