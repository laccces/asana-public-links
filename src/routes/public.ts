import { Hono } from 'hono';
import * as fs from 'fs';
import * as path from 'path';
import { getViewBySlug } from '../db';
import { getSession } from '../session';

const pub = new Hono();

pub.get('/', (c) => {
  const session = getSession(c);
  if (session.userId) {
    return c.redirect('/dashboard');
  }
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Sign In</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f5f5f5; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
    .card { background: #fff; border-radius: 12px; box-shadow: 0 4px 24px rgba(0,0,0,0.10); padding: 48px 40px; max-width: 380px; width: 100%; text-align: center; }
    .card h1 { font-size: 1.5rem; font-weight: 600; margin-bottom: 8px; color: #1a1a1a; }
    .card p { color: #666; margin-bottom: 32px; font-size: 0.95rem; }
    .btn { display: inline-block; background: #f06a35; color: #fff; text-decoration: none; padding: 12px 28px; border-radius: 8px; font-weight: 600; font-size: 1rem; transition: background 0.2s; }
    .btn:hover { background: #d4572a; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Asana Public Links</h1>
    <p>Sign in to manage your public project views.</p>
    <a href="/auth/login" class="btn">Sign in with Asana</a>
  </div>
</body>
</html>`;
  return c.html(html);
});

pub.get('/view/:slug', async (c) => {
  const slug = c.req.param('slug');
  const view = await getViewBySlug(slug);

  if (!view || view.is_active === 0) {
    return c.html('<p style="font-family:sans-serif;padding:2rem">This link is no longer active.</p>', 404);
  }

  if (!view.cached_data_json) {
    return c.html('<p style="font-family:sans-serif;padding:2rem">Data not yet available, check back shortly.</p>');
  }

  let template = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf-8');

  let config: any = {};
  try { config = JSON.parse(view.config_json || '{}'); } catch {}
  const clientConfig = {
    brand: config.brand,
    showContact: config.showContact,
    showNotes: config.showNotes,
    showLaunchDate: config.showLaunchDate,
  };

  let projectData: any = {};
  try { projectData = JSON.parse(view.cached_data_json); } catch {}

  template = template.replace(
    /const CONFIG = \{[\s\S]*?\};/,
    `const CONFIG = ${JSON.stringify(clientConfig)};`
  );
  template = template.replace(
    /const PROJECT_DATA = \{[\s\S]*?\};/,
    `const PROJECT_DATA = ${JSON.stringify(projectData)};`
  );

  c.header('Content-Type', 'text/html');
  return c.body(template);
});

pub.get('/api/view/:slug', async (c) => {
  const slug = c.req.param('slug');
  const view = await getViewBySlug(slug);

  if (!view || view.is_active === 0) {
    return c.json({ error: 'Not found' }, 404);
  }

  let projectData: any = null;
  try { projectData = JSON.parse(view.cached_data_json || 'null'); } catch {}

  let config: any = {};
  try { config = JSON.parse(view.config_json || '{}'); } catch {}
  const clientConfig = {
    brand: config.brand,
    showContact: config.showContact,
    showNotes: config.showNotes,
    showLaunchDate: config.showLaunchDate,
  };

  return c.json({
    project_data: projectData,
    config: clientConfig,
    last_synced_at: view.last_synced_at,
  });
});

export default pub;
