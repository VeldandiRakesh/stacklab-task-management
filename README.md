# Stacklab Technologies — Employee, Project & Task Management System

A production-quality Full Stack Employee, Project & Task Management System built with React, Vite, Tailwind CSS, Node.js, Express, Prisma ORM, and PostgreSQL. Features role-based access control (`ADMIN`, `MANAGER`, `EMPLOYEE`), row-level optimistic locking concurrency control (`HTTP 409 Conflict`), immutable backend activity auditing, in-app notifications, automated UTC deadline workflows (`node-cron`), PostgreSQL-backed Recharts analytics, Swagger/OpenAPI documentation, and Docker Compose orchestration.

---

## Table of Contents

1. [Features](#features)
2. [Technology Stack](#technology-stack)
3. [Architecture & Database Schema](#architecture--database-schema)
4. [Folder Structure](#folder-structure)
5. [Environment Configuration](#environment-configuration)
6. [Local Installation & Startup](#local-installation--startup)
7. [Docker Startup](#docker-startup)
8. [API Documentation & Postman](#api-documentation--postman)
9. [Testing](#testing)
10. [Demo Credentials (Local Dev Only)](#demo-credentials-local-dev-only)
11. [Engineering Deep Dives](#engineering-deep-dives)
12. [Known Limitations](#known-limitations)

---

## Features

- **Authentication & RBAC**: JWT Bearer authentication with explicit logout token revocation, bcryptjs password hashing, Zod validation, and backend-enforced role permissions (`ADMIN`, `MANAGER`, `EMPLOYEE`).
- **User Management (Admin)**: Create, search, filter by role, paginate, edit roles/status, and deactivate users (preventing deactivated accounts from signing in).
- **Project Management**: Create and edit projects, assign managers, add/remove team members, archive projects, and view live task statistics (`total`, `completed`, `pending`, `overdue`, `progressPercentage`).
- **Task Management & Kanban Board**: Full CRUD, priority (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`), status (`TODO`, `IN_PROGRESS`, `REVIEW`, `COMPLETED`), overdue indicators, completion timestamps, sorting, filtering, pagination, and interactive 4-column drag-and-drop Kanban board.
- **Optimistic Locking (`Task.version`)**: Atomic conditional updates prevent silent lost updates on concurrent edits, returning `HTTP 409 Conflict` with structured conflict metadata and an in-UI refresh banner (`ConflictAlert`).
- **Activity Audit Trail**: Immutable backend-recorded logs for registrations, logins, logouts, project changes/archival, task mutations, assignments, completions, deletions, and automated overdue detections.
- **In-App Notifications**: Automatic notifications on task assignment, reassignment, completion, approaching deadlines, and overdue tasks, with unread badge counts, mark-as-read, and mark-all-read.
- **Automated Workflows (`node-cron`)**: Scheduled UTC job identifying overdue tasks and approaching deadlines while excluding `COMPLETED` tasks and preventing duplicate notifications.
- **Real Database Analytics**: PostgreSQL-aggregated KPIs and Recharts visualizations (Tasks by Status, Tasks by Priority, Project Progress, Tasks by Employee, Employee Completion Performance) with UTC date range and project filters.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite, Tailwind CSS, React Router DOM, Axios, Recharts, Lucide React, React Hook Form, Zod |
| **Backend** | Node.js, Express.js, Prisma ORM, PostgreSQL, JWT (`jsonwebtoken`), `bcryptjs`, Zod, `node-cron`, Helmet, CORS, `express-rate-limit` |
| **Testing** | Jest, Supertest, React Testing Library |
| **Docs & DevOps** | Swagger / OpenAPI 3.0 (`swagger-jsdoc`, `swagger-ui-express`), Postman Collection, Docker, Docker Compose, Nginx |

---

## Architecture & Database Schema

Detailed Mermaid architecture, ERD, and optimistic locking sequence diagrams are available in [`docs/architecture.md`](docs/architecture.md).

Core relational models in [`backend/prisma/schema.prisma`](backend/prisma/schema.prisma):
- `User` (`id`, `fullName`, `email` unique, `password`, `role`, `isActive`, timestamps)
- `Project` (`id`, `name`, `description`, `status`, `startDate`, `endDate`, `managerId`, `isArchived`, timestamps)
- `ProjectMember` (`id`, `projectId`, `userId`, `joinedAt`, unique `[projectId, userId]`)
- `Task` (`id`, `title`, `description`, `projectId`, `assigneeId`, `createdById`, `deadline`, `priority`, `status`, `version`, `completedAt`, timestamps)
- `Notification` (`id`, `userId`, `taskId`, `title`, `message`, `type`, `isRead`, `createdAt`)
- `ActivityLog` (`id`, `userId`, `taskId`, `projectId`, `action`, `description`, `metadata`, `createdAt`)

---

## Folder Structure

```text
stacklab/
├── backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   ├── schema.prisma
│   │   └── seed.js
│   ├── scripts/
│   │   └── with-pg.js
│   ├── src/
│   │   ├── config/         # env, prisma client, swagger spec
│   │   ├── controllers/    # HTTP request/response handlers
│   │   ├── jobs/           # node-cron UTC deadline & overdue scheduler
│   │   ├── middleware/     # JWT auth, RBAC, Zod validation, rate limiter, error handler
│   │   ├── routes/         # Express routers + Swagger JSDoc annotations
│   │   ├── services/       # Business logic & Prisma transactions
│   │   ├── tests/          # Jest + Supertest integration suite
│   │   ├── utils/          # AppError, pagination, asyncHandler, response helpers
│   │   ├── validators/     # Zod request schemas
│   │   ├── app.js
│   │   └── server.js
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/     # Badge, KpiCard, Modal, Pagination, ConflictAlert, AnalyticsCharts
│   │   ├── config/         # Vite env wrapper
│   │   ├── context/        # AuthContext
│   │   ├── hooks/
│   │   ├── layouts/        # Collapsible sidebar + topbar DashboardLayout
│   │   ├── pages/          # All 18 application pages
│   │   ├── routes/         # ProtectedRoute & RoleDashboardRedirect
│   │   ├── services/       # Axios instance + JWT interceptors
│   │   ├── tests/          # Jest + React Testing Library suite
│   │   ├── utils/          # Date, error, status formatters
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── Dockerfile
│   ├── nginx.conf
│   └── package.json
├── docs/
│   ├── api-reference.md
│   └── architecture.md
├── postman/
│   └── stacklab-api.postman_collection.json
├── docker-compose.yml
├── .env.example
├── .gitignore
└── README.md
```

---

## Environment Configuration

Copy `.env.example` to `.env` (and/or `backend/.env`) and update values for your environment:

```bash
cp .env.example .env
```

Key variables:
- `DATABASE_URL` — PostgreSQL connection string
- `JWT_SECRET` — Cryptographically strong secret key (never commit production secrets)
- `JWT_EXPIRES_IN` — Token lifetime (default `24h`)
- `CORS_ORIGIN` — Allowed frontend origin(s)
- `CRON_ENABLED` — Enable/disable scheduled deadline checks (`true`/`false`)
- `DEADLINE_APPROACHING_HOURS` — Lookahead window in UTC hours (default `24`)
- `VITE_API_URL` — Backend API base URL for Vite frontend

---

## Local Installation & Startup

### 1. Install Dependencies

```bash
cd backend && npm install
cd ../frontend && npm install
```

### 2. Database Migrations & Seed

Ensure PostgreSQL is running and `backend/.env` points to it, then run:

```bash
cd backend
npx prisma generate
npx prisma migrate deploy
node prisma/seed.js
```

> **Local Dev Convenience (No System PostgreSQL Installed):** This repo includes `backend/scripts/with-pg.js` powered by `embedded-postgres` (devDependency) so migrations, seeding, and tests can run against an isolated local PostgreSQL instance on any chosen port (e.g., `PG_PORT=55432`).

### 3. Start Backend & Frontend

```bash
# Terminal 1 — Backend (http://localhost:5000)
cd backend
npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
cd frontend
npm run dev
```

---

## Docker Startup

Run the entire stack (PostgreSQL 16 + Express Backend + Nginx React Frontend) using Docker Compose:

```bash
docker compose up --build -d
```

Services:
- Frontend UI: `http://localhost:3000`
- Backend API: `http://localhost:5000/api`
- Swagger UI: `http://localhost:5000/api-docs`
- PostgreSQL: `localhost:5432`

Stop containers:

```bash
docker compose down
```

---

## API Documentation & Postman

- **Live Swagger UI**: `http://localhost:5000/api-docs`
- **OpenAPI JSON**: `http://localhost:5000/api-docs.json`
- **Endpoint Reference**: [`docs/api-reference.md`](docs/api-reference.md)
- **Postman Collection**: Import [`postman/stacklab-api.postman_collection.json`](postman/stacklab-api.postman_collection.json)

---

## Testing

### Backend Integration Tests (Jest + Supertest + PostgreSQL)

```bash
cd backend
npm test
```

*(If running via embedded local PostgreSQL without a system Postgres service: `PG_PORT=55432 node scripts/with-pg.js "npx jest --runInBand --forceExit && node prisma/seed.js"`)*

### Frontend Component Tests & Production Build

```bash
cd frontend
npm test
npm run build
```

---

## Demo Credentials (Local Dev Only)

> **Security Note:** These seeded credentials are strictly for local development and evaluation. Never deploy seeded demo credentials in production.

| Role | Email | Password |
| --- | --- | --- |
| **Admin** | `admin@stacklab.io` | `Admin@123` |
| **Manager 1** | `manager1@stacklab.io` | `Manager@123` |
| **Manager 2** | `manager2@stacklab.io` | `Manager@123` |
| **Employee 1..5** | `emp1@stacklab.io` .. `emp5@stacklab.io` | `Employee@123` |

---

## Engineering Deep Dives

### Security Decisions
- **Password Hashing**: `bcryptjs` with salt rounds = 10; password hashes are never returned in API responses.
- **Authentication & Revocation**: Stateless JWT verification (`jsonwebtoken`) paired with an explicit token revocation check on `/api/auth/logout` and active-account verification on every request.
- **Privilege Escalation Prevention**: Public `/api/auth/register` hardcodes `role: 'EMPLOYEE'`. Role assignment and user management are restricted to `ADMIN`.
- **Backend RBAC**: Every route and service method enforces role and ownership checks (`403 Forbidden`) regardless of frontend state.
- **Transport & Input Hardening**: Helmet security headers, strict Zod schema validation, Prisma parameterized queries (SQL injection protection), CORS policy, and `express-rate-limit` on `/api/auth` and `/api`.

### Optimistic Locking (`Task.version`)
All task updates (`PATCH /api/tasks/:id`, `PATCH /api/tasks/:id/status`) require the client's `version` integer. Inside a Prisma database transaction, the backend executes an atomic conditional update:
```sql
UPDATE "Task" SET ..., version = version + 1 WHERE id = $1 AND version = $2
```
If `count === 0`, PostgreSQL detected that another transaction already incremented `version`. The API aborts and returns `HTTP 409 Conflict` (`OPTIMISTIC_LOCK_CONFLICT`) with the current DB version. The React UI catches `409` and displays `ConflictAlert` prompting the user to refresh the latest task state.

### Automated Workflows (`node-cron`)
`backend/src/jobs/taskDeadlineJob.js` runs on a UTC schedule (`*/5 * * * *`) to inspect non-completed tasks (`status !== 'COMPLETED'`):
- Tasks with `deadline < nowUtc` trigger `TASK_OVERDUE` notifications for the assignee and project manager.
- Tasks with `nowUtc <= deadline <= nowUtc + 24h` trigger `DEADLINE_APPROACHING` reminders for the assignee.
- `createNotificationIfNotExists` queries `(userId, taskId, type)` before inserting, guaranteeing idempotency and zero duplicate alerts.

### Performance & Scalability (~1,000 Simultaneous Users)
- **Database Indexes**: Composite and single-column B-tree indexes on `User(role, isActive)`, `Project(managerId, status, isArchived)`, `ProjectMember(projectId, userId)`, `Task(projectId, assigneeId, status, priority, deadline, [status, deadline])`, `Notification([userId, isRead], [taskId, type])`, and `ActivityLog(userId, taskId, projectId, action, createdAt)`.
- **Connection Pooling**: Prisma manages a reusable PostgreSQL connection pool; in multi-instance production deployments, place PgBouncer in front of PostgreSQL.
- **N+1 Prevention & Pagination**: All list endpoints enforce bounded pagination (`limit <= 100`) and use Prisma `include` / `groupBy` / `count` queries instead of per-row queries.
- **Stateless Horizontal Scaling**: JWT authentication allows multiple Express instances behind a load balancer; for multi-node logout revocation and rate limiting, back the revocation list and rate limiter with Redis.

---

## Known Limitations

1. **In-Memory Token Revocation & Rate Limiting**: Logout token revocation (`Map`) and `express-rate-limit` use in-memory stores by default; multi-instance horizontal deployments should swap both to a shared Redis store.
2. **Real-Time Push**: Notifications poll periodically and refresh on navigation rather than using WebSockets/SSE.
3. **Single Workspace Currency/Timezone Assumption**: All deadline comparisons and analytics date boundaries are standardized in UTC.
