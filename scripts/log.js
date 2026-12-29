// Keeps a copy of the training log on this PC: one small file per day, one per weekly review, and an
// Excel workbook rebuilt from them. The files stay outside the repo.
//   log.js from               first date to read from the site, and today's date
//   log.js save <file.json>   store what was read: { from, to, settings, sessions, log, sha }
//   log.js show <from> <to>   print those days
//   log.js week <file.json>   store a weekly review: { week, verdict, summary, changes, next }
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { addDays, dayPlan, doneSets, e1rm, findExercise, iso, monday, planWeek } from '../public/logic.js';
import { workbook } from './xlsx.js';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const desktop = join(process.env.OneDrive || homedir(), 'Desktop');
export const dirOf = () => process.env.TRAINING_LOG_DIR || join(desktop, 'Training Log');

// The same data always gives the same text, whatever order its keys came in.
export const canon = (v) => (Array.isArray(v) ? `[${v.map(canon).join(',')}]`
  : v && typeof v === 'object' ? `{${Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(',')}}`
    : JSON.stringify(v ?? null));
export const shaOf = ({ sha, ...data }) => createHash('sha256').update(canon(data)).digest('hex');

const read = (f, or) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : or);
function write(f, data) {
  writeFileSync(`${f}.tmp`, data);
  renameSync(`${f}.tmp`, f);
}
const folder = (dir, name) => {
  const out = {};
  const at = join(dir, name);
  if (existsSync(at)) for (const f of readdirSync(at).sort()) if (/^\d{4}-\d{2}-\d{2}\.json$/.test(f)) out[f.slice(0, 10)] = read(join(at, f));
  return out;
};
export const loadLog = (dir = dirOf()) => ({ info: read(join(dir, 'info.json'), { settings: {} }), days: folder(dir, 'days'), weeks: folder(dir, 'weeks') });

const num = (v) => (v === '' || v === undefined || v === null || !Number.isFinite(Number(v)) ? undefined : Number(v));
const join2 = (...a) => a.filter(Boolean).join('. ');
const why = (o) => join2(o?.why, o?.reason, o?.instead && `Did instead: ${o.instead}`);
const mean = (a) => (a.length ? Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10 : undefined);
const setsOf = (s) => Object.entries(s?.ex || {}).flatMap(([id, e]) => doneSets(e).map((x, i) => {
  const ex = findExercise(id);
  return { id, ex, name: e.swap || ex?.name || e.name || id, muscle: ex?.muscle || 'Other', i, w: num(x.w), r: num(x.r), rir: num(x.rir), note: i ? '' : e.note };
}));
const routine = (r) => (!r ? '' : r.did === 'yes' ? 'Yes' : r.did === 'no' ? join2('No', why(r)) : `${Object.values(r.items || {}).filter(Boolean).length || 0} steps`);

export function statusOf(s, plan) {
  const sections = [...Object.values(s?.extras || {}), ...Object.values(s?.parts || {})];
  if (s?.finishedAt || s?.trained === 'yes' || setsOf(s).length || sections.some((x) => x.done)) return 'Yes';
  if (s?.trained === 'no') return 'No';
  if (!plan.blocks && !plan.extras) return 'Rest day';
  return 'No entry';
}

// One plain object per calendar day, from the first training day to the last day read. Gaps show as "No entry".
export function daysOf({ info, days }) {
  const dates = Object.keys(days);
  const start = [info.settings.startDate, dates[0]].filter(Boolean).sort()[0];
  const out = [];
  for (let d = start; d && info.to && d <= info.to; d = addDays(d, 1)) {
    const s = days[d]?.session || {};
    const plan = dayPlan(info, d);
    const c = s.checkin || {};
    const x = s.extras || {};
    const sets = setsOf(s);
    out.push({
      date: d, s, sets, plan: plan.name, week: planWeek(info.settings.startDate, d), status: statusOf(days[d]?.session, plan), why: s.trained === 'no' ? why(s) : '',
      sleep: num(c.sleep), weight: num(c.weight), energy: num(c.energy), sore: num(c.sore), pain: c.pain || {}, effort: num(s.effort), feel: s.feel,
      parts: [...Object.entries(s.parts || {}), ...Object.entries(x)].filter(([, p]) => p.did === 'no').map(([k, p]) => `${k}: ${why(p) || 'not done'}`).join('; '),
      x, r: s.routines || {}, coach: days[d]?.coach,
    });
  }
  return out;
}

const PAIN = ['fingers', 'elbows', 'shoulders', 'knees', 'back'];

