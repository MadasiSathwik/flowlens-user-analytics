# FlowLens — User Behavior Analytics Platform

**Understand every interaction.**

FlowLens is a full-stack user behavior analytics platform built for the CausalFunnel Full Stack Engineer assignment. It combines a lightweight, zero-dependency vanilla JavaScript SDK (`tracker.js`), a modular Node.js, Express, and MongoDB ingestion/analytics API, an interactive dashboard with session journeys and click heatmaps, and an integrated demo e-commerce storefront (**FORM & FIELD**) for live verification.

---

## Problem Statement

Product teams and e-commerce stores need visibility into how visitors navigate across pages, how long sessions last, and which UI elements receive genuine clicks—without relying on heavy third-party analytics suites or opaque black-box scripts. FlowLens implements the complete data pipeline end to end: browser capture → validated ingestion → MongoDB storage and aggregation → interactive session and heatmap visualization.

---

## Live Application Links

- **Frontend Dashboard (Vercel):** _Pending deployment — follow the Deployment Checklist below_
- **Backend API (Render):** _Pending deployment — follow the Deployment Checklist below_
- **Demo Storefront:** `<frontend-url>/store`

---

## Application Screenshots

> Captured from the running production build during Playwright verification.

### Analytics Overview (Light & Dark Themes)
![FlowLens Overview Dashboard Light](docs/screenshots/overview-desktop.png)
![FlowLens Overview Dashboard Dark](docs/screenshots/overview-dark.png)

### Session Explorer & Chronological User Journey
![FlowLens Session Explorer](docs/screenshots/sessions-desktop.png)
![FlowLens Session Journey Detail](docs/screenshots/session-detail.png)

### Interactive Click Heatmap (Matched Storefront Layout)
![FlowLens Interactive Heatmap](docs/screenshots/heatmap-desktop.png)

### FORM & FIELD Demo Storefront & SDK Integration Guide
![FORM & FIELD Home](docs/screenshots/storefront-home.png)
![FORM & FIELD Catalog](docs/screenshots/storefront-catalog.png)
![FORM & FIELD Product Detail](docs/screenshots/storefront-detail.png)
![FORM & FIELD Shopping Bag](docs/screenshots/storefront-cart.png)
![FlowLens Integration Guide](docs/screenshots/integration-desktop.png)

---

## Key Features

- **Zero-Dependency Tracking SDK (`tracker.js`):** Embeddable via `<script defer>`, persists anonymous session UUIDs in `localStorage` with a 30-minute inactivity timeout, tracks initial `page_view` and SPA route transitions (`pushState`, `replaceState`, `popstate`, `hashchange`), captures document-relative and normalized click coordinates, scrubs sensitive query parameters and email patterns, and flushes pending events on unload via `sendBeacon` / `fetch(..., { keepalive: true })`.
- **Reviewer Onboarding ("Try FlowLens"):** Compact, dismissible 5-step walkthrough on the Overview dashboard with one-click navigation to the **FORM & FIELD** demo storefront.
- **Analytics Overview:** Live MongoDB-computed KPIs, Recharts time-series and page comparison charts, top visited/clicked pages, recent sessions, 5-second live activity feed, date filters (`Today`, `Last 7 days`, `Last 30 days`, `All time`), and clear separation between genuine live traffic and optional synthetic seed data.
- **Session Explorer:** Searchable, sortable, paginated sessions table, formula-safe CSV export, and chronological event timeline reconstructing exact user journeys.
- **Interactive Click Heatmap:** HTML5 `<canvas>` offscreen radial-stamp density renderer and raw-dot mode, opacity slider, Desktop/Tablet/Mobile viewport filtering, matched **FORM & FIELD** layout underlay, and Coordinate Grid mode when inspecting mixed responsive viewports or external URLs.
- **FORM & FIELD Demo Storefront:** Warm editorial lifestyle store (Home, Catalog with search/category/sort, Product Detail, Shopping Bag) wired to `tracker.js` using `data-include-paths="/store"` so the analytics dashboard itself is never tracked by default.

---

## Architecture & End-to-End Workflow

```mermaid
flowchart LR
    Visitor["Visitor Browser (FORM & FIELD / External Site)"] -->|"loads /tracker.js"| SDK["Vanilla JS SDK (tracker.js)"]
    SDK -->|"POST /api/events"| API["Express.js + TypeScript API"]
    API -->|"Zod Validation & Unique event_id"| Mongo[("MongoDB (events collection)")]
    Dash["FlowLens Dashboard (React + TanStack Query)"] -->|"GET /api/analytics/overview, /sessions, /heatmap, /pages"| API
    API -->|"Aggregation Pipelines"| Mongo
```

