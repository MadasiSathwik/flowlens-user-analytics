import type { DateFilterQuery } from '../validators/eventValidator.js';

export interface DateRangeMatch {
  $gte?: Date;
  $lte?: Date;
}

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function buildTimestampFilter(
  filter: Pick<DateFilterQuery, 'range' | 'startDate' | 'endDate' | 'tzOffsetMinutes'>,
  now: Date = new Date()
): DateRangeMatch | undefined {
  if (filter.startDate || filter.endDate) {
    const match: DateRangeMatch = {};
    if (filter.startDate) {
      const start = new Date(filter.startDate.date);
      if (DATE_ONLY_REGEX.test(filter.startDate.raw)) {
        start.setUTCHours(0, 0, 0, 0);
      }
      match.$gte = start;
    }
    if (filter.endDate) {
      const end = new Date(filter.endDate.date);
      if (DATE_ONLY_REGEX.test(filter.endDate.raw)) {
        end.setUTCHours(23, 59, 59, 999);
      }
      match.$lte = end;
    }
    return match;
  }

  const range = filter.range ?? 'all';
  if (range === 'all') {
    return undefined;
  }

  if (range === 'today') {
    // JS getTimezoneOffset() is minutes behind UTC (e.g. -330 for UTC+05:30).
    const offsetMs = (filter.tzOffsetMinutes ?? 0) * 60_000;
    const localNow = new Date(now.getTime() - offsetMs);
    localNow.setUTCHours(0, 0, 0, 0);
    const startUtc = new Date(localNow.getTime() + offsetMs);
    return { $gte: startUtc, $lte: now };
  }

  const days = range === '7d' ? 7 : 30;
  const start = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  return { $gte: start, $lte: now };
}

export function buildBaseEventMatch(
  filter: Pick<
    DateFilterQuery,
    'range' | 'startDate' | 'endDate' | 'source' | 'tzOffsetMinutes'
  >,
  now: Date = new Date()
): Record<string, unknown> {
  const match: Record<string, unknown> = {};
  const timestampFilter = buildTimestampFilter(filter, now);
  if (timestampFilter) {
    match.timestamp = timestampFilter;
  }
  if (filter.source === 'live') {
    match.is_synthetic = false;
  } else if (filter.source === 'seed') {
    match.is_synthetic = true;
  }
  return match;
}

