import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import {
  exportSessionsCsvController,
  getHeatmapController,
  getOverviewController,
  getPagesController,
  getSessionEventsController,
  getSessionsController,
} from '../controllers/analyticsController.js';
import {
  createEventController,
  getRecentEventsController,
} from '../controllers/eventController.js';
import { getHealthController } from '../controllers/healthController.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.js';
import {
  createEventSchema,
  dateFilterQuerySchema,
  heatmapQuerySchema,
  recentEventsQuerySchema,
  sessionIdParamSchema,
  sessionsQuerySchema,
} from '../validators/eventValidator.js';

export function createApiRouter(): Router {
  const router = Router();
  const isTest = env.NODE_ENV === 'test';

  const ingestLimiter = rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.INGEST_RATE_LIMIT_MAX,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => isTest,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many tracking events from this client. Please slow down.',
      },
    },
  });

  const apiLimiter = rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.RATE_LIMIT_MAX,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => isTest,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests. Please try again shortly.',
      },
    },
  });

  router.get('/health', getHealthController);

  router.post(
    '/events',
    ingestLimiter,
    validateBody(createEventSchema),
    createEventController
  );

  router.get(
    '/events/recent',
    apiLimiter,
    validateQuery(recentEventsQuerySchema),
    getRecentEventsController
  );

  router.get(
    '/sessions',
    apiLimiter,
    validateQuery(sessionsQuerySchema),
    getSessionsController
  );

  router.get(
    '/sessions/export',
    apiLimiter,
    validateQuery(sessionsQuerySchema),
    exportSessionsCsvController
  );

  router.get(
    '/sessions/:sessionId/events',
    apiLimiter,
    validateParams(sessionIdParamSchema),
    getSessionEventsController
  );

  router.get(
    '/heatmap',
    apiLimiter,
    validateQuery(heatmapQuerySchema),
    getHeatmapController
  );

  router.get(
    '/pages',
    apiLimiter,
    validateQuery(dateFilterQuerySchema),
    getPagesController
  );

  router.get(
    '/analytics/overview',
    apiLimiter,
    validateQuery(dateFilterQuerySchema),
    getOverviewController
  );

  return router;
}

