import assert from 'node:assert/strict';
import { test } from 'node:test';
import { protectedDays } from '../api/state.js';
import { cleanReview } from '../lib/coach.js';
import { strong } from '../lib/store.js';
import { PLAN, ROUTINES, VIDEOS } from '../public/plan.js';
import { WEEK, allExercises, dayKey, dayPlan, findExercise, history, monday, painBlock, planWeek, plannedSets, timeOf, ruleReview, seconds, target } from '../public/logic.js';

const day = (id, sets, more = {}) => ({ ex: { [id]: { sets: sets.map(([w, r]) => ({ w, r, done: true })), ...more } } });
const state = (sessions, coach = {}) => ({ settings: { startDate: '2027-01-04', unit: 'lb' }, sessions, coach: { targets: {}, ...coach } });
const press = findExercise('incline-press');
const arm = findExercise('one-arm');

test('dates and weeks', () => {
  assert.equal(dayKey('2027-01-04'), 'mon');
  assert.equal(monday('2027-01-10'), '2027-01-04');
  assert.deepEqual(planWeek('2027-01-04', '2027-01-10'), { n: 1, light: false });
  assert.deepEqual(planWeek('2027-01-04', '2027-02-01'), { n: 5, light: true });
  assert.equal(planWeek('2027-01-04', '2027-03-29').n, 13); // across a clock change
});
test('adds weight only when every set hits the top', () => {
  assert.equal(target(state({ '2027-01-04': day('incline-press', [[100, 8], [100, 8], [100, 8]]) }), press, '2027-01-08').weight, 105);
  const same = target(state({ '2027-01-04': day('incline-press', [[100, 8], [100, 7], [100, 6]]) }), press, '2027-01-08');
  assert.equal(same.weight, 100);
  assert.equal(same.reps, 7);
  assert.equal(target(state({ '2027-01-04': day('incline-press', [[100, 8]]) }), press, '2027-01-08').weight, 100);
});
test('takes weight off when reps collapse', () => {
  assert.ok(target(state({ '2027-01-04': day('incline-press', [[100, 3], [100, 3], [100, 3]]) }), press, '2027-01-08').weight < 100);
});
test('assisted lifts progress by losing help', () => {
  assert.equal(target(state({ '2027-01-05': day('one-arm', [[40, 4], [40, 4], [40, 4]]) }), arm, '2027-01-07').weight, 35);
  assert.equal(target(state({ '2027-01-05': day('one-arm', [[40, 1], [40, 1], [40, 1]]) }), arm, '2027-01-07').weight, 45);
});
test('coach target wins until the lift is done again', () => {
  const coach = { targets: { 'incline-press': { sets: 2, lo: 6, hi: 8, weight: 95, note: 'x', date: '2027-01-04' } } };
  const s = { '2027-01-04': day('incline-press', [[100, 8], [100, 8], [100, 8]]) };
  assert.equal(target(state(s, coach), press, '2027-01-08').weight, 95);
  s['2027-01-08'] = day('incline-press', [[95, 8], [95, 8], [95, 8]]);
  assert.equal(target(state(s, coach), press, '2027-01-11').from, 'plan');
});
test('light week halves sets and drops hangs', () => {
  assert.equal(target(state({}), press, '2027-02-01').sets, 1);
  assert.equal(target(state({}), findExercise('hangs'), '2027-02-02').sets, 0);
});
test('new exercises wait for their start week', () => {
  const jm = findExercise('triceps-jm');
  assert.equal(target(state({}), jm, '2027-01-08').sets, 0);
  assert.equal(target(state({}), jm, '2027-01-22').sets, 2);
});
test('a swapped lift keeps its own history', () => {
  const s = state({ '2027-01-04': day('incline-press', [[60, 8]], { swap: 'Incline dumbbell press' }) });
  assert.equal(history(s, 'incline-press', 'Incline press').length, 0);
  assert.equal(history(s, 'incline-press', 'Incline dumbbell press').length, 1);
});
test('pain blocks loading and the rule coach says so', () => {
  const s = state({ '2027-01-05': { checkin: { pain: { fingers: 4 } } } });
  assert.equal(painBlock(s.sessions['2027-01-05']).grip, true);
  assert.equal(ruleReview(s, '2027-01-05').verdict, 'ease');
});
test('a review from Claude is checked and clamped', () => {
  const s = state({ '2027-01-04': day('incline-press', [[100, 8], [100, 8], [100, 8]]) });
  const good = { verdict: 'push', headline: 'Go up', review: 'All sets hit 8.', next: 'Add weight.', focus: ['a', 'b', 'c', 'd'], targets: [{ id: 'incline-press', sets: 9, lo: 5, hi: 8, weight: 400, note: 'up' }] };
  const { summary, targets } = cleanReview(good, s, '2027-01-04');
  assert.equal(summary.by, 'claude');
  assert.equal(summary.focus.length, 3);
  assert.equal(targets['incline-press'].weight, 110);
  assert.equal(targets['incline-press'].sets, press.sets + 1);
  assert.equal(target({ ...s, coach: { targets } }, press, '2027-01-08').weight, 110);
  assert.throws(() => cleanReview({ ...good, verdict: 'max' }, s, '2027-01-04'), /verdict/);
  assert.throws(() => cleanReview({ ...good, targets: [{ id: 'nope', sets: 1, lo: 1, hi: 2 }] }, s, '2027-01-04'), /Unknown/);
  s.sessions['2027-01-04'].checkin = { pain: { shoulders: 5, elbows: 5 } };
  assert.ok(cleanReview(good, s, '2027-01-04').targets['incline-press'].weight <= ((press.load || []).length ? 100 : 110));
});
test('classes and climbing stay out until their start date', () => {
  const s = state({});
  s.settings.classesFrom = '2027-01-11';
  const names = (d) => (dayPlan(s, d).extras || []).map((x) => x.id);
  assert.deepEqual(names('2027-01-04'), []);
  assert.deepEqual(names('2027-01-06'), ['bike']);
  assert.equal(dayPlan(s, '2027-01-06').name, 'Bike');
  assert.equal(dayPlan(s, '2027-01-10').name, 'Hangs');
  assert.equal(dayPlan(s, '2027-01-10').blocks.length, 1);
  const fingers = (d) => (dayPlan(s, d).blocks || []).some((b) => b.name === 'Fingers');
  assert.deepEqual(['2027-01-05', '2027-01-10', '2027-01-12', '2027-01-17'].map(fingers), [true, true, false, true]);
  assert.deepEqual([plannedSets(s, '2027-01-10').Fingers, plannedSets(s, '2027-01-11').Fingers], [10, 5]);
  assert.ok(!dayPlan(s, '2027-01-16').blocks && !dayPlan(s, '2027-01-16').extras);
  assert.deepEqual(names('2027-01-11'), ['gi']);
  assert.deepEqual(names('2027-01-13'), ['bike', 'gi']);
  assert.deepEqual(names('2027-01-14'), ['climb']);
  assert.deepEqual(names('2027-01-07'), []);
  s.settings.times = { mon: { start: '14:40' } };
  assert.equal(timeOf(s, '2027-01-04'), undefined);
  assert.equal(timeOf(s, '2027-01-11').start, '14:40');
  assert.deepEqual(names('2027-01-17'), ['climb']);
  delete s.settings.classesFrom;
  assert.deepEqual(names('2027-01-04'), ['gi']);
});
test('weak version tags still match on save', () => {
  assert.equal(strong('W/"abc"'), '"abc"');
  assert.equal(strong('"abc"'), '"abc"');
  assert.equal(strong(undefined), undefined);
});
test('lower back pain pulls the lifts that load it', () => {
  const pain = painBlock({ checkin: { pain: { back: 3 } } });
  const out = allExercises().filter((e) => (e.load || []).some((l) => pain[l])).map((e) => e.id);
  assert.deepEqual([...new Set(out)].sort(), ['crunch', 'hinge', 'squat']);
  const s = state({ '2027-01-05': { ...day('hinge', [[100, 8], [100, 8]]), checkin: { pain: { back: 4 } } } });
  assert.match(ruleReview(s, '2027-01-05').headline, /lower back/);
});
const routineLists = Object.values(ROUTINES).flatMap((r) => Object.values(r).filter(Array.isArray));
test('every exercise and routine step has a how-to video', () => {
  const ids = new Set([...allExercises(), ...routineLists.flat()].map((x) => x.id));
  for (const id of ids) assert.match(VIDEOS[id] || '', /^[\w-]{11}$/, `no video for ${id}`);
  for (const id of Object.keys(VIDEOS)) assert.ok(ids.has(id), `video for unknown exercise ${id}`);
});
test('routines have what the checklist needs', () => {
  for (const list of routineLists) {
    assert.equal(new Set(list.map((x) => x.id)).size, list.length);
    for (const x of list) assert.ok(x.id && x.name && x.dose && x.cue && x.mins > 0, x.id);
  }
  for (const k of WEEK) for (const r of ['before', 'after']) assert.ok(!PLAN[k][r] || ROUTINES[r][PLAN[k][r]], `${k} ${r}`);
  for (const k of WEEK) assert.ok(!PLAN[k].blocks || PLAN[k].before, `${k} has no warm-up`);
});
test('plan data is complete and shared ids agree', () => {
  const seen = {};
  for (const e of allExercises()) {
    assert.ok(e.id && e.name && e.muscle && e.sets > 0 && e.lo <= e.hi && e.rest && e.secs, e.id);
    assert.equal(seen[e.id] ?? e.name, e.name);
    seen[e.id] = e.name;
  }
  for (const k of WEEK) {
    const t = (PLAN[k].blocks || []).flatMap((b) => b.items).reduce((n, e) => n + seconds(e), 0) / 60;
    console.log(k, PLAN[k].name, Math.round(t), 'min');
    assert.ok(t < 130, k);
  }
});

test('only the app can replace a day that has a log', () => {
  const state = { sessions: { '2027-01-11': { day: 'mon', ex: { a: { sets: [{ w: 50, r: 8, done: true }] } } }, '2027-01-12': { day: 'tue' }, '2027-01-13': { trained: 'no' } } };
  const save = (date, extra) => protectedDays(state, { sessions: { [date]: { day: 'wed' } }, ...extra });
  assert.deepEqual(save('2027-01-11'), ['2027-01-11']);
  assert.deepEqual(save('2027-01-13'), ['2027-01-13']);
  assert.deepEqual(protectedDays(state, { sessions: { '2027-01-11': null } }), ['2027-01-11']);
  assert.deepEqual(save('2027-01-12'), []);
  assert.deepEqual(save('2027-01-20'), []);
  assert.deepEqual(save('2027-01-11', { from: 'app' }), []);
  assert.deepEqual(protectedDays(state, { settings: { unit: 'kg' } }), []);
  assert.deepEqual(protectedDays(null, { sessions: { '2027-01-11': {} } }), []);
});
