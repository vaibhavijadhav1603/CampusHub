# CampusHub

A full-stack edtech platform. Instructors create and sell video/PDF courses, and students buy them with Razorpay, watch lectures, track progress and leave reviews. An admin can moderate courses.

Built with **React 18 · Express 5 · PostgreSQL · Prisma · Razorpay · MinIO (S3)**. It runs entirely on localhost.

---

## Features

**Students**

- Browse the catalog with search, category, level and price filters, sorting and pagination
- Enroll in free courses instantly, or buy paid courses with Razorpay (test mode)
- Course player with a curriculum sidebar, video/PDF lectures, "mark complete" and a progress bar
- My Learning page with progress % for every enrolled course
- Rate and review courses they're enrolled in (one review each, editable)

**Instructors**

- Four-step course wizard: details → thumbnail → sections & lectures → publish
- Uploads go straight from the browser to S3-compatible storage (MinIO) with a progress bar, using presigned POST policies
- Dashboard with revenue, student count, average rating and a 6-month revenue chart

**Admins**

- Platform stats, a searchable users table, a courses table with one-click unpublish

**Engineering**

- JWT access tokens (15 min, kept in memory) and **rotating refresh tokens** in an httpOnly cookie, with reuse detection
- Server-side Razorpay signature verification, plus an **idempotent** webhook
- Ratings recomputed **inside a transaction with a row lock**, so concurrent reviews can't produce a wrong average
- Zod validation, a central error handler, helmet, a CORS whitelist and rate limiting
- **65 Jest + Supertest tests** against real (separate) Postgres and MinIO test instances

## Tech stack

| Layer    | Choice                                                                                   |
| -------- | ---------------------------------------------------------------------------------------- |
| Frontend | React 18, Vite, React Router v6, TanStack Query, Axios, Tailwind CSS v4, react-hot-toast |
| Backend  | Node.js 20+, Express 5, Zod                                                              |
| Database | PostgreSQL 16 (Docker), Prisma ORM 6 with migrations                                     |
| Auth     | JWT + rotating refresh tokens (httpOnly cookie), bcrypt                                  |
| Payments | Razorpay Orders API + Checkout.js + webhook (test mode)                                  |
| Storage  | MinIO (S3-compatible, Docker) with presigned POST uploads via the AWS SDK v3             |
| Testing  | Jest, Supertest                                                                          |

---

## Local setup

**Requirements:** Node.js 20+, Docker Desktop (running)

```bash
npm run setup   # installs packages, creates .env files, starts Postgres, migrates, seeds
npm run dev     # starts API (localhost:5000) and React app (localhost:5173) together
```

Open **http://localhost:5173**.

### Demo accounts (password for all: `Password@123`)

| Role       | Email                                               |
| ---------- | --------------------------------------------------- |
| Admin      | admin@campushub.dev                                 |
| Instructor | ananya@campushub.dev, rahul@campushub.dev           |
| Student    | priya@, arjun@, sneha@, karan@, meera@campushub.dev |

### File storage (MinIO): no account needed

Thumbnails, videos and PDFs are stored in **MinIO**, an S3-compatible storage server that `docker compose` starts next to Postgres. Uploads work out of the box.

- Thumbnails are public. Lecture videos and PDFs are **private** and only load through signed, expiring links from the API.
- Browse stored files in the MinIO console at **http://localhost:9001** (user `campushub`, password `campushub-secret`).
- Limits: images 5 MB (jpg/png/webp), videos 200 MB (mp4/webm/mov), PDFs 20 MB.
- To use real AWS S3 instead, change the `S3_*` values in `server/.env`. No code changes are needed.

### Payments: demo mode or Razorpay

**Demo mode (default, no account needed).** With no Razorpay keys set, "Buy" opens a built-in **demo checkout** and no real money moves. The server still creates the order, a local demo gateway signs the payment with HMAC-SHA256, and the normal `/payments/verify` endpoint checks the signature and enrolls the student. Demo mode is never enabled when `NODE_ENV=production`.

Each seeded student still has one course they haven't bought. For example, log in as `priya@campushub.dev` and buy _System Design for Interviews_.

