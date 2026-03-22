# QA Testing Guide — EV Charging Dashboard

This document outlines how to test the EV Charging Dashboard application. It covers environment setup, API testing, frontend UI verification, and monitoring checks.

---

## Table of Contents

1. [Environment Setup](#1-environment-setup)
2. [Backend API Tests (Automated)](#2-backend-api-tests-automated)
3. [Backend API Tests (Manual via cURL)](#3-backend-api-tests-manual-via-curl)
4. [Frontend UI Tests](#4-frontend-ui-tests)
5. [Leaderboard / Top Stations Verification](#5-leaderboard--top-stations-verification)
6. [Health & Monitoring Checks](#6-health--monitoring-checks)
7. [Rate Limiting Test](#7-rate-limiting-test)
8. [Edge Cases & Error Handling](#8-edge-cases--error-handling)
9. [Docker Compose (Full Stack)](#9-docker-compose-full-stack)
10. [Known Test Data](#10-known-test-data)

---

## 1. Environment Setup

### Prerequisites

| Dependency   | Version | Purpose                        |
|--------------|---------|--------------------------------|
| Node.js      | 20+     | Runtime                        |
| npm          | 9+      | Package manager                |
| PostgreSQL   | 14+     | Primary database               |
| Redis        | 7+      | Caching + job queue            |
| Docker       | 24+     | (Optional) Infrastructure      |

### Start Infrastructure

**Option A — Docker (recommended):**
```bash
cd ev-charging
docker compose up postgres redis -d
```

**Option B — Local installs (macOS):**
```bash
brew services start postgresql@16
brew services start redis
createdb ev_charging   # only needed first time
```

### Start Backend

```bash
cd backend
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run prisma:seed
npm run start:dev
```

**Verify:** Open http://localhost:3001/api/docs — Swagger UI should load.

### Start Frontend

```bash
cd frontend
npm install
npm run dev
```

**Verify:** Open http://localhost:3000 — Dashboard should load with station list and leaderboard.

---

## 2. Backend API Tests (Automated)

### Unit Tests

```bash
cd backend
npm test
```

**Expected output:**
```
Test Suites: 2 passed, 2 total
Tests:       20 passed, 20 total
```

### Unit Tests with Coverage

```bash
cd backend
npm run test:cov
```

### Test Files

| File | What it tests |
|------|---------------|
| `src/sessions/energy.util.spec.ts` | Trapezoidal energy integration, duration calculation |
| `src/sessions/sessions.service.spec.ts` | Session create, append event, stop — with mocked Prisma + BullMQ |

### What the tests validate

- **Session creation**: checks station exists, no duplicate sessions, no concurrent sessions on same station
- **Telemetry events**: validates timestamp ordering, rejects events on stopped sessions
- **Session stop**: energy calculation, duration, peak power, avg power, BullMQ job enqueue
- **Error handling**: 404 (not found), 409 (conflict), 400 (bad request), 422 (unprocessable)

---

## 3. Backend API Tests (Manual via cURL)

Base URL: `http://localhost:3001`

### 3.1 Create a Station

```bash
curl -s -X POST http://localhost:3001/stations \
  -H "Content-Type: application/json" \
  -d '{
    "stationId": "st-qa-1",
    "capacityKw": 50,
    "location": { "lat": 35.6812, "lon": 139.7671 }
  }' | jq .
```

**Expected:** 201 — Returns station object with `id`, `capacityKw`, `lat`, `lon`, `createdAt`.

### 3.2 Create Duplicate Station (should fail)

```bash
curl -s -X POST http://localhost:3001/stations \
  -H "Content-Type: application/json" \
  -d '{
    "stationId": "st-qa-1",
    "capacityKw": 50,
    "location": { "lat": 35.6812, "lon": 139.7671 }
  }' | jq .
```

**Expected:** 409 Conflict — `"Station st-qa-1 already exists"`

### 3.3 List Stations (Paginated)

```bash
# Page 1, 10 per page
curl -s "http://localhost:3001/stations?page=1&limit=10" | jq .
```

**Expected:** Returns `{ data: [...], total, page, limit, totalPages }`.

**Verify:**
- `data` is an array of station objects
- `total` matches total number of stations in DB
- `totalPages` = ceil(total / limit)

### 3.4 Start a Session

```bash
curl -s -X POST http://localhost:3001/sessions \
  -H "Content-Type: application/json" \
  -d '{
    "sessionId": "s-qa-1",
    "stationId": "st-qa-1",
    "vehicleId": "v-qa-1",
    "startedAt": "2025-09-10T09:00:00Z"
  }' | jq .
```

**Expected:** 201 — Returns session object.

### 3.5 Start Duplicate Session on Same Station (should fail)

```bash
curl -s -X POST http://localhost:3001/sessions \
  -H "Content-Type: application/json" \
  -d '{
    "sessionId": "s-qa-2",
    "stationId": "st-qa-1",
    "vehicleId": "v-qa-2",
    "startedAt": "2025-09-10T09:05:00Z"
  }' | jq .
```

**Expected:** 409 — `"Station st-qa-1 already has an active session"`

### 3.6 Append Telemetry Events

```bash
# Event 1
curl -s -X POST http://localhost:3001/sessions/s-qa-1/events \
  -H "Content-Type: application/json" \
  -d '{
    "timestamp": "2025-09-10T09:05:00Z",
    "batteryPct": 15.0,
    "powerKw": 7.2
  }' | jq .

# Event 2
curl -s -X POST http://localhost:3001/sessions/s-qa-1/events \
  -H "Content-Type: application/json" \
  -d '{
    "timestamp": "2025-09-10T09:10:00Z",
    "batteryPct": 20.0,
    "powerKw": 7.5
  }' | jq .
```

**Expected:** 201 for each event.

### 3.7 Append Event with Invalid Timestamp (should fail)

```bash
curl -s -X POST http://localhost:3001/sessions/s-qa-1/events \
  -H "Content-Type: application/json" \
  -d '{
    "timestamp": "2025-09-10T08:00:00Z",
    "batteryPct": 10.0,
    "powerKw": 5.0
  }' | jq .
```

**Expected:** 422 — Timestamp is before session start.

### 3.8 Stop a Session

```bash
curl -s -X POST http://localhost:3001/sessions/s-qa-1/stop | jq .
```

**Expected:** 200 — Returns `{ sessionId, stationId, vehicleId, startedAt, stoppedAt, summary: { totalEnergyKwh, durationMin, avgPowerKw, peakPowerKw } }`.

**Verify:**
- `totalEnergyKwh` > 0
- `durationMin` > 0
- `peakPowerKw` = 7.5 (max of events)

### 3.9 Stop Already Stopped Session (should fail)

```bash
curl -s -X POST http://localhost:3001/sessions/s-qa-1/stop | jq .
```

**Expected:** 400 — `"Session s-qa-1 already stopped"`

### 3.10 Get Station Metrics

```bash
curl -s http://localhost:3001/stations/st-qa-1/metrics | jq .
```

**Expected:** Returns `{ totalEnergyKwh, sessionCount, avgSessionDurationMin, peakPowerKw }`.

### 3.11 Get Station Metrics with Date Filter

```bash
curl -s "http://localhost:3001/stations/st-1/metrics?from=2025-09-01T00:00:00Z&to=2025-09-01T23:59:59Z" | jq .
```

**Expected:** Returns metrics scoped to September 1st only.

### 3.12 Get Top Stations (Leaderboard)

```bash
curl -s "http://localhost:3001/top-stations?limit=5" | jq .
```

**Expected:** Array of top stations sorted by `totalEnergyKwh` descending.

**Verify:**
- Each item has `stationId`, `capacityKw`, `location`, `totalEnergyKwh`, `sessionCount`
- Items are sorted: `[0].totalEnergyKwh >= [1].totalEnergyKwh >= ...`
- `limit` parameter is respected

---

## 4. Frontend UI Tests

Open http://localhost:3000 in a browser.

### 4.1 Dashboard Load

| Check | Expected |
|-------|----------|
| Page loads without errors | No blank screen, no console errors |
| Header shows "EV Charge / station dashboard" | Yes |
| "API Docs" link in header | Opens http://localhost:3001/api/docs in new tab |

### 4.2 Station List (Left Sidebar)

| Check | Expected |
|-------|----------|
| Stations list is visible | Shows all seeded stations (st-1, st-2, st-3) |
| Each station shows ID, capacity (kW), lat/lon | Yes |
| Clicking a station highlights it (green) | Yes |
| Clicking a station loads metrics on the right | Metrics panel appears with charts |

### 4.3 Create Station Form

| Check | Expected |
|-------|----------|
| Form fields: stationId, capacityKw, lat, lon | All present |
| Submit with valid data | Station appears in list, form clears |
| Submit with duplicate stationId | Error message "Station X already exists" |
| Submit with empty fields | Validation prevents submission |

### 4.4 Metrics Panel (Right Side)

| Check | Expected |
|-------|----------|
| Select a station (e.g., st-1) | Metrics load: totalEnergyKwh, sessionCount, avgDuration, peakPower |
| Values match API response | Compare with `curl http://localhost:3001/stations/st-1/metrics` |
| Charts render (Recharts) | Bar/line charts visible, no rendering errors |
| Date filter works | Changing from/to dates updates metrics |

---

## 5. Leaderboard / Top Stations Verification

This is the **"Top stations by energy"** panel in the left sidebar below the create form.

### 5.1 Visual Checks

| Check | Expected |
|-------|----------|
| Panel title shows trophy icon + "Top stations by energy" | Yes |
| Shows up to 5 stations | Yes (default limit=5) |
| Rank numbers (#1, #2, #3...) are visible | Yes |
| Medal colors: #1 = gold, #2 = silver, #3 = bronze | Yes |
| Each entry shows stationId, totalEnergyKwh, sessionCount | Yes |
| Entries are sorted by energy (highest first) | Yes |

### 5.2 Data Accuracy

Run this to get the backend data:
```bash
curl -s "http://localhost:3001/top-stations?limit=5" | jq .
```

**Compare with frontend display:**
- Order must match (same ranking)
- `totalEnergyKwh` values must match
- `sessionCount` values must match

### 5.3 Interaction

| Check | Expected |
|-------|----------|
| Click a leaderboard entry | Selected station highlights in station list AND metrics load on right |
| After creating a new station + completing sessions | Leaderboard updates after refresh (~60s cache TTL) |

### 5.4 Edge Cases

| Scenario | Expected |
|----------|----------|
| No completed sessions in DB | Leaderboard shows empty or "no data" state |
| Only 1 station has completed sessions | Leaderboard shows only 1 entry |
| All stations have 0 energy | Still ranked, all show 0.0 kWh |

---

## 6. Health & Monitoring Checks

### 6.1 Health Endpoint

```bash
curl -s http://localhost:3001/health | jq .
```

**Expected:**
```json
{
  "status": "ok",
  "info": {
    "database": { "status": "up" }
  },
  "error": {},
  "details": {
    "database": { "status": "up" }
  }
}
```

**Failure test:** Stop PostgreSQL, then re-check — should return status `"error"`.

### 6.2 Prometheus Metrics

```bash
curl -s http://localhost:3001/metrics
```

**Expected:** Prometheus text format output containing:
- `ev_charging_http_requests_total` — Total HTTP request count
- `ev_charging_http_request_duration_seconds` — Request latency histogram
- `ev_charging_sessions_created_total` — Sessions created counter
- `ev_charging_telemetry_events_total` — Telemetry events counter
- `ev_charging_jobs_processed_total` — Async jobs processed
- Standard Node.js metrics (CPU, memory, event loop, GC)

### 6.3 Swagger UI

Open http://localhost:3001/api/docs

| Check | Expected |
|-------|----------|
| Page loads | Swagger UI with all endpoints listed |
| "Try it out" works | Can execute requests from Swagger |
| All endpoints documented | stations, sessions, health, top-stations |

---

## 7. Rate Limiting Test

The API is rate-limited to **100 requests per 60 seconds per IP**.

```bash
# Send 105 rapid requests
for i in $(seq 1 105); do
  STATUS=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3001/stations?page=1&limit=1)
  echo "Request $i: $STATUS"
done
```

**Expected:**
- Requests 1–100: `200`
- Requests 101+: `429 Too Many Requests`

---

## 8. Edge Cases & Error Handling

### 8.1 Invalid Payloads

| Request | Expected |
|---------|----------|
| POST /stations with missing `stationId` | 400 Bad Request |
| POST /stations with `capacityKw: -5` | 400 Bad Request |
| POST /sessions with non-existent `stationId` | 404 Not Found |
| POST /sessions/:id/events with `batteryPct: 150` | 400 (must be 0–100) |
| POST /sessions/:id/events with `powerKw: -1` | 400 (must be >= 0) |
| GET /stations/nonexistent/metrics | 404 Not Found |

### 8.2 Compression

```bash
curl -s -H "Accept-Encoding: gzip" -o /dev/null -w "Size: %{size_download}" http://localhost:3001/stations
```

Response should be significantly smaller than uncompressed (gzip enabled).

### 8.3 Security Headers

```bash
curl -s -I http://localhost:3001/stations
```

**Expected headers (from Helmet):**
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: SAMEORIGIN`
- `X-XSS-Protection: 0` (modern browsers don't need this)

---

## 9. Docker Compose (Full Stack)

```bash
cd ev-charging
docker compose up --build
```

| Check | Expected |
|-------|----------|
| PostgreSQL starts healthy | `docker compose ps` shows `healthy` |
| Redis starts healthy | `docker compose ps` shows `healthy` |
| Backend starts (2 replicas) | Health check passes |
| Frontend starts | http://localhost:3000 loads |
| Seed data after first run | `docker exec <container> sh -c "cd /app && npx ts-node prisma/seed.ts"` |

---

## 10. Known Test Data

The seed script (`prisma/seed.ts`) creates:

### Stations

| Station ID | Capacity | Location |
|------------|----------|----------|
| st-1 | 22 kW | Tokyo (35.68, 139.77) |
| st-2 | 50 kW | Shinjuku (35.69, 139.69) |
| st-3 | 11 kW | Shibuya (35.66, 139.75) |

### Sessions

10 completed sessions spread across 3 days (2025-09-01 to 2025-09-03) with realistic energy values (7–29 kWh per session).

### Expected Leaderboard (after seeding)

The top stations should be ranked by total `totalEnergyKwh` from completed sessions. Verify by running:

```bash
curl -s "http://localhost:3001/top-stations?limit=3" | jq '.[] | {stationId, totalEnergyKwh, sessionCount}'
```

The station with the highest cumulative energy across all sessions should be ranked #1.

---

## Test Completion Checklist

| # | Area | Status |
|---|------|--------|
| 1 | Unit tests pass (20/20) | [ ] |
| 2 | Stations CRUD works | [ ] |
| 3 | Sessions lifecycle works (create -> events -> stop) | [ ] |
| 4 | Pagination works on /stations | [ ] |
| 5 | Station metrics return correct values | [ ] |
| 6 | Leaderboard shows correct ranking | [ ] |
| 7 | Leaderboard click selects station | [ ] |
| 8 | Frontend dashboard loads without errors | [ ] |
| 9 | Health endpoint returns "ok" | [ ] |
| 10 | Prometheus metrics endpoint works | [ ] |
| 11 | Swagger UI loads | [ ] |
| 12 | Rate limiting triggers at 100+ requests | [ ] |
| 13 | Invalid payloads return proper errors | [ ] |
| 14 | Docker Compose starts all services | [ ] |
| 15 | Gzip compression active | [ ] |
| 16 | Security headers present | [ ] |
