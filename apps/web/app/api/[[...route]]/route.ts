import { app } from '@earworm/api';
import { handle } from '@hono/vercel';
import { Hono } from 'hono';

// Next hands the full URL to Hono, so the /api prefix must be part of the app.
export const api = new Hono().basePath('/api').route('/', app);

export const GET = handle(api);
export const POST = handle(api);
