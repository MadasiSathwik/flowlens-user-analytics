import { randomUUID } from 'node:crypto';
import { EventModel, type EventDocument } from '../models/Event.js';
import { buildBaseEventMatch } from '../utils/dateRange.js';
import type { CreateEventInput, RecentEventsQuery } from '../validators/eventValidator.js';

export type DeviceCategory = 'desktop' | 'tablet' | 'mobile';

export function deriveDeviceCategory(viewportWidth?: number): DeviceCategory | undefined {
  if (!viewportWidth || !Number.isFinite(viewportWidth)) {
    return undefined;
  }
  if (viewportWidth < 768) {
    return 'mobile';
  }
  if (viewportWidth < 1024) {
    return 'tablet';
  }
  return 'desktop';
}

function clampUnit(value: number): number {
  const clamped = Math.max(0, Math.min(1, value));
  return Math.round(clamped * 10_000) / 10_000;
}

export interface IngestResult {
  event_id: string;
  session_id: string;
  event_type: 'page_view' | 'click';
  deduplicated: boolean;
  timestamp: string;
}

function isDuplicateKeyError(err: unknown): boolean {
  if (!err || typeof err !== 'object') {
    return false;
  }
  const maybeMongo = err as { code?: unknown };
  return maybeMongo.code === 11000;
}

export async function ingestEvent(input: CreateEventInput): Promise<IngestResult> {
  const eventId = input.event_id || randomUUID();

  let coordinates: EventDocument['coordinates'] | undefined;
  if (input.event_type === 'click' && input.coordinates) {
    const refWidth = input.document?.width ?? input.viewport?.width;
    const refHeight = input.document?.height ?? input.viewport?.height;

    const normalizedX =
      input.coordinates.normalized_x !== undefined
        ? clampUnit(input.coordinates.normalized_x)
        : refWidth
          ? clampUnit(input.coordinates.x / refWidth)
          : 0;

    const normalizedY =
      input.coordinates.normalized_y !== undefined
        ? clampUnit(input.coordinates.normalized_y)
        : refHeight
          ? clampUnit(input.coordinates.y / refHeight)
          : 0;

    coordinates = {
      x: Math.round(input.coordinates.x * 100) / 100,
      y: Math.round(input.coordinates.y * 100) / 100,
      normalized_x: normalizedX,
      normalized_y: normalizedY,
    };
  }

  const derivedDevice =
    input.metadata?.device ?? deriveDeviceCategory(input.viewport?.width);

  const metadata =
    input.metadata || derivedDevice
      ? {
          ...(input.metadata?.element_tag
            ? { element_tag: input.metadata.element_tag }
            : {}),
          ...(input.metadata?.track_id ? { track_id: input.metadata.track_id } : {}),
          ...(input.metadata?.page_title
            ? { page_title: input.metadata.page_title }
            : {}),
          ...(derivedDevice ? { device: derivedDevice } : {}),
        }
      : undefined;

  const doc: Partial<EventDocument> = {
    event_id: eventId,
    session_id: input.session_id,
    event_type: input.event_type,
    page_url: input.page_url,
    timestamp: input.timestamp,
    ...(coordinates ? { coordinates } : {}),
    ...(input.viewport ? { viewport: input.viewport } : {}),
    ...(input.document ? { document: input.document } : {}),
    ...(metadata && Object.keys(metadata).length > 0 ? { metadata } : {}),
    is_synthetic: false,
  };

  try {
    await EventModel.create(doc);
    return {
      event_id: eventId,
      session_id: input.session_id,
      event_type: input.event_type,
      deduplicated: false,
      timestamp: input.timestamp.toISOString(),
    };
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      return {
        event_id: eventId,
        session_id: input.session_id,
        event_type: input.event_type,
        deduplicated: true,
        timestamp: input.timestamp.toISOString(),
      };
    }
    throw err;
  }
}

export async function getRecentEvents(query: RecentEventsQuery) {
  const match = buildBaseEventMatch(query);

  const events = await EventModel.find(match)
    .sort({ timestamp: -1, _id: -1 })
    .limit(query.limit)
    .select({
      _id: 0,
      event_id: 1,
      session_id: 1,
      event_type: 1,
      page_url: 1,
      timestamp: 1,
      coordinates: 1,
      metadata: 1,
      is_synthetic: 1,
    })
    .lean();

  return events;
}

