import { Hono } from 'hono';
import { randomBytes } from 'node:crypto';
import { requireAuth } from './auth';
import * as db from '../db';
import { encrypt, decrypt } from '../crypto';
import * as asana from '../asana';
import { syncView } from '../sync';
import { getSession } from '../session';
import {
  renderDashboard,
  renderNewView,
  renderEditView,
  renderPreview,
} from '../templates';
import type { User } from '../db';

export async function getValidToken(user: User): Promise<string> {
  const plainToken = decrypt(user.access_token);
  const fiveMinFromNow = Math.floor(Date.now() / 1000) + 5 * 60;

  if (user.token_expires_at <= fiveMinFromNow) {
    const plainRefresh = decrypt(user.refresh_token);
    const refreshed = await asana.refreshToken(plainRefresh);
    const newExpiresAt = Math.floor(Date.now() / 1000) + refreshed.expires_in;
    db.updateTokens(
      user.id,
      encrypt(refreshed.access_token),
      encrypt(refreshed.refresh_token),
      newExpiresAt
    );
    return refreshed.access_token;
  }

  return plainToken;
}

function generateSlug(): string {
  return randomBytes(4).toString('hex').slice(0, 6);
}

function uniqueSlug(): string {
  for (let i = 0; i < 5; i++) {
    const slug = generateSlug();
    if (!db.getViewBySlug(slug)) return slug;
  }
  throw new Error('Failed to generate unique slug after 5 attempts');
}

function buildConfig(body: Record<string, string>) {
  return {
    brand: body.brand ?? 'neutral',
    showContact: body.showContact === 'on' || body.showContact === 'true',
    showNotes: body.showNotes === 'on' || body.showNotes === 'true',
    showLaunchDate: body.showLaunchDate === 'on' || body.showLaunchDate === 'true',
    clientStatusField: body.clientStatusField ?? '',
    clientNoteField: body.clientNoteField ?? '',
    includeCompleted: body.includeCompleted === 'on' || body.includeCompleted === 'true',
    milestonesOnly: body.milestonesOnly === 'on' || body.milestonesOnly === 'true',
    filterField: body.filterField ?? '',
    filterValue: body.filterValue ?? '',
    primaryContact: body.primaryContact ?? '',
    statusOverride: body.statusOverride ?? 'On track',
    syncIntervalHours: body.syncIntervalHours ? Number(body.syncIntervalHours) : 2,
  };
}

function currentUser(c: Parameters<typeof getSession>[0]): User {
  const session = getSession(c);
  const user = db.getUserById(session.userId as number);
  if (!user) throw new Error('User not found');
  return user;
}

const pm = new Hono();
pm.use('*', requireAuth);

pm.get('/dashboard', async (c) => {
  const user = currentUser(c);
  const views = db.listViewsByUser(user.id);
  return c.html(renderDashboard(user, views));
});

pm.get('/views/new', async (c) => {
  const user = currentUser(c);
  const step = Number(c.req.query('step') ?? '1');
  const token = await getValidToken(user);

  let data: Record<string, unknown> = {};

  if (step === 1) {
    const me = await asana.getMe(token);
    data = { workspaces: me.workspaces };
  } else if (step === 2) {
    const workspaceGid = c.req.query('workspace_gid') ?? '';
    const projects = await asana.getWorkspaceProjects(token, workspaceGid);
    data = { workspaceGid, projects };
  } else if (step === 3) {
    const projectGid = c.req.query('project_gid') ?? '';
    const projectName = c.req.query('project_name') ?? '';
    // Sample up to 1 page of tasks to discover custom field names
    const sampleTasks = await asana.getAllTasks(token, projectGid);
    const fieldNames = [...new Set(
      sampleTasks.flatMap(t => t.custom_fields.map(cf => cf.name)).filter(Boolean)
    )].sort();
    data = { projectGid, projectName, customFieldNames: fieldNames };
  }

  return c.html(renderNewView(step, data));
});

pm.post('/views', async (c) => {
  const user = currentUser(c);
  const body = await c.req.parseBody() as Record<string, string>;

  const projectGid = body.project_gid;
  const projectName = body.project_name;

  if (!projectGid || !projectName) {
    return c.text('project_gid and project_name are required', 400);
  }

  const config = buildConfig(body);
  const slug = uniqueSlug();

  const newView = db.createView({
    user_id: user.id,
    project_gid: projectGid,
    project_name: projectName,
    slug,
    config_json: JSON.stringify(config),
  });

  syncView(newView.id).catch(console.error);

  return c.redirect('/dashboard?created=1');
});

pm.get('/views/:id/edit', async (c) => {
  const user = currentUser(c);
  const id = parseInt(c.req.param('id'), 10);

  const view = db.getViewById(id);
  if (!view || view.user_id !== user.id) return c.text('Not found', 404);

  const config = JSON.parse(view.config_json ?? '{}');
  return c.html(renderEditView(view, config));
});

pm.post('/views/:id', async (c) => {
  const user = currentUser(c);
  const id = parseInt(c.req.param('id'), 10);

  const view = db.getViewById(id);
  if (!view || view.user_id !== user.id) return c.text('Not found', 404);

  const body = await c.req.parseBody() as Record<string, string>;
  const config = buildConfig(body);
  const projectName = body.project_name ?? view.project_name;
  db.updateViewConfig(id, JSON.stringify(config), projectName);

  return c.redirect('/dashboard?updated=1');
});

pm.post('/views/:id/sync', async (c) => {
  const user = currentUser(c);
  const id = parseInt(c.req.param('id'), 10);

  const view = db.getViewById(id);
  if (!view || view.user_id !== user.id) return c.json({ ok: false, error: 'Not found' }, 404);

  syncView(id).catch(console.error);
  return c.json({ ok: true });
});

pm.delete('/views/:id', async (c) => {
  const user = currentUser(c);
  const id = parseInt(c.req.param('id'), 10);

  const view = db.getViewById(id);
  if (!view || view.user_id !== user.id) return c.text('Not found', 404);

  db.deactivateView(id);
  return c.redirect('/dashboard');
});

pm.get('/views/:id/preview', async (c) => {
  const user = currentUser(c);
  const id = parseInt(c.req.param('id'), 10);

  const view = db.getViewById(id);
  if (!view || view.user_id !== user.id) return c.text('Not found', 404);

  const projectData = view.cached_data_json ? JSON.parse(view.cached_data_json) : null;
  return c.html(renderPreview(view, projectData));
});

export default pm;
