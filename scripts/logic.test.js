import { LIMIT, MAX_OUTPUT, cost, setAside, total, worstCase } from '../lib/budget.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PLAN } from '../public/plan.js';
import { WEEK, allExercises, dayKey, findExercise, history, monday, painBlock, planWeek, ruleReview, seconds, target } from '../public/logic.js';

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
test('AI spending stops before the free credit runs out', () => {
  const now = Date.UTC(2027, 0, 31);
  const opus = 'anthropic/claude-opus-5.6';
  const one = worstCase(opus, 40000);
  let list = [];
  let calls = 0;
  try { for (;; calls++) list = setAside(list, { t: now, usd: one }, now); } catch (e) { assert.equal(e.code, 'budget'); }
  assert.ok(calls > 5 && total(list, now) <= LIMIT);
  assert.ok(cost(opus, { input_tokens: 20000, output_tokens: MAX_OUTPUT }) <= one);
  assert.equal(setAside(list, { t: now, usd: one }, now + 32 * 864e5).length, 1);
  assert.ok(worstCase('someone/unknown-model', 40000) > one);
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
