import type { IncomingMessage, ServerResponse } from 'node:http';
import crypto from 'node:crypto';
import type express from 'express';
import { createApp } from '../server.ts';

let cachedAppPromise: Promise<express.Express> | null = null;

function getApp(): Promise<express.Express> {
  if (!cachedAppPromise) {
    cachedAppPromise = createApp().catch((err) => {
      cachedAppPromise = null;
      throw err;
    });
  }
  return cachedAppPromise;
}

function sendJsonFallback(res: ServerResponse, status: number, code: string, message: string, requestId: string): void {
  if (res.headersSent) {
    if (!res.writableEnded) res.end();
    return;
  }
  const body = JSON.stringify({
    success: false,
    error: message,
    code,
    details: { code, message, category: code, requestId },
  });
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(body);
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const requestId =
    (typeof req.headers['x-vercel-id'] === 'string' && req.headers['x-vercel-id']) ||
    crypto.randomUUID();

  let app: express.Express;
  try {
    app = await getApp();
  } catch (err) {
    console.error(
      JSON.stringify({
        event: 'serverless_init_error',
        requestId,
        timestamp: new Date().toISOString(),
        errorType: err instanceof Error ? err.name : 'UnknownError',
      })
    );
    sendJsonFallback(
      res,
      503,
      'BACKEND_UNAVAILABLE',
      'The server API failed to initialize. Check Vercel deployment logs and environment variables.',
      requestId
    );
    return;
  }

  await new Promise<void>((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      resolve();
    };

    res.once('finish', done);
    res.once('close', done);
    res.once('error', done);

    try {
      app(req as unknown as express.Request, res as unknown as express.Response);
    } catch (err) {
      console.error(
        JSON.stringify({
          event: 'serverless_dispatch_error',
          requestId,
          timestamp: new Date().toISOString(),
          errorType: err instanceof Error ? err.name : 'UnknownError',
        })
      );
      sendJsonFallback(
        res,
        500,
        'BACKEND_UNAVAILABLE',
        'An unexpected server error occurred while handling the request.',
        requestId
      );
      done();
    }
  });
}
