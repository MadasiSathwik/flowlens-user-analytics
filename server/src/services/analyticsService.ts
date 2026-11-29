import type { PipelineStage } from 'mongoose';
import { EventModel } from '../models/Event.js';
import { buildBaseEventMatch, buildTimestampFilter } from '../utils/dateRange.js';
import { escapeRegex } from '../utils/url.js';
import type {
  DateFilterQuery,
  HeatmapQuery,
  SessionsQuery,
} from '../validators/eventValidator.js';

export interface JourneyHop {
  page_url: string;
  label: string;
  timestamp?: Date;
}

function formatPageLabel(pageUrl: string): string {
  try {
    const parsed = new URL(pageUrl);
    if (parsed.pathname === '/' || parsed.pathname === '') {
      return parsed.hostname;
    }
    const clean = parsed.pathname.replace(/\/+$/, '');
    if (clean === '/store') return 'Store Home';
    if (clean === '/store/products') return 'Products';
    if (clean.startsWith('/store/products/')) {
      const slug = clean.slice('/store/products/'.length);
      return slug
        .split('-')
        .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
        .join(' ');
    }
    if (clean === '/store/cart') return 'Cart';
    return clean;
  } catch {
    return pageUrl;
  }
}

function buildJourneySummary(urls: string[]): JourneyHop[] {
  const hops: JourneyHop[] = [];
  for (const url of urls) {
    if (hops.length === 0 || hops[hops.length - 1].page_url !== url) {
      hops.push({
        page_url: url,
        label: formatPageLabel(url),
      });
    }
  }
  return hops;
}

