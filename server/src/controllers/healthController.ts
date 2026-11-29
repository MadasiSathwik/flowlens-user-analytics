import type { Request, Response } from 'express';
import { isDatabaseHealthy } from '../config/database.js';

export async function getHealthController(
  _req: Request,
  res: Response
): Promise<void> {
  const dbHealthy = await isDatabaseHealthy();
  res.status(dbHealthy ? 200 : 503).json({
    success: dbHealthy,
    data: {
      status: dbHealthy ? 'ok' : 'degraded',
      database: dbHealthy ? 'connected' : 'disconnected',
      uptime_seconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
}

