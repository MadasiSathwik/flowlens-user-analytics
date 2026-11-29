import { z } from 'zod';
import { normalizeTrackedUrl, redactPiiText } from '../utils/url.js';

const validTimestampSchema = z
  .union([z.string().trim().min(1), z.number().finite(), z.date()])
  .transform((val, ctx) => {
    const parsed = val instanceof Date ? val : new Date(val);
    if (Number.isNaN(parsed.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Invalid timestamp',
      });
      return z.NEVER;
    }
    const year = parsed.getUTCFullYear();
    if (year < 2000 || year > 2100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Timestamp out of supported range (2000-2100)',
      });
      return z.NEVER;
    }
    return parsed;
  });

const validUrlSchema = z
  .string()
  .trim()
  .min(1, 'page_url is required')
  .max(2048, 'page_url exceeds maximum length')
  .transform((val, ctx) => {
    try {
      return normalizeTrackedUrl(val);
    } catch {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'page_url must be a valid http or https URL',
      });
      return z.NEVER;
    }
  });

const coordinatesInputSchema = z.object({
  x: z.number().finite().min(0, 'x coordinate must be >= 0'),
  y: z.number().finite().min(0, 'y coordinate must be >= 0'),
  normalized_x: z.number().finite().min(0).max(1).optional(),
  normalized_y: z.number().finite().min(0).max(1).optional(),
});

const dimensionsInputSchema = z.object({
  width: z.number().finite().min(1).max(32768),
  height: z.number().finite().min(1).max(65536),
});

const metadataInputSchema = z.object({
  element_tag: z.string().trim().min(1).max(64).optional(),
  track_id: z.string().trim().min(1).max(128).optional(),
  page_title: z
    .string()
    .trim()
    .max(256)
    .transform((val) => redactPiiText(val))
    .optional(),
  device: z.enum(['desktop', 'tablet', 'mobile']).optional(),
});

export const createEventSchema = z
  .object({
    event_id: z.string().trim().min(1).max(128).optional(),
    session_id: z.string().trim().min(1, 'session_id is required').max(128),
    event_type: z.enum(['page_view', 'click'], {
      errorMap: () => ({ message: 'event_type must be "page_view" or "click"' }),
    }),
    page_url: validUrlSchema,
    timestamp: validTimestampSchema,
    coordinates: coordinatesInputSchema.optional(),
    viewport: dimensionsInputSchema.optional(),
    document: dimensionsInputSchema.optional(),
    metadata: metadataInputSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.event_type === 'click' && !data.coordinates) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['coordinates'],
        message: 'coordinates (x and y) are required for click events',
      });
    }
  });

export type CreateEventInput = z.infer<typeof createEventSchema>;

const optionalIsoDateSchema = z
  .string()
  .trim()
  .min(1)
  .transform((val, ctx) => {
    const parsed = new Date(val);
    if (Number.isNaN(parsed.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Invalid date format: ${val}`,
      });
      return z.NEVER;
    }
    return { raw: val, date: parsed };
  })
  .optional();

const dateFilterBaseShape = {
  range: z.enum(['today', '7d', '30d', 'all']).optional(),
  startDate: optionalIsoDateSchema,
  endDate: optionalIsoDateSchema,
  source: z.enum(['all', 'live', 'seed']).default('all'),
  tzOffsetMinutes: z.coerce.number().int().min(-840).max(840).optional(),
};

function refineDateRange(
  data: {
    startDate?: { raw: string; date: Date };
    endDate?: { raw: string; date: Date };
  },
  ctx: z.RefinementCtx
): void {
  if (data.startDate && data.endDate && data.startDate.date > data.endDate.date) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['startDate'],
      message: 'startDate must be before or equal to endDate',
    });
  }
}

export const dateFilterQuerySchema = z
  .object(dateFilterBaseShape)
  .superRefine(refineDateRange);

export const sessionsQuerySchema = z
  .object({
    ...dateFilterBaseShape,
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    search: z.string().trim().max(200).optional(),
    sortBy: z
      .enum([
        'last_activity',
        'first_activity',
        'total_events',
        'page_views',
        'clicks',
        'duration_ms',
      ])
      .default('last_activity'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  })
  .superRefine(refineDateRange);

export const sessionIdParamSchema = z.object({
  sessionId: z.string().trim().min(1, 'sessionId is required').max(128),
});

export const heatmapQuerySchema = z
  .object({
    ...dateFilterBaseShape,
    page_url: validUrlSchema,
    device: z.enum(['all', 'desktop', 'tablet', 'mobile']).default('all'),
  })
  .superRefine(refineDateRange);

export const recentEventsQuerySchema = z
  .object({
    ...dateFilterBaseShape,
    limit: z.coerce.number().int().min(1).max(50).default(15),
  })
  .superRefine(refineDateRange);

export type DateFilterQuery = z.infer<typeof dateFilterQuerySchema>;
export type SessionsQuery = z.infer<typeof sessionsQuerySchema>;
export type HeatmapQuery = z.infer<typeof heatmapQuerySchema>;
export type RecentEventsQuery = z.infer<typeof recentEventsQuerySchema>;

