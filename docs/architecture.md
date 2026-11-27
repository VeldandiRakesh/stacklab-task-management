# System Architecture & Database Design

## 1. High-Level Architecture Diagram

```mermaid
flowchart LR
    Client["React 18 + Vite SPA\n(Tailwind, Recharts, RHF + Zod)"]
    Nginx["Nginx / Reverse Proxy\n(Production Container)"]
    API["Express.js REST API\n(Helmet, CORS, Rate Limiter, JWT + RBAC)"]
    Cron["node-cron UTC Scheduler\n(Overdue & Deadline Checks)"]
    Services["Modular Service Layer\n(Optimistic Locking, Analytics, Audit)"]
    Prisma["Prisma ORM\n(Connection Pool + Typed Queries)"]
    PG[("PostgreSQL 16+\nIndexed Relational DB")]

    Client -->|HTTPS / JSON + Bearer JWT| Nginx
    Nginx -->|/api/*| API
    Client -.->|Dev Proxy /api| API
    API --> Services
    Cron --> Services
    Services --> Prisma
    Prisma --> PG
```

## 2. Database Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    User ||--o{ Project : "manages (managerId)"
    User ||--o{ ProjectMember : "joins"
    User ||--o{ Task : "assigned (assigneeId)"
    User ||--o{ Task : "creates (createdById)"
    User ||--o{ Notification : "receives"
    User ||--o{ ActivityLog : "performs"

    Project ||--o{ ProjectMember : "has members"
    Project ||--o{ Task : "contains"
    Project ||--o{ ActivityLog : "tracks"

    Task ||--o{ Notification : "triggers"
    Task ||--o{ ActivityLog : "logs"

    User {
        uuid id PK
        string fullName
        string email UK
        string password
        enum role "ADMIN | MANAGER | EMPLOYEE"
        boolean isActive
        datetime createdAt
        datetime updatedAt
    }

    Project {
        uuid id PK
        string name
        string description
        enum status "PLANNING | ACTIVE | ON_HOLD | COMPLETED"
        datetime startDate
        datetime endDate
        uuid managerId FK
        boolean isArchived
        datetime createdAt
        datetime updatedAt
    }

    ProjectMember {
        uuid id PK
        uuid projectId FK
        uuid userId FK
        datetime joinedAt
    }

    Task {
        uuid id PK
        string title
        string description
        uuid projectId FK
        uuid assigneeId FK
        uuid createdById FK
        datetime deadline
        enum priority "LOW | MEDIUM | HIGH | CRITICAL"
        enum status "TODO | IN_PROGRESS | REVIEW | COMPLETED"
        int version "Optimistic Lock"
        datetime completedAt
        datetime createdAt
        datetime updatedAt
    }

    Notification {
        uuid id PK
        uuid userId FK
        uuid taskId FK
        string title
        string message
        enum type
        boolean isRead
        datetime createdAt
    }

    ActivityLog {
        uuid id PK
        uuid userId FK
        uuid taskId FK
        uuid projectId FK
        string action
        string description
        json metadata
        datetime createdAt
    }
```

## 3. Optimistic Locking Concurrency Flow

```mermaid
sequenceDiagram
    participant U1 as Manager (Browser A)
    participant U2 as Employee (Browser B)
    participant API as Express Task Service
    participant DB as PostgreSQL

    U1->>API: GET /api/tasks/:id
    API-->>U1: Task { status: "TODO", version: 1 }
    U2->>API: GET /api/tasks/:id
    API-->>U2: Task { status: "TODO", version: 1 }

    U1->>API: PATCH /api/tasks/:id { priority: "CRITICAL", version: 1 }
    API->>DB: UPDATE "Task" SET priority='CRITICAL', version=version+1 WHERE id=:id AND version=1
    DB-->>API: 1 row updated
    API-->>U1: 200 OK { version: 2 }

    U2->>API: PATCH /api/tasks/:id/status { status: "IN_PROGRESS", version: 1 }
    API->>DB: UPDATE "Task" SET status='IN_PROGRESS', version=version+1 WHERE id=:id AND version=1
    DB-->>API: 0 rows updated (version is now 2)
    API-->>U2: 409 Conflict { code: "OPTIMISTIC_LOCK_CONFLICT", currentVersion: 2 }
    Note over U2: UI shows ConflictAlert with "Refresh Latest Task" button
```
