import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { daysOf, loadLog, readFrom, save, saveWeek, shaOf, sheets, show } from './log.js';

const dir = mkdtempSync(join(tmpdir(), 'training-log-'));
after(() => rmSync(dir, { recursive: true, force: true }));

const set = (w, r, rir) => ({ w: String(w), r: String(r), rir, done: true });
const sample = () => {
  const data = {
    from: '2027-01-04', to: '2027-01-10', settings: { startDate: '2027-01-04' },
    sessions: {
      '2027-01-04': { checkin: { sleep: '7.5', weight: '170', energy: 4, pain: { back: 2 } }, ex: { 'incline-press': { sets: [set(60, 8, 1), set(60, 8), { w: '60' }], note: '=1+1 <felt> "good" & easy' } }, effort: 7, feel: 'Solid\nday', finishedAt: 1, routines: { morning: { did: 'yes', done: true, minutes: 15, items: { walk: true } } } },
      '2027-01-05': { trained: 'no', why: 'Busy', reason: 'Work', instead: 'Hiked 2 h' },
      '2027-01-06': { routines: { bed: { did: 'yes', done: true, items: {} } } },
      '2027-01-08': { ex: { 'incline-press': { sets: [set(65, 6)] }, 'pull-up': { sets: [set(20, 4)] } }, parts: { Lifting: { did: 'no', why: 'Tired' } } },
    },
    log: [{ date: '2027-01-04', verdict: 'push', headline: 'Add weight', next: 'Go 65', by: 'claude' }],
  };
  return { ...data, sha: shaOf(data) };
};
const col = (name, title) => {
  const s = sheets(loadLog(dir)).find((x) => x.name === name);
  const i = s.cols.findIndex(([t]) => t.startsWith(title));
  assert.ok(i >= 0, title);
  return s.rows.map((r) => r[i]);
};

test('a copy that differs from the site is refused', () => {
  const bad = sample();
  bad.sessions['2027-01-04'].effort = 8;
  assert.throws(() => save(bad, dir), /does not match/);
  assert.ok(!existsSync(join(dir, 'days')));
});
test('days are saved once, and only changes are written', () => {
  assert.match(save(sample(), dir), /Saved 2027-01-04, 2027-01-05, 2027-01-06, 2027-01-08/);
  assert.match(save(sample(), dir), /No new changes/);
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'days', '2027-01-08.json'))).session, JSON.parse(JSON.stringify(sample().sessions['2027-01-08'])));
  assert.ok(!readdirSync(dir).some((f) => f.endsWith('.tmp')));
});
test('every day shows, with gaps and rest days told apart', () => {
  assert.deepEqual(daysOf(loadLog(dir)).map((d) => d.status), ['Yes', 'No', 'No entry', 'No entry', 'Yes', 'No entry', 'Rest day']);
  assert.equal(col('Days', 'Why not').at(-2), 'Busy. Work. Did instead: Hiked 2 h');
});
test('sets and progress are right', () => {
  assert.equal(col('Sets', 'Exercise').length, 4);
  const lift = col('Lifts', 'Exercise').indexOf('Incline press');
  assert.equal(col('Lifts', 'Latest best')[lift], '65 x 6');
  assert.equal(col('Lifts', 'First est')[lift], 76);
  assert.equal(col('Lifts', 'First est')[1 - lift], undefined); // added weight on pull-ups is not the whole load
});
test('a weekly review lands on its week', () => {
  assert.throws(() => saveWeek({ week: '2027-01-05', verdict: 'push', summary: 'x', next: 'y' }, dir), /Monday/);
  saveWeek({ week: '2027-01-04', verdict: 'push', summary: 'Good week', changes: 'Incline 65', next: 'Same again' }, dir);
  assert.deepEqual(['Trained', 'Missed', 'No entry', 'Sets', 'Worst pain', 'Review'].map((t) => col('Weeks', t)[0]), [2, 1, 3, 4, 'back 2/10', 'Good week']);
  assert.match(show('2027-01-04', '2027-01-10', dir), /Incline press: 60x8 \(1 left\), 60x8[\s\S]*Weekly review, 2027-01-04/);
});
test('a day removed from the site stays in the archive', () => {
  const next = { ...sample(), sessions: {}, log: [] };
  save({ ...next, sha: shaOf(next) }, dir);
  assert.equal(daysOf(loadLog(dir))[0].status, 'Yes');
});
test('missed runs are caught up', () => {
  assert.equal(readFrom('2027-01-11', dir), '2027-01-03');
  assert.equal(readFrom('2027-02-01', dir), '2027-01-03');
});
if (process.env.KEEP_XLSX) test('sample workbook', () => writeFileSync(process.env.KEEP_XLSX, readFileSync(join(dir, 'Training Log.xlsx'))));
