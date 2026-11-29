# FlowLens — Technical Interview Preparation Guide

---

## 1. 60-Second Project Introduction

> "I built **FlowLens**, a full-stack user behavior analytics platform designed to help product teams and e-commerce stores understand visitor journeys and click patterns.
>
> It has three core layers: first, a standalone zero-dependency vanilla JavaScript SDK (`tracker.js`) embeddable via a single `<script>` tag that manages `localStorage` sessions with 30-minute inactivity expiration, tracks `page_view` across SPA route changes, and captures scroll-safe normalized click coordinates without collecting sensitive form inputs. Second, a Node.js, Express, and TypeScript ingestion and analytics API backed by MongoDB, using Zod validation, unique `event_id` deduplication, compound ESR indexes, and native aggregation pipelines instead of in-memory processing. Third, a React and TypeScript dashboard with an Overview view, a searchable Session Explorer with chronological user journeys, an HTML5 Canvas click heatmap that aligns clicks over matched demo storefront layouts or a normalized coordinate grid, and a custom lifestyle demo storefront (**FORM & FIELD**) for live end-to-end verification."

---

## 2. 3-Minute Live Demonstration Script

1. **Start at Overview (`/`, ~30s):**
   - Point out the dismissible **"Try FlowLens in 30 seconds"** bar, real-time MongoDB connectivity badge, date-range selector (`Today`, `Last 7 days`, `Last 30 days`, `All time`), and 5-second live polling indicator.
   - Note that every KPI and chart (`Total Sessions`, `Total Page Views`, `Total Clicks`, `Avg Events / Session`) comes directly from MongoDB aggregation pipelines — zero hardcoded stats — and any synthetic seeded events are visibly separated (`Live only` vs `Seeded demo`).
2. **Switch to Demo Storefront (`/store`, ~45s):**
   - Click **Open Demo Store** to launch **FORM & FIELD** in a new tab.
   - Show the intentionally distinct warm-neutral e-commerce visual identity and explain that `/store*` loads `/tracker.js` with `data-include-paths="/store"` so the analytics dashboard itself is never tracked.
   - Browse **Explore Collection**, filter by **Ceramics**, open **Ridge Ceramic Pour-Over**, click **Add to Bag**, and open the **Shopping Bag** to adjust quantity.
3. **Inspect Live Session Journey (`/sessions` → `/sessions/:id`, ~45s):**
   - Return to FlowLens, open **Sessions**, sort or search by session ID/entry page, and mention CSV export with formula-injection protection.
   - Click the newest live session to open its chronological timeline: point out the auto-reconstructed **User Journey** (`FORM & FIELD — Home → Catalog → Ridge Ceramic Pour-Over → Shopping Bag`), elapsed time deltas between events (`+1s`, `+3s`), `track_id`, raw `(x, y)` and normalized `(nx%, ny%)` coordinates.
4. **Inspect Interactive Heatmap (`/heatmaps`, ~45s):**
   - Open **Heatmaps**, select `/store/products/ridge-ceramic-pour-over`, toggle between **Density** (offscreen radial kernel stamp + thermal LUT) and **Raw Dots**, adjust **Overlay Opacity**, hover a dot to inspect exact metadata, and demonstrate Desktop vs Mobile viewport filtering (and why mixed viewports fall back to a Coordinate Grid instead of blending incompatible responsive layouts).
5. **Close on Integration Guide (`/integration`, ~15s):**
   - Show the copyable `<script>` snippet using the live API base URL, payload structure, and privacy guarantees.

---

## 3. End-to-End Architecture Explanation

```text
Browser (FORM & FIELD / External Site)
  └─ loads /tracker.js (IIFE, zero dependencies)
       └─ captures page_view + click (document-relative + normalized coords)
            └─ POST /api/events (fetch keepalive + sendBeacon exit flush)
                 └─ Express Middleware (Helmet -> CORS -> 64KB JSON -> Rate Limit -> Zod)
                      └─ eventService.ingestEvent() -> MongoDB events collection (unique event_id)
                           └─ analyticsService.ts (Aggregation Pipelines)
                                └─ React Dashboard (TanStack Query -> Overview, Sessions, Heatmaps)
```

---

## 4. API Endpoints Explained

