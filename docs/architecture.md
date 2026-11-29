# FlowLens Architecture

## System Data Flow

```mermaid
flowchart LR
    Visitor["Visitor Browser (FORM & FIELD / External Site)"]
    SDK["tracker.js (Vanilla JS SDK)"]
    API["Express API Server (Node.js + TypeScript)"]
    Val["Zod Validators & Security Middleware"]
    Mongo[("MongoDB (events collection)")]
    Agg["Aggregation Pipelines"]
    Dash["FlowLens React Dashboard (Vite + TanStack Query)"]

    Visitor -->|"page_view & click events"| SDK
    SDK -->|"POST /api/events (fetch keepalive / sendBeacon)"| API
    API --> Val
    Val -->|"Idempotent insert (unique event_id)"| Mongo
    Dash -->|"GET /api/analytics/overview, /sessions, /heatmap, /pages"| API
    API --> Agg
    Agg --> Mongo
```

## Module Breakdown

- **Tracking Layer (`server/public/tracker.js`)**: Standalone IIFE script with `localStorage` session persistence, 30-minute inactivity timeout, SPA `history` hooks, scroll-safe document-relative coordinates, URL sanitization, bounded retries, and `sendBeacon` exit flushing.
- **API & Ingestion Layer (`server/src/`)**: Modular Express app with Helmet, configurable CORS allowlist, rate limiting, Zod validation, `EventModel` indexes, MongoDB aggregation pipelines, structured Pino logging, and graceful shutdown.
- **Analytics Frontend & Demo Store (`client/src/`)**: React + Vite + TypeScript dashboard (`Overview`, `Sessions`, `Session Detail`, `Heatmaps`, `Integration Guide`) alongside the `FORM & FIELD` demo storefront (`/store*`).

