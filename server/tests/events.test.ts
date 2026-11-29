import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { disconnectDatabase } from '../src/config/database.js';
import { EventModel } from '../src/models/Event.js';
import { startTestDatabase, type TestDbHandle } from './helpers/testDb.js';

describe('FlowLens Event Ingestion & Health API', () => {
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

  it('serves standalone tracker.js with cross-origin headers', async () => {
    const res = await request(app).get('/tracker.js');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('javascript');
    expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect(res.text).toContain('__FLOWLENS_TRACKER__');
  });

  it('accepts a valid page_view event and stores it in UTC', async () => {
    const sessionId = randomUUID();
    const res = await request(app).post('/api/events').send({
      event_id: randomUUID(),
      session_id: sessionId,
      event_type: 'page_view',
      page_url: 'https://example.com/store?token=secret&utm_source=ads&cat=ceramics',
      timestamp: '2026-11-28T10:15:30.000Z',
      viewport: { width: 1280, height: 720 },
      document: { width: 1280, height: 1400 },
      metadata: { page_title: 'Store Home' },
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.deduplicated).toBe(false);

    const stored = await EventModel.findOne({ session_id: sessionId }).lean();
    expect(stored).not.toBeNull();
    expect(stored?.event_type).toBe('page_view');
    expect(stored?.coordinates).toBeUndefined();
    expect(stored?.metadata?.device).toBe('desktop');
    expect(stored?.page_url).toBe('https://example.com/store?cat=ceramics');
  });

  it('accepts a valid click event and calculates normalized coordinates', async () => {
    const sessionId = randomUUID();
    const res = await request(app).post('/api/events').send({
      event_id: randomUUID(),
      session_id: sessionId,
      event_type: 'click',
      page_url: 'https://example.com/store/products/',
      timestamp: '2026-11-28T10:16:00.000Z',
      coordinates: { x: 640, y: 700 },
      viewport: { width: 390, height: 844 },
      document: { width: 1000, height: 2000 },
      metadata: { element_tag: 'button', track_id: 'add-to-cart' },
    });

    expect(res.status).toBe(201);
    const stored = await EventModel.findOne({ session_id: sessionId }).lean();
    expect(stored?.page_url).toBe('https://example.com/store/products');
    expect(stored?.coordinates?.normalized_x).toBe(0.64);
    expect(stored?.coordinates?.normalized_y).toBe(0.35);
    expect(stored?.metadata?.device).toBe('mobile');
    expect(stored?.metadata?.track_id).toBe('add-to-cart');
  });

  it('rejects invalid event_type', async () => {
    const res = await request(app).post('/api/events').send({
      session_id: randomUUID(),
      event_type: 'scroll',
      page_url: 'https://example.com/store',
      timestamp: new Date().toISOString(),
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects missing session_id', async () => {
    const res = await request(app).post('/api/events').send({
      session_id: '   ',
      event_type: 'page_view',
      page_url: 'https://example.com/store',
      timestamp: new Date().toISOString(),
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('rejects click events without coordinates', async () => {
    const res = await request(app).post('/api/events').send({
      session_id: randomUUID(),
      event_type: 'click',
      page_url: 'https://example.com/store',
      timestamp: new Date().toISOString(),
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('prevents duplicate event insertion using unique event_id (sequential and concurrent)', async () => {
    const eventId = randomUUID();
    const payload = {
      event_id: eventId,
      session_id: randomUUID(),
      event_type: 'page_view',
      page_url: 'https://example.com/store',
      timestamp: new Date().toISOString(),
    };

    const first = await request(app).post('/api/events').send(payload);
    const second = await request(app).post('/api/events').send(payload);

    expect(first.status).toBe(201);
    expect(first.body.data.deduplicated).toBe(false);
    expect(second.status).toBe(200);
    expect(second.body.data.deduplicated).toBe(true);

    const concurrentId = randomUUID();
    const concurrentPayload = { ...payload, event_id: concurrentId };
    const results = await Promise.all([
      request(app).post('/api/events').send(concurrentPayload),
      request(app).post('/api/events').send(concurrentPayload),
      request(app).post('/api/events').send(concurrentPayload),
    ]);
    expect(results.every((r) => r.status === 200 || r.status === 201)).toBe(true);

    const count = await EventModel.countDocuments({ event_id: eventId });
    const concurrentCount = await EventModel.countDocuments({ event_id: concurrentId });
    expect(count).toBe(1);
    expect(concurrentCount).toBe(1);
  });

  it('scrubs PII email patterns from URLs and titles and enforces CORS allowlist', async () => {
    const sessionId = randomUUID();
    const res = await request(app).post('/api/events').send({
      event_id: randomUUID(),
      session_id: sessionId,
      event_type: 'page_view',
      page_url: 'https://example.com/users/alice@example.com/orders',
      timestamp: new Date().toISOString(),
      metadata: { page_title: 'Account for alice@example.com' },
    });

    expect(res.status).toBe(201);
    const stored = await EventModel.findOne({ session_id: sessionId }).lean();
    expect(stored?.page_url).not.toContain('alice@example.com');
    expect(stored?.metadata?.page_title).not.toContain('alice@example.com');

    const blockedRead = await request(app)
      .get('/api/sessions')
      .set('Origin', 'https://untrusted.example.com');
    expect(blockedRead.status).toBe(403);
    expect(blockedRead.body.error.code).toBe('CORS_FORBIDDEN');

    const blockedIngest = await request(app)
      .post('/api/events')
      .set('Origin', 'https://untrusted.example.com')
      .send({
        session_id: sessionId,
        event_type: 'page_view',
        page_url: 'https://example.com/store',
        timestamp: new Date().toISOString(),
      });
    expect(blockedIngest.status).toBe(403);
  });

  it('handles database errors and degraded health gracefully', async () => {
    const spy = vi
      .spyOn(EventModel, 'aggregate')
      .mockRejectedValueOnce(new Error('Simulated DB failure'));

    const errRes = await request(app).get('/api/analytics/overview');
    expect(errRes.status).toBe(500);
    expect(errRes.body.success).toBe(false);
    expect(errRes.body.error.message).not.toContain('MONGODB_URI');
    spy.mockRestore();

    const healthy = await request(app).get('/api/health');
    expect(healthy.status).toBe(200);
    expect(healthy.body.data.database).toBe('connected');

    await disconnectDatabase();
    const degraded = await request(app).get('/api/health');
    expect(degraded.status).toBe(503);
    expect(degraded.body.data.database).toBe('disconnected');

    // Reconnect for cleanliness
    const { connectDatabase } = await import('../src/config/database.js');
    await connectDatabase(dbHandle.uri);
  });
});

