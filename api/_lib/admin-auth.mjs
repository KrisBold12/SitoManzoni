import crypto from 'crypto';
import { HttpError } from './http.mjs';

// The admin page has one password (ADMIN_PASSWORD). Logging in sets a cookie
// holding an expiry signed with ADMIN_SESSION_SECRET, so no session store is
// needed. Without both variables the admin page is switched off.

export const COOKIE = 'admin_session';
export const SESSION_MS = 12 * 60 * 60 * 1000;

function digest(expires, secret) {
  return crypto.createHmac('sha256', secret).update(String(expires)).digest('hex');
}

export function signSession(expiresAtMs, secret) {
  return `${expiresAtMs}.${digest(expiresAtMs, secret)}`;
}

export function verifySession(token, nowMs, secret) {
  if (typeof token !== 'string' || !secret) return false;
  const match = /^(\d+)\.([0-9a-f]{64})$/.exec(token);
  if (!match) return false;
  const expires = Number(match[1]);
  if (!(expires > nowMs)) return false;
  return crypto.timingSafeEqual(Buffer.from(match[2], 'hex'), Buffer.from(digest(expires, secret), 'hex'));
}

export function passwordMatches(given, expected) {
  if (typeof given !== 'string' || !expected) return false;
  const hash = value => crypto.createHash('sha256').update(value).digest();
  return crypto.timingSafeEqual(hash(given), hash(expected));
}

function settings() {
  const password = process.env.ADMIN_PASSWORD || '';
  const secret = process.env.ADMIN_SESSION_SECRET || '';
  if (!password || !secret) throw new HttpError(503, 'ADMIN_DISABLED', 'The admin page is not configured.');
  return { password, secret };
}

export function readCookie(req, name) {
  for (const part of (req.headers.cookie || '').split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key !== name) continue;
    try {
      return decodeURIComponent(rest.join('='));
    } catch {
      return undefined; // Not valid percent-encoding: treat as no session.
    }
  }
  return undefined;
}

function cookieHeader(value, maxAgeSeconds) {
  const secure = process.env.VERCEL ? '; Secure' : '';
  return `${COOKIE}=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAgeSeconds}${secure}`;
}

export function isAdmin(req) {
  const { secret } = settings();
  return verifySession(readCookie(req, COOKIE), Date.now(), secret);
}

/** Throws unless the request carries a valid admin session. */
export function requireAdmin(req) {
  if (!isAdmin(req)) throw new HttpError(401, 'UNAUTHORIZED', 'Log in to continue.');
}

export async function login(req, res) {
  const { password, secret } = settings();
  if (!passwordMatches(req.body?.password, password)) {
    // Slows down guessing; Vercel instances are short-lived, so a counter wouldn't last.
    await new Promise(resolve => setTimeout(resolve, 1000));
    throw new HttpError(401, 'WRONG_PASSWORD', 'Wrong password.');
  }
  res.setHeader('Set-Cookie', cookieHeader(signSession(Date.now() + SESSION_MS, secret), SESSION_MS / 1000));
}

export function logout(res) {
  res.setHeader('Set-Cookie', cookieHeader('', 0));
}
