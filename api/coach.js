import { body, guard, json } from '../lib/auth.js';
import { cleanReview } from '../lib/coach.js';
import { load, update } from '../lib/store.js';
import { ruleReview } from '../public/logic.js';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

// { date } runs the built-in rules on that session.
// { date, review } saves a review Claude wrote: { verdict, headline, review, next, focus, watch, targets }.
export async function POST(request) {
  const denied = await guard(request);
  if (denied) return denied;
  const input = await body(request, 20000);
  if (!input || !DATE.test(input.date)) return json({ error: 'Bad request' }, 400);
  const { date } = input;
  const state = await load('state');
  if (!state) return json({ error: 'Nothing logged yet.' }, 400);

  let summary;
  let targets = {};
  if (input.review) {
    try {
      ({ summary, targets } = cleanReview(input.review, state, date));
    } catch (e) {
      return json({ error: e.message }, 400);
    }
  } else {
    if (!state.sessions[date]) return json({ error: 'Log the session first.' }, 400);
    const { targets: _, ...rules } = ruleReview(state, date);
    summary = { ...rules, by: 'rules' };
  }

  const latest = { ...summary, date, changed: Object.keys(targets) };
  const saved = await update('state', (s) => {
    const log = s.coach.log || [];
    // The quick check never replaces a full review of the same session.
    if (summary.by === 'rules' && log.some((x) => x.date === date && x.by === 'claude')) return undefined;
    s.coach.targets = { ...s.coach.targets, ...targets };
    if (!s.coach.latest || s.coach.latest.date <= date) s.coach.latest = latest;
    s.coach.log = [...log.filter((x) => x.date !== date), latest].sort((a, b) => a.date.localeCompare(b.date)).slice(-90);
    return s;
  });
  return json({ coach: saved.coach });
}