- **`GET /tracker.js` (`server/src/app.ts`)**: Serves `server/public/tracker.js` with `Cross-Origin-Resource-Policy: cross-origin` and short cache TTL (`max-age=300`) so external pages can load it safely even with Helmet enabled.
- **`POST /api/events` (`eventController.ts` / `eventService.ts`)**: Validates payload via `createEventSchema` (Zod), sanitizes `page_url` & `page_title`, computes `normalized_x`/`normalized_y` if omitted, derives `device` from `viewport.width`, and inserts into MongoDB. Returns `201 Created` for new events and `200 OK` (`deduplicated: true`) if MongoDB throws error `11000` on `event_id`.
- **`GET /api/sessions` (`analyticsController.ts` / `analyticsService.ts`)**: Runs a MongoDB aggregation pipeline grouping events by `session_id`, computing counts, duration, entry/last pages, and journey preview, followed by optional safe regex search and `$facet` pagination.
- **`GET /api/sessions/export`**: Streams RFC-4180 CSV matching the active `SessionsQuery` filters (capped at 100 rows) while prefixing formula-trigger characters (`=`, `+`, `-`, `@`) with `'`.
- **`GET /api/sessions/:sessionId/events`**: Queries events by `{ session_id }` sorted `{ timestamp: 1, _id: 1 }`, enriches each event with `elapsed_from_previous_ms` and `elapsed_from_start_ms`, builds consecutive-deduplicated `journey` hops, and returns `404 SESSION_NOT_FOUND` if missing.
- **`GET /api/heatmap`**: Aggregates click events for `page_url` (and optional date/device/source filters), returning overall `device_breakdown`, dominant `reference_dimensions`, `top_elements`, `top_regions` (10×10 normalized grid), and up to 5,000 real click `points`.
- **`GET /api/pages`**: Groups events by `page_url` to calculate `page_views`, `clicks`, `unique_sessions`, and `click_to_view_ratio`.
- **`GET /api/analytics/overview`**: Single `$facet` aggregation returning global KPIs, average session duration, daily/hourly timeline buckets (adjusted by client `tzOffsetMinutes`), top visited/clicked pages, recent sessions, and recent events.
- **`GET /api/health`**: Verifies `mongoose.connection.readyState === 1` and executes `db.admin().ping()`, returning `200 ok` or `503 degraded` without leaking connection strings or internals.

---

## 5. MongoDB Aggregation Pipelines

- **Why pipelines instead of loading into Node.js:** Loading thousands of raw events into Express memory would consume O(N) RAM and GC overhead per dashboard refresh. Pushing `$match`, `$sort`, `$group`, and `$facet` into MongoDB keeps work inside C++ BSON execution and transfers only compact summary JSON over the network.
- **`getSessions` pipeline order:**
  1. `$match` timestamp range and optional `is_synthetic` filter (hits `{ timestamp: -1 }`).
  2. `$project` only needed fields (`session_id`, `event_type`, `page_url`, `timestamp`, `device`, `is_synthetic`).
  3. `$sort: { timestamp: 1, _id: 1 }` so `$first` and `$last` deterministically extract `entry_page` and `last_page`.
  4. `$group` by `session_id` to compute `total_events`, `page_views`, `clicks`, `first_activity`, `last_activity`, and `pages_visited`.
  5. `$addFields` (`duration_ms = last_activity - first_activity`).
  6. Optional `$match` on `search` using escaped regex.
  7. `$facet` to compute `total` count and paginated `items` in one database round-trip.

---

## 6. MongoDB Indexes (`server/src/models/Event.ts`)

1. `{ event_id: 1 }` (`unique: true`): Enforces atomic duplicate rejection across retries and concurrent tabs.
2. `{ session_id: 1, timestamp: 1 }`: Satisfies `GET /api/sessions/:sessionId/events` equality + chronological sort directly from the index.
3. `{ page_url: 1, event_type: 1, timestamp: 1 }`: Follows the Equality-Sort-Range (ESR) pattern for `GET /api/heatmap` queries (`page_url` equality, `event_type: 'click'` equality, `timestamp` range).
4. `{ timestamp: -1 }` and `{ event_type: 1, timestamp: -1 }`: Accelerate overview date windows, recent activity feed (`limit 12`), and top-visited/top-clicked page queries.

---

## 7. Session Tracking (`server/public/tracker.js`)

- Persists `{ id, lastActivity }` in `localStorage` under `flowlens_session_v1` (with an in-memory fallback if `localStorage` throws in restricted environments).
- Generates UUID v4 via `crypto.randomUUID()`, falling back to `crypto.getRandomValues()` bit-masking and finally `Math.random()`.
- Checks `(now - lastActivity) > sessionTimeoutMs` (default 30 minutes) on every `page_view` and `click`; rotates to a new UUID on inactivity expiry and refreshes `lastActivity` on active events.
- Intercepts SPA transitions by wrapping `history.pushState` and `history.replaceState` plus listening to `popstate` and `hashchange`, skipping consecutive identical canonical URLs.

