import { createHmac } from 'node:crypto';
import type { Context } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';

const SECRET = process.env.SESSION_SECRET || 'dev-secret';
const COOKIE_NAME = 'sess';

function sign(data: string): string {
  const hmac = createHmac('sha256', SECRET);
  hmac.update(data);
  return hmac.digest('base64url');
}

function encode(obj: Record<string, unknown>): string {
  const payload = Buffer.from(JSON.stringify(obj)).toString('base64url');
  const sig = sign(payload);
  return `${payload}.${sig}`;
}

function decode(cookie: string): Record<string, unknown> | null {
  const dotIndex = cookie.lastIndexOf('.');
  if (dotIndex === -1) return null;
  const payload = cookie.slice(0, dotIndex);
  const sig = cookie.slice(dotIndex + 1);
  const expected = sign(payload);
  if (sig !== expected) return null;
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

export function getSession(c: Context): Record<string, unknown> {
  const cookie = getCookie(c, COOKIE_NAME);
  if (!cookie) return {};
  return decode(cookie) ?? {};
}

export function setSession(c: Context, data: Record<string, unknown>): void {
  const encoded = encode(data);
  setCookie(c, COOKIE_NAME, encoded, {
    httpOnly: true,
    sameSite: 'Lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
    secure: process.env.NODE_ENV === 'production',
  });
}

export function clearSession(c: Context): void {
  deleteCookie(c, COOKIE_NAME, { path: '/' });
}