1. A visitor opens **FORM & FIELD** (`/store`), which loads `/tracker.js` with `data-include-paths="/store"`.
2. `tracker.js` reads or creates a session UUID in `localStorage`, sends a `page_view` event, and listens for clicks and SPA navigation.
3. `POST /api/events` validates the payload with Zod, sanitizes URLs/titles, derives the device category from viewport width, and inserts into MongoDB (deduplicating retries via the unique `event_id` index).
4. The FlowLens dashboard queries MongoDB aggregation pipelines for overview metrics, session summaries, chronological timelines, and heatmap coordinates.

See [docs/architecture.md](docs/architecture.md) and [docs/interview-preparation.md](docs/interview-preparation.md) for deep technical walkthroughs.

---

## Technology Stack

- **Frontend:** React 18, Vite, TypeScript, Tailwind CSS, selective Radix UI primitives, Lucide React, Recharts, TanStack Query, React Router v6
- **Backend:** Node.js, Express.js, TypeScript, Mongoose, Zod, Helmet, CORS, Express Rate Limit, Pino
- **Database:** MongoDB (Atlas, Docker Compose, or local MongoDB)
- **Tracking SDK:** Standalone vanilla JavaScript (`server/public/tracker.js`)
- **Testing & CI:** Vitest, Supertest, jsdom, Playwright, ESLint, GitHub Actions

---

## Local Installation (Windows, macOS & Linux)

### Prerequisites
- **Node.js** `>= 20` and **npm** `>= 10`
- **MongoDB** (Docker Desktop, local MongoDB Community Server, or MongoDB Atlas)

### 1. Clone and install dependencies
```bash
git clone <your-repo-url>
cd flowlens
npm install
```

### 2. Configure environment variables

**macOS / Linux (bash/zsh):**
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

**Windows (PowerShell):**
```powershell
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```

### 3. Start MongoDB
Option A — Docker Compose (macOS, Linux, Windows):
```bash
docker compose up -d
```
Option B — Local MongoDB or MongoDB Atlas: update `MONGODB_URI` in `server/.env`.

### 4. Run development servers
```bash
npm run dev
```
- FlowLens Analytics Dashboard: `http://localhost:5173/`
- FORM & FIELD Demo Storefront: `http://localhost:5173/store`
- Backend API & Tracker SDK: `http://localhost:4000/api/health` and `http://localhost:4000/tracker.js`

### 5. Optional synthetic demo seed data
The database begins empty so live storefront interactions are immediately clear. To load 43 labeled synthetic sessions (`is_synthetic: true`):
```bash
npm run seed
```
Remove synthetic seed events at any time:
```bash
npm run seed:clear
```

---

## Environment Variable Configuration

### Backend (`server/.env`)

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `4000` | Express server port |
| `NODE_ENV` | `development` | `development`, `test`, or `production` |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/flowlens` | MongoDB local or Atlas connection string |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173` | Comma-separated allowed browser origins |
| `TRACKER_ALLOW_ALL_ORIGINS` | `false` | Keep `false` for restricted hosted demos; set `true` only to allow arbitrary third-party websites to ingest via CORS |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Rate limit window in ms |
| `RATE_LIMIT_MAX` | `300` | Read API requests allowed per IP per window |
| `INGEST_RATE_LIMIT_MAX` | `600` | `POST /api/events` requests allowed per IP per window |
| `LOG_LEVEL` | `info` | Pino log level (`fatal`, `error`, `warn`, `info`, `debug`, `silent`) |

### Frontend (`client/.env`)

| Variable | Default | Description |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | `http://localhost:4000` | Public API origin used by dashboard fetches and Integration Guide snippets |

---

## API Endpoints