export async function getSessions(query: SessionsQuery) {
  const baseMatch = buildBaseEventMatch(query);

  const pipeline: PipelineStage[] = [];
  if (Object.keys(baseMatch).length > 0) {
    pipeline.push({ $match: baseMatch });
  }

  pipeline.push(
    {
      $project: {
        session_id: 1,
        event_type: 1,
        page_url: 1,
        timestamp: 1,
        device: '$metadata.device',
        is_synthetic: 1,
      },
    },
    { $sort: { timestamp: 1, _id: 1 } },
    {
      $group: {
        _id: '$session_id',
        total_events: { $sum: 1 },
        page_views: {
          $sum: { $cond: [{ $eq: ['$event_type', 'page_view'] }, 1, 0] },
        },
        clicks: {
          $sum: { $cond: [{ $eq: ['$event_type', 'click'] }, 1, 0] },
        },
        first_activity: { $min: '$timestamp' },
        last_activity: { $max: '$timestamp' },
        entry_page: { $first: '$page_url' },
        last_page: { $last: '$page_url' },
        pages_visited: {
          $push: {
            $cond: [{ $eq: ['$event_type', 'page_view'] }, '$page_url', '$$REMOVE'],
          },
        },
        device: { $first: '$device' },
        is_synthetic: { $max: '$is_synthetic' },
      },
    },
    {
      $addFields: {
        session_id: '$_id',
        duration_ms: { $subtract: ['$last_activity', '$first_activity'] },
      },
    }
  );

  if (query.search) {
    const safeRegex = new RegExp(escapeRegex(query.search), 'i');
    pipeline.push({
      $match: {
        $or: [
          { session_id: safeRegex },
          { entry_page: safeRegex },
          { last_page: safeRegex },
        ],
      },
    });
  }

  const sortDirection = query.sortOrder === 'asc' ? 1 : -1;
  const skip = (query.page - 1) * query.limit;

  pipeline.push({
    $facet: {
      metadata: [{ $count: 'total' }],
      items: [
        { $sort: { [query.sortBy]: sortDirection, session_id: 1 } },
        { $skip: skip },
        { $limit: query.limit },
        {
          $project: {
            _id: 0,
            session_id: 1,
            total_events: 1,
            page_views: 1,
            clicks: 1,
            first_activity: 1,
            last_activity: 1,
            duration_ms: 1,
            entry_page: 1,
            last_page: 1,
            pages_visited: 1,
            device: 1,
            is_synthetic: 1,
          },
        },
      ],
    },
  });

  const [result] = await EventModel.aggregate(pipeline);
  const total: number = result?.metadata?.[0]?.total ?? 0;
  const rawItems = (result?.items ?? []) as Array<{
    session_id: string;
    total_events: number;
    page_views: number;
    clicks: number;
    first_activity: Date;
    last_activity: Date;
    duration_ms: number;
    entry_page: string;
    last_page: string;
    pages_visited: string[];
    device?: string;
    is_synthetic?: boolean;
  }>;

  const sessions = rawItems.map(({ pages_visited, ...rest }) => ({
    ...rest,
    is_synthetic: Boolean(rest.is_synthetic),
    journey_preview: buildJourneySummary(
      pages_visited.length > 0 ? pages_visited : [rest.entry_page]
    ),
  }));

  return {
    sessions,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getSessionEvents(sessionId: string) {
  const events = await EventModel.find({ session_id: sessionId })
    .sort({ timestamp: 1, _id: 1 })
    .select({ _id: 0 })
    .lean();

  if (events.length === 0) {
    return null;
  }

  const firstTs = new Date(events[0].timestamp).getTime();
  const lastTs = new Date(events[events.length - 1].timestamp).getTime();

  let pageViews = 0;
  let clicks = 0;
  const journey: JourneyHop[] = [];

  const enrichedEvents = events.map((event, index) => {
    const currentTs = new Date(event.timestamp).getTime();
    const prevTs =
      index > 0 ? new Date(events[index - 1].timestamp).getTime() : currentTs;

    if (event.event_type === 'page_view') {
      pageViews += 1;
      if (
        journey.length === 0 ||
        journey[journey.length - 1].page_url !== event.page_url
      ) {
        journey.push({
          page_url: event.page_url,
          label: event.metadata?.page_title || formatPageLabel(event.page_url),
          timestamp: event.timestamp,
        });
      }
    } else if (event.event_type === 'click') {
      clicks += 1;
    }

    return {
      ...event,
      elapsed_from_previous_ms: index === 0 ? 0 : Math.max(0, currentTs - prevTs),
      elapsed_from_start_ms: Math.max(0, currentTs - firstTs),
    };
  });

  if (journey.length === 0) {
    journey.push({
      page_url: events[0].page_url,
      label: formatPageLabel(events[0].page_url),
      timestamp: events[0].timestamp,
    });
  }

  return {
    session: {
      session_id: sessionId,
      total_events: events.length,
      page_views: pageViews,
      clicks,
      first_activity: events[0].timestamp,
      last_activity: events[events.length - 1].timestamp,
      duration_ms: Math.max(0, lastTs - firstTs),
      entry_page: events[0].page_url,
      last_page: events[events.length - 1].page_url,
      device: events[0].metadata?.device ?? null,
      is_synthetic: events.some((e) => Boolean(e.is_synthetic)),
      journey,
    },
    events: enrichedEvents,
  };
}

function describeGridRegion(gx: number, gy: number): string {
  const vertical = gy <= 2 ? 'Upper' : gy <= 6 ? 'Middle' : 'Lower';
  const horizontal = gx <= 2 ? 'Left' : gx <= 6 ? 'Center' : 'Right';
  return `${vertical} ${horizontal}`;
}

export async function getHeatmapData(query: HeatmapQuery) {
  const baseMatch = buildBaseEventMatch(query);
  const pageAndDateMatch: Record<string, unknown> = {
    ...baseMatch,
    page_url: query.page_url,
    event_type: 'click',
  };

  const deviceMatch: Record<string, unknown> =
    query.device !== 'all'
      ? { ...pageAndDateMatch, 'metadata.device': query.device }
      : pageAndDateMatch;

  const [deviceAgg, heatmapAgg] = await Promise.all([
    EventModel.aggregate([
      { $match: pageAndDateMatch },
      {
        $group: {
          _id: { $ifNull: ['$metadata.device', 'desktop'] },
          count: { $sum: 1 },
        },
      },
    ]),
    EventModel.aggregate([
      { $match: deviceMatch },
      {
        $facet: {
          summary: [
            {
              $group: {
                _id: null,
                total_clicks: { $sum: 1 },
                sessions: { $addToSet: '$session_id' },
                avg_doc_width: { $avg: '$document.width' },
                avg_doc_height: { $avg: '$document.height' },
                avg_vp_width: { $avg: '$viewport.width' },
                avg_vp_height: { $avg: '$viewport.height' },
              },
            },
            {
              $project: {
                _id: 0,
                total_clicks: 1,
                unique_sessions: { $size: '$sessions' },
                avg_doc_width: 1,
                avg_doc_height: 1,
                avg_vp_width: 1,
                avg_vp_height: 1,
              },
            },
          ],
          top_elements: [
            {
              $group: {
                _id: {
                  track_id: { $ifNull: ['$metadata.track_id', null] },
                  element_tag: { $ifNull: ['$metadata.element_tag', 'unknown'] },
                },
                count: { $sum: 1 },
              },
            },
            { $sort: { count: -1 } },
            { $limit: 8 },
            {
              $project: {
                _id: 0,
                track_id: '$_id.track_id',
                element_tag: '$_id.element_tag',
                count: 1,
              },
            },
          ],
          grid_hotspots: [
            {
              $project: {
                gx: {
                  $min: [
                    9,
                    {
                      $max: [
                        0,
                        {
                          $floor: {
                            $multiply: [
                              { $ifNull: ['$coordinates.normalized_x', 0] },
                              10,
                            ],
                          },
                        },
                      ],
                    },
                  ],
                },
                gy: {
                  $min: [
                    9,
                    {
                      $max: [
                        0,
                        {
                          $floor: {
                            $multiply: [
                              { $ifNull: ['$coordinates.normalized_y', 0] },
                              10,
                            ],
                          },
                        },
                      ],
                    },
                  ],
                },
              },
            },
            {
              $group: {
                _id: { gx: '$gx', gy: '$gy' },
                count: { $sum: 1 },
              },
            },
            { $sort: { count: -1 } },
            { $limit: 6 },
            {
              $project: {
                _id: 0,
                grid_x: '$_id.gx',
                grid_y: '$_id.gy',
                count: 1,
              },
            },
          ],
          points: [
            { $sort: { timestamp: -1 } },
            { $limit: 5000 },
            {
              $project: {
                _id: 0,
                event_id: 1,
                session_id: 1,
                timestamp: 1,
                x: '$coordinates.x',
                y: '$coordinates.y',
                normalized_x: '$coordinates.normalized_x',
                normalized_y: '$coordinates.normalized_y',
                viewport: 1,
                document: 1,
                metadata: 1,
                is_synthetic: 1,
              },
            },
          ],
        },
      },
    ]),
  ]);

  const deviceBreakdown = { desktop: 0, tablet: 0, mobile: 0 };
  for (const item of deviceAgg as Array<{ _id: string; count: number }>) {
    if (item._id === 'desktop' || item._id === 'tablet' || item._id === 'mobile') {
      deviceBreakdown[item._id] = item.count;
    }
  }

  const facet = heatmapAgg[0] ?? {};
  const summary = facet.summary?.[0] ?? {
    total_clicks: 0,
    unique_sessions: 0,
    avg_doc_width: null,
    avg_doc_height: null,
    avg_vp_width: null,
    avg_vp_height: null,
  };

  const totalClicks: number = summary.total_clicks ?? 0;

  const topElements = (
    (facet.top_elements ?? []) as Array<{
      track_id: string | null;
      element_tag: string;
      count: number;
    }>
  ).map((item) => ({
    ...item,
    percentage:
      totalClicks > 0 ? Math.round((item.count / totalClicks) * 1000) / 10 : 0,
  }));

  const topRegions = (
    (facet.grid_hotspots ?? []) as Array<{
      grid_x: number;
      grid_y: number;
      count: number;
    }>
  ).map((region) => ({
    ...region,
    label: describeGridRegion(region.grid_x, region.grid_y),
    percentage:
      totalClicks > 0 ? Math.round((region.count / totalClicks) * 1000) / 10 : 0,
  }));

  const points = (facet.points ?? []) as Array<{
    event_id: string;
    session_id: string;
    timestamp: Date;
    x: number;
    y: number;
    normalized_x: number;
    normalized_y: number;
    viewport?: { width: number; height: number };
    document?: { width: number; height: number };
    metadata?: {
      element_tag?: string;
      track_id?: string;
      page_title?: string;
      device?: string;
    };
    is_synthetic?: boolean;
  }>;

  // Pick the most common document dimension pair as the layout reference so overlays align closely.
  const dimCounts = new Map<
    string,
    { width: number; height: number; vpWidth: number; vpHeight: number; count: number }
  >();
  for (const pt of points) {
    const width = pt.document?.width ?? pt.viewport?.width;
    const height = pt.document?.height ?? pt.viewport?.height;
    if (width && height) {
      const key = `${Math.round(width)}x${Math.round(height)}`;
      const existing = dimCounts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        dimCounts.set(key, {
          width: Math.round(width),
          height: Math.round(height),
          vpWidth: Math.round(pt.viewport?.width ?? width),
          vpHeight: Math.round(pt.viewport?.height ?? height),
          count: 1,
        });
      }
    }
  }

  let referenceDimensions = {
    document_width: Math.round(summary.avg_doc_width || 1280),
    document_height: Math.round(summary.avg_doc_height || 900),
    viewport_width: Math.round(summary.avg_vp_width || 1280),
    viewport_height: Math.round(summary.avg_vp_height || 720),
  };

  if (dimCounts.size > 0) {
    const dominant = [...dimCounts.values()].sort((a, b) => b.count - a.count)[0];
    referenceDimensions = {
      document_width: dominant.width,
      document_height: dominant.height,
      viewport_width: dominant.vpWidth,
      viewport_height: dominant.vpHeight,
    };
  }

  return {
    page_url: query.page_url,
    device_filter: query.device,
    total_clicks: totalClicks,
    unique_sessions: summary.unique_sessions ?? 0,
    truncated: totalClicks > points.length,
    device_breakdown: deviceBreakdown,
    reference_dimensions: referenceDimensions,
    top_elements: topElements,
    top_regions: topRegions,
    points,
  };
}

export async function getPagesSummary(query: DateFilterQuery) {
  const baseMatch = buildBaseEventMatch(query);

  const pipeline: PipelineStage[] = [];
  if (Object.keys(baseMatch).length > 0) {
    pipeline.push({ $match: baseMatch });
  }

  pipeline.push(
    { $sort: { timestamp: -1 } },
    {
      $group: {
        _id: '$page_url',
        page_views: {
          $sum: { $cond: [{ $eq: ['$event_type', 'page_view'] }, 1, 0] },
        },
        clicks: {
          $sum: { $cond: [{ $eq: ['$event_type', 'click'] }, 1, 0] },
        },
        total_events: { $sum: 1 },
        sessions: { $addToSet: '$session_id' },
        last_activity: { $max: '$timestamp' },
        page_title: { $first: '$metadata.page_title' },
        desktop_clicks: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ['$event_type', 'click'] },
                  { $eq: ['$metadata.device', 'desktop'] },
                ],
              },
              1,
              0,
            ],
          },
        },
        mobile_clicks: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ['$event_type', 'click'] },
                  { $eq: ['$metadata.device', 'mobile'] },
                ],
              },
              1,
              0,
            ],
          },
        },
      },
    },
    {
      $project: {
        _id: 0,
        page_url: '$_id',
        label: { $ifNull: ['$page_title', '$_id'] },
        page_views: 1,
        clicks: 1,
        total_events: 1,
        unique_sessions: { $size: '$sessions' },
        click_to_view_ratio: {
          $cond: [
            { $gt: ['$page_views', 0] },
            { $round: [{ $divide: ['$clicks', '$page_views'] }, 2] },
            0,
          ],
        },
        last_activity: 1,
        desktop_clicks: 1,
        mobile_clicks: 1,
      },
    },
    { $sort: { total_events: -1, page_views: -1 } }
  );

  const pages = await EventModel.aggregate(pipeline);
  return pages.map((page) => ({
    ...page,
    path_label: formatPageLabel(page.page_url),
  }));
}

