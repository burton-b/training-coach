import { randomBytes } from 'node:crypto';
import { body, checkPasscode, clearCookie, hashPasscode, json, sessionCookie } from '../lib/auth.js';
import { load, update } from '../lib/store.js';

const MAX_TRIES = 8;
const LOCK_MS = 15 * 60_000;

export async function POST(request) {
  const input = await body(request, 2000);
  if (!input) return json({ error: 'Bad request' }, 400);
  if (input.action === 'logout') return json({ ok: true }, 200, { 'Set-Cookie': clearCookie });

  const passcode = String(input.passcode || '');

  if (input.action === 'setup') {
    if (passcode.length < 8) return json({ error: 'Use at least 8 characters.' }, 400);
    const fresh = { ...(await hashPasscode(passcode)), secret: randomBytes(32).toString('hex'), fails: 0 };
    const auth = await update('auth', (current) => (current ? undefined : fresh));
    if (auth.hash !== fresh.hash) return json({ error: 'A passcode is already set. Sign in instead.' }, 409);
    return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(auth, request) });
  }

  const auth = await load('auth');
  if (!auth) return json({ error: 'No passcode yet.', needsSetup: true }, 409);
  if (auth.lockedUntil > Date.now()) {
    return json({ error: 'Too many wrong tries. Wait 15 minutes and try again.' }, 429);
  }
  if (!(await checkPasscode(passcode, auth))) {
    await update('auth', (a) => {
      const fails = (a.fails || 0) + 1;
      return fails >= MAX_TRIES
        ? { ...a, fails: 0, lockedUntil: Date.now() + LOCK_MS }
        : { ...a, fails };
    });
    return json({ error: 'That passcode is not right.' }, 401);
  }
  if (auth.fails) await update('auth', (a) => ({ ...a, fails: 0 }));
  return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(auth, request) });
}
