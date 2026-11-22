import { Hono } from 'hono';
import { health } from './routes/health';
import { sync } from './routes/sync';

export const app = new Hono().route('/health', health).route('/sync', sync);
