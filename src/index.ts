import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { initDb } from './db';
import { startScheduler, syncAllViews } from './sync';
import authApp, { requireAuth } from './routes/auth';
import pmApp from './routes/pm';
import adminApp from './routes/admin';
import publicApp from './routes/public';

const dataDir = path.dirname(process.env.DATABASE_PATH || './data/app.db');
fs.mkdirSync(dataDir, { recursive: true });

initDb(process.env.DATABASE_PATH || './data/app.db');

const app = new Hono();

app.route('/auth', authApp);
app.route('/', publicApp);
app.route('/', pmApp);
app.route('/admin', adminApp);

const port = parseInt(process.env.PORT || '3000', 10);

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`Server running on http://localhost:${info.port}`);
  startScheduler();
});

export default app;
