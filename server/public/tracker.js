(function (window, document) {
  'use strict';

  if (window.__FLOWLENS_TRACKER__) {
    return;
  }

  var STORAGE_KEY = 'flowlens_session_v1';
  var DEFAULT_TIMEOUT_MINUTES = 30;
  var MAX_RETRIES = 2;
  var RETRY_DELAYS_MS = [500, 1500];
  var SENSITIVE_PARAMS = {
    token: true,
    access_token: true,
    refresh_token: true,
    id_token: true,
    auth: true,
    password: true,
    passwd: true,
    pwd: true,
    secret: true,
    api_key: true,
    apikey: true,
    key: true,
    code: true,
    email: true,
    mail: true,
    phone: true,
    ssn: true,
    credit_card: true,
    card: true,
    cvv: true,
    session: true,
    sid: true,
    fbclid: true,
    gclid: true,
  };

  function findScriptElement() {
    if (document.currentScript) {
      return document.currentScript;
    }
    var scripts = document.querySelectorAll('script[data-endpoint], script[src*="tracker.js"]');
    return scripts.length > 0 ? scripts[scripts.length - 1] : null;
  }

  var scriptEl = findScriptElement();
  var endpoint = resolveEndpoint(scriptEl);
  if (!endpoint) {
    return;
  }

  var includePrefixes = parsePathList(
    scriptEl ? scriptEl.getAttribute('data-include-paths') : ''
  );
  var excludePrefixes = parsePathList(
    scriptEl ? scriptEl.getAttribute('data-exclude-paths') : ''
  );
  var timeoutMinutes = parseTimeoutMinutes(
    scriptEl ? scriptEl.getAttribute('data-session-timeout-minutes') : null
  );
  var sessionTimeoutMs = timeoutMinutes > 0 ? timeoutMinutes * 60 * 1000 : 0;

  var memorySession = null;
  var lastTrackedUrl = null;
  var pendingPayloads = {};

  function resolveEndpoint(el) {
    if (el) {
      var explicit = el.getAttribute('data-endpoint');
      if (explicit && explicit.trim()) {
        return explicit.trim();
      }
      var src = el.getAttribute('src');
      if (src) {
        try {
          var parsedSrc = new URL(src, window.location.href);
          return parsedSrc.origin + '/api/events';
        } catch (_err) {
          return null;
        }
      }
    }
    return window.location.origin + '/api/events';
  }

  function parsePathList(raw) {
    if (!raw) return [];
    var parts = raw.split(',');
    var list = [];
    for (var i = 0; i < parts.length; i += 1) {
      var item = parts[i].trim();
      if (item) {
        list.push(item);
      }
    }
    return list;
  }

  function parseTimeoutMinutes(raw) {
    if (raw === null || raw === '') {
      return DEFAULT_TIMEOUT_MINUTES;
    }
    var num = Number(raw);
    if (!isFinite(num) || num < 0) {
      return DEFAULT_TIMEOUT_MINUTES;
    }
    return num;
  }

  function generateUuid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
      var bytes = new Uint8Array(16);
      window.crypto.getRandomValues(bytes);
      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      bytes[8] = (bytes[8] & 0x3f) | 0x80;
      var hex = [];
      for (var i = 0; i < bytes.length; i += 1) {
        var b = bytes[i].toString(16);
        hex.push(b.length === 1 ? '0' + b : b);
      }
      return (
        hex.slice(0, 4).join('') +
        '-' +
        hex.slice(4, 6).join('') +
        '-' +
        hex.slice(6, 8).join('') +
        '-' +
        hex.slice(8, 10).join('') +
        '-' +
        hex.slice(10, 16).join('')
      );
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (ch) {
      var r = Math.floor(Math.random() * 16);
      var v = ch === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function readStorage() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed.id === 'string' && parsed.id.length > 0) {
        return parsed;
      }
    } catch (_err) {
      return memorySession;
    }
    return null;
  }

  function writeStorage(record) {
    memorySession = record;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
    } catch (_err) {
      // Ignore storage quota or private-browsing errors and keep in-memory fallback.
    }
  }

  function getOrCreateSessionId() {
    var now = Date.now();
    var current = readStorage();
    var expired =
      !current ||
      (sessionTimeoutMs > 0 &&
        typeof current.lastActivity === 'number' &&
        now - current.lastActivity > sessionTimeoutMs);

    var sessionId = expired ? generateUuid() : current.id;
    writeStorage({ id: sessionId, lastActivity: now });
    return sessionId;
  }

  function matchesPrefix(pathname, prefix) {
    if (prefix === '/') {
      return pathname === '/';
    }
    return pathname === prefix || pathname.indexOf(prefix + '/') === 0;
  }

  function shouldTrackCurrentRoute() {
    var pathname = window.location.pathname || '/';
    var i;
    if (excludePrefixes.length > 0) {
      for (i = 0; i < excludePrefixes.length; i += 1) {
        if (matchesPrefix(pathname, excludePrefixes[i])) {
          return false;
        }
      }
    }
    if (includePrefixes.length > 0) {
      for (i = 0; i < includePrefixes.length; i += 1) {
        if (matchesPrefix(pathname, includePrefixes[i])) {
          return true;
        }
      }
      return false;
    }
    return true;
  }

  function scrubEmails(value) {
    if (!value) return '';
    return String(value).replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted]');
  }

  function isSensitiveInput(el) {
    if (!el || !el.tagName) return false;
    var tag = String(el.tagName).toLowerCase();
    if (tag !== 'input' && tag !== 'textarea' && tag !== 'select') return false;
    var type = el.getAttribute ? String(el.getAttribute('type') || '').toLowerCase() : '';
    if (type === 'password' || type === 'email' || type === 'tel' || type === 'hidden') {
      return true;
    }
    var ac = el.getAttribute ? String(el.getAttribute('autocomplete') || '').toLowerCase() : '';
    if (ac.indexOf('cc-') === 0 || ac.indexOf('password') !== -1 || ac === 'email') {
      return true;
    }
    return false;
  }

  function getSanitizedPageUrl() {
    try {
      var parsed = new URL(window.location.href);
      parsed.hash = '';
      parsed.username = '';
      parsed.password = '';
      parsed.pathname = scrubEmails(parsed.pathname);

      var safeParams = new URLSearchParams();
      parsed.searchParams.forEach(function (value, key) {
        var lower = key.toLowerCase();
        if (!SENSITIVE_PARAMS[lower] && lower.indexOf('utm_') !== 0) {
          safeParams.append(key, scrubEmails(value));
        }
      });

      var search = safeParams.toString();
      parsed.search = search ? '?' + search : '';

      if (parsed.pathname.length > 1 && parsed.pathname.slice(-1) === '/') {
        parsed.pathname = parsed.pathname.slice(0, -1);
      }
      return parsed.toString();
    } catch (_err) {
      return window.location.origin + window.location.pathname;
    }
  }

  function getViewportDimensions() {
    var width = Math.max(
      1,
      Math.round(window.innerWidth || document.documentElement.clientWidth || 1)
    );
    var height = Math.max(
      1,
      Math.round(window.innerHeight || document.documentElement.clientHeight || 1)
    );
    return { width: width, height: height };
  }

  function getDocumentDimensions(viewport) {
    var docEl = document.documentElement;
    var body = document.body;
    var width = Math.max(
      viewport.width,
      docEl ? docEl.scrollWidth : 0,
      body ? body.scrollWidth : 0
    );
    var height = Math.max(
      viewport.height,
      docEl ? docEl.scrollHeight : 0,
      body ? body.scrollHeight : 0
    );
    return { width: Math.round(width), height: Math.round(height) };
  }

  function getDeviceCategory(viewportWidth) {
    if (viewportWidth < 768) return 'mobile';
    if (viewportWidth < 1024) return 'tablet';
    return 'desktop';
  }

  function clampUnit(value) {
    if (!isFinite(value)) return 0;
    var clamped = Math.max(0, Math.min(1, value));
    return Math.round(clamped * 10000) / 10000;
  }

  function sendPayload(eventId, serialized, attempt) {
    pendingPayloads[eventId] = serialized;

    if (typeof window.fetch !== 'function') {
      if (window.navigator && typeof window.navigator.sendBeacon === 'function') {
        try {
          var BlobCtor = window.Blob || Blob;
          var blob = new BlobCtor([serialized], { type: 'text/plain;charset=UTF-8' });
          window.navigator.sendBeacon(endpoint, blob);
        } catch (_err) {
          // Non-blocking
        }
      }
      delete pendingPayloads[eventId];
      return;
    }

    try {
      window
        .fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: serialized,
          keepalive: true,
          mode: 'cors',
        })
        .then(function (response) {
          if (response.ok || (response.status >= 400 && response.status < 500 && response.status !== 429)) {
            delete pendingPayloads[eventId];
            return;
          }
          scheduleRetry(eventId, serialized, attempt);
        })
        .catch(function () {
          scheduleRetry(eventId, serialized, attempt);
        });
    } catch (_err) {
      scheduleRetry(eventId, serialized, attempt);
    }
  }

  function scheduleRetry(eventId, serialized, attempt) {
    if (attempt >= MAX_RETRIES) {
      delete pendingPayloads[eventId];
      return;
    }
    var delay = RETRY_DELAYS_MS[attempt] || 1500;
    window.setTimeout(function () {
      if (!pendingPayloads[eventId]) {
        return;
      }
      sendPayload(eventId, serialized, attempt + 1);
    }, delay);
  }

  function flushPendingWithBeacon() {
    var keys = Object.keys(pendingPayloads);
    if (keys.length === 0) return;

    for (var i = 0; i < keys.length; i += 1) {
      var id = keys[i];
      var payload = pendingPayloads[id];
      delete pendingPayloads[id];
      if (!payload) continue;

      if (window.navigator && typeof window.navigator.sendBeacon === 'function') {
        try {
          var BlobCtor = window.Blob || Blob;
          var blob = new BlobCtor([payload], { type: 'text/plain;charset=UTF-8' });
          window.navigator.sendBeacon(endpoint, blob);
          continue;
        } catch (_err) {
          // Fall through to keepalive fetch
        }
      }
      if (typeof window.fetch === 'function') {
        try {
          window.fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
            body: payload,
            keepalive: true,
            mode: 'cors',
          }).catch(function () {});
        } catch (_err) {
          // Ignore unload errors
        }
      }
    }
  }

  function emitEvent(payload) {
    var serialized;
    try {
      serialized = JSON.stringify(payload);
    } catch (_err) {
      return;
    }
    sendPayload(payload.event_id, serialized, 0);
  }

  function trackPageView(force) {
    if (!shouldTrackCurrentRoute()) {
      lastTrackedUrl = null;
      return;
    }

    var pageUrl = getSanitizedPageUrl();
    if (!force && lastTrackedUrl === pageUrl) {
      return;
    }
    lastTrackedUrl = pageUrl;

    var viewport = getViewportDimensions();
    var doc = getDocumentDimensions(viewport);
    var sessionId = getOrCreateSessionId();

    emitEvent({
      event_id: generateUuid(),
      session_id: sessionId,
      event_type: 'page_view',
      page_url: pageUrl,
      timestamp: new Date().toISOString(),
      viewport: viewport,
      document: doc,
      metadata: {
        page_title: scrubEmails(document.title || '').slice(0, 256),
        device: getDeviceCategory(viewport.width),
      },
    });
  }

  function resolveInteractiveElement(target) {
    if (!target || target.nodeType !== 1) {
      return target && target.parentElement ? target.parentElement : null;
    }
    if (typeof target.closest === 'function') {
      var tracked = target.closest('[data-track-id]');
      if (tracked) return tracked;
      var interactive = target.closest('button, a, summary, [role="button"]');
      if (interactive) return interactive;
    }
    return target;
  }

  function resolveClickCoordinates(event, targetEl) {
    var scrollX = window.scrollX || window.pageXOffset || 0;
    var scrollY = window.scrollY || window.pageYOffset || 0;

    // Keyboard-activated click events report (0,0); use the target element center instead.
    if (
      event.detail === 0 &&
      event.clientX === 0 &&
      event.clientY === 0 &&
      targetEl &&
      typeof targetEl.getBoundingClientRect === 'function'
    ) {
      var rect = targetEl.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        return {
          x: Math.max(0, Math.round(rect.left + rect.width / 2 + scrollX)),
          y: Math.max(0, Math.round(rect.top + rect.height / 2 + scrollY)),
        };
      }
    }

    if (typeof event.clientX === 'number' && typeof event.clientY === 'number') {
      return {
        x: Math.max(0, Math.round(event.clientX + scrollX)),
        y: Math.max(0, Math.round(event.clientY + scrollY)),
      };
    }

    var pageX = typeof event.pageX === 'number' ? event.pageX : scrollX;
    var pageY = typeof event.pageY === 'number' ? event.pageY : scrollY;

    return {
      x: Math.max(0, Math.round(pageX)),
      y: Math.max(0, Math.round(pageY)),
    };
  }

  function handleClick(event) {
    if (!shouldTrackCurrentRoute()) {
      return;
    }
    var rawTarget = event.target;
    if (rawTarget && rawTarget.nodeType === 1) {
      if (
        typeof rawTarget.closest === 'function' &&
        rawTarget.closest('[data-flowlens-ignore], [data-sensitive], [data-private]')
      ) {
        return;
      }
      if (isSensitiveInput(rawTarget)) {
        return;
      }
    }

    var interactiveEl = resolveInteractiveElement(rawTarget);
    var coords = resolveClickCoordinates(event, interactiveEl);
    var viewport = getViewportDimensions();
    var doc = getDocumentDimensions(viewport);
    var sessionId = getOrCreateSessionId();

    var trackId =
      interactiveEl && typeof interactiveEl.getAttribute === 'function'
        ? interactiveEl.getAttribute('data-track-id')
        : null;
    var tagName =
      interactiveEl && interactiveEl.tagName
        ? String(interactiveEl.tagName).toLowerCase()
        : 'unknown';

    var metadata = {
      element_tag: tagName.slice(0, 64),
      page_title: scrubEmails(document.title || '').slice(0, 256),
      device: getDeviceCategory(viewport.width),
    };
    if (trackId) {
      metadata.track_id = String(trackId).slice(0, 128);
    }

    emitEvent({
      event_id: generateUuid(),
      session_id: sessionId,
      event_type: 'click',
      page_url: getSanitizedPageUrl(),
      timestamp: new Date().toISOString(),
      coordinates: {
        x: coords.x,
        y: coords.y,
        normalized_x: clampUnit(coords.x / doc.width),
        normalized_y: clampUnit(coords.y / doc.height),
      },
      viewport: viewport,
      document: doc,
      metadata: metadata,
    });
  }

  function bindSpaNavigation() {
    var originalPushState = window.history.pushState;
    var originalReplaceState = window.history.replaceState;

    function onRouteChange() {
      // Allow SPA routers one microtask to update document.title before reading it.
      window.setTimeout(function () {
        trackPageView(false);
      }, 0);
    }

    if (typeof originalPushState === 'function') {
      window.history.pushState = function () {
        var result = originalPushState.apply(this, arguments);
        onRouteChange();
        return result;
      };
    }

    if (typeof originalReplaceState === 'function') {
      window.history.replaceState = function () {
        var result = originalReplaceState.apply(this, arguments);
        onRouteChange();
        return result;
      };
    }

    window.addEventListener('popstate', onRouteChange);
    window.addEventListener('hashchange', onRouteChange);
  }

  function init() {
    bindSpaNavigation();
    document.addEventListener('click', handleClick, true);
    window.addEventListener('pagehide', flushPendingWithBeacon);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') {
        flushPendingWithBeacon();
      }
    });

    if (document.readyState === 'loading') {
      document.addEventListener(
        'DOMContentLoaded',
        function () {
          trackPageView(true);
        },
        { once: true }
      );
    } else {
      trackPageView(true);
    }
  }

  window.__FLOWLENS_TRACKER__ = {
    version: '1.0.0',
    getSessionId: getOrCreateSessionId,
    trackPageView: function () {
      trackPageView(true);
    },
  };

  init();
})(window, document);

