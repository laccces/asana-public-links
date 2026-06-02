import { Hono } from 'hono';
import type { Context, Next } from 'hono';
import { randomBytes } from 'node:crypto';
import { upsertUser, setAdmin, updateLastLogin, getUserById } from '../db';
import { encrypt } from '../crypto';
import { exchangeCode } from '../asana';
import { getSession, setSession, clearSession } from '../session';

const auth = new Hono();

auth.get('/login', (c) => {
  const state = randomBytes(16).toString('hex');
  const session = getSession(c);
  setSession(c, { ...session, oauthState: state });

  const clientId = process.env.ASANA_CLIENT_ID!;
  const baseUrl = process.env.APP_BASE_URL!;
  const redirectUri = `${baseUrl}/auth/callback`;

  const url = new URL('https://app.asana.com/-/oauth_authorize');
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('state', state);

  return c.redirect(url.toString());
});

auth.get('/callback', async (c) => {
  const session = getSession(c);
  const { code, state } = c.req.query() as { code?: string; state?: string };

  if (!state || state !== (session.oauthState as string | undefined)) {
    return c.html('<h1>400 Bad Request</h1><p>Invalid OAuth state. Possible CSRF attack.</p>', 400);
  }

  const baseUrl = process.env.APP_BASE_URL!;
  const redirectUri = `${baseUrl}/auth/callback`;

  const tokens = await exchangeCode(code!, redirectUri);

  const encryptedAccessToken = encrypt(tokens.access_token);
  const encryptedRefreshToken = encrypt(tokens.refresh_token);
  const tokenExpiresAt = Math.floor(Date.now() / 1000) + tokens.expires_in;

  const user = upsertUser({
    asana_gid: tokens.data.gid,
    name: tokens.data.name,
    email: tokens.data.email,
    access_token: encryptedAccessToken,
    refresh_token: encryptedRefreshToken,
    token_expires_at: tokenExpiresAt,
  });

  const adminEmails = (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim())
    .filter(Boolean);

  if (adminEmails.includes(tokens.data.email)) {
    setAdmin(user.id, true);
  }

  updateLastLogin(user.id);
  setSession(c, { userId: user.id });

  return c.redirect('/dashboard');
});

auth.post('/logout', (c) => {
  clearSession(c);
  return c.redirect('/');
});

export default auth;

export async function requireAuth(c: Context, next: Next) {
  const session = getSession(c);
  if (!session.userId) {
    return c.redirect('/auth/login');
  }
  await next();
}

export async function requireAdmin(c: Context, next: Next) {
  const session = getSession(c);
  if (!session.userId) {
    return c.redirect('/auth/login');
  }
  const user = getUserById(session.userId as number);
  if (!user || user.is_admin !== 1) {
    return c.html('<h1>403 Forbidden</h1><p>Admin access required.</p>', 403);
  }
  await next();
}
