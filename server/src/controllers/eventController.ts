import type { NextFunction, Request, Response } from 'express';
import { getRecentEvents, ingestEvent } from '../services/eventService.js';
import type { CreateEventInput, RecentEventsQuery } from '../validators/eventValidator.js';

export async function createEventController(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const payload = res.locals.validatedBody as CreateEventInput;
    const result = await ingestEvent(payload);

    res.status(result.deduplicated ? 200 : 201).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function getRecentEventsController(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = res.locals.validatedQuery as RecentEventsQuery;
    const events = await getRecentEvents(query);
    res.json({
      success: true,
      data: { events },
    });
  } catch (err) {
    next(err);
  }
}

