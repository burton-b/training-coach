// Checks a review written by Claude before it is saved. The review comes from a chat, not from
// a paid API: Claude reads the log through /api/state and posts its judgment to /api/coach.
import { findExercise, history, painBlock, stepOf } from '../public/logic.js';

const VERDICTS = ['push', 'hold', 'ease', 'rest'];
const text = (v, max) => String(v ?? '').trim().slice(0, max);

// Never trust the numbers: keep each target near what the plan and the log allow.
export function safeTargets(list, state, date) {
  const pain = painBlock(state.sessions[date]);
  const out = {};
  for (const t of list) {
    const ex = findExercise(t?.id);
    if (!ex) throw new Error(`Unknown exercise: ${text(t?.id, 40)}`);
    for (const k of ['sets', 'lo', 'hi']) if (!Number.isFinite(t[k])) throw new Error(`${ex.id} needs a number for ${k}`);
    const hurts = (ex.load || []).some((l) => pain[l]);
    const last = history(state, ex.id, ex.name).at(-1);
    const top = last ? Math.max(...last.sets.map((s) => Number(s.w) || 0)) : 0;
    const step = stepOf(state, ex);
    // For assisted lifts more weight means more help, so a sore joint may go up but not down.
    const min = ex.assist ? (hurts ? top : Math.max(0, top - 2 * step)) : top * 0.6;
    const max = ex.assist ? top * 1.5 + step : hurts ? top : top + Math.max(top * 0.1, step);
    const lo = Math.min(30, Math.max(1, Math.round(t.lo)));
    out[ex.id] = {
      sets: Math.min(hurts ? ex.sets : ex.sets + 1, Math.max(0, Math.round(t.sets))),
      lo,
      hi: Math.min(30, Math.max(lo, Math.round(t.hi))),
      weight: Number.isFinite(t.weight) && last ? Math.min(max, Math.max(min, t.weight)) : null,
      note: text(t.note, 160),
      date,
    };
  }
  return out;
}

export function cleanReview(r, state, date) {
  if (!VERDICTS.includes(r.verdict)) throw new Error(`verdict must be one of ${VERDICTS.join(', ')}`);
  for (const k of ['headline', 'review', 'next']) if (!text(r[k], 1)) throw new Error(`${k} is missing`);
  return {
    summary: {
      verdict: r.verdict,
      headline: text(r.headline, 80),
      review: text(r.review, 900),
      next: text(r.next, 600),
      focus: (Array.isArray(r.focus) ? r.focus : []).slice(0, 3).map((f) => text(f, 200)),
      watch: text(r.watch, 200),
      by: 'claude',
    },
    targets: safeTargets(Array.isArray(r.targets) ? r.targets : [], state, date),
  };
}
