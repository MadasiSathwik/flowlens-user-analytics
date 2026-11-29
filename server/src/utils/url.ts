const SENSITIVE_QUERY_KEYS = new Set([
  'token',
  'access_token',
  'refresh_token',
  'id_token',
  'auth',
  'password',
  'passwd',
  'pwd',
  'secret',
  'api_key',
  'apikey',
  'key',
  'code',
  'email',
  'mail',
  'phone',
  'ssn',
  'credit_card',
  'card',
  'cvv',
  'session',
  'sid',
  'fbclid',
  'gclid',
]);

const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

export function isSensitiveQueryParam(key: string): boolean {
  const lower = key.toLowerCase();
  return SENSITIVE_QUERY_KEYS.has(lower) || lower.startsWith('utm_');
}

export function redactPiiText(value: string): string {
  return value.replace(EMAIL_PATTERN, '[redacted-email]');
}

export function normalizeTrackedUrl(rawUrl: string): string {
  const parsed = new URL(rawUrl.trim());
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http and https URLs are supported');
  }

  parsed.hash = '';
  parsed.username = '';
  parsed.password = '';

  if (EMAIL_PATTERN.test(parsed.pathname)) {
    EMAIL_PATTERN.lastIndex = 0;
    parsed.pathname = parsed.pathname.replace(EMAIL_PATTERN, '[redacted]');
  }
  EMAIL_PATTERN.lastIndex = 0;

  const filteredParams = new URLSearchParams();
  for (const [key, value] of parsed.searchParams.entries()) {
    if (!isSensitiveQueryParam(key)) {
      filteredParams.append(key, redactPiiText(value));
    }
  }
  parsed.search = filteredParams.toString() ? `?${filteredParams.toString()}` : '';

  if (parsed.pathname.length > 1 && parsed.pathname.endsWith('/')) {
    parsed.pathname = parsed.pathname.slice(0, -1);
  }

  return parsed.toString();
}

export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
