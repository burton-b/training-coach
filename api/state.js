import { body, guard, json } from '../lib/auth.js';
import { load, update } from '../lib/store.js';

export const EMPTY = { settings: {}, sessions: {}, coach: { targets: {}, log: [], chat: [] } };
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request) {
  const denied = await guard(request);
  if (denied) return denied;
  return json((await load('state')) || EMPTY);
}

// A day that holds more than the choice of workout has something logged in it.
const logged = (session) => Object.keys(session || {}).some((k) => k !== 'day');

// The logged days a save would replace. Only the app may do that: it sends the whole day on every edit.
export const protectedDays = (state, input) => (input.from === 'app' ? [] : Object.keys(input.sessions || {}).filter((d) => logged(state?.sessions?.[d])));

// Body: { from: 'app', sessions: { "2027-01-04": {...} | null }, settings: {...} }. Only the dates sent are changed.
export async function PUT(request) {
  const denied = await guard(request);
  if (denied) return denied;
  const input = await body(request);
  if (!input) return json({ error: 'Bad request' }, 400);
  let blocked = [];
  await update('state', (current) => {
    blocked = protectedDays(current, input);
    if (blocked.length) return undefined;
    const state = current || structuredClone(EMPTY);
    for (const [date, session] of Object.entries(input.sessions || {})) {
      if (!DATE.test(date)) continue;
      if (session === null) delete state.sessions[date];
      else if (typeof session === 'object') state.sessions[date] = session;
    }
    if (input.settings && typeof input.settings === 'object') {
      const { unit, startDate, classesFrom, about, times } = input.settings;
      if (unit === 'lb' || unit === 'kg') state.settings.unit = unit;
      if (DATE.test(startDate)) state.settings.startDate = startDate;
      if (DATE.test(classesFrom)) state.settings.classesFrom = classesFrom;
      else if (classesFrom === '') delete state.settings.classesFrom;
      if (times && typeof times === 'object') {
        state.settings.times = Object.fromEntries(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].filter((k) => times[k] && typeof times[k] === 'object').map((k) => [k, {
          ...(/^([01]\d|2[0-3]):[0-5]\d$/.test(times[k].start) && { start: times[k].start }),
          ...(typeof times[k].note === 'string' && { note: times[k].note.slice(0, 300) }),
        }]));
      }
      if (typeof about === 'string') state.settings.about = about.slice(0, 6000);
    }
    return state;
  });
  if (blocked.length) return json({ error: `Nothing was saved. These days already have a log: ${blocked.join(', ')}` }, 409);
  return json({ ok: true });
}