---

## 8. Normalized Click Coordinates

- On click, `tracker.js` computes document-relative pixels: `x = Math.round(event.clientX + window.scrollX)` and `y = Math.round(event.clientY + window.scrollY)`.
- Document dimensions use `Math.max(viewport, documentElement.scrollWidth/Height, body.scrollWidth/Height)`.
- Ratios are clamped to `[0, 1]` at 4-decimal precision: `normalized_x = x / docWidth`, `normalized_y = y / docHeight`.
- For keyboard-activated clicks (`event.detail === 0 && clientX === 0 && clientY === 0`), coordinates fall back to the bounding-box center of the focused target so keyboard interactions aren't artificially clustered at `(0, 0)`.

---

## 9. Heatmap Rendering (`HeatmapCanvas.tsx` & `HeatmapsPage.tsx`)

1. **Offscreen accumulation:** `HeatmapCanvas` pre-renders one radial alpha gradient stamp (`2*radius × 2*radius`) and stamps every real point at `(normalized_x * width, normalized_y * height)` via `drawImage()` — avoiding thousands of `createRadialGradient` allocations.
2. **Colorization:** Reads `ImageData`, finds peak alpha `maxAlpha`, and maps normalized density `[0..255]` through a precomputed 256-entry thermal LUT (indigo → cyan → emerald → amber → crimson).
3. **Interactive inspection:** Pointer movement translates CSS coordinates back to canvas logical space and finds the nearest point within 18px to render hover metadata (`track_id`, `element_tag`, coordinates, session link).
4. **Layout matching:** `StorefrontUnderlay` renders the matching **FORM & FIELD** page inertly at the recorded `reference_dimensions.document_width` and scales both underlay and `<canvas>` proportionally via `ResizeObserver`. Incompatible responsive breakpoints (`desktop` + `mobile`) are never mixed on one wireframe; when both exist under `All`, the page renders the Coordinate Grid with one-click Desktop/Mobile overlay toggles.

---

## 10. Idempotency & Duplicate Prevention

- Each event created in `tracker.js` receives a client-generated UUID (`event_id`).
- When transient network or 5xx/429 failures occur, `tracker.js` retries up to 2 times (`500ms`, `1500ms`) using the **exact same serialized JSON payload and `event_id`**.
- Express does not perform a slow read-before-write check; instead it inserts directly (`EventModel.create(doc)`) and catches MongoDB duplicate key error `11000`, returning `200 OK` (`deduplicated: true`). That makes deduplication atomic even under concurrent requests.

---

## 11. Security Decisions

- **Strict Zod validation:** Rejects non-HTTP/HTTPS URLs (`javascript:`), inverted date ranges (`startDate > endDate`), missing click coordinates, and malformed query types before database calls.
- **Privacy scrubbing:** Strips sensitive query params (`token`, `auth`, `password`, `email`, `utm_*`) and email regex patterns from URLs and titles both client-side and server-side; skips password/email/tel inputs and `[data-flowlens-ignore]` containers.
- **CORS & limits:** Enforces `CORS_ORIGINS` allowlist (`TRACKER_ALLOW_ALL_ORIGINS=false` by default for hosted demo safety), `helmet` headers, 64KB JSON limit, rate limiters, escaped regex search (`escapeRegex`), and CSV formula-injection neutralization (`'=`, `'+`, `'-`, `'@`).
- **Scope acknowledgment:** CORS is enforced by browsers, not direct `curl`/server HTTP clients; full multi-tenant production use would add per-project ingestion keys and authenticated dashboard sessions.

---

## 12. Scaling Limitations

- **Unrolled sessions aggregation:** Computing session metrics on the fly via `$group` works cleanly up to hundreds of thousands of events within indexed time windows, but at millions of events per day would require incremental `session_rollups` documents or pre-computed time-series tables.
- **Heatmap point cap:** `GET /api/heatmap` caps raw returned points at `5,000` (`truncated: true` if exceeded) to protect browser memory; at massive click volumes, server-side 2D bin aggregation (returning grid intensity counts instead of raw points) scales cleanly.
- **Dynamic HTML changes:** If a storefront layout changes drastically after clicks were collected, older normalized coordinates reflect the old layout proportions unless tied to a page version tag.

---

## 13. 26 Project-Specific Technical Interview Q&As

1. **Why did you choose an event-centric single collection in MongoDB over separate `sessions` and `events` tables?**
   Event ingestion is append-only; writing one document avoids two-phase updates or distributed transactions on every click, and sparse fields like `coordinates` only appear on `click` events. Session summaries are computed cleanly via aggregation pipelines without dual-write drift.
