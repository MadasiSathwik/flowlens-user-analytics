import fs from 'node:fs';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import { describe, expect, it, vi } from 'vitest';

const trackerSource = fs.readFileSync(
  path.resolve(__dirname, '../../../server/public/tracker.js'),
  'utf8'
);

function createSdkHarness(
  url = 'http://localhost:5173/store',
  attrs: Record<string, string> = {}
) {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', {
    url,
    pretendToBeVisual: true,
  });

  const win = dom.window as unknown as Window & typeof globalThis;
  const doc = win.document;

  const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 201 });
  win.fetch = fetchMock as unknown as typeof fetch;

  let loadedDispatched = false;
  const mount = (overrideAttrs: Record<string, string> = attrs) => {
    const script = doc.createElement('script');
    script.setAttribute('data-endpoint', 'http://localhost:4000/api/events');
    for (const [k, v] of Object.entries(overrideAttrs)) {
      script.setAttribute(k, v);
    }
    doc.head.appendChild(script);
    const fn = new win.Function('window', 'document', trackerSource);
    fn(win, doc);
    if (!loadedDispatched && doc.readyState === 'loading') {
      loadedDispatched = true;
      doc.dispatchEvent(new win.Event('DOMContentLoaded'));
    }
  };

  return { dom, win, doc, fetchMock, mount };
}

describe('FlowLens standalone tracker.js SDK', () => {
  it('prevents duplicate initialization and strips sensitive query params', () => {
    const { win, fetchMock, mount } = createSdkHarness(
      'http://localhost:5173/store?token=secret_123&utm_campaign=fall&cat=ceramics'
    );

    mount({ 'data-include-paths': '/store' });
    mount({ 'data-include-paths': '/store' });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(body.event_type).toBe('page_view');
    expect(body.session_id).toBeTruthy();
    expect(body.page_url).not.toContain('token=');
    expect(body.page_url).not.toContain('utm_campaign=');
    expect(body.page_url).toContain('cat=ceramics');
    expect((win as unknown as { __FLOWLENS_TRACKER__?: unknown }).__FLOWLENS_TRACKER__).toBeDefined();
  });

  it('tracks document-relative scrolled click coordinates and excludes ignored elements', () => {
    const { win, doc, fetchMock, mount } = createSdkHarness();

    Object.defineProperty(win, 'scrollX', { value: 40, configurable: true });
    Object.defineProperty(win, 'scrollY', { value: 300, configurable: true });
    Object.defineProperty(doc.documentElement, 'scrollWidth', {
      value: 1280,
      configurable: true,
    });
    Object.defineProperty(doc.documentElement, 'scrollHeight', {
      value: 2000,
      configurable: true,
    });

    doc.body.innerHTML = `
      <button id="buy" data-track-id="add-to-cart"><span>Add</span></button>
      <div data-flowlens-ignore="true"><button id="ignored">Ignore me</button></div>
    `;

    mount({ 'data-include-paths': '/store' });
    fetchMock.mockClear();

    const span = doc.querySelector('#buy span')!;
    span.dispatchEvent(
      new win.MouseEvent('click', {
        bubbles: true,
        clientX: 120,
        clientY: 240,
      })
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(body.event_type).toBe('click');
    expect(body.coordinates.x).toBe(160);
    expect(body.coordinates.y).toBe(540);
    expect(body.coordinates.normalized_x).toBe(0.125);
    expect(body.coordinates.normalized_y).toBe(0.27);
    expect(body.metadata.track_id).toBe('add-to-cart');
    expect(body.metadata.element_tag).toBe('button');

    const ignored = doc.querySelector('#ignored')!;
    ignored.dispatchEvent(
      new win.MouseEvent('click', { bubbles: true, clientX: 50, clientY: 50 })
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('tracks SPA history navigation without tracking excluded dashboard paths', () => {
    const { win, fetchMock, mount } = createSdkHarness('http://localhost:5173/store');

    mount({ 'data-include-paths': '/store' });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    win.history.pushState({}, '', '/store/products');
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        expect(fetchMock).toHaveBeenCalledTimes(2);
        const second = JSON.parse(String(fetchMock.mock.calls[1][1]?.body));
        expect(second.page_url).toBe('http://localhost:5173/store/products');

        win.history.pushState({}, '', '/sessions');
        setTimeout(() => {
          // Dashboard routes are excluded when data-include-paths="/store"
          expect(fetchMock).toHaveBeenCalledTimes(2);
          resolve();
        }, 20);
      }, 20);
    });
  });

  it('expires inactive sessions after configured timeout', () => {
    const { win, mount } = createSdkHarness('http://localhost:5173/store');
    win.localStorage.setItem(
      'flowlens_session_v1',
      JSON.stringify({
        id: 'old-expired-session-id',
        lastActivity: Date.now() - 31 * 60 * 1000,
      })
    );

    mount({ 'data-session-timeout-minutes': '30' });
    const activeId = (
      win as unknown as {
        __FLOWLENS_TRACKER__?: { getSessionId: () => string };
      }
    ).__FLOWLENS_TRACKER__?.getSessionId();

    expect(activeId).toBeTruthy();
    expect(activeId).not.toBe('old-expired-session-id');
  });

  it('ignores sensitive form inputs and scrubs email addresses from titles', () => {
    const { win, doc, fetchMock, mount } = createSdkHarness('http://localhost:5173/store');
    doc.title = 'Checkout for jane.doe@example.com';
    doc.body.innerHTML = `
      <input id="pwd" type="password" />
      <input id="mail" type="email" />
      <input id="search" type="search" data-track-id="catalog-search" />
    `;

    mount({ 'data-include-paths': '/store' });
    const pvBody = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(pvBody.metadata.page_title).toBe('Checkout for [redacted]');
    fetchMock.mockClear();

    doc.querySelector('#pwd')!.dispatchEvent(
      new win.MouseEvent('click', { bubbles: true, clientX: 20, clientY: 20 })
    );
    doc.querySelector('#mail')!.dispatchEvent(
      new win.MouseEvent('click', { bubbles: true, clientX: 30, clientY: 30 })
    );
    expect(fetchMock).toHaveBeenCalledTimes(0);

    doc.querySelector('#search')!.dispatchEvent(
      new win.MouseEvent('click', { bubbles: true, clientX: 40, clientY: 40 })
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries failed requests with the same event_id and flushes pending events on pagehide', async () => {
    const { win, fetchMock, mount } = createSdkHarness('http://localhost:5173/store');
    fetchMock
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValueOnce({ ok: true, status: 201 });

    const beaconMock = vi.fn().mockReturnValue(true);
    Object.defineProperty(win.navigator, 'sendBeacon', {
      value: beaconMock,
      configurable: true,
    });

    mount({ 'data-include-paths': '/store' });
    await new Promise((r) => setTimeout(r, 650));

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const firstBody = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    const retryBody = JSON.parse(String(fetchMock.mock.calls[1][1]?.body));
    expect(retryBody.event_id).toBe(firstBody.event_id);

    // Trigger another failing request and immediately emit pagehide to verify sendBeacon flush
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    win.history.pushState({}, '', '/store/products');
    await new Promise((r) => setTimeout(r, 20));
    win.dispatchEvent(new win.Event('pagehide'));
    expect(beaconMock).toHaveBeenCalled();
  });
});
