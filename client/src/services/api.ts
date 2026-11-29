import type {
  DateRangePreset,
  DeviceFilter,
  HeatmapResponse,
  HealthResponse,
  OverviewResponse,
  PageSummary,
  SessionDetailResponse,
  SessionsResponse,
  SourceFilter,
  TrackedEvent,
} from '@/types/analytics';

const configuredApiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();

export function getApiBaseUrl(): string {
  if (configuredApiBase) {
    return configuredApiBase.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined') {
    return window.location.origin;
  }
  return 'http://localhost:4000';
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function requestJson<T>(path: string): Promise<T> {
  const base = configuredApiBase ? configuredApiBase.replace(/\/+$/, '') : '';
  const response = await fetch(`${base}${path}`, {
    headers: { Accept: 'application/json' },
  });

  const payload = (await response.json().catch(() => null)) as
    | { success: true; data: T }
    | { success: false; error?: { code?: string; message?: string } }
    | null;

  if (!response.ok || !payload || !payload.success) {
    const code = payload && !payload.success ? payload.error?.code : undefined;
    const message = payload && !payload.success ? payload.error?.message : undefined;
    throw new ApiError(
      response.status,
      code ?? 'REQUEST_FAILED',
      message ?? `Request failed with status ${response.status}`
    );
  }

  return payload.data;
}

function appendCommonParams(
  params: URLSearchParams,
  options: { range?: DateRangePreset; source?: SourceFilter }
): void {
  if (options.range) {
    params.set('range', options.range);
  }
  if (options.source) {
    params.set('source', options.source);
  }
  params.set('tzOffsetMinutes', String(new Date().getTimezoneOffset()));
}

export async function fetchOverviewAnalytics(options: {
  range: DateRangePreset;
  source: SourceFilter;
}): Promise<OverviewResponse> {
  const params = new URLSearchParams();
  appendCommonParams(params, options);
  return requestJson<OverviewResponse>(`/api/analytics/overview?${params.toString()}`);
}

export async function fetchSessions(options: {
  page: number;
  limit: number;
  search?: string;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
  range: DateRangePreset;
  source: SourceFilter;
}): Promise<SessionsResponse> {
  const params = new URLSearchParams();
  params.set('page', String(options.page));
  params.set('limit', String(options.limit));
  params.set('sortBy', options.sortBy);
  params.set('sortOrder', options.sortOrder);
  if (options.search?.trim()) {
    params.set('search', options.search.trim());
  }
  appendCommonParams(params, options);
  return requestJson<SessionsResponse>(`/api/sessions?${params.toString()}`);
}

export function getSessionsExportUrl(options: {
  search?: string;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
  range: DateRangePreset;
  source: SourceFilter;
}): string {
  const base = configuredApiBase ? configuredApiBase.replace(/\/+$/, '') : '';
  const params = new URLSearchParams();
  params.set('sortBy', options.sortBy);
  params.set('sortOrder', options.sortOrder);
  if (options.search?.trim()) {
    params.set('search', options.search.trim());
  }
  appendCommonParams(params, options);
  return `${base}/api/sessions/export?${params.toString()}`;
}

export async function fetchSessionEvents(
  sessionId: string
): Promise<SessionDetailResponse> {
  return requestJson<SessionDetailResponse>(
    `/api/sessions/${encodeURIComponent(sessionId)}/events`
  );
}

export async function fetchTrackedPages(options: {
  range: DateRangePreset;
  source: SourceFilter;
}): Promise<{ pages: PageSummary[] }> {
  const params = new URLSearchParams();
  appendCommonParams(params, options);
  return requestJson<{ pages: PageSummary[] }>(`/api/pages?${params.toString()}`);
}

export async function fetchHeatmap(options: {
  pageUrl: string;
  range: DateRangePreset;
  device: DeviceFilter;
  source: SourceFilter;
}): Promise<HeatmapResponse> {
  const params = new URLSearchParams();
  params.set('page_url', options.pageUrl);
  params.set('device', options.device);
  appendCommonParams(params, options);
  return requestJson<HeatmapResponse>(`/api/heatmap?${params.toString()}`);
}

export async function fetchRecentEvents(options: {
  range: DateRangePreset;
  source: SourceFilter;
  limit?: number;
}): Promise<{ events: TrackedEvent[] }> {
  const params = new URLSearchParams();
  params.set('limit', String(options.limit ?? 15));
  appendCommonParams(params, options);
  return requestJson<{ events: TrackedEvent[] }>(
    `/api/events/recent?${params.toString()}`
  );
}

export async function fetchHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>('/api/health');
}

