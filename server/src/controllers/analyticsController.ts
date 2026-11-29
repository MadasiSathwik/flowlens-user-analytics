import type { NextFunction, Request, Response } from 'express';
import {
  getHeatmapData,
  getOverviewAnalytics,
  getPagesSummary,
  getSessionEvents,
  getSessions,
} from '../services/analyticsService.js';
import { AppError } from '../utils/errors.js';
import type {
  DateFilterQuery,
  HeatmapQuery,
  SessionsQuery,
} from '../validators/eventValidator.js';

function sanitizeCsvField(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }
  const str = String(value);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export async function getSessionsController(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = res.locals.validatedQuery as SessionsQuery;
    const data = await getSessions(query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function exportSessionsCsvController(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = res.locals.validatedQuery as SessionsQuery;
    const data = await getSessions({ ...query, page: 1, limit: 100 });

    const headers = [
      'session_id',
      'total_events',
      'page_views',
      'clicks',
      'duration_ms',
      'entry_page',
      'last_page',
      'device',
      'first_activity',
      'last_activity',
      'source',
    ];

    const rows = data.sessions.map((s) =>
      [
        sanitizeCsvField(s.session_id),
        sanitizeCsvField(s.total_events),
        sanitizeCsvField(s.page_views),
        sanitizeCsvField(s.clicks),
        sanitizeCsvField(s.duration_ms),
        sanitizeCsvField(s.entry_page),
        sanitizeCsvField(s.last_page),
        sanitizeCsvField(s.device ?? ''),
        sanitizeCsvField(new Date(s.first_activity).toISOString()),
        sanitizeCsvField(new Date(s.last_activity).toISOString()),
        sanitizeCsvField(s.is_synthetic ? 'seed' : 'live'),
      ].join(',')
    );

    const csv = [headers.join(','), ...rows].join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="flowlens-sessions.csv"'
    );
    res.send(csv);
  } catch (err) {
    next(err);
  }
}

export async function getSessionEventsController(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { sessionId } = res.locals.validatedParams as { sessionId: string };
    const result = await getSessionEvents(sessionId);
    if (!result) {
      throw AppError.notFound(
        'SESSION_NOT_FOUND',
        `No tracked events found for session "${sessionId}"`
      );
    }
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function getHeatmapController(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = res.locals.validatedQuery as HeatmapQuery;
    const data = await getHeatmapData(query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

export async function getPagesController(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = res.locals.validatedQuery as DateFilterQuery;
    const pages = await getPagesSummary(query);
    res.json({ success: true, data: { pages } });
  } catch (err) {
    next(err);
  }
}

export async function getOverviewController(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = res.locals.validatedQuery as DateFilterQuery;
    const data = await getOverviewAnalytics(query);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

