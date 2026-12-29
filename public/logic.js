// Pure training rules, shared by the browser and the server.
import { PLAN } from './plan.js';

export const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
export const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
export const PAIN_LIMIT = 3; // 0-10. At or above this, lifts that load the sore spot come out.

const pad = (n) => String(n).padStart(2, '0');
export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = (s) => new Date(`${s}T12:00:00`);
export const addDays = (s, n) => {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return iso(d);
};
export const dayKey = (date) => DAY_KEYS[parse(date).getDay()];
export const monday = (date) => addDays(date, -((parse(date).getDay() + 6) % 7));

export const allExercises = () => WEEK.flatMap((k) => (PLAN[k].blocks || []).flatMap((b) => b.items));
export const findExercise = (id) => allExercises().find((e) => e.id === id);

// The week while classes and climbing are paused: same training, without the club sessions.
const PAUSED = Object.fromEntries(WEEK.map((k) => {
  const { doneBy, ...d } = PLAN[k];
  const extras = (d.extras || []).filter((x) => !x.club);
  const same = extras.length === (d.extras || []).length;
  return [k, {
    ...d,
    ...(same && doneBy && { doneBy }),
    name: d.pausedName || d.name,
    extras,
    ...(d.blocks && { blocks: d.blocks.map((b) => (b.pausedNote !== undefined ? { ...b, note: b.pausedNote } : b)) }),
  }];
}));
// The normal week leaves out the blocks that only fill in while climbing is paused.
export const ACTIVE = Object.fromEntries(WEEK.map((k) => [k, { ...PLAN[k], ...(PLAN[k].blocks && { blocks: PLAN[k].blocks.filter((b) => !b.pausedOnly) }) }]));
export const paused = (state, date) => !!state.settings.classesFrom && date < state.settings.classesFrom;
export const dayPlan = (state, date, key = dayKey(date)) => (paused(state, date) ? PAUSED : ACTIVE)[key];

// When each day starts, from the private settings. It follows the class timetable, so it waits until classes start.
export const timeOf = (state, date, key = dayKey(date)) => (paused(state, date) ? undefined : state.settings.times?.[key]);

// Week 5 of every 5 is light.
export function planWeek(startDate, date) {
  const weeks = Math.round((parse(monday(date)) - parse(monday(startDate || date))) / (7 * 864e5));
  const n = Math.max(1, weeks + 1);
  return { n, light: n % 5 === 0 };
}

export const doneSets = (entry) => (entry?.sets || []).filter((s) => s.done);
export const liftName = (ex, entry) => entry?.swap || ex.name;

// Finished sets for one exercise, oldest first. A swapped-in exercise has its own history.
export function history(state, id, name, before = '9999') {
  const out = [];
  for (const date of Object.keys(state.sessions).sort()) {
    if (date >= before) break;
    const entry = state.sessions[date].ex?.[id];
    const ex = findExercise(id);
    const label = entry && (entry.swap || ex?.name || entry.name);
    const sets = doneSets(entry);
    if (sets.length && (!name || label === name)) out.push({ date, sets });
  }
  return out;
}

export const e1rm = (w, r) => w * (1 + Math.min(r, 15) / 30);
// Plan steps are in pounds; half that number is the matching kilogram jump.
export const stepOf = (state, ex) => (ex.step ?? 5) / (state.settings.unit === 'kg' ? 2 : 1);
const roundTo = (w, step) => Math.round(w / step) * step;

// What to aim for: the coach's target if it is newer than the last time this was done, else double progression.
export function target(state, ex, date, name = ex.name) {
  const { light, n: week } = planWeek(state.settings.startDate, date);
  const past = history(state, ex.id, name, date);
  const last = past.at(-1);
  const t = { sets: ex.sets, lo: ex.lo, hi: ex.hi, weight: null, reps: ex.lo, note: '', from: 'plan', last };
  const step = stepOf(state, ex);

  if (last) {
    const top = Math.max(...last.sets.map((s) => Number(s.w) || 0));
    const reps = last.sets.map((s) => Number(s.r) || 0);
    const worst = Math.min(...reps);
    t.weight = top;
    if (last.sets.length >= ex.sets && worst >= ex.hi && step && (!ex.assist || top > 0)) {
      // On assisted lifts the number is help, so progress means less of it.
      t.weight = ex.assist ? Math.max(0, top - step) : top + step;
      t.note = `Every set hit ${ex.hi} last time. ${ex.assist ? 'Take' : 'Add'} ${step}${ex.assist ? ' off the help' : ''}.`;
    } else if (ex.assist && worst < ex.lo) {
      t.weight = top + step;
      t.note = 'Reps fell under the range last time. Use a little more help.';
    } else if (worst < ex.lo - 1 && top > 0) {
      t.weight = roundTo(top * 0.93, step / 2 || 2.5);
      t.note = 'Reps fell under the range last time. Take a little off.';
    } else {
      t.reps = Math.min(ex.hi, worst + 1);
      t.note = 'Same weight, one more rep than last time.';
    }
  }

  const coach = state.coach?.targets?.[ex.id];
  if (coach && name === ex.name && coach.date < date && (!last || coach.date >= last.date)) {
    Object.assign(t, { sets: coach.sets, lo: coach.lo, hi: coach.hi, reps: coach.lo, note: coach.note, from: 'coach' });
    if (coach.weight !== null) t.weight = coach.weight;
    if (last && coach.weight === t.weight && last.sets.length) {
      t.reps = Math.max(coach.lo, Math.min(coach.hi, Math.min(...last.sets.map((s) => Number(s.r) || 0)) + 1));
    }
  }

  if (week < (ex.startWeek || 1)) return { ...t, sets: 0, from: 'plan', note: `Starts in week ${ex.startWeek}, if your elbows are pain-free.` };
  if (light && t.sets > 0) {
    t.sets = ex.kind === 'hang' ? 0 : Math.max(1, Math.floor(t.sets / 2));
    t.note = ex.kind === 'hang' ? 'Light week: no hangs.' : 'Light week: half the sets, same weight.';
    t.from = 'light';
  }
  return t;
}

