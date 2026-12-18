# CampusHub

An edtech platform where instructors publish courses and students buy, watch and review them.

> Work in progress. Built phase by phase as a learning project.

## Tech stack

- **Frontend:** React 18, Vite, React Router v6, TanStack Query, Axios, Tailwind CSS
- **Backend:** Node.js, Express 5, Zod
- **Database:** PostgreSQL (Docker) with Prisma ORM
- **Auth:** JWT access + refresh tokens (httpOnly cookie), bcrypt
- **Payments:** Razorpay (test mode)
- **Media:** Cloudinary signed uploads
- **Testing:** Jest + Supertest

## Project structure

```
campushub-edtech/
├── client/            # React app (Vite) - http://localhost:5173
├── server/            # Express API     - http://localhost:5000
│   ├── prisma/        # schema + migrations
│   ├── src/
│   │   ├── config/    # env validation, prisma client
│   │   ├── middleware/
│   │   ├── modules/   # one folder per feature: routes -> controller -> service
│   │   ├── utils/
│   │   ├── app.js     # builds the express app (imported by tests)
│   │   └── server.js  # starts listening
│   └── tests/
└── docker-compose.yml # local PostgreSQL
```

## Local setup

**Requirements:** Node.js 20+, Docker Desktop

```bash
# 1. Install dependencies (client + server, via npm workspaces)
npm install

# 2. Create env files
cp server/.env.example server/.env
cp client/.env.example client/.env

# 3. Start PostgreSQL (runs on host port 5433)
docker compose up -d

# 4. Run client + server together
npm run dev
```

Check that it works:

- API health: http://localhost:5000/api/v1/health
- App: http://localhost:5173 (shows API and database status)

## Scripts (run from the root folder)

| Command                     | What it does                                       |
| --------------------------- | -------------------------------------------------- |
| `npm run dev`               | Starts server (nodemon) and client (Vite) together |
| `npm test`                  | Runs backend tests                                 |
| `npm run lint`              | Lints server and client                            |
| `npm run format`            | Formats code with Prettier                         |
| `npm run db:up` / `db:down` | Starts / stops the Postgres container              |

## API

| Method | Route            | Description             |
| ------ | ---------------- | ----------------------- |
| GET    | `/api/v1/health` | API and database status |

_More endpoints are added in later phases._

## Roadmap

- [x] Phase 0 - Project setup
- [ ] Phase 1 - Database schema & seed
- [ ] Phase 2 - Auth backend
- [ ] Phase 3 - Auth frontend
- [ ] Phase 4 - Courses backend
- [ ] Phase 5 - Cloudinary media
- [ ] Phase 6 - Courses frontend
- [ ] Phase 7 - Enrollment & course player
- [ ] Phase 8 - Razorpay payments
- [ ] Phase 9 - Ratings & reviews
- [ ] Phase 10 - Dashboards
- [ ] Phase 11 - Hardening
- [ ] Phase 12 - Docs & demo
