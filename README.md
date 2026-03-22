# EV Charging Dashboard

Full-stack application for managing EV charging stations and sessions, with aggregated metrics and a live dashboard — **designed for million-user scale**.

---

## Architecture (Scaling Strategy)

```
                  ┌──────────────┐
                  │   Cloudflare  │  CDN / Edge caching for static assets
                  │     CDN       │
                  └──────┬───────┘
                         │
                  ┌──────▼───────┐
                  │    NGINX /    │  Load balancer (round-robin)
                  │  API Gateway  │  Rate limiting at edge
                  └──────┬───────┘
                         │
            ┌────────────┼────────────┐
            │            │            │
      ┌─────▼────┐ ┌────▼─────┐ ┌────▼─────┐
      │ NestJS   │ │ NestJS   │ │ NestJS   │  Horizontally scaled
      │ Replica 1│ │ Replica 2│ │ Replica N│  (stateless)
      └────┬─────┘ └────┬─────┘ └────┬─────┘
           │             │            │
     ┌─────▼─────────────▼────────────▼─────┐
     │              Redis Cluster            │  Distributed cache +
     │     (cache + BullMQ job queue)        │  async job queue
     └─────────────────┬────────────────────┘
                       │
     ┌─────────────────▼────────────────────┐
     │         PostgreSQL (Primary)          │  Concurrent writes,
     │    ┌──────────┐  ┌──────────┐        │  connection pooling,
     │    │ Read      │  │ Read     │        │  read replicas
     │    │ Replica 1 │  │ Replica 2│        │
     │    └──────────┘  └──────────┘        │
     └──────────────────────────────────────┘
```

---

## Stack

| Layer | Technology |
|---|---|
| Backend | NestJS 10, TypeScript |
| Database | **PostgreSQL** via Prisma ORM (connection pooling, indexes, DB-level aggregation) |
| Cache | **Redis** (distributed cache via `cache-manager-redis-yet`) |
| Job Queue | **BullMQ** (Redis-backed async processing) |
| Rate Limiting | `@nestjs/throttler` (100 req/min per IP) |
| Security | Helmet (HTTP headers), gzip compression |
| Monitoring | **Prometheus** metrics (`prom-client`), `/health` endpoint (`@nestjs/terminus`) |
| Frontend | Next.js 15 (App Router), React 18, TypeScript |
| Charts | Recharts |
| Data fetching | TanStack React Query (with 60s stale-time cache) |
| API docs | Swagger / OpenAPI (`/api/docs`) |
| Container | Docker Compose (PostgreSQL, Redis, multi-replica backend) |

---

## Quick start (local)

### Prerequisites
- Node.js 20+
- npm 9+
- **PostgreSQL 14+**
- **Redis 7+**

### Step 1: Start PostgreSQL and Redis

**Option A: Using Docker (recommended)**
```bash
# Start just PostgreSQL and Redis (without the full app)
docker compose up postgres redis -d

# Verify they're running
docker ps
```

**Option B: Using Homebrew (macOS)**
```bash
# Install
brew install postgresql@16 redis

# Start services
brew services start postgresql@16
brew services start redis

# Create database
createdb ev_charging
```

**Option C: Using apt (Ubuntu/Debian)**
```bash
# Install
sudo apt update
sudo apt install postgresql redis-server

# Start services
sudo systemctl start postgresql
sudo systemctl start redis-server

# Create database
sudo -u postgres createdb ev_charging
```

### Step 2: Backend Setup

```bash
cd backend
npm install

# Generate Prisma client
npx prisma generate

# Create database tables with indexes
npx prisma migrate dev --name init

# Seed sample data (3 stations + 10 sessions)
npm run prisma:seed

# Start development server
npm run start:dev
```

Backend will be available at **http://localhost:3001**

Available endpoints:
- **Swagger UI**: http://localhost:3001/api/docs
- **Health check**: http://localhost:3001/health
- **Prometheus metrics**: http://localhost:3001/metrics

### Step 3: Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Frontend will be available at **http://localhost:3000**

---

## Quick start (Docker Compose)

```bash
# From repo root — starts PostgreSQL, Redis, 2x backend replicas, frontend
docker compose up --build

# UI      → http://localhost:3000
# API     → http://localhost:3001
# Docs    → http://localhost:3001/api/docs
# Health  → http://localhost:3001/health
# Metrics → http://localhost:3001/metrics
```

To seed the database after first run:

```bash
docker exec ev-charging-api sh -c \
  "cd /app && npx ts-node prisma/seed.ts"
```

---

## Scaling Features

### 1. PostgreSQL (replaces SQLite)
- **Concurrent writes** — SQLite locks the entire DB on write; PostgreSQL supports thousands of concurrent connections
- **Connection pooling** — Prisma pool size configurable via `DATABASE_POOL_SIZE`
- **Indexes** — Composite indexes on `(stationId, stoppedAt)`, `(stationId, startedAt)`, `(sessionId, timestamp)` for fast queries
- **DB-level aggregation** — Uses `aggregate()` and `groupBy()` instead of loading rows into memory

### 2. Redis Cache (replaces in-memory)
- **Distributed** — All API replicas share the same cache (no stale data across instances)
- **LRU eviction** — Configured with `maxmemory-policy allkeys-lru` (256 MB default)
- **60s TTL** — Metrics and station list cached; invalidated on writes
- **Free & open-source** — Redis is MIT-licensed

### 3. BullMQ (async job queue)
- Session stop triggers a `session-stopped` job for cache invalidation and analytics
- Redis-backed, survives process restarts
- Configurable concurrency and retries