| Method | Path | Purpose | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/tracker.js` | Serves standalone tracking SDK | `200` |
| `POST` | `/api/events` | Validates and persists `page_view` / `click` event | `201`, `200` (deduplicated), `400`, `403`, `413` |
| `GET` | `/api/analytics/overview` | Aggregated KPIs, timelines, top pages, recent sessions/events | `200`, `400` |
| `GET` | `/api/sessions` | Paginated, searchable, sortable sessions via aggregation | `200`, `400` |
| `GET` | `/api/sessions/export` | RFC-4180 CSV export matching active filters (max 100 rows) | `200`, `400` |
| `GET` | `/api/sessions/:sessionId/events` | Chronological events with elapsed intervals & journey hops | `200`, `400`, `404` |
| `GET` | `/api/heatmap` | Filtered click points, device breakdown, top elements & grid hotspots | `200`, `400` |
| `GET` | `/api/pages` | Per-page views, clicks, unique sessions, click/view ratio | `200`, `400` |
| `GET` | `/api/health` | Service and MongoDB ping status (no secrets exposed) | `200`, `503` |

---

## Database Schema & Indexes

Stored in MongoDB collection `events` ([server/src/models/Event.ts](server/src/models/Event.ts)):

```json
{
  "event_id": "uuid",
  "session_id": "uuid",
  "event_type": "click",
  "page_url": "https://example.com/store/products/ridge-ceramic-pour-over",
  "timestamp": "2026-11-28T16:10:42.318Z",
  "coordinates": {
    "x": 850,
    "y": 465,
    "normalized_x": 0.6641,
    "normalized_y": 0.369
  },
  "viewport": { "width": 1280, "height": 720 },
  "document": { "width": 1280, "height": 1260 },
  "metadata": {
    "element_tag": "button",
    "track_id": "add-to-cart",
    "page_title": "Ridge Ceramic Pour-Over — FORM & FIELD",
    "device": "desktop"
  },
  "is_synthetic": false
}
```

**Indexes:**
- `{ event_id: 1 }` (`unique: true`) — atomic idempotency across retries
- `{ session_id: 1, timestamp: 1 }` — chronological session timeline retrieval
- `{ page_url: 1, event_type: 1, timestamp: 1 }` — ESR index for filtered heatmap queries
- `{ timestamp: -1 }` & `{ event_type: 1, timestamp: -1 }` — overview date windows and recent feeds

---

## Testing & Verification

```bash
npm run typecheck   # TypeScript strict checks across server & client
npm run lint        # ESLint across workspace
npm run build       # Production TypeScript + Vite builds
npm test            # Vitest + Supertest API & jsdom SDK tests
npm run test:e2e    # Playwright Chromium end-to-end suite
```

All commands above were executed against the final codebase (`exit code 0`):
- `npm run typecheck`: passed (`server` & `client`)
- `npm run lint`: passed (`0` errors, `0` warnings)
- `npm run build`: passed (`client` initial entry JS chunk `157.74 kB` / `45.53 kB` gzip)
- `npm test`: `14` server API/aggregation tests passed + `9` client/SDK tests passed
- `npm run test:e2e`: Playwright end-to-end journey, theme switching, error retry, CSV export, and 390×844 mobile layout checks passed with `0` unexpected console errors

---

## Security & Privacy Considerations

- **No PII collection:** `tracker.js` never hooks `input`, `change`, or `keydown` events, skips password/email/tel inputs and `[data-flowlens-ignore]` containers, and scrubs email addresses and sensitive query parameters (`token`, `auth`, `password`, `email`, `utm_*`) both client-side and server-side.
- **Input & query safety:** Zod validates every payload, param, and query filter; search strings escape regex metacharacters (`escapeRegex`); request bodies cap at `64kb`; CSV exports neutralize leading `=`, `+`, `-`, `@` characters.
- **CORS scope:** Hosted demo defaults to `TRACKER_ALLOW_ALL_ORIGINS=false`, allowing only origins in `CORS_ORIGINS`. Note that CORS is browser-enforced origin policy—not authentication or protection against non-browser HTTP clients.
- **Assignment demo limitation:** The dashboard is intentionally unauthenticated per assignment scope; any public deployment must contain only synthetic or non-sensitive demo data.

---

## Assumptions, Trade-offs & Limitations

- **Event-centric schema:** Storing all interactions in one collection avoids dual-write synchronization issues and supports real-time aggregation pipelines, trading off pre-computed rollup speed at multi-million-event scale (addressed by adding `session_rollups` + raw TTL later).
- **Heatmap point cap & external sites:** `GET /api/heatmap` caps raw points at `5,000` (`truncated: true`) to keep client `<canvas>` rendering responsive. External origins render over a normalized Coordinate Grid because third-party sites commonly block framing via `X-Frame-Options` / `CSP`.

---

## Production Deployment Checklist

1. **MongoDB Atlas:** Create an M0 cluster, database user, and network allowlist; obtain the `mongodb+srv://...` connection string.
2. **Render (Backend):** Deploy using [render.yaml](render.yaml) (`buildCommand: npm ci --include=dev && npm run build --workspace=server`, `startCommand: npm run start --workspace=server`, Node `20.18.0`). Set `MONGODB_URI`, `CORS_ORIGINS=https://<your-vercel-app>`, and `TRACKER_ALLOW_ALL_ORIGINS=false`. Verify `/api/health` returns `200`.
3. **Vercel (Frontend):** Import repository keeping Root Directory at `.` (repository root). Root [vercel.json](vercel.json) runs `npm ci`, `npm run build --workspace=client`, serves `client/dist`, and configures SPA rewrites across all routes. Set `VITE_API_BASE_URL=https://<your-render-domain>`.
4. **Verify:** Open `<vercel-url>/store`, interact with products, confirm `POST /api/events` returns `201`, and verify the session, chronological timeline, and heatmap in `<vercel-url>/`.
