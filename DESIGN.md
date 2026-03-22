# DESIGN.md

## Architecture overview

The system follows a standard three-tier architecture:

```
Browser (Next.js)  ──REST/JSON──▶  NestJS API  ──Prisma──▶  SQLite
       ▲                                                        │
       └──────── React Query (60s stale-time cache) ◀──────────┘
```

**Backend — NestJS + Prisma + SQLite**

NestJS provides a structured, opinionated foundation: dependency injection, decorator-based routing, built-in validation pipeline (`class-validator`), and first-class Swagger integration. The domain is split into two NestJS modules — `StationsModule` and `SessionsModule` — each with a controller, service, and DTO layer. Prisma serves as the ORM, giving typed database access and a schema-as-source-of-truth migration workflow. SQLite is the chosen database for this scope: zero infrastructure, single file, trivially mountable in Docker.

**Frontend — Next.js 14 App Router + TanStack React Query**

Next.js satisfies the React + TypeScript requirement while adding a production-ready server layer. The App Router is used purely for its layout and metadata system; all data fetching is client-side via React Query. Query keys are structured hierarchically (`['metrics', stationId, filter]`) so cache invalidation is scoped precisely. The `staleTime` of 60 seconds intentionally mirrors the backend's in-memory cache TTL, creating two layers of caching with the same effective window.

---

## Key design decisions and trade-offs

**Energy calculation: trapezoidal integration**

Power telemetry arrives at variable intervals, so a naive `Σ P × Δt` using only the left endpoint would over- or under-count depending on the reporting cadence. Trapezoidal integration — `Σ (P[i] + P[i+1]) / 2 × Δt` — corrects for this by averaging adjacent samples. The trade-off is negligible for real-world EV charging (power curves are smooth), but the correctness matters for the test cases and makes the math auditable.

**Denormalised energy on the session record**

`totalEnergyKwh`, `durationMin`, `avgPowerKw`, and `peakPowerKw` are computed once at `POST /sessions/:id/stop` and written back to the session row. This makes `GET /top-stations` a trivial `ORDER BY totalEnergyKwh DESC LIMIT N` with no runtime aggregation. The trade-off is that these fields are nullable until the session is stopped, which requires care in the metrics queries (`WHERE stoppedAt IS NOT NULL`).

**In-memory TTL cache**

NestJS `CacheModule` with the default memory store is used for station metrics and top-stations responses. This adds zero infrastructure (no Redis sidecar), is trivially configurable via `CACHE_TTL` env, and handles the read-heavy, write-rare nature of metrics well. The limitation is that the cache is per-process — a horizontally scaled deployment would need Redis for a shared cache. This is called out as the first change in the scaling path.

**Validation strategy**

All validation is handled at the DTO layer via `class-validator` decorators, enforced globally by NestJS's `ValidationPipe` with `whitelist: true`. This means extra fields are stripped automatically, and invalid requests fail at the boundary before any service logic runs. Timestamp ordering (event must follow session start) is enforced in the service layer since it requires a database read.

**SQLite → PostgreSQL migration path**

Changing databases requires one line in `prisma/schema.prisma` (`provider = "postgresql"`) and a `DATABASE_URL` pointing at a Postgres instance. Prisma's migration system carries all schema changes. No application code changes are needed.

---

## Scaling diagram (conceptual)

For production load, the path is:

```
                    ┌─────────────┐
                    │  CDN / Edge │  (static Next.js assets)
                    └──────┬──────┘
                           │
              ┌────────────▼────────────┐
              │      Load Balancer      │
              └──┬──────────────────┬──┘
                 │                  │
          ┌──────▼──────┐    ┌──────▼──────┐
          │  API pod 1  │    │  API pod 2  │   (NestJS, stateless)
          └──────┬──────┘    └──────┬──────┘
                 │                  │
          ┌──────▼──────────────────▼──────┐
          │           Redis                │   (shared metrics cache)
          └────────────────────────────────┘
                           │
          ┌────────────────▼───────────────┐
          │         PostgreSQL             │   (replaces SQLite)
          │   primary + read replica       │
          └────────────────────────────────┘
```

The NestJS API is stateless by design (no in-process session state beyond the TTL cache), so horizontal scaling requires only swapping the in-memory cache for Redis and the database for PostgreSQL with a connection pool.

---

## AI tools disclosure

This project was built with Claude (Anthropic) as the primary AI assistant. Specifically:

- **Scaffolding**: project structure, NestJS module layout, Prisma schema, and Docker Compose configuration were generated with AI assistance and then reviewed and refined.
- **Code generation**: all TypeScript source files (controllers, services, DTOs, React components, hooks) were produced via AI, with the architecture and design decisions directed by the developer.
- **Test cases**: the unit test suite (`energy.util.spec.ts`, `sessions.service.spec.ts`) was generated with AI, covering the cases specified in the brief (session lifecycle, energy integration math, validation edge cases).
- **Documentation**: README and this DESIGN.md were AI-generated from the architecture decisions made during the design phase.

All generated code was reviewed for correctness. The developer is responsible for understanding every design choice documented here and can discuss any trade-off in detail.