**Real Razorpay (test mode):** go to [dashboard.razorpay.com](https://dashboard.razorpay.com), switch to **Test Mode**, then API Keys. Put the keys in `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` in `server/.env` and restart `npm run dev`. Pay with test card `4111 1111 1111 1111`, any future expiry, any CVV. You can also use test UPI `success@razorpay`.

> **Ports:** Postgres 5433 (not 5432, so it doesn't clash with a Postgres installed locally), MinIO API 9000, MinIO console 9001.

### Scripts (run from the repo root)

| Command                           | What it does                                                   |
| --------------------------------- | -------------------------------------------------------------- |
| `npm run setup`                   | First-time setup (see above)                                   |
| `npm run dev`                     | API + client with hot reload                                   |
| `npm test`                        | Backend test suite (uses the `campushub_test` database)        |
| `npm run lint` / `npm run format` | ESLint / Prettier                                              |
| `npm run db:up` / `db:down`       | Start / stop the Postgres container                            |
| `npm run db:migrate`              | Create and apply a new migration after editing `schema.prisma` |
| `npm run db:seed`                 | Wipe the database and reload the demo data                     |

---

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI[React app<br/>TanStack Query + Axios]
        RZP[Razorpay Checkout.js]
    end

    subgraph "Express API (localhost:5000)"
        MW[helmet · CORS · rate limit<br/>auth · requireRole · Zod validate]
        R[routes → controllers → services]
        EH[central error handler]
    end

    DB[(PostgreSQL<br/>via Prisma)]
    S3[(MinIO<br/>S3-compatible storage)]
    RZPAPI[Razorpay API]

    UI -- "/api/v1 (Vite proxy)" --> MW --> R --> DB
    R --> EH
    UI -- "1. ask for presigned upload" --> R
    UI -- "2. upload file directly" --> S3
    UI -- "3. load videos / PDFs" --> S3
    UI --> RZP --> RZPAPI
    R -- "create order" --> RZPAPI
    RZPAPI -. "webhook (signed)" .-> R
```

Each backend feature lives in `server/src/modules/<feature>/` and follows **routes → controller → service**:

- **routes:** URL, middleware chain and Zod schemas
- **controller:** reads `req`, calls the service, writes `res`. No business logic.
- **service:** business rules and database access. Easy to unit-test and reuse.

### Payment flow

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as API
    participant R as Razorpay
    participant D as DB

    B->>A: POST /payments/create-order { courseId }
    A->>D: read price (never trust the client)
    A->>R: orders.create(amount)
    A->>D: Payment(status=CREATED)
    A-->>B: orderId, amount, keyId
    B->>R: Checkout.js - student pays
    R-->>B: order_id, payment_id, signature
    B->>A: POST /payments/verify
    A->>A: HMAC-SHA256(order_id|payment_id, key_secret)<br/>timingSafeEqual
    A->>D: transaction: Payment→PAID + Enrollment (ON CONFLICT DO NOTHING)
    R-->>A: webhook payment.captured (backup path, same idempotent function)
```

### Auth flow

1. Login returns an **access token** (JWT, 15 min) in the JSON body. The client keeps it **in memory only**. The response also sets a **refresh token** (random 64 bytes) as an `httpOnly; SameSite=Strict` cookie scoped to `/api/v1/auth`.
2. The DB stores only the **SHA-256 hash** of the refresh token.
3. When an API call returns 401, the Axios interceptor calls `/auth/refresh` once and retries the call. Concurrent 401s share one refresh request.
4. Each refresh **revokes the old token and issues a new one** (rotation). If a revoked token is ever used again, every session for that user is revoked (reuse detection).

## Database (ER diagram)

```mermaid
erDiagram
    User ||--o{ RefreshToken : has
    User ||--o{ Course : teaches
    User ||--o{ Enrollment : has
    User ||--o{ Payment : makes
    User ||--o{ Review : writes
    User ||--o{ LectureProgress : tracks
    Course ||--o{ Section : contains
    Section ||--o{ Lecture : contains
    Course ||--o{ Enrollment : has
    Course ||--o{ Payment : for
    Course ||--o{ Review : receives
    Lecture ||--o{ LectureProgress : completed_in

    User {
        uuid id PK
        string email UK
        string passwordHash
        enum role "STUDENT|INSTRUCTOR|ADMIN"
    }
    Course {
        uuid id PK
        uuid instructorId FK
        string slug UK
        int priceInPaise
        bool isPublished
        decimal avgRating
        int ratingCount
    }
    Section {
        uuid id PK
        uuid courseId FK
        int position
    }
    Lecture {
        uuid id PK
        uuid sectionId FK
        enum type "VIDEO|PDF"
        string mediaUrl
        bool isPreview
    }
    Enrollment {
        uuid id PK
        uuid userId FK
        uuid courseId FK
    }
    Payment {
        uuid id PK
        string razorpayOrderId UK
        int amountInPaise
        enum status "CREATED|PAID|FAILED"
    }
    Review {
        uuid id PK
        int rating "1-5"
        string comment
    }
    LectureProgress {
        uuid userId PK
        uuid lectureId PK
    }
    RefreshToken {
        uuid id PK
        string tokenHash UK
        datetime expiresAt
        datetime revokedAt
    }
```

Unique constraints: `Enrollment(userId, courseId)` and `Review(userId, courseId)`. Indexes cover the catalog sorts (`isPublished + createdAt/avgRating/priceInPaise`), `Review(courseId, createdAt)` and `Payment(courseId, status)`.

---

## API reference

Base URL: `http://localhost:5000/api/v1`. Errors always look like `{ "success": false, "message": "...", "errors"?: [{ field, message }] }`.

| Method         | Endpoint                       | Access                   | Description                                                               |
| -------------- | ------------------------------ | ------------------------ | ------------------------------------------------------------------------- |
| GET            | `/health`                      | Public                   | API and DB status                                                         |
| POST           | `/auth/register`               | Public                   | Sign up as STUDENT or INSTRUCTOR                                          |
| POST           | `/auth/login`                  | Public                   | Returns access token, sets refresh cookie                                 |
| POST           | `/auth/refresh`                | Cookie                   | Rotates the refresh token, returns a new access token                     |
| POST           | `/auth/logout`                 | Cookie                   | Revokes the refresh token                                                 |
| GET            | `/auth/me`                     | Logged in                | Current user                                                              |
| GET            | `/courses`                     | Public                   | Catalog: `search, category, level, minPrice, maxPrice, sort, page, limit` |
| GET            | `/courses/:slug`               | Public (+ optional auth) | Course detail; signed media URLs only if preview or enrolled              |
| POST           | `/courses`                     | Instructor               | Create a draft course                                                     |
| GET            | `/courses/:id/manage`          | Owner                    | Full course for the editor                                                |
| PATCH / DELETE | `/courses/:id`                 | Owner                    | Update / delete (delete blocked if students are enrolled)                 |
| PATCH          | `/courses/:id/publish`         | Owner                    | Publish/unpublish (needs ≥1 lecture, all with media)                      |
| POST           | `/courses/:id/sections`        | Owner                    | Add a section                                                             |
| PATCH / DELETE | `/sections/:id`                | Owner                    | Rename / reorder / delete a section                                       |
| POST           | `/sections/:id/lectures`       | Owner                    | Add a lecture                                                             |
| PATCH / DELETE | `/lectures/:id`                | Owner                    | Update / delete a lecture (old file deleted from storage)                 |
| GET            | `/instructor/courses`          | Instructor               | My courses with enrollments and revenue                                   |
| GET            | `/instructor/stats`            | Instructor               | Totals + 6-month revenue (SQL aggregates)                                 |
| POST           | `/media/upload-url`            | Instructor               | Presigned upload to storage (`kind`, `fileName`, `contentType`, `size`)   |
| POST           | `/courses/:id/enroll`          | Student                  | Enroll in a free course                                                   |
| GET            | `/me/enrollments`              | Logged in                | My courses with progress %                                                |
| POST / DELETE  | `/lectures/:id/complete`       | Enrolled                 | Mark / unmark a lecture complete                                          |
| POST           | `/payments/create-order`       | Student                  | Create a Razorpay order (price from DB)                                   |
| POST           | `/payments/demo/pay`           | Logged in (demo mode)    | Demo gateway: returns a signed payment response for an order              |
| POST           | `/payments/verify`             | Logged in                | Verify the signature → PAID + enroll                                      |
| POST           | `/payments/webhook`            | Razorpay (signed)        | `payment.captured` / `payment.failed`                                     |
| GET            | `/courses/:id/reviews`         | Public                   | Paginated reviews + rating breakdown + my review                          |
| POST           | `/courses/:id/reviews`         | Enrolled                 | One review per student                                                    |
| PATCH / DELETE | `/reviews/:id`                 | Author                   | Edit / delete my review                                                   |
| GET            | `/admin/stats`                 | Admin                    | Platform totals                                                           |
| GET            | `/admin/users`                 | Admin                    | Users (search, role filter, paginated)                                    |
| GET            | `/admin/courses`               | Admin                    | All courses incl. unpublished                                             |
| PATCH          | `/admin/courses/:id/unpublish` | Admin                    | Take a course down                                                        |

---

## Key engineering decisions

- **Money is stored as integer paise.** `0.1 + 0.2 !== 0.3` in floating point, and integers can't drift. Razorpay also expects amounts in paise.
- **The access token lives in memory and the refresh token in an httpOnly cookie.** An XSS script can't read the cookie. `SameSite=Strict` plus the narrow cookie path limits CSRF. The short access-token lifetime limits damage if a token leaks.
- **Refresh tokens are opaque random strings, hashed in the DB.** A JWT can't be revoked before it expires, but a DB row can. Hashing means a DB leak doesn't hand out working tokens.
- **Refresh-token rotation with reuse detection.** A stolen token stops working after one use. If the thief and the real user both use it, the server notices and logs everyone out.
- **The price is read from the database, never from the client.** `create-order` ignores any amount the browser sends.
- **Payment fulfilment is idempotent.** `/verify` and the webhook can both run, in any order and even at the same time. `updateMany ... WHERE status != PAID` plus `INSERT ... ON CONFLICT DO NOTHING` gives exactly one PAID payment and one enrollment.
- **The webhook uses the raw body.** The HMAC is computed over the exact bytes Razorpay sent, so the webhook route is mounted before `express.json()`. Signatures are compared with `crypto.timingSafeEqual` to avoid timing attacks.
- **Rating recompute is transactional and row-locked.** `SELECT ... FOR UPDATE` on the course makes concurrent reviews take turns, so `avgRating` always matches the reviews table. There's a test that posts 4 reviews at once to prove it.
- **Uploads go directly from the browser to storage with a presigned POST.** Large videos never pass through the API. The server signs a policy that pins the exact object key (a random UUID inside the instructor's own folder), the maximum size (`content-length-range`) and the `Content-Type`. **MinIO itself rejects** anything that breaks the policy, and the tests prove this with real uploads.
- **Paid lecture files are private.** Only thumbnails are publicly readable. Videos and PDFs can only be loaded through **presigned GET URLs** (signed, valid for 3 hours) that the API generates per request, and only for viewers allowed to watch: enrolled students, the owner, admins, or anyone for free-preview lectures. Hiding the URL in the API isn't enough: a public bucket would let anyone with a shared link watch for free. (Pasted external URLs can't be protected this way, because they live outside our storage.)
- **MinIO instead of a cloud media service.** It speaks the Amazon S3 API, so the code uses the official AWS SDK. It needs no account, runs in Docker, and moving to real S3 later only means changing env values.
- **Express 5.** Async route errors are forwarded to the error handler automatically, so there's no `try/catch` or `asyncHandler` wrapper in every route.
- **Tests hit a real Postgres** (`campushub_test`) instead of mocks, so constraints, transactions and raw SQL are actually exercised. Uploads go to a real MinIO test bucket. Only Razorpay is mocked.
- **No N+1 queries.** List endpoints use a constant number of queries, whatever the row count. Set `LOG_QUERIES=true` in `server/.env` to see the SQL.

## Project structure

```
campushub-edtech/
├── client/src/
│   ├── api/            # axios instance (+ refresh interceptor) and API functions
│   ├── components/     # CourseCard, Curriculum, BuyButton, FileUpload, ReviewsSection...
│   ├── context/        # AuthContext
│   ├── pages/          # Home, Catalog, CourseDetail, CoursePlayer, MyLearning, instructor/, admin/
│   ├── routes/         # ProtectedRoute, RoleRoute
│   └── utils/          # formatting, Razorpay script loader
├── server/
│   ├── prisma/         # schema.prisma, migrations, seed.js
│   ├── src/
│   │   ├── config/     # env (Zod-validated), prisma, storage (S3/MinIO), razorpay
│   │   ├── middleware/ # auth, requireRole, validate, rateLimit, errorHandler
│   │   ├── modules/    # auth, courses, enrollments, payments, reviews, media, instructor, admin
│   │   ├── utils/
│   │   ├── app.js      # builds the Express app (imported by tests)
│   │   └── server.js   # starts listening
│   └── tests/          # Jest + Supertest
├── scripts/setup.js    # one-command local setup
└── docker-compose.yml  # PostgreSQL 16 + MinIO
```

## Screenshots

> Add screenshots to `docs/screenshots/` and they will show here.

| Catalog                                  | Course page                            | Course player                          |
| ---------------------------------------- | -------------------------------------- | -------------------------------------- |
| ![Catalog](docs/screenshots/catalog.png) | ![Course](docs/screenshots/course.png) | ![Player](docs/screenshots/player.png) |

| Instructor dashboard                         | Course wizard                          | Admin panel                          |
| -------------------------------------------- | -------------------------------------- | ------------------------------------ |
| ![Dashboard](docs/screenshots/dashboard.png) | ![Wizard](docs/screenshots/wizard.png) | ![Admin](docs/screenshots/admin.png) |
