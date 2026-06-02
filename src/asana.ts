const ASANA_BASE = 'https://app.asana.com/api/1.0';

export interface AsanaProject {
  gid: string;
  name: string;
  current_status_update?: { status_type: string } | null;
}

export interface AsanaTask {
  gid: string;
  name: string;
  due_on: string | null;
  resource_subtype: string;
  completed: boolean;
  memberships: { section: { name: string } | null }[];
  custom_fields: { name: string; display_value: string | null; type: string }[];
}

export interface AsanaSection {
  gid: string;
  name: string;
}

export interface AsanaWorkspace {
  gid: string;
  name: string;
}

async function asanaFetch<T>(url: string, options: RequestInit): Promise<T> {
  const response = await fetch(url, options);
  if (!response.ok) {
    throw new Error(`Asana API error: HTTP ${response.status} ${response.statusText} for ${url}`);
  }
  const json = await response.json() as { data: T };
  return json.data;
}

function authHeaders(token: string): Record<string, string> {
  return {
    'Authorization': `Bearer ${token}`,
    'Accept': 'application/json',
  };
}

export async function getMe(token: string): Promise<{ gid: string; name: string; email: string; workspaces: AsanaWorkspace[] }> {
  return asanaFetch(`${ASANA_BASE}/users/me?opt_fields=gid,name,email,workspaces.gid,workspaces.name`, {
    headers: authHeaders(token),
  });
}

export async function getProject(token: string, projectGid: string): Promise<AsanaProject> {
  return asanaFetch(`${ASANA_BASE}/projects/${projectGid}?opt_fields=gid,name,current_status_update.status_type`, {
    headers: authHeaders(token),
  });
}

export async function getWorkspaceProjects(token: string, workspaceGid: string): Promise<AsanaProject[]> {
  const allProjects: AsanaProject[] = [];
  let url: string | null = `${ASANA_BASE}/projects?workspace=${workspaceGid}&opt_fields=gid,name,current_status_update.status_type&limit=100`;

  while (url) {
    const response = await fetch(url, { headers: authHeaders(token) });
    if (!response.ok) {
      throw new Error(`Asana API error: HTTP ${response.status} ${response.statusText} for ${url}`);
    }
    const json = await response.json() as { data: AsanaProject[]; next_page: { offset: string; uri: string } | null };
    allProjects.push(...json.data);
    url = json.next_page ? json.next_page.uri : null;
  }

  return allProjects;
}

export async function getAllTasks(
  token: string,
  projectGid: string,
  onProgress?: (count: number) => void
): Promise<AsanaTask[]> {
  const allTasks: AsanaTask[] = [];
  const fields = 'name,due_on,resource_subtype,completed,memberships.section.name,custom_fields.name,custom_fields.display_value,custom_fields.type';
  let url: string | null = `${ASANA_BASE}/tasks?project=${projectGid}&opt_fields=${fields}&limit=100`;

  while (url) {
    const response = await fetch(url, { headers: authHeaders(token) });
    if (!response.ok) {
      throw new Error(`Asana API error: HTTP ${response.status} ${response.statusText} for ${url}`);
    }
    const json = await response.json() as { data: AsanaTask[]; next_page: { offset: string; uri: string } | null };
    allTasks.push(...json.data);
    if (onProgress) onProgress(allTasks.length);
    url = json.next_page ? json.next_page.uri : null;
  }

  return allTasks;
}

export async function refreshToken(refreshToken: string): Promise<{ access_token: string; refresh_token: string; expires_in: number }> {
  const clientId = process.env.ASANA_CLIENT_ID;
  const clientSecret = process.env.ASANA_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error('ASANA_CLIENT_ID and ASANA_CLIENT_SECRET must be set');

  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
  });

  const response = await fetch('https://app.asana.com/-/oauth_token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!response.ok) {
    throw new Error(`Asana token refresh error: HTTP ${response.status} ${response.statusText}`);
  }

  return response.json() as Promise<{ access_token: string; refresh_token: string; expires_in: number }>;
}

export async function exchangeCode(
  code: string,
  redirectUri: string
): Promise<{ access_token: string; refresh_token: string; expires_in: number; data: { gid: string; name: string; email: string } }> {
  const clientId = process.env.ASANA_CLIENT_ID;
  const clientSecret = process.env.ASANA_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error('ASANA_CLIENT_ID and ASANA_CLIENT_SECRET must be set');

  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: clientId,
    client_secret: clientSecret,
    code,
    redirect_uri: redirectUri,
  });

  const response = await fetch('https://app.asana.com/-/oauth_token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!response.ok) {
    throw new Error(`Asana code exchange error: HTTP ${response.status} ${response.statusText}`);
  }

  return response.json() as Promise<{ access_token: string; refresh_token: string; expires_in: number; data: { gid: string; name: string; email: string } }>;
}
