# REST API Reference

Interactive Swagger / OpenAPI 3.0 documentation is served live at `GET /api-docs` and raw spec JSON at `GET /api-docs.json`.

All endpoints return a consistent envelope:

```json
{
  "success": true,
  "message": "Human readable message",
  "data": {},
  "meta": { "total": 16, "page": 1, "limit": 10, "totalPages": 2 }
}
```

Errors return:

```json
{
  "success": false,
  "message": "Error explanation",
  "code": "ERROR_CODE",
  "details": []
}
```

## Endpoint Catalog

### Health
- `GET /api/health` — API health check and UTC server timestamp.

### Auth (`/api/auth`)
- `POST /api/auth/register` — Public registration (creates `EMPLOYEE` role).
- `POST /api/auth/login` — Authenticate and issue JWT Bearer token.
- `POST /api/auth/logout` — Revoke active JWT token and log logout activity.
- `GET /api/auth/me` — Fetch authenticated user profile.
- `PATCH /api/auth/profile` — Update current user's `fullName`.
- `POST /api/auth/change-password` — Verify current password and hash new password.

### Users (`/api/users`)
- `GET /api/users/directory` — Active user list for assignment pickers (`ADMIN`, `MANAGER`).
- `GET /api/users` — Paginated, searchable, role-filtered user list (`ADMIN`).
- `POST /api/users` — Create user with role (`ADMIN`).
- `GET /api/users/:id` — Fetch single user (`ADMIN`).
- `PATCH /api/users/:id` & `PUT /api/users/:id` — Update user details/role/status (`ADMIN`).
- `PATCH /api/users/:id/deactivate` & `DELETE /api/users/:id` — Deactivate account (`ADMIN`).

### Projects (`/api/projects`)
- `GET /api/projects` — Role-scoped project listing with computed task stats, filters, and pagination.
- `POST /api/projects` — Create project with optional members (`ADMIN`, `MANAGER`).
- `GET /api/projects/:id` — Project overview, manager, team members, task list, and metrics.
- `PATCH /api/projects/:id` & `PUT /api/projects/:id` — Update project or reassign manager.
- `PATCH /api/projects/:id/archive` — Archive project.
- `POST /api/projects/:id/members` — Add member to project.
- `DELETE /api/projects/:id/members/:userId` — Remove member from project.

### Tasks (`/api/tasks`)
- `GET /api/tasks` — Filter (`status`, `priority`, `assigneeId`, `projectId`, `overdue`), search, sort, paginate.
- `POST /api/tasks` — Create task, auto-add assignee to project, notify assignee (`ADMIN`, `MANAGER`).
- `GET /api/tasks/:id` — Get task details with `isOverdue` and `version`.
- `PATCH /api/tasks/:id` & `PUT /api/tasks/:id` — Full/partial task update with optimistic locking (`version` required -> `409` on mismatch).
- `PATCH /api/tasks/:id/status` — Status update with optimistic locking (`version` required -> `409` on mismatch).
- `DELETE /api/tasks/:id` — Delete task (`ADMIN`, `MANAGER`).

### Notifications (`/api/notifications`)
- `GET /api/notifications` — List user notifications + `unreadCount` + pagination.
- `PATCH /api/notifications/:id/read` — Mark single notification read.
- `PATCH /api/notifications/read-all` — Mark all user notifications read.

### Activity Logs (`/api/activity`)
- `GET /api/activity` — Role-scoped immutable audit log stream with search/action filter & pagination.

### Analytics (`/api/analytics`)
- `GET /api/analytics` — PostgreSQL-aggregated KPIs, status/priority distributions, project progress, and employee performance (supports `startDate`, `endDate`, `projectId`).
- `POST /api/analytics/run-deadline-check` — Manually trigger UTC deadline/overdue notification job (`ADMIN`).