### 4. Rate Limiting
- 100 requests per minute per IP (configurable via `THROTTLE_TTL` / `THROTTLE_LIMIT`)
- Applied globally via `@nestjs/throttler`

### 5. Compression & Security
- **gzip** compression reduces response bandwidth ~70%
- **Helmet** sets secure HTTP headers (XSS, HSTS, etc.)

### 6. Monitoring
- **`GET /health`** — For load balancer health checks (checks DB connectivity)
- **`GET /metrics`** — Prometheus-compatible metrics (request count, duration histograms, session/telemetry counters, Node.js runtime metrics)

### 7. Horizontal Scaling
- Backend is **stateless** — scale with `docker compose up --scale backend=N`
- All state lives in PostgreSQL and Redis

---

## Running tests

```bash
cd backend
npm test              # unit tests
npm run test:cov      # with coverage report
```

Test files:
- `src/sessions/energy.util.spec.ts` — trapezoidal integration + duration math
- `src/sessions/sessions.service.spec.ts` — full session lifecycle with mocked Prisma + BullMQ

---

## API Endpoints

Base URL: `http://localhost:3001`

### Stations

#### `POST /stations` — Create a charging station

```bash
curl -X POST http://localhost:3001/stations \
  -H "Content-Type: application/json" \
  -d '{
    "stationId": "st-4",
    "capacityKw": 50,
    "location": { "lat": 35.6812, "lon": 139.7671 }
  }'
```

#### `GET /stations?page=1&limit=50` — List stations (paginated)

```bash
curl "http://localhost:3001/stations?page=1&limit=50"
```

#### `GET /stations/:stationId/metrics` — Aggregated metrics

```bash
# All time
curl http://localhost:3001/stations/st-1/metrics

# Filtered by date range
curl "http://localhost:3001/stations/st-1/metrics?from=2025-09-01T00:00:00Z&to=2025-09-30T23:59:59Z"
```

Response:
```json
{
  "totalEnergyKwh": 50.1,
  "sessionCount": 4,
  "avgSessionDurationMin": 35.5,
  "peakPowerKw": 22.0
}
```

#### `GET /top-stations?limit=N` — Top stations by total energy

```bash
curl "http://localhost:3001/top-stations?limit=3"
```

---

### Sessions

#### `POST /sessions` — Start a session

```bash
curl -X POST http://localhost:3001/sessions \
  -H "Content-Type: application/json" \
  -d '{
    "sessionId": "s-new-1",
    "stationId": "st-1",
    "vehicleId": "v-99",
    "startedAt": "2025-09-10T09:00:00Z"
  }'
```

#### `POST /sessions/:sessionId/events` — Append telemetry

```bash
curl -X POST http://localhost:3001/sessions/s-new-1/events \
  -H "Content-Type: application/json" \
  -d '{
    "timestamp": "2025-09-10T09:05:00Z",
    "batteryPct": 17.5,
    "powerKw": 7.2
  }'
```

Validation rules:
- `batteryPct`: 0–100 (inclusive)
- `powerKw`: ≥ 0
- `timestamp`: must be ISO 8601, must be ≥ session `startedAt`

#### `POST /sessions/:sessionId/stop` — Stop session

```bash
curl -X POST http://localhost:3001/sessions/s-new-1/stop
```

Response:
```json
{
  "sessionId": "s-new-1",
  "stationId": "st-1",
  "vehicleId": "v-99",
  "startedAt": "2025-09-10T09:00:00Z",
  "stoppedAt": "2025-09-10T09:37:00Z",
  "summary": {
    "totalEnergyKwh": 4.44,
    "durationMin": 37.0,
    "avgPowerKw": 7.2,
    "peakPowerKw": 7.2
  }
}
```

### Monitoring

#### `GET /health` — Health check

```bash
curl http://localhost:3001/health
```

#### `GET /metrics` — Prometheus metrics

```bash
curl http://localhost:3001/metrics
```

---

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/ev_charging` | PostgreSQL connection string |
| `PORT` | `3001` | API server port |
| `REDIS_HOST` | `localhost` | Redis host |
| `REDIS_PORT` | `6379` | Redis port |
| `CACHE_TTL` | `60000` | Cache TTL in milliseconds |
| `THROTTLE_TTL` | `60000` | Rate limit window (ms) |
| `THROTTLE_LIMIT` | `100` | Max requests per window |
| `DATABASE_POOL_SIZE` | `20` | Prisma connection pool size |

---

## Sample dataset

The seed script (`prisma/seed.ts`) creates:

| Station | Capacity | Location |
|---|---|---|
| st-1 | 22 kW | Tokyo (35.68, 139.77) |
| st-2 | 50 kW | Shinjuku (35.69, 139.69) |
| st-3 | 11 kW | Shibuya (35.66, 139.75) |

10 completed sessions spread across 3 days (2025-09-01 to 2025-09-03) with realistic energy values (7–29 kWh per session).

---

## Assumptions

- A station can only run one session at a time. A second `POST /sessions` targeting an active station returns `409 Conflict`.
- Energy is computed via **trapezoidal integration** across telemetry events. At least 2 events are required to stop a session.
- Metrics caching uses a Redis TTL of 60 seconds. The same TTL is mirrored in React Query's `staleTime` on the frontend.
- `stoppedAt` is set server-side at the moment `POST /sessions/:id/stop` is called, not passed by the client.
- The `GET /top-stations` ranking uses DB-level `groupBy` aggregation on completed sessions for O(1) memory usage regardless of dataset size.