2. **How do you guarantee duplicate clicks aren't stored if `tracker.js` retries after a timeout?**
   `tracker.js` assigns a unique `event_id` once per interaction and reuses that exact payload on retry. `EventModel` enforces a unique index on `{ event_id: 1 }`, and `ingestEvent` catches MongoDB code `11000` to return an idempotent `200 OK`.
3. **Why catch `11000` instead of checking `EventModel.exists({ event_id })` before inserting?**
   Check-then-insert has a TOCTOU race condition under concurrent requests and doubles database round-trips for every normal event. Relying on the unique index is atomic and faster.
4. **Why do you normalize click coordinates instead of storing only pixel `x` and `y`?**
   Different users view the page at different widths (`1280px` vs `1440px`) and dashboard containers scale the preview down. Storing `normalized_x` and `normalized_y` in `[0..1]` lets the heatmap project clicks onto any scaled canvas dimension proportionally.
5. **How do you keep click coordinates accurate when the visitor scrolls down a long page?**
   `tracker.js` adds `window.scrollX` / `window.scrollY` to `event.clientX` / `event.clientY` and normalizes against `documentElement.scrollWidth` / `scrollHeight` rather than viewport height.
6. **Why does `StorefrontLayout` keep the top utility bar in `previewMode`?**
   Live clicks on `/store*` include the vertical offset of that `33px` utility bar. Preserving the same height in `previewMode` keeps `StorefrontUnderlay` aligned 1:1 with real clicks without an artificial `y` shift.
7. **How do you avoid mixing mobile and desktop heatmaps on one screen?**
   Each event stores `metadata.device` derived from `viewport.width`. When `device=all` contains clicks across multiple incompatible breakpoints on a storefront route, `HeatmapsPage` switches to the Coordinate Grid and offers one-click Desktop or Mobile overlay filters.
8. **Why do you render external tracked URLs as a Coordinate Grid instead of an `<iframe>`?**
   External origins commonly send `X-Frame-Options: DENY` or `CSP frame-ancestors` blocking iframes, and scraping third-party sites violates same-origin boundaries. A normalized Coordinate Grid honestly displays stored click distributions.
9. **How did you optimize `HeatmapCanvas` for large click datasets?**
   Instead of creating a `CanvasGradient` for every click point, `HeatmapCanvas` pre-renders one radial stamp onto a tiny offscreen canvas and stamps every click with `drawImage()`, keeping accumulation linear and fast.
10. **How does `tracker.js` track React Router / SPA page views without React-specific code?**
    It monkey-patches `window.history.pushState` and `replaceState` (preserving return values), listens to `popstate` and `hashchange`, and deduplicates consecutive identical sanitized URLs after a `setTimeout(..., 0)` tick so `document.title` has updated.
11. **Why use `setTimeout(..., 0)` when handling `pushState` in `tracker.js`?**
    Frameworks like React Router update the URL via `pushState` before committing the next route component and updating `document.title`. Deferring by one task lets React's `useLayoutEffect` update `document.title` first.
12. **Why does `sendBeacon` in `tracker.js` send `text/plain` while `fetch` sends `application/json`?**
    Cross-origin `navigator.sendBeacon` with `application/json` triggers a CORS preflight that browsers frequently abort during page unload (`pagehide`). Sending `text/plain` avoids preflight, and Express parses both `['application/json', 'text/plain']`.
13. **Why did you set `Cross-Origin-Resource-Policy: cross-origin` on `GET /tracker.js`?**
    Helmet defaults to `same-origin` CORP, which causes browsers to block `<script src="https://api.example.com/tracker.js">` when embedded on a different origin (like a Vercel frontend talking to a Render backend).
14. **How do you prevent `tracker.js` from tracking the FlowLens analytics dashboard itself?**
    The storefront injects `tracker.js` with `data-include-paths="/store"`, so route checks inside `tracker.js` skip `/`, `/sessions`, `/heatmaps`, and `/integration` even inside the same SPA tab.
15. **What happens if a user navigates using only the keyboard (`Enter` on a button)?**
    Browsers fire `click` with `detail === 0` and `(clientX: 0, clientY: 0)`. `tracker.js` detects this and substitutes the bounding-rect center of the target element so keyboard clicks map to the right button instead of `(0, 0)`.
16. **How do you handle `TZ` / timezone differences between UTC storage and local user display?**
    MongoDB stores all `timestamp` values as UTC `ISODate`. For display, the React client formats timestamps with `Intl.DateTimeFormat`. For `Today` and daily chart buckets, the client passes `tzOffsetMinutes` (`new Date().getTimezoneOffset()`) so MongoDB buckets align with the user's local midnight.
