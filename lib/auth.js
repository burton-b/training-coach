import { createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { load } from './store.js';

const kdf = promisify(scrypt);
const COOKIE = 'tc_session';
const DAYS = 180;
let cached; // auth doc, kept while the function instance is warm

export const json = (body, status = 200, headers = {}) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

export async function hashPasscode(passcode, salt = randomBytes(16).toString('hex')) {
  return { salt, hash: (await kdf(passcode, salt, 32)).toString('hex') };
}

export async function checkPasscode(passcode, auth) {
  const { hash } = await hashPasscode(passcode, auth.salt);
  return timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(auth.hash, 'hex'));
}

const sign = (value, secret) => createHmac('sha256', secret).update(value).digest('hex');

export function sessionCookie(auth, request) {
  cached = auth;
  const expires = String(Date.now() + DAYS * 864e5);
  const secure = new URL(request.url).hostname === 'localhost' ? '' : '; Secure';
  return `${COOKIE}=${expires}.${sign(expires, auth.secret)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${DAYS * 86400}${secure}`;
}

export const clearCookie = `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;

function valid(cookie, auth) {
  const [expires, mac] = cookie.split('.');
  if (!mac || !auth || Number(expires) < Date.now()) return false;
  const a = Buffer.from(mac);
  const b = Buffer.from(sign(expires, auth.secret));
  return a.length === b.length && timingSafeEqual(a, b);
}

// Returns a 401 Response when the request is not signed in, otherwise null.
export async function guard(request) {
  const cookie = (request.headers.get('cookie') || '').match(/tc_session=([^;]+)/)?.[1];
  if (cookie && cached && valid(cookie, cached)) return null;
  cached = await load('auth');
  if (cookie && valid(cookie, cached)) return null;
  return json({ error: 'Signed out', needsSetup: !cached }, 401);
}

// Browsers only send JSON cross-site after a preflight we never answer.
export async function body(request, limit = 1_000_000) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) return null;
  const text = await request.text();
  if (text.length > limit) return null;
  try {
    const data = JSON.parse(text);
    return data && typeof data === 'object' ? data : null;
  } catch {
    return null;
  }
}
