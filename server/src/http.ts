import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export class HttpError extends Error {
  status: number;
  details?: unknown;
  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const ok = (res: Response, data: unknown, status = 200) => res.status(status).json({ ok: true, data });

// Wraps async handlers so thrown errors reach the error middleware.
export const h = (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) =>
  fn(req, res).catch(next);

export function parseId(raw: string) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Invalid id');
  return id;
}

export function notFound(_req: Request, res: Response) {
  res.status(404).json({ ok: false, error: { message: 'Route not found' } });
}

export function errorHandler(err: any, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    return res.status(400).json({ ok: false, error: { message: 'Validation failed', details: err.flatten() } });
  }
  if (err instanceof HttpError) {
    return res.status(err.status).json({ ok: false, error: { message: err.message, details: err.details } });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ ok: false, error: { message: 'Malformed JSON body' } });
  }
  console.error(err);
  res.status(500).json({ ok: false, error: { message: 'Internal server error' } });
}
