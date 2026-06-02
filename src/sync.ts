import cron from 'node-cron';
import { getViewById, getActiveViews, updateViewCache, logSync, getUserById, updateTokens } from './db';
import { decrypt, encrypt } from './crypto';
import { getProject, getAllTasks, refreshToken } from './asana';
import type { AsanaTask } from './asana';


interface ViewConfig {
  brand: string;
  showContact: boolean;
  showNotes: boolean;
  showLaunchDate: boolean;
  clientStatusField: string;
  clientNoteField: string;
  includeCompleted: boolean;
  milestonesOnly: boolean;
  filterField: string;
  filterValue: string;
  primaryContact: string;
  statusOverride: string;
  syncIntervalHours: number;
}

function mapStatus(statusType: string | null | undefined): 'On track' | 'At risk' | 'Off track' {
  switch (statusType) {
    case 'on_track': return 'On track';
    case 'at_risk': return 'At risk';
    case 'off_track': return 'Off track';
    case 'on_hold': return 'At risk';
    default: return 'On track';
  }
}

function buildProjectData(project: any, tasks: AsanaTask[], config: ViewConfig): object {
  let filtered = tasks;

  if (!config.includeCompleted) {
    filtered = filtered.filter((t) => !t.completed);
  }
  if (config.milestonesOnly) {
    filtered = filtered.filter((t) => t.resource_subtype === 'milestone');
  }
  if (config.filterField) {
    filtered = filtered.filter((t) => {
      const cf = t.custom_fields.find((f) => f.name === config.filterField);
      return cf && cf.display_value === config.filterValue;
    });
  }

  const sectionOrder: string[] = [];
  const sectionMap: Record<string, object[]> = {};

  for (const task of filtered) {
    const sectionName = task.memberships?.[0]?.section?.name || 'Other';
    if (!sectionMap[sectionName]) {
      sectionMap[sectionName] = [];
      if (sectionName !== 'Other') sectionOrder.push(sectionName);
    }
    const statusCf = task.custom_fields.find((f) => f.name === config.clientStatusField);
    const noteCf = task.custom_fields.find((f) => f.name === config.clientNoteField);
    sectionMap[sectionName].push({
      title: task.name,
      type: task.resource_subtype === 'milestone' ? 'milestone' : 'task',
      due_date: task.due_on || '',
      launch_date: '',
      client_status: statusCf?.display_value || '',
      client_note: noteCf?.display_value || '',
    });
  }

  if (sectionMap['Other']) sectionOrder.push('Other');

  for (const name of sectionOrder) {
    (sectionMap[name] as any[]).sort((a, b) => {
      if (!a.due_date && !b.due_date) return 0;
      if (!a.due_date) return 1;
      if (!b.due_date) return -1;
      return a.due_date < b.due_date ? -1 : a.due_date > b.due_date ? 1 : 0;
    });
  }

  const statusType = project.current_status_update?.status_type ?? null;
  const projectStatus = config.statusOverride
    ? (config.statusOverride as 'On track' | 'At risk' | 'Off track')
    : mapStatus(statusType);

  return {
    project: {
      name: project.name,
      status: projectStatus,
      primary_contact: config.primaryContact || '',
      last_updated: new Date().toISOString().slice(0, 10),
    },
    sections: sectionOrder.map((name) => ({ name, items: sectionMap[name] })),
  };
}

export async function syncView(viewId: number): Promise<void> {
  const startTime = Date.now();
  let existingCachedData: string | null = null;

  try {
    const view = getViewById(viewId);
    if (!view) throw new Error(`View ${viewId} not found`);

    existingCachedData = view.cached_data_json;

    const user = getUserById(view.user_id);
    if (!user) throw new Error(`User ${view.user_id} not found`);

    let accessToken = decrypt(user.access_token);
    const fiveMinFromNow = Math.floor(Date.now() / 1000) + 5 * 60;

    if (user.token_expires_at <= fiveMinFromNow) {
      const plainRefresh = decrypt(user.refresh_token);
      const refreshed = await refreshToken(plainRefresh);
      accessToken = refreshed.access_token;
      const newExpiresAt = Math.floor(Date.now() / 1000) + refreshed.expires_in;
      updateTokens(user.id, encrypt(accessToken), encrypt(refreshed.refresh_token), newExpiresAt);
    }

    const config: ViewConfig = JSON.parse(view.config_json);

    const [project, tasks] = await Promise.all([
      getProject(accessToken, view.project_gid),
      getAllTasks(accessToken, view.project_gid),
    ]);

    const projectData = buildProjectData(project, tasks, config);
    const duration = Date.now() - startTime;
    updateViewCache(viewId, JSON.stringify(projectData), 'ok');
    logSync(viewId, 'ok', duration);
  } catch (err: unknown) {
    const duration = Date.now() - startTime;
    const msg = err instanceof Error ? err.message : String(err);
    updateViewCache(viewId, existingCachedData ?? '', 'error', msg);
    logSync(viewId, 'error', duration, msg);
  }
}

export async function syncAllViews(concurrency = 3): Promise<void> {
  console.log('[sync] Starting syncAllViews');
  const views = getActiveViews();
  console.log(`[sync] Found ${views.length} active views`);

  for (let i = 0; i < views.length; i += concurrency) {
    const batch = views.slice(i, i + concurrency);
    await Promise.all(batch.map((v) => syncView(v.id)));
  }

  console.log('[sync] syncAllViews complete');
}

export function startScheduler(): void {
  const intervalHours = parseInt(process.env.SYNC_INTERVAL_HOURS || '2', 10);
  const cronExpr = `0 */${intervalHours} * * *`;
  console.log(`[scheduler] Scheduling sync every ${intervalHours} hour(s): ${cronExpr}`);

  cron.schedule(cronExpr, () => {
    console.log('[scheduler] Running scheduled syncAllViews');
    syncAllViews().catch((err) => console.error('[scheduler] Error:', err));
  });

  setTimeout(() => {
    console.log('[scheduler] Running initial sync on startup');
    syncAllViews().catch((err) => console.error('[scheduler] Startup sync error:', err));
  }, 5000);
}