17. **What prevents NoSQL injection in `GET /api/sessions?search=...`?**
    `sessionsQuerySchema` strictly validates `search` as a string (`max 200`), and `escapeRegex` escapes all regex metacharacters before creating the `RegExp` inside the `$match` stage — never passing raw `req.query` objects to Mongoose.
18. **What security issue did you prevent in `GET /api/sessions/export`?**
    CSV formula injection: values beginning with `=`, `+`, `-`, `@`, `\t`, or `\r` are prefixed with a single quote (`'`) and RFC-4180 escaped so spreadsheet apps cannot execute injected formulas.
19. **Why does `TRACKER_ALLOW_ALL_ORIGINS` default to `false` in production templates?**
    Restricting `CORS_ORIGINS` to the deployed frontend origin reduces drive-by browser spam for a hosted assignment demo, while documenting how operators can flip `TRACKER_ALLOW_ALL_ORIGINS=true` if deliberate multi-origin tracking is required.
20. **Why is CORS not considered authentication or total protection for `POST /api/events`?**
    CORS is enforced only by browsers; automated HTTP clients (`curl`, scripts) omit or spoof `Origin`. That's why we pair CORS with Zod validation, 64KB payload caps, and per-IP rate limiting, and document auth as out-of-scope for this unauthenticated demo.
21. **How does `OverviewPage` handle synthetic seed data vs genuine tracked traffic?**
    Seeded documents in `seed.ts` carry `is_synthetic: true`, whereas `ingestEvent` always writes `is_synthetic: false`. The dashboard displays an explicit count banner whenever synthetic rows are included and provides an `All events | Live only | Seeded demo` filter.
22. **Why did you use `$sort: { timestamp: 1, _id: 1 }` before `$group` in `getSessions`?**
    MongoDB's `$first` and `$last` accumulators depend on input document order. Sorting by `(timestamp, _id)` before grouping ensures `entry_page` and `last_page` are deterministic even when two events share the exact same millisecond.
23. **How do your Vitest backend tests run without requiring Docker or external internet?**
    `server/tests/helpers/testDb.ts` auto-detects a local `mongod.exe` binary on Windows to spin up a fresh temporary port/directory (or honors `TEST_MONGODB_URI` in CI) and falls back to `mongodb-memory-server` otherwise.
24. **What subtle React bug did you catch when inspecting the Heatmap page visually?**
    Attaching `ResizeObserver` inside `useEffect(..., [])` failed when `HeatmapsPage` initially rendered a loading `<Skeleton />`, because `containerRef.current` was `null` on mount. Switching to a callback ref (`setContainerEl`) ensured the observer always binds once the container mounts.
25. **Why did `Recharts` show partial strokes or missing axis labels during early screenshot inspection?**
    Default `isAnimationActive={true}` caused mid-animation snapshots, and narrow vertical bar X-axes hid overlapping labels. Setting `isAnimationActive={false}` and switching `Page Views vs Clicks` to a horizontal `BarChart` (`layout="vertical"`) made every label readable immediately.
26. **How would you evolve FlowLens to handle 10 million events per day?**
    Move ingestion behind a buffered queue (e.g., Kafka/SQS) + batch `insertMany`, add `project_id` API keys and TTL partitioning on raw events, maintain incremental `session_rollups` collections updated via workers, and aggregate heatmap coordinates server-side into quantized tile grids.

---

## 14. Important Source Files to Study

- Tracking SDK: `server/public/tracker.js`
- Event Schema & Indexes: `server/src/models/Event.ts`
- URL/PII Sanitization & Validators: `server/src/utils/url.ts`, `server/src/validators/eventValidator.ts`
- Ingestion & Aggregation Services: `server/src/services/eventService.ts`, `server/src/services/analyticsService.ts`
- Security & App Wiring: `server/src/app.ts`, `server/src/config/env.ts`, `server/src/controllers/analyticsController.ts`
- Heatmap Rendering & Underlay: `client/src/features/heatmap/HeatmapCanvas.tsx`, `client/src/features/heatmap/StorefrontUnderlay.tsx`, `client/src/pages/HeatmapsPage.tsx`
- Dashboard & Onboarding: `client/src/pages/OverviewPage.tsx`, `client/src/features/overview/TryFlowLensBanner.tsx`, `client/src/pages/SessionsPage.tsx`, `client/src/pages/SessionDetailPage.tsx`
- Storefront & SDK Tests: `client/src/layouts/StorefrontLayout.tsx`, `client/src/test/trackerSdk.test.ts`, `server/tests/events.test.ts`, `e2e/tests/flowlens.spec.ts`

