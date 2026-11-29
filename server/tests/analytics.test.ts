import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { EventModel } from '../src/models/Event.js';
import { startTestDatabase, type TestDbHandle } from './helpers/testDb.js';

describe('FlowLens Analytics, Sessions & Heatmap API', () => {
  const app = createApp();
  let dbHandle: TestDbHandle;

  beforeAll(async () => {
    dbHandle = await startTestDatabase();
  });

  afterAll(async () => {
    await dbHandle.stop();
  });

  beforeEach(async () => {
    await EventModel.deleteMany({});
  });

  it('handles empty database cleanly across all read endpoints', async () => {
    const [overview, sessions, pages, heatmap] = await Promise.all([
      request(app).get('/api/analytics/overview'),
      request(app).get('/api/sessions'),
      request(app).get('/api/pages'),
      request(app).get('/api/heatmap?page_url=https://example.com/store'),
    ]);

    expect(overview.status).toBe(200);
    expect(overview.body.data.metrics.total_sessions).toBe(0);
    expect(overview.body.data.metrics.total_events).toBe(0);

    expect(sessions.status).toBe(200);
    expect(sessions.body.data.sessions).toEqual([]);
    expect(sessions.body.data.pagination.total).toBe(0);

    expect(pages.status).toBe(200);
    expect(pages.body.data.pages).toEqual([]);

    expect(heatmap.status).toBe(200);
    expect(heatmap.body.data.total_clicks).toBe(0);
    expect(heatmap.body.data.points).toEqual([]);
  });

  it('rejects invalid date filters cleanly with 400', async () => {
    const invalidDate = await request(app).get(
      '/api/sessions?startDate=not-a-real-date'
    );
    expect(invalidDate.status).toBe(400);
    expect(invalidDate.body.error.code).toBe('INVALID_QUERY');

    const invertedRange = await request(app).get(
      '/api/analytics/overview?startDate=2026-11-28&endDate=2026-11-20'
    );
    expect(invertedRange.status).toBe(400);

    const invalidPreset = await request(app).get('/api/pages?range=999d');
    expect(invalidPreset.status).toBe(400);
  });

  it('aggregates sessions accurately and preserves chronological event order', async () => {
    const sessA = 'session-alpha-001';
    const sessB = 'session-beta-002';
    const base = new Date('2026-11-28T12:00:00.000Z').getTime();

    await EventModel.insertMany([
      {
        event_id: randomUUID(),
        session_id: sessA,
        event_type: 'click',
        page_url: 'http://localhost:5173/store/products/ridge-ceramic-pour-over',
        timestamp: new Date(base + 45_000),
        coordinates: { x: 800, y: 460, normalized_x: 0.625, normalized_y: 0.4 },
        viewport: { width: 1280, height: 720 },
        document: { width: 1280, height: 1150 },
        metadata: { element_tag: 'button', track_id: 'add-to-cart', device: 'desktop' },
      },
      {
        event_id: randomUUID(),
        session_id: sessA,
        event_type: 'page_view',
        page_url: 'http://localhost:5173/store',
        timestamp: new Date(base),
        viewport: { width: 1280, height: 720 },
        document: { width: 1280, height: 1400 },
        metadata: { page_title: 'Home', device: 'desktop' },
      },
      {
        event_id: randomUUID(),
        session_id: sessA,
        event_type: 'page_view',
        page_url: 'http://localhost:5173/store/products/ridge-ceramic-pour-over',
        timestamp: new Date(base + 15_000),
        viewport: { width: 1280, height: 720 },
        document: { width: 1280, height: 1150 },
        metadata: { page_title: 'Pour-Over', device: 'desktop' },
      },
      {
        event_id: randomUUID(),
        session_id: sessB,
        event_type: 'page_view',
        page_url: 'http://localhost:5173/store/products',
        timestamp: new Date(base + 120_000),
        viewport: { width: 390, height: 844 },
        document: { width: 390, height: 1800 },
        metadata: { page_title: 'Catalog', device: 'mobile' },
      },
    ]);

    const sessionsRes = await request(app).get('/api/sessions?sortBy=total_events&sortOrder=desc');
    expect(sessionsRes.status).toBe(200);
    expect(sessionsRes.body.data.sessions).toHaveLength(2);

    const first = sessionsRes.body.data.sessions[0];
    expect(first.session_id).toBe(sessA);
    expect(first.total_events).toBe(3);
    expect(first.page_views).toBe(2);
    expect(first.clicks).toBe(1);
    expect(first.duration_ms).toBe(45_000);
    expect(first.entry_page).toBe('http://localhost:5173/store');
    expect(first.last_page).toBe('http://localhost:5173/store/products/ridge-ceramic-pour-over');

    const eventsRes = await request(app).get(`/api/sessions/${sessA}/events`);
    expect(eventsRes.status).toBe(200);
    expect(eventsRes.body.data.events).toHaveLength(3);
    expect(eventsRes.body.data.events[0].event_type).toBe('page_view');
    expect(eventsRes.body.data.events[1].elapsed_from_previous_ms).toBe(15_000);
    expect(eventsRes.body.data.events[2].event_type).toBe('click');
    expect(eventsRes.body.data.events[2].elapsed_from_previous_ms).toBe(30_000);

    const missingSession = await request(app).get('/api/sessions/does-not-exist/events');
    expect(missingSession.status).toBe(404);
    expect(missingSession.body.error.code).toBe('SESSION_NOT_FOUND');
  });

  it('filters heatmap clicks by page_url, device viewport, and date range', async () => {
    const targetUrl = 'http://localhost:5173/store/products';
    const now = new Date();
    const tenDaysAgo = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000);

    await EventModel.insertMany([
      {
        event_id: randomUUID(),
        session_id: 's1',
        event_type: 'click',
        page_url: targetUrl,
        timestamp: now,
        coordinates: { x: 256, y: 300, normalized_x: 0.2, normalized_y: 0.3 },
        viewport: { width: 1280, height: 720 },
        document: { width: 1280, height: 1000 },
        metadata: { element_tag: 'button', track_id: 'filter-category-ceramics', device: 'desktop' },
      },
      {
        event_id: randomUUID(),
        session_id: 's2',
        event_type: 'click',
        page_url: targetUrl,
        timestamp: tenDaysAgo,
        coordinates: { x: 195, y: 500, normalized_x: 0.5, normalized_y: 0.5 },
        viewport: { width: 390, height: 844 },
        document: { width: 390, height: 1000 },
        metadata: { element_tag: 'a', track_id: 'product-card-linen-tote', device: 'mobile' },
      },
    ]);

    const allHeatmap = await request(app).get(
      `/api/heatmap?page_url=${encodeURIComponent(targetUrl)}`
    );
    expect(allHeatmap.status).toBe(200);
    expect(allHeatmap.body.data.total_clicks).toBe(2);
    expect(allHeatmap.body.data.device_breakdown).toEqual({
      desktop: 1,
      tablet: 0,
      mobile: 1,
    });

    const desktop7d = await request(app).get(
      `/api/heatmap?page_url=${encodeURIComponent(targetUrl)}&device=desktop&range=7d`
    );
    expect(desktop7d.status).toBe(200);
    expect(desktop7d.body.data.total_clicks).toBe(1);
    expect(desktop7d.body.data.points[0].metadata.track_id).toBe(
      'filter-category-ceramics'
    );
  });

  it('supports pagination, search, date filters, and safe CSV export matching active filters', async () => {
    const now = new Date();
    const oldDate = new Date(now.getTime() - 12 * 24 * 60 * 60 * 1000);

    await EventModel.insertMany([
      {
        event_id: randomUUID(),
        session_id: '=cmd|calc',
        event_type: 'page_view',
        page_url: 'http://localhost:5173/store',
        timestamp: now,
      },
      {
        event_id: randomUUID(),
        session_id: 'normal-session-1',
        event_type: 'page_view',
        page_url: 'http://localhost:5173/store/products',
        timestamp: now,
      },
      {
        event_id: randomUUID(),
        session_id: 'older-session-2',
        event_type: 'page_view',
        page_url: 'http://localhost:5173/store/cart',
        timestamp: oldDate,
      },
    ]);

    const paged = await request(app).get('/api/sessions?page=1&limit=2&range=all');
    expect(paged.status).toBe(200);
    expect(paged.body.data.sessions).toHaveLength(2);
    expect(paged.body.data.pagination.total).toBe(3);
    expect(paged.body.data.pagination.totalPages).toBe(2);

    const recentOnly = await request(app).get('/api/sessions?range=7d');
    expect(recentOnly.status).toBe(200);
    expect(recentOnly.body.data.pagination.total).toBe(2);

    const csvRes = await request(app).get('/api/sessions/export?search=cmd');
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain("'=cmd|calc");
    expect(csvRes.text).not.toContain('normal-session-1');
  });
});

