export type DateRangePreset = 'today' | '7d' | '30d' | 'all';
export type SourceFilter = 'all' | 'live' | 'seed';
export type DeviceCategory = 'desktop' | 'tablet' | 'mobile';
export type DeviceFilter = 'all' | DeviceCategory;

export interface Coordinates {
  x: number;
  y: number;
  normalized_x: number;
  normalized_y: number;
}

export interface Dimensions {
  width: number;
  height: number;
}

export interface EventMetadata {
  element_tag?: string;
  track_id?: string;
  page_title?: string;
  device?: DeviceCategory;
}

export interface TrackedEvent {
  event_id: string;
  session_id: string;
  event_type: 'page_view' | 'click';
  page_url: string;
  timestamp: string;
  coordinates?: Coordinates;
  viewport?: Dimensions;
  document?: Dimensions;
  metadata?: EventMetadata;
  is_synthetic?: boolean;
  elapsed_from_previous_ms?: number;
  elapsed_from_start_ms?: number;
}

export interface JourneyHop {
  page_url: string;
  label: string;
  timestamp?: string;
}

export interface SessionSummary {
  session_id: string;
  total_events: number;
  page_views: number;
  clicks: number;
  first_activity: string;
  last_activity: string;
  duration_ms: number;
  entry_page: string;
  last_page: string;
  device?: DeviceCategory | null;
  is_synthetic: boolean;
  journey_preview: JourneyHop[];
}

export interface SessionsResponse {
  sessions: SessionSummary[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface SessionDetailResponse {
  session: {
    session_id: string;
    total_events: number;
    page_views: number;
    clicks: number;
    first_activity: string;
    last_activity: string;
    duration_ms: number;
    entry_page: string;
    last_page: string;
    device: DeviceCategory | null;
    is_synthetic: boolean;
    journey: JourneyHop[];
  };
  events: TrackedEvent[];
}

export interface OverviewTimelineBucket {
  bucket: string;
  page_views: number;
  clicks: number;
  total_events: number;
  sessions: number;
}

export interface OverviewResponse {
  metrics: {
    total_sessions: number;
    total_page_views: number;
    total_clicks: number;
    total_events: number;
    avg_events_per_session: number;
    avg_session_duration_ms: number;
    click_to_page_view_ratio: number;
  };
  source_counts: {
    live: number;
    seed: number;
  };
  timeline: OverviewTimelineBucket[];
  top_visited_pages: Array<{
    page_url: string;
    path_label: string;
    page_views: number;
    unique_sessions: number;
  }>;
  top_clicked_pages: Array<{
    page_url: string;
    path_label: string;
    clicks: number;
    unique_sessions: number;
  }>;
  recent_sessions: Array<{
    session_id: string;
    total_events: number;
    page_views: number;
    clicks: number;
    first_activity: string;
    last_activity: string;
    duration_ms: number;
    entry_page: string;
    last_page: string;
    device?: DeviceCategory | null;
    is_synthetic?: boolean;
  }>;
  recent_events: TrackedEvent[];
}

export interface HeatmapPoint {
  event_id: string;
  session_id: string;
  timestamp: string;
  x: number;
  y: number;
  normalized_x: number;
  normalized_y: number;
  viewport?: Dimensions;
  document?: Dimensions;
  metadata?: EventMetadata;
  is_synthetic?: boolean;
}

export interface HeatmapResponse {
  page_url: string;
  device_filter: DeviceFilter;
  total_clicks: number;
  unique_sessions: number;
  truncated: boolean;
  device_breakdown: {
    desktop: number;
    tablet: number;
    mobile: number;
  };
  reference_dimensions: {
    document_width: number;
    document_height: number;
    viewport_width: number;
    viewport_height: number;
  };
  top_elements: Array<{
    track_id: string | null;
    element_tag: string;
    count: number;
    percentage: number;
  }>;
  top_regions: Array<{
    grid_x: number;
    grid_y: number;
    label: string;
    count: number;
    percentage: number;
  }>;
  points: HeatmapPoint[];
}

export interface PageSummary {
  page_url: string;
  label: string;
  path_label: string;
  page_views: number;
  clicks: number;
  total_events: number;
  unique_sessions: number;
  click_to_view_ratio: number;
  last_activity: string;
  desktop_clicks: number;
  mobile_clicks: number;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  database: 'connected' | 'disconnected';
  uptime_seconds: number;
  timestamp: string;
}