export function sheets(log) {
  const days = daysOf(log);
  const unit = log.info.settings.unit || 'lb';
  const weeks = {};
  for (const d of days) (weeks[monday(d.date)] ??= []).push(d);
  const lifts = {};
  for (const d of days) for (const s of d.sets) ((lifts[s.name] ??= { ...s, by: {} }).by[d.date] ??= []).push(s);
  const count = (list, st) => list.filter((d) => d.status === st).length;
  const top = (sets, assist) => sets.reduce((a, b) => ((assist ? (b.w || 0) < (a.w || 0) : (b.w || 0) > (a.w || 0)) || ((b.w || 0) === (a.w || 0) && (b.r || 0) > (a.r || 0)) ? b : a));
  const label = (s) => `${s.w || 0} x ${s.r ?? '?'}`;

  return [
    { name: 'Weeks', cols: [['Week of', 16, 'date'], ['Plan week', 8], ['Trained', 8], ['Missed', 8], ['No entry', 8], ['Sets', 7], ['Avg sleep (h)', 8], ['Avg energy (1-5)', 9], [`Avg bodyweight (${unit})`, 12], ['Worst pain', 16], ['Walk (min)', 8], ['Mornings done', 9], ['Bedtimes done', 9], ['Verdict', 9], ['Review', 60, 'wrap'], ['What changed', 45, 'wrap'], ['Next week', 45, 'wrap']],
      rows: Object.entries(weeks).reverse().map(([w, list]) => {
        const v = log.weeks[w] || {};
        const worst = PAIN.map((k) => [k, Math.max(...list.map((d) => num(d.pain[k]) || 0))]).sort((a, b) => b[1] - a[1])[0];
        const vals = (k) => list.map((d) => d[k]).filter((n) => n !== undefined);
        const did = (k) => list.filter((d) => d.r[k]?.did === 'yes').length;
        return [w, list[0].week.n, count(list, 'Yes'), count(list, 'No'), count(list, 'No entry'), list.reduce((n, d) => n + d.sets.length, 0), mean(vals('sleep')), mean(vals('energy')), mean(vals('weight')),
          worst[1] ? `${worst[0]} ${worst[1]}/10` : '', list.reduce((n, d) => n + (num(d.r.morning?.minutes) || 0), 0), did('morning'), did('bed'), v.verdict, v.summary, v.changes, v.next];
      }) },
    { name: 'Days', cols: [['Date', 16, 'date'], ['Plan week', 8], ['Planned', 30], ['Trained', 10], ['Why not', 30, 'wrap'], ['Sets', 7], ['Effort (1-10)', 8], ['Sleep (h)', 8], [`Bodyweight (${unit})`, 11], ['Energy (1-5)', 8], ['Soreness (1-5)', 9], ['Finger pain', 8], ['Elbow pain', 8], ['Shoulder pain', 9], ['Knee pain', 8], ['Lower back pain', 9], ['Morning', 14, 'wrap'], ['Walk (min)', 8], ['Warm-up', 14, 'wrap'], ['Jiu-jitsu warm-up', 14, 'wrap'], ['After stretch', 14, 'wrap'], ['Before bed', 14, 'wrap'], ['Bike (min)', 8], ['Bike heart rate', 8], ['Gi (min)', 8], ['Gi rounds', 8], ['Open mat rounds', 9], ['Pace dropped in round', 10], ['Climb (min)', 8], ['Hardest grade (V)', 9], ['Sections skipped', 35, 'wrap'], ['How it felt', 45, 'wrap'], ['Coach', 9], ['Coach says', 45, 'wrap']],
      rows: days.map((d) => [d.date, d.week.n, d.plan, d.status, d.why, d.sets.length || undefined, d.effort, d.sleep, d.weight, d.energy, d.sore, ...PAIN.map((k) => num(d.pain[k])),
        routine(d.r.morning), num(d.r.morning?.minutes), routine(d.r.before), routine(d.r.gi), routine(d.r.after), routine(d.r.bed), num(d.x.bike?.minutes), num(d.x.bike?.heart), num(d.x.gi?.minutes), num(d.x.gi?.rounds), num(d.x['open-mat']?.rounds), num(d.x['open-mat']?.faded),
        num(d.x.climb?.minutes), num(d.x.climb?.grade), d.parts, d.feel, d.coach?.verdict, d.coach && join2(d.coach.headline, d.coach.next)]).reverse() },
    { name: 'Sets', cols: [['Date', 16, 'date'], ['Exercise', 30], ['Muscle', 13], ['Set', 6], [`Weight or help (${unit})`, 12], ['Reps or seconds', 10], ['Reps left', 8], ['Note', 45, 'wrap']],
      rows: [...days].reverse().flatMap((d) => d.sets.map((s) => [d.date, s.name, s.muscle, s.i + 1, s.w, s.r, s.rir, s.note])) },
    { name: 'Lifts', cols: [['Exercise', 30], ['Muscle', 13], ['Days done', 8], ['First day', 16, 'date'], ['First best set', 14], ['Latest day', 16, 'date'], ['Latest best set', 14], ['Best set ever', 14], [`First est. 1-rep max (${unit})`, 14], [`Latest est. 1-rep max (${unit})`, 14], ['Change (%)', 9]],
      rows: Object.values(lifts).sort((a, b) => a.muscle.localeCompare(b.muscle) || a.name.localeCompare(b.name)).map((l) => {
        const on = Object.keys(l.by);
        const best = on.map((d) => top(l.by[d], l.ex?.assist));
        // An estimate only makes sense when the number on the bar is the whole load.
        const plain = !l.ex?.bw && !l.ex?.assist && l.ex?.kind !== 'hang';
        const max = (d) => Math.max(...l.by[d].map((s) => (s.w && s.r ? e1rm(s.w, s.r) : 0)));
        const [a, b] = plain ? [max(on[0]), max(on.at(-1))] : [];
        return [l.name, l.muscle, on.length, on[0], label(best[0]), on.at(-1), label(best.at(-1)), label(top(best, l.ex?.assist)), a ? Math.round(a) : undefined, b ? Math.round(b) : undefined, a && b && on.length > 1 ? Math.round((b / a - 1) * 1000) / 10 : undefined];
      }) },
  ];
}