// What each load tag is called when it hurts.
export const AREAS = { grip: 'fingers', elbow: 'elbows', shoulder: 'shoulders', back: 'lower back' };
// Reasons to leave work out today, from the check-in.
export function painBlock(session) {
  const p = session?.checkin?.pain || {};
  return { grip: (p.fingers || 0) >= PAIN_LIMIT, elbow: (p.elbows || 0) >= PAIN_LIMIT, shoulder: (p.shoulders || 0) >= PAIN_LIMIT, back: (p.back || 0) >= PAIN_LIMIT };
}
export const blockedBy = (ex, pain) => (ex.load || []).find((l) => pain[l]) || null;

// Seconds for one exercise: lifting, rests between sets, and walking over plus warm-up sets.
export function seconds(ex, sets = ex.sets) {
  if (!sets) return 0;
  const work = ex.secs * (ex.uni ? 2 : 1);
  return sets * work + (sets - 1) * ex.rest + (ex.setup ?? 90);
}
export const minutes = (secs) => Math.max(5, Math.round(secs / 300) * 5);

export function weeklySets(state, date) {
  const from = monday(date);
  const to = addDays(from, 7);
  const out = {};
  for (const [d, session] of Object.entries(state.sessions)) {
    if (d < from || d >= to) continue;
    for (const [id, entry] of Object.entries(session.ex || {})) {
      const muscle = findExercise(id)?.muscle || entry.muscle || 'Other';
      const n = doneSets(entry).length;
      if (n) out[muscle] = (out[muscle] || 0) + n;
    }
  }
  return out;
}

export function plannedSets(state, date) {
  const out = {};
  for (const ex of WEEK.flatMap((k) => (dayPlan(state, date, k).blocks || []).flatMap((b) => b.items))) out[ex.muscle] = (out[ex.muscle] || 0) + ex.sets;
  return out;
}

// The coach that always works: no AI, just the rules above.
export function ruleReview(state, date) {
  const s = state.sessions[date] || {};
  const pain = painBlock(s);
  const hurt = Object.keys(pain).filter((k) => pain[k]);
  const c = s.checkin || {};
  const tired = (c.sleep && c.sleep < 6) || (c.energy && c.energy <= 2) || s.effort >= 9;
  const ups = [];
  for (const [id, entry] of Object.entries(s.ex || {})) {
    const ex = findExercise(id);
    if (!ex || !doneSets(entry).length || entry.swap) continue;
    const next = target(state, ex, addDays(date, 1));
    if (/^Every set/.test(next.note)) ups.push(ex.name);
  }
  const names = AREAS;
  return {
    verdict: hurt.length ? 'ease' : tired ? 'hold' : 'push',
    headline: hurt.length
      ? `Protect your ${hurt.map((h) => names[h]).join(' and ')}`
      : tired ? 'Keep the weights where they are' : ups.length ? 'Add weight next time' : 'Same weights, chase one more rep',
    review: ups.length ? `Every set hit the top of the range on ${ups.join(', ')}.` : 'No lift hit the top of its range on every set yet.',
    next: hurt.length
      ? 'Leave out the lifts that load the sore spot until it settles. A pop, swelling or lost strength needs a clinician, and so does numbness or weakness in a leg.'
      : tired ? 'You came in tired or worked very hard. Do the next session as planned, but add no weight.' : 'Do the next session as planned.',
    focus: [],
    watch: hurt.length ? `Pain at ${PAIN_LIMIT} or more in your ${hurt.map((h) => names[h]).join(' and ')}.` : '',
    targets: [],
  };
}
