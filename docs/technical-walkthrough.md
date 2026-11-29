# FlowLens — Technical Walkthrough & Interview Preparation

This document explains the core architectural decisions, database modeling choices, trade-offs, and failure modes implemented in **FlowLens**.

---

## 1. Why an Event-Centric MongoDB Schema?

FlowLens stores all `page_view` and `click` interactions in a single `events` collection rather than normalizing into separate `sessions`, `pages`, and `clicks` tables.

### Reasoning
- **Write-heavy workload:** Analytics ingestion is append-only (`POST /api/events`). Writing one immutable document per event avoids multi-collection transactions or read-before-write locks on every incoming click.
- **Flexible payload shape:** `page_view` and `click` share common envelope fields (`event_id`, `session_id`, `page_url`, `timestamp`, `viewport`, `document`, `metadata`), while `coordinates` is present only on `click` events. MongoDB handles sparse subdocuments naturally without wide nullable SQL columns.
- **Real-time session derivation:** MongoDB aggregation pipelines compute session summaries (`total_events`, `page_views`, `clicks`, `duration_ms`, `entry_page`, `last_page`) directly in the database engine without maintaining dual write state that could drift out of sync.

### Trade-offs & Scale Path
- **Trade-off:** Listing sessions runs an aggregation over events in the active time window. At moderate scale (tens of thousands to hundreds of thousands of events) with `{ timestamp: -1 }` and `{ session_id: 1, timestamp: 1 }` indexes, this executes in single-digit milliseconds.
- **At higher scale (millions of events/day):** We would introduce a pre-aggregated `session_rollups` collection updated incrementally (or via MongoDB Change Streams / TTL partitions on raw events) while preserving the exact same API contract.

---

## 2. Indexing Strategy

Defined in `server/src/models/Event.ts`:

1. `{ event_id: 1 }` (`unique: true`): Enforces idempotency at the database boundary. Because `tracker.js` retries transient network/5xx errors, duplicate delivery returns MongoDB code `11000`, which the service translates into an idempotent `200 OK` (`deduplicated: true`) rather than inserting duplicate rows.
2. `{ session_id: 1, timestamp: 1 }`: Directly serves `GET /api/sessions/:sessionId/events` in chronological order without an in-memory sort.
3. `{ page_url: 1, event_type: 1, timestamp: 1 }`: Serves `GET /api/heatmap` by matching the target URL, `click` event type, and optional date range using an equality-equality-range index prefix.
4. `{ timestamp: -1 }` and `{ event_type: 1, timestamp: -1 }`: Accelerate date-windowed overview dashboards, recent event feeds, and page summaries.

---

## 3. Standalone Tracking SDK (`server/public/tracker.js`)

### Key Engineering Decisions
- **Zero dependencies & IIFE isolation:** Written in plain ES5-compatible browser JavaScript wrapped in an IIFE (`window.__FLOWLENS_TRACKER__`) so it never conflicts with host frameworks or leaks global variables.
- **Duplicate initialization guard:** Immediately exits if `window.__FLOWLENS_TRACKER__` already exists.
- **Session persistence & expiration:** Uses `crypto.randomUUID()` (falling back to `crypto.getRandomValues` RFC-4122 v4, then `Math.random`) stored in `localStorage` under `flowlens_session_v1` with `lastActivity`. If inactivity exceeds 30 minutes (configurable via `data-session-timeout-minutes`), the next interaction rotates to a fresh session ID.
- **SPA route detection:** Wraps `history.pushState` and `history.replaceState` plus listens to `popstate` and `hashchange`, deduplicating consecutive identical canonical URLs so query-less state updates do not spam duplicate `page_view` events.
- **Document-relative & normalized coordinates:** Uses `pageX`/`pageY` (or `clientX + scrollX` / `clientY + scrollY`) so clicks remain anchored to page content regardless of scroll offset, then divides by document dimensions (`scrollWidth`, `scrollHeight`) clamped to `[0, 1]`. Keyboard-activated clicks (`detail === 0` at `0,0`) resolve to the center of the interactive target's bounding rect.
- **Non-blocking exit delivery:** Uses `fetch(..., { keepalive: true })` during active browsing with up to 2 exponential retries (ignoring 4xx validation responses), and flushes pending payloads via `navigator.sendBeacon` (with `text/plain` to avoid cross-origin unload preflight drops) on `pagehide` and `visibilitychange`.
- **Privacy by design:** Never attaches `input`, `change`, or `keydown` listeners, ignores `[data-flowlens-ignore]` regions, and strips sensitive query parameters (`token`, `auth`, `password`, `email`, `utm_*`, etc.) both client-side and server-side.

---

## 4. Accurate Responsive Heatmaps

### Challenge
A common bug in analytics dashboards is plotting clicks captured on a `390px` mobile screen on top of a `1280px` desktop mockup, which produces misleading hotspots.

### Solution
1. **Normalized coordinates + layout reference:** Each click stores both pixel coordinates `(x, y)` and normalized ratios `(normalized_x, normalized_y)` alongside `viewport` and `document` dimensions.
2. **Matched storefront layout underlay:** For supported `FORM & FIELD` storefront routes, `StorefrontUnderlay` renders the actual page component inertly (`pointer-events: none`) at the dominant recorded `document_width` and scales both the underlay and HTML5 `<canvas>` proportionally via `ResizeObserver`.
3. **Mixed viewport protection:** When `device=all` contains clicks across incompatible breakpoints (e.g., both Desktop and Mobile), the UI explicitly switches to a normalized **Coordinate Grid** and provides one-click buttons to inspect Desktop or Mobile overlays separately.
4. **External domains:** Arbitrary external URLs default to the Coordinate Grid rather than guessing or scraping third-party page visuals.

---

## 5. Security, Validation, and Data Integrity

- **Strict Zod schemas:** Every request body, route parameter, and query string is validated (`eventValidator.ts`), rejecting invalid URLs (`javascript:`), inverted date ranges (`startDate > endDate`), missing click coordinates, and malformed object types before reaching Mongoose.
- **NoSQL & CSV safety:** Search queries escape regex metacharacters (`escapeRegex`), and CSV exports sanitize leading formula characters (`=`, `+`, `-`, `@`) to prevent spreadsheet formula injection.
- **Synthetic vs. live separation:** The optional seed script (`npm run seed`) tags all seeded events with `is_synthetic: true`. The UI surfaces an explicit indicator and allows filtering to `Live only` at any time.