export async function getOverviewAnalytics(query: DateFilterQuery) {
  const baseMatch = buildBaseEventMatch(query);
  const timestampFilter = buildTimestampFilter(query);
  const dateOnlyMatch = timestampFilter ? { timestamp: timestampFilter } : {};

  // JS getTimezoneOffset() is minutes behind UTC; subtract from UTC to shift to client local wall time.
  const offsetMs = (query.tzOffsetMinutes ?? 0) * 60_000;
  const bucketFormat = query.range === 'today' ? '%Y-%m-%dT%H:00' : '%Y-%m-%d';

  const [facetResult, sourceAgg] = await Promise.all([
    EventModel.aggregate([
      ...(Object.keys(baseMatch).length > 0 ? [{ $match: baseMatch }] : []),
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                total_events: { $sum: 1 },
                total_page_views: {
                  $sum: { $cond: [{ $eq: ['$event_type', 'page_view'] }, 1, 0] },
                },
                total_clicks: {
                  $sum: { $cond: [{ $eq: ['$event_type', 'click'] }, 1, 0] },
                },
                sessions: { $addToSet: '$session_id' },
              },
            },
            {
              $project: {
                _id: 0,
                total_events: 1,
                total_page_views: 1,
                total_clicks: 1,
                total_sessions: { $size: '$sessions' },
              },
            },
          ],
          session_stats: [
            {
              $group: {
                _id: '$session_id',
                first_ts: { $min: '$timestamp' },
                last_ts: { $max: '$timestamp' },
              },
            },
            {
              $group: {
                _id: null,
                avg_duration_ms: {
                  $avg: { $subtract: ['$last_ts', '$first_ts'] },
                },
              },
            },
          ],
          timeline: [
            {
              $addFields: {
                local_date: { $subtract: ['$timestamp', offsetMs] },
              },
            },
            {
              $group: {
                _id: {
                  $dateToString: {
                    format: bucketFormat,
                    date: '$local_date',
                  },
                },
                page_views: {
                  $sum: { $cond: [{ $eq: ['$event_type', 'page_view'] }, 1, 0] },
                },
                clicks: {
                  $sum: { $cond: [{ $eq: ['$event_type', 'click'] }, 1, 0] },
                },
                total_events: { $sum: 1 },
                sessions: { $addToSet: '$session_id' },
              },
            },
            {
              $project: {
                _id: 0,
                bucket: '$_id',
                page_views: 1,
                clicks: 1,
                total_events: 1,
                sessions: { $size: '$sessions' },
              },
            },
            { $sort: { bucket: 1 } },
          ],
          top_visited_pages: [
            { $match: { event_type: 'page_view' } },
            {
              $group: {
                _id: '$page_url',
                page_views: { $sum: 1 },
                sessions: { $addToSet: '$session_id' },
              },
            },
            {
              $project: {
                _id: 0,
                page_url: '$_id',
                page_views: 1,
                unique_sessions: { $size: '$sessions' },
              },
            },
            { $sort: { page_views: -1 } },
            { $limit: 5 },
          ],
          top_clicked_pages: [
            { $match: { event_type: 'click' } },
            {
              $group: {
                _id: '$page_url',
                clicks: { $sum: 1 },
                sessions: { $addToSet: '$session_id' },
              },
            },
            {
              $project: {
                _id: 0,
                page_url: '$_id',
                clicks: 1,
                unique_sessions: { $size: '$sessions' },
              },
            },
            { $sort: { clicks: -1 } },
            { $limit: 5 },
          ],
          recent_sessions: [
            { $sort: { timestamp: 1, _id: 1 } },
            {
              $group: {
                _id: '$session_id',
                total_events: { $sum: 1 },
                page_views: {
                  $sum: { $cond: [{ $eq: ['$event_type', 'page_view'] }, 1, 0] },
                },
                clicks: {
                  $sum: { $cond: [{ $eq: ['$event_type', 'click'] }, 1, 0] },
                },
                first_activity: { $min: '$timestamp' },
                last_activity: { $max: '$timestamp' },
                entry_page: { $first: '$page_url' },
                last_page: { $last: '$page_url' },
                device: { $first: '$metadata.device' },
                is_synthetic: { $max: '$is_synthetic' },
              },
            },
            {
              $addFields: {
                session_id: '$_id',
                duration_ms: { $subtract: ['$last_activity', '$first_activity'] },
              },
            },
            { $sort: { last_activity: -1 } },
            { $limit: 6 },
            { $project: { _id: 0 } },
          ],
          recent_events: [
            { $sort: { timestamp: -1, _id: -1 } },
            { $limit: 12 },
            {
              $project: {
                _id: 0,
                event_id: 1,
                session_id: 1,
                event_type: 1,
                page_url: 1,
                timestamp: 1,
                coordinates: 1,
                metadata: 1,
                is_synthetic: 1,
              },
            },
          ],
        },
      },
    ]),
    EventModel.aggregate([
      ...(Object.keys(dateOnlyMatch).length > 0 ? [{ $match: dateOnlyMatch }] : []),
      {
        $group: {
          _id: '$is_synthetic',
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const facet = facetResult[0] ?? {};
  const totals = facet.totals?.[0] ?? {
    total_events: 0,
    total_page_views: 0,
    total_clicks: 0,
    total_sessions: 0,
  };

  const totalSessions: number = totals.total_sessions ?? 0;
  const totalEvents: number = totals.total_events ?? 0;
  const totalPageViews: number = totals.total_page_views ?? 0;
  const totalClicks: number = totals.total_clicks ?? 0;

  const avgEventsPerSession =
    totalSessions > 0 ? Math.round((totalEvents / totalSessions) * 100) / 100 : 0;
  const clickToPageViewRatio =
    totalPageViews > 0
      ? Math.round((totalClicks / totalPageViews) * 100) / 100
      : 0;
  const avgSessionDurationMs = Math.round(
    facet.session_stats?.[0]?.avg_duration_ms ?? 0
  );

  const sourceCounts = { live: 0, seed: 0 };
  for (const row of sourceAgg as Array<{ _id: boolean; count: number }>) {
    if (row._id) {
      sourceCounts.seed = row.count;
    } else {
      sourceCounts.live = row.count;
    }
  }

  return {
    metrics: {
      total_sessions: totalSessions,
      total_page_views: totalPageViews,
      total_clicks: totalClicks,
      total_events: totalEvents,
      avg_events_per_session: avgEventsPerSession,
      avg_session_duration_ms: avgSessionDurationMs,
      click_to_page_view_ratio: clickToPageViewRatio,
    },
    source_counts: sourceCounts,
    timeline: facet.timeline ?? [],
    top_visited_pages: (
      (facet.top_visited_pages ?? []) as Array<{
        page_url: string;
        page_views: number;
        unique_sessions: number;
      }>
    ).map((p) => ({ ...p, path_label: formatPageLabel(p.page_url) })),
    top_clicked_pages: (
      (facet.top_clicked_pages ?? []) as Array<{
        page_url: string;
        clicks: number;
        unique_sessions: number;
      }>
    ).map((p) => ({ ...p, path_label: formatPageLabel(p.page_url) })),
    recent_sessions: facet.recent_sessions ?? [],
    recent_events: facet.recent_events ?? [],
  };
}

