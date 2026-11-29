import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { requestLogger } from './middleware/requestLogger.js';
import { createApiRouter } from './routes/index.js';
import { AppError } from './utils/errors.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.resolve(__dirname, '../public');

export function createApp(): Express {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use((req, res, next) => {
    const isTrackerAsset = req.path === '/tracker.js';
    const isIngestRoute = req.path === '/api/events';

    if (isTrackerAsset) {
      cors({
        origin: true,
        methods: ['GET', 'OPTIONS'],
        allowedHeaders: ['Content-Type'],
      })(req, res, next);
      return;
    }

    if (isIngestRoute && env.TRACKER_ALLOW_ALL_ORIGINS) {
      cors({
        origin: true,
        methods: ['POST', 'OPTIONS'],
        allowedHeaders: ['Content-Type'],
      })(req, res, next);
      return;
    }

    cors({
      origin(origin, callback) {
        if (!origin || env.CORS_ORIGINS.includes('*') || env.CORS_ORIGINS.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(
          new AppError(403, 'CORS_FORBIDDEN', `Origin "${origin}" is not allowed by CORS policy`)
        );
      },
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type'],
    })(req, res, next);
  });

  app.use(
    express.json({
      limit: '64kb',
      type: ['application/json', 'text/plain'],
    })
  );

  app.use(requestLogger);

  app.get('/tracker.js', (_req, res) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.sendFile(path.join(publicDir, 'tracker.js'));
  });

  app.use('/api', createApiRouter());

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

