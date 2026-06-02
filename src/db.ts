import Database from 'better-sqlite3';

export interface User {
  id: number;
  asana_gid: string;
  name: string;
  email: string;
  access_token: string;
  refresh_token: string;
  token_expires_at: number;
  is_admin: number;
  created_at: number;
  last_login_at: number | null;
}

export interface ProjectView {
  id: number;
  slug: string;
  user_id: number;
  project_gid: string;
  project_name: string;
  config_json: string;
  cached_data_json: string | null;
  last_synced_at: number | null;
  sync_status: string | null;
  sync_error: string | null;
  is_active: number;
  created_at: number;
  updated_at: number;
}

export interface SyncLogEntry {
  id: number;
  view_id: number;
  synced_at: number;
  status: string;
  duration_ms: number | null;
  error_message: string | null;
}

let db: Database.Database;

export function initDb(path: string): void {
  db = new Database(path);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      asana_gid TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      access_token TEXT NOT NULL,
      refresh_token TEXT NOT NULL,
      token_expires_at INTEGER NOT NULL,
      is_admin INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      last_login_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS project_views (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      user_id INTEGER NOT NULL REFERENCES users(id),
      project_gid TEXT NOT NULL,
      project_name TEXT NOT NULL,
      config_json TEXT NOT NULL,
      cached_data_json TEXT,
      last_synced_at INTEGER,
      sync_status TEXT,
      sync_error TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL DEFAULT (unixepoch()),
      updated_at INTEGER NOT NULL DEFAULT (unixepoch())
    );

    CREATE TABLE IF NOT EXISTS sync_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      view_id INTEGER NOT NULL REFERENCES project_views(id),
      synced_at INTEGER NOT NULL DEFAULT (unixepoch()),
      status TEXT NOT NULL,
      duration_ms INTEGER,
      error_message TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_project_views_slug ON project_views(slug);
    CREATE INDEX IF NOT EXISTS idx_project_views_user ON project_views(user_id);
    CREATE INDEX IF NOT EXISTS idx_sync_log_view ON sync_log(view_id);
  `);
}

export function getDb(): Database.Database {
  if (!db) {
    throw new Error('Database not initialized. Call initDb() first.');
  }
  return db;
}

// Users

export function upsertUser(u: {
  asana_gid: string;
  name: string;
  email: string;
  access_token: string;
  refresh_token: string;
  token_expires_at: number;
}): User {
  const stmt = getDb().prepare(`
    INSERT INTO users (asana_gid, name, email, access_token, refresh_token, token_expires_at)
    VALUES (@asana_gid, @name, @email, @access_token, @refresh_token, @token_expires_at)
    ON CONFLICT(asana_gid) DO UPDATE SET
      name = excluded.name,
      email = excluded.email,
      access_token = excluded.access_token,
      refresh_token = excluded.refresh_token,
      token_expires_at = excluded.token_expires_at
    RETURNING *
  `);
  return stmt.get(u) as User;
}

export function getUserById(id: number): User | undefined {
  return getDb().prepare('SELECT * FROM users WHERE id = ?').get(id) as User | undefined;
}

export function getUserByGid(gid: string): User | undefined {
  return getDb().prepare('SELECT * FROM users WHERE asana_gid = ?').get(gid) as User | undefined;
}

export function updateTokens(
  id: number,
  access_token: string,
  refresh_token: string,
  token_expires_at: number
): void {
  getDb()
    .prepare(
      'UPDATE users SET access_token = ?, refresh_token = ?, token_expires_at = ? WHERE id = ?'
    )
    .run(access_token, refresh_token, token_expires_at, id);
}

export function setAdmin(id: number, is_admin: boolean): void {
  getDb()
    .prepare('UPDATE users SET is_admin = ? WHERE id = ?')
    .run(is_admin ? 1 : 0, id);
}

export function listUsers(): User[] {
  return getDb().prepare('SELECT * FROM users ORDER BY created_at ASC').all() as User[];
}

export function updateLastLogin(id: number): void {
  getDb()
    .prepare('UPDATE users SET last_login_at = unixepoch() WHERE id = ?')
    .run(id);
}

// Project views

export function createView(v: {
  slug: string;
  user_id: number;
  project_gid: string;
  project_name: string;
  config_json: string;
}): ProjectView {
  const stmt = getDb().prepare(`
    INSERT INTO project_views (slug, user_id, project_gid, project_name, config_json)
    VALUES (@slug, @user_id, @project_gid, @project_name, @config_json)
    RETURNING *
  `);
  return stmt.get(v) as ProjectView;
}

export function getViewBySlug(slug: string): ProjectView | undefined {
  return getDb()
    .prepare('SELECT * FROM project_views WHERE slug = ?')
    .get(slug) as ProjectView | undefined;
}

export function getViewById(id: number): ProjectView | undefined {
  return getDb()
    .prepare('SELECT * FROM project_views WHERE id = ?')
    .get(id) as ProjectView | undefined;
}

export function listViewsByUser(user_id: number): ProjectView[] {
  return getDb()
    .prepare('SELECT * FROM project_views WHERE user_id = ? ORDER BY created_at ASC')
    .all(user_id) as ProjectView[];
}

export function listAllViews(): (ProjectView & { user_name: string; user_email: string })[] {
  return getDb()
    .prepare(`
      SELECT pv.*, u.name AS user_name, u.email AS user_email
      FROM project_views pv
      JOIN users u ON u.id = pv.user_id
      ORDER BY pv.created_at ASC
    `)
    .all() as (ProjectView & { user_name: string; user_email: string })[];
}

export function updateViewConfig(id: number, config_json: string, project_name: string): void {
  getDb()
    .prepare(
      'UPDATE project_views SET config_json = ?, project_name = ?, updated_at = unixepoch() WHERE id = ?'
    )
    .run(config_json, project_name, id);
}

export function updateViewCache(
  id: number,
  cached_data_json: string | null,
  status: 'ok' | 'error',
  error?: string
): void {
  getDb()
    .prepare(`
      UPDATE project_views
      SET cached_data_json = ?,
          sync_status = ?,
          sync_error = ?,
          last_synced_at = unixepoch(),
          updated_at = unixepoch()
      WHERE id = ?
    `)
    .run(cached_data_json, status, error ?? null, id);
}

export function deactivateView(id: number): void {
  getDb()
    .prepare('UPDATE project_views SET is_active = 0, updated_at = unixepoch() WHERE id = ?')
    .run(id);
}

export function reassignView(id: number, user_id: number): void {
  getDb()
    .prepare('UPDATE project_views SET user_id = ?, updated_at = unixepoch() WHERE id = ?')
    .run(user_id, id);
}

export function getActiveViews(): ProjectView[] {
  return getDb()
    .prepare('SELECT * FROM project_views WHERE is_active = 1 ORDER BY created_at ASC')
    .all() as ProjectView[];
}

// Sync log

export function logSync(
  view_id: number,
  status: 'ok' | 'error',
  duration_ms: number,
  error_message?: string
): void {
  getDb()
    .prepare(
      'INSERT INTO sync_log (view_id, status, duration_ms, error_message) VALUES (?, ?, ?, ?)'
    )
    .run(view_id, status, duration_ms, error_message ?? null);
}

export function getRecentSyncLog(limit = 100): SyncLogEntry[] {
  return getDb()
    .prepare('SELECT * FROM sync_log ORDER BY synced_at DESC LIMIT ?')
    .all(limit) as SyncLogEntry[];
}

export function getSyncLogForView(view_id: number, limit = 100): SyncLogEntry[] {
  return getDb()
    .prepare('SELECT * FROM sync_log WHERE view_id = ? ORDER BY synced_at DESC LIMIT ?')
    .all(view_id, limit) as SyncLogEntry[];
}

export default getDb;