function rebuild(dir) {
  const file = join(dir, 'Training Log.xlsx');
  try {
    write(file, workbook(sheets(loadLog(dir))));
    return `Workbook updated: ${file}`;
  } catch (e) {
    if (!['EBUSY', 'EPERM', 'EACCES'].includes(e.code)) throw e;
    return 'WORKBOOK NOT UPDATED: it is open in Excel. The day files are saved, and the next save will catch it up.';
  }
}

export function save(data, dir = dirOf()) {
  if (!DATE.test(data.from) || !DATE.test(data.to) || data.from > data.to || !data.sessions || !Array.isArray(data.log)) throw new Error('Needs from, to, settings, sessions and log.');
  if (shaOf(data) !== data.sha) throw new Error('The copy does not match the site (sha differs). Nothing was saved. Read it again.');
  mkdirSync(join(dir, 'days'), { recursive: true });
  mkdirSync(join(dir, 'weeks'), { recursive: true });
  const saved = [];
  for (let d = data.from; d <= data.to; d = addDays(d, 1)) {
    const f = join(dir, 'days', `${d}.json`);
    const old = read(f, {});
    // A day that vanished from the site stays in the archive.
    const day = { session: data.sessions[d] || old.session, coach: data.log.find((x) => x.date === d) || old.coach };
    if (!day.session && !day.coach) continue;
    if (canon(day) === canon(old)) continue;
    write(f, JSON.stringify(day));
    saved.push(d);
  }
  const info = read(join(dir, 'info.json'), {});
  write(join(dir, 'info.json'), JSON.stringify({ settings: data.settings || {}, to: [info.to, data.to].filter(Boolean).sort().at(-1) }));
  return `${saved.length ? `Saved ${saved.join(', ')}` : 'No new changes'}\n${rebuild(dir)}`;
}

export function saveWeek(v, dir = dirOf()) {
  if (!DATE.test(v.week) || monday(v.week) !== v.week) throw new Error('week must be the Monday, as YYYY-MM-DD.');
  if (!v.verdict || !v.summary || !v.next) throw new Error('Needs verdict, summary and next.');
  mkdirSync(join(dir, 'weeks'), { recursive: true });
  write(join(dir, 'weeks', `${v.week}.json`), JSON.stringify(v));
  return `Saved the week of ${v.week}\n${rebuild(dir)}`;
}

export function show(from, to, dir = dirOf()) {
  const log = loadLog(dir);
  const out = daysOf(log).filter((d) => d.date >= from && d.date <= to).map((d) => {
    const ex = {};
    for (const s of d.sets) (ex[s.name] ??= []).push(`${s.w ?? '-'}x${s.r ?? '?'}${s.rir === undefined ? '' : ` (${s.rir} left)`}`);
    const { ex: _, checkin, startedAt, finishedAt, ...rest } = d.s;
    return [`## ${d.date} ${d.plan} (week ${d.week.n}${d.week.light ? ', light' : ''}): ${d.status}`,
      ...(checkin ? [`Check in: ${JSON.stringify(checkin)}`] : []), ...Object.entries(ex).map(([k, v]) => `${k}: ${v.join(', ')}`),
      ...d.sets.filter((s) => s.note).map((s) => `Note on ${s.name}: ${s.note}`), ...(Object.keys(rest).length ? [`Rest of the day: ${JSON.stringify(rest)}`] : []),
      ...(d.coach ? [`Coach (${d.coach.by}): ${d.coach.verdict}. ${d.coach.headline}. ${d.coach.next}`] : [])].join('\n');
  });
  const weeks = Object.entries(log.weeks).filter(([w]) => w >= addDays(monday(from), -28) && w <= to).map(([w, v]) => `## Weekly review, ${w}: ${v.verdict}\n${v.summary}\nChanged: ${v.changes || 'nothing'}\nNext: ${v.next}`);
  return [...out, ...weeks].join('\n\n') || 'Nothing saved for those days.';
}

// Read back a week each time, so late edits are caught, and further when runs were missed.
export function readFrom(today, dir = dirOf()) {
  const { info } = loadLog(dir);
  return info.to ? [addDays(info.to, -7), addDays(today, -7)].sort()[0] : '2026-12-28';
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [cmd, a, b] = process.argv.slice(2);
  const today = iso(new Date());
  const run = {
    from: () => `from ${readFrom(today)}\ntoday ${today}\nmonday ${monday(today)}`,
    save: () => save(read(a)), week: () => saveWeek(read(a)), show: () => show(a, b || a),
  }[cmd];
  try {
    if (!run) throw new Error('Use: from, save <file>, show <from> <to>, week <file>');
    console.log(run());
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
