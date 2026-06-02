import { Hono } from 'hono';
import { requireAdmin } from './auth';
import { listAllViews, getRecentSyncLog, deactivateView, reassignView, setAdmin, listUsers } from '../db';
import { syncView } from '../sync';
import { renderAdminDashboard, renderAdminUsers, renderAdminSyncLog } from '../templates';

const admin = new Hono();
admin.use('*', requireAdmin);

admin.get('/', (c) => {
  const views = listAllViews();
  const users = listUsers().map((u) => ({ id: u.id, name: u.name }));
  return c.html(renderAdminDashboard(views, users));
});

admin.get('/users', (c) => {
  const users = listUsers();
  return c.html(renderAdminUsers(users));
});

admin.post('/views/:id/sync', async (c) => {
  const id = parseInt(c.req.param('id'), 10);
  syncView(id).catch(console.error);
  return c.json({ ok: true });
});

admin.post('/views/:id/deactivate', (c) => {
  const id = parseInt(c.req.param('id'), 10);
  deactivateView(id);
  return c.redirect('/admin');
});

admin.post('/views/:id/reassign', async (c) => {
  const id = parseInt(c.req.param('id'), 10);
  const body = await c.req.parseBody();
  const newUserId = parseInt(body['new_user_id'] as string, 10);
  reassignView(id, newUserId);
  return c.redirect('/admin');
});

admin.post('/users/:id/promote', async (c) => {
  const id = parseInt(c.req.param('id'), 10);
  const body = await c.req.parseBody();
  const isAdmin = body['is_admin'] === '1';
  setAdmin(id, isAdmin);
  return c.redirect('/admin/users');
});

admin.get('/sync-log', (c) => {
  const log = getRecentSyncLog(100);
  return c.html(renderAdminSyncLog(log));
});

export default admin;
