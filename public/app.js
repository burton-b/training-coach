import { GUIDE, ROUTINES, VIDEOS } from './plan.js';
import {
  ACTIVE, AREAS, WEEK, addDays, allExercises, blockedBy, dayPlan, doneSets, e1rm, findExercise, history, iso, liftName,
  minutes, monday, painBlock, parse, paused, planWeek, plannedSets, seconds, target, timeOf, weeklySets,
} from './logic.js';

const $ = (s) => document.querySelector(s);
const view = $('#view');
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(`tc-${k}`)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(`tc-${k}`, JSON.stringify(v)); } catch { /* storage full or blocked */ } },
};
const EMPTY = { settings: {}, sessions: {}, coach: { targets: {}, log: [], chat: [] } };

let S = store.get('state', null) || structuredClone(EMPTY);
let dirty = new Set(store.get('dirty', []));
let settingsDirty = store.get('settingsDirty', false);
let today = iso(new Date());
let date = today;
let tab = 'today';
let busy = '';
let sync = 'Saved';
let chartId = '';
const unit = () => S.settings.unit || 'lb';

/* ---------- Saving ---------- */
async function api(path, method = 'GET', data) {
  const res = await fetch(`/api/${path}`, {
    method, credentials: 'same-origin', keepalive: method === 'PUT' && JSON.stringify(data).length < 60000,
    ...(data && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }),
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(out.error || 'Something went wrong. Try again.'), { status: res.status, ...out });
  return out;
}

function keep() {
  store.set('state', S);
  store.set('dirty', [...dirty]);
  store.set('settingsDirty', settingsDirty);
}

let pushTimer;
let pushing = null;
function changed(d = date) {
  dirty.add(d);
  keep();
  setSync('Saved on this phone');
  clearTimeout(pushTimer);
  pushTimer = setTimeout(push, 12000);
}
function setSync(text) {
  sync = text;
  const el = $('#sync');
  if (el) el.textContent = text;
}
async function push() {
  clearTimeout(pushTimer);
  if (pushing) await pushing;
  if (!dirty.size && !settingsDirty) return true;
  const dates = [...dirty];
  const sentSettings = settingsDirty;
  const payload = { from: 'app', sessions: Object.fromEntries(dates.map((d) => [d, S.sessions[d] ?? null])), ...(sentSettings && { settings: S.settings }) };
  const sent = JSON.stringify(payload.sessions);
  pushing = api('state', 'PUT', payload).then(() => {
    // Keep a date marked if it changed while the request was out.
    for (const d of dates) if (JSON.stringify(S.sessions[d] ?? null) === JSON.stringify(JSON.parse(sent)[d])) dirty.delete(d);
    if (sentSettings) settingsDirty = false;
    keep();
    setSync(dirty.size ? 'Saved on this phone' : 'Saved');
    return true;
  }).catch((e) => {
    if (e.status === 401) gate(e.needsSetup);
    else setSync('Offline. Saved on this phone');
    return false;
  });
  const ok = await pushing;
  pushing = null;
  return ok;
}

async function pull() {
  try {
    const remote = await api('state');
    const mine = Object.fromEntries([...dirty].map((d) => [d, S.sessions[d]]));
    const settings = settingsDirty ? S.settings : remote.settings;
    S = { ...structuredClone(EMPTY), ...remote, settings };
    for (const [d, s] of Object.entries(mine)) s ? (S.sessions[d] = s) : delete S.sessions[d];
    if (!S.settings.startDate) {
      S.settings.startDate = monday(today);
      settingsDirty = true;
    }
    keep();
    refresh();
    push();
  } catch (e) {
    if (e.status === 401) gate(e.needsSetup);
    else { setSync('Offline. Saved on this phone'); render(); }
  }
}

function toast(text) {
  const el = $('#toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove('show'), 2600);
}

/* ---------- Session helpers ---------- */
const session = () => S.sessions[date] || {};
const edit = () => (S.sessions[date] ??= {});
const planDay = (d = date) => dayPlan(S, d, S.sessions[d]?.day);
const anySets = (s) => Object.values(s?.ex || {}).some((e) => doneSets(e).length) || [...Object.values(s?.extras || {}), ...Object.values(s?.parts || {})].some((e) => e.done);
// Yes or no for a day: what he answered, or what the log already shows.
const trained = (s) => (s?.finishedAt || anySets(s) ? 'yes' : s?.trained);
const didIt = (s) => !!s?.finishedAt || s?.trained === 'yes';
const entryOf = (id) => session().ex?.[id];
function editEntry(id) {
  const s = edit();
  s.ex ??= {};
  s.startedAt ??= date === today ? Date.now() : undefined;
  return (s.ex[id] ??= { sets: [] });
}
const customs = () => Object.entries(session().ex || {}).filter(([id]) => id.startsWith('x-')).map(([id, e]) => ({
  id, name: e.name, sets: e.plan || 3, lo: 8, hi: 12, rest: 120, secs: 40, muscle: 'Other', cue: '', custom: true,
}));

// Everything a card needs: the goal for today, how many rows to show, and why it might be off.
function plan(ex) {
  const entry = entryOf(ex.id);
  const name = liftName(ex, entry);
  const t = target(S, ex, date, name);
  const sore = blockedBy(ex, painBlock(session()));
  const off = !entry?.force && !doneSets(entry).length && (sore ? `Your ${AREAS[sore]} ${sore === 'back' ? 'hurts' : 'hurt'} today, so leave this out.` : t.sets === 0 ? t.note : '');
  const sets = entry?.force && !t.sets ? ex.sets : t.sets;
  const count = entry?.skip || off ? 0 : partOf(blockOf(ex.id)).did === 'no' ? doneSets(entry).length : Math.max(sets, entry?.sets?.length || 0);
  return { entry, name, t, off, sets, count, done: doneSets(entry).length };
}

const blocks = () => {
  const extra = customs();
  return [...(planDay().blocks || []), ...(extra.length ? [{ name: 'Added today', items: extra }] : [])];
};
const items = () => blocks().flatMap((b) => b.items);
const totalTime = () => items().reduce((n, ex) => n + seconds(ex, plan(ex).count), 0);
const leftTime = () => items().reduce((n, ex) => { const p = plan(ex); return n + seconds(ex, Math.max(0, p.count - p.done)); }, 0);

const nice = (d, opts = { weekday: 'long', month: 'long', day: 'numeric' }) => parse(d).toLocaleDateString(undefined, opts);
const reps = (ex) => (ex.unit === 'sec' ? ' s' : '');
const range = (t) => (t.lo === t.hi ? t.lo : `${t.lo}\u2013${t.hi}`);

function clock(hhmm, less = 0) {
  const [h, m] = hhmm.split(':').map(Number);
  const at = new Date();
  at.setHours(h, m - less, 0, 0);
  return at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}
const startBy = (day, mins) => (day.doneBy && mins ? clock(day.doneBy, mins) : '');

/* ---------- Open and closed panels ---------- */
let open = new Set();
let openFor = '';
// His answer to "Did you do this?" for one section: { did, done, why, reason }.
const partOf = (b) => session().parts?.[b?.name] || {};
const left = (ex) => { const p = plan(ex); return p.count - p.done; };
// The next exercise with sets to do, looking forward from `after` and then back to the top.
// Sections he already said yes to are passed over, unless he is logging sets in one.
function nextUp(after) {
  const list = items();
  const i = list.findIndex((e) => e.id === after) + 1;
  return [...list.slice(i), ...list.slice(0, i)].find((e) => {
    const b = blockOf(e.id);
    return left(e) > 0 && (partOf(b).did !== 'yes' || (after && blockOf(after)?.name === b.name));
  });
}
const blockOf = (id) => blocks().find((b) => b.items.some((e) => e.id === id));
function show(id) {
  open.add(`b:${blockOf(id).name}`);
  open.add(`e:${id}`);
}
// A day starts folded so the whole session fits on one screen. Mid-session, it opens where you left off.
function resetOpen() {
  if (openFor === date) return;
  openFor = date;
  open = new Set(planDay().blocks?.length ? [] : ['extras']);
  const next = session().startedAt && !session().finishedAt && nextUp();
  if (next) show(next.id);
}
const panel = (key) => `data-key="${esc(key)}" ${open.has(key) ? 'open' : ''}`;
const ring = (done, total) => `<span class="ring ${total && done >= total ? 'full' : ''}" style="--p:${total ? Math.min(100, (done / total) * 100) : 0}" aria-hidden="true">${total && done >= total ? '&#10003;' : ''}</span>`;
const NO = '<span class="ring no" aria-hidden="true">&ndash;</span>';
function reveal(id) {
  view.querySelector(`#ex-${CSS.escape(id)}`)?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

/* ---------- Views ---------- */
function weekBar() {
  const first = monday(date);
  return `<div class="bar">${WEEK.map((k, i) => {
    const d = addDays(first, i);
    const s = S.sessions[d];
    const p = planDay(d);
    return `<button class="plate ${didIt(s) ? 'done' : ''} ${d === date ? 'on' : ''}" data-color="${p.color}" style="--h:${p.plate}px" data-act="date" data-v="${d}" aria-label="${nice(d)}: ${esc(p.name)}${didIt(s) ? ', done' : trained(s) === 'no' ? ', missed' : ''}" ${d === date ? 'aria-current="date"' : ''}><i>${didIt(s) ? '&#10003;' : trained(s) === 'no' ? '&ndash;' : k[0].toUpperCase()}</i></button>`;
  }).join('')}</div>`;
}

function scale(name, value, from, to, lo, hi) {
  return `<div class="scale" role="group">${Array.from({ length: to - from + 1 }, (_, i) => i + from).map((n) =>
    `<button data-act="scale" data-k="${name}" data-v="${n}" aria-pressed="${value === n}">${n}</button>`).join('')}</div>
    <div class="row between small dim"><span>${lo}</span><span>${hi}</span></div>`;
}

function checkin() {
  const c = session().checkin || {};
  const pain = c.pain || {};
  const sore = Object.entries(pain).filter(([, v]) => v > 0).map(([k, v]) => `${k} ${v}/10`);
  const summary = [c.sleep && `${c.sleep} h sleep`, c.energy && `energy ${c.energy}/5`, ...sore].filter(Boolean).join(', ');
  return `<details class="sec" ${panel('checkin')}><summary>${ring(summary ? 1 : 0, 1)}<span class="name"><h3>Check in</h3><span class="meta">${summary || 'Sleep, energy, soreness, pain'}</span></span></summary><div class="body">
    <div class="two field"><label>Sleep (hours)<input type="number" inputmode="decimal" step="0.5" min="0" max="16" data-in="checkin.sleep" value="${esc(c.sleep)}"></label>
    <label>Bodyweight (${unit()})<input type="number" inputmode="decimal" step="0.1" data-in="checkin.weight" value="${esc(c.weight)}"></label></div>
    <div class="field">Energy${scale('checkin.energy', c.energy, 1, 5, 'Flat', 'Great')}</div>
    <div class="field">Muscle soreness${scale('checkin.sore', c.sore, 1, 5, 'None', 'Very sore')}</div>
    <div class="two">${[['fingers', 'Finger'], ['elbows', 'Elbow'], ['shoulders', 'Shoulder'], ['knees', 'Knee'], ['back', 'Lower back']].map(([k, label]) => `<div class="field"><label><span class="row between"><span>${label} pain</span><output class="num">${pain[k] || 0}</output></span>
      <input type="range" min="0" max="10" data-pain="${k}" value="${pain[k] || 0}"></label></div>`).join('')}</div>
  </div></details>`;
}

function readiness() {
  const c = session().checkin || {};
  const hurt = Object.entries(painBlock(session())).filter(([, v]) => v).map(([k]) => AREAS[k]);
  const back = painBlock(session()).back ? ' Leave out any stretch that makes your back or leg feel worse, and the upside-down hang. Get new numbness, tingling or weakness in a leg checked. Go to emergency care for numbness around your groin or trouble with your bladder or bowels.' : '';
  if (hurt.length) {
    return `<section class="card alert"><h3>Ease off your ${hurt.join(' and ')}</h3><p>Lifts that load ${hurt.length > 1 ? 'them' : 'that area'} are marked to leave out. Get a sudden pop, swelling or lost strength checked by a clinician.${back}</p></section>`;
  }
  if ((c.sleep && c.sleep < 6) || (c.energy && c.energy <= 2)) {
    return `<section class="card"><h3>Hold the weights today</h3><p>Low sleep or energy. Match last time and leave one extra rep in the tank.</p></section>`;
  }
  return '';
}

const REASONS = ['Travelling', 'No gym', 'Busy', 'Tired', 'Sick', 'Sore or hurt', 'Other'];
const whyText = (o) => [o.why, o.reason, o.instead && `Did instead: ${o.instead}`].filter(Boolean).join('. ');
// `at` is where the answer lives in the session: '' for the whole day, 'parts.Lifting', 'extras.gi'.
function reasonBox(at, o) {
  return `<div class="field">What got in the way?<div class="chips" role="group">${REASONS.map((r) => `<button data-act="why" data-p="${esc(at)}" data-v="${r}" aria-pressed="${o.why === r}">${r}</button>`).join('')}</div></div>
    ${o.why === 'Sore or hurt' ? '<p class="small">Rate the pain in Check in too, so the next session goes easy on it.</p>' : ''}
    <div class="field"><label>Reason<textarea data-in="${esc(at ? `${at}.reason` : 'reason')}" rows="2" placeholder="What happened, and when you can do it next">${esc(o.reason)}</textarea></label></div>
    <div class="field"><label>Did you do anything else instead?<textarea data-in="${esc(at ? `${at}.instead` : 'instead')}" rows="2" placeholder="Walk, home workout, sport. Say how long and how hard">${esc(o.instead)}</textarea></label></div>
    <div class="field"><button class="btn main" data-act="missed" data-p="${esc(at)}">Save</button></div>`;
}
function askTrained(day) {
  const s = session();
  if (date > today || (!day.blocks?.length && !day.extras?.length && !s.trained)) return '';
  const when = date === today ? 'today' : `on ${nice(date, { weekday: 'long' })}`;
  const logged = s.finishedAt || anySets(s);
  if (logged || s.trained === 'yes') return `<section class="card ask"><div class="row between"><p>You trained ${when}.${s.finishedAt ? '' : ' Log your sets, then press Finish.'}</p>${logged ? '' : '<button class="link" data-act="retrain">Change</button>'}</div></section>`;
  if (s.trained === 'no' && s.missedAt) return `<section class="card ask"><div class="row between"><h3>No training ${when}</h3><button class="link" data-act="retrain">Change</button></div><p>${esc(whyText(s) || 'No reason given.')}</p></section>`;
  return `<section class="card ask"><h3>Did you train ${when}?</h3>
    <div class="yesno"><button data-act="trained" data-v="yes" aria-pressed="false">Yes</button><button data-act="trained" data-v="no" aria-pressed="${s.trained === 'no'}">No</button></div>
    ${s.trained === 'no' ? reasonBox('', s) : ''}</section>`;
}
// The same question for one section, or for one class or ride.
function askDid(at, o, label = 'Did you do this?') {
  if (date > today) return '';
  return `<div class="did" role="group" aria-label="${esc(label)}"><span>${label}</span><span class="yesno">${['yes', 'no'].map((v) => `<button data-act="did" data-p="${esc(at)}" data-v="${v}" aria-pressed="${o.did === v}">${v === 'yes' ? 'Yes' : 'No'}</button>`).join('')}</span></div>${o.did === 'no' ? `<div class="ask">${reasonBox(at, o)}</div>` : ''}`;
}

// Opens the how-to video. A swapped or added exercise has no picked video, so it opens a search instead.
function video(id, name) {
  const v = id && VIDEOS[id];
  const url = v ? `https://www.youtube.com/watch?v=${v}` : `https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} exercise how to`)}`;
  return `<a class="vid" href="${url}" target="_blank" rel="noopener noreferrer" aria-label="${v ? 'Watch' : 'Find'} a video of ${esc(name)}">${v ? 'Video' : 'Find video'}</a>`;
}

function setRows(ex, p) {
  const sets = p.entry?.sets || [];
  let carry = p.t.weight;
  const rows = Array.from({ length: p.count }, (_, i) => {
    const s = sets[i] || {};
    const ph = carry ?? (ex.bw ? 0 : '');
    if (s.w !== undefined && s.w !== '') carry = s.w;
    return `<div class="set"><span class="num dim">${i + 1}</span>
      <input type="number" inputmode="decimal" step="any" aria-label="Set ${i + 1} ${ex.assist ? 'help' : 'weight'}" data-set="${ex.id}|${i}|w" value="${esc(s.w)}" placeholder="${esc(ph)}">
      <input type="number" inputmode="numeric" aria-label="Set ${i + 1} ${ex.unit === 'sec' ? 'seconds' : 'reps'}" data-set="${ex.id}|${i}|r" value="${esc(s.r)}" placeholder="${p.t.reps}">
      <select aria-label="Set ${i + 1} reps left" data-set="${ex.id}|${i}|rir">${['', 0, 1, 2, 3, 4].map((v) => `<option value="${v}" ${String(s.rir ?? '') === String(v) ? 'selected' : ''}>${v === '' ? '\u2013' : v}</option>`).join('')}</select>
      <button class="tick" data-act="tick" data-id="${ex.id}" data-i="${i}" aria-pressed="${!!s.done}" aria-label="Set ${i + 1} done">&#10003;</button></div>`;
  }).join('');
  const kind = ex.assist ? `Help (${unit()})` : ex.bw ? `Added ${unit()}` : unit();
  return `<div class="sets"><div class="set head"><span></span><span>${kind}</span><span>${ex.unit === 'sec' ? 'Seconds' : ex.uni ? 'Reps/side' : 'Reps'}</span><span>Reps left</span><span>Done</span></div>${rows}</div>`;
}

function exercise(ex) {
  const p = plan(ex);
  const { entry, t, off } = p;
  const id = ex.id;
  const sets = (list) => list.map((s) => `${s.w || 0}\u00d7${s.r}`).join(', ');
  const last = t.last && `Last time, ${nice(t.last.date, { month: 'short', day: 'numeric' })}: ${sets(t.last.sets)}`;
  const full = p.count > 0 && p.done >= p.count;
  const goal = `${p.sets} \u00d7 ${range(t)}${reps(ex)}${t.weight ? ` at ${t.weight} ${unit()}${ex.assist ? ' help' : ''}` : ''}`;
  const meta = entry?.skip ? 'Skipped' : off ? (t.sets === 0 ? 'Not today' : 'Leave out today') : full ? `Done: ${sets(doneSets(entry))}` : p.done ? `${p.done} of ${p.count} sets done` : goal;
  const note = off || t.note;
  return `<details class="ex ${off || entry?.skip ? 'off' : ''}" id="ex-${id}" ${panel(`e:${id}`)}>
    <summary>${ring(p.done, p.count)}<span class="name"><h3>${esc(p.name)}</h3><span class="meta">${esc(meta)}</span></span></summary>
    <div class="body">
    ${p.done && !full ? `<p class="why">Goal: ${esc(goal)}</p>` : ''}
    ${note && !entry?.skip ? `<p class="why">${t.from === 'coach' && !off ? '<b>Coach:</b> ' : ''}${esc(note)}</p>` : ''}
    ${last ? `<p class="why">${esc(last)}</p>` : ''}
    ${p.count ? setRows(ex, p) : ''}
    <div class="chips">${off ? `<button data-act="force" data-id="${id}">Do it anyway</button>` : `
      ${ex.cue && !entry?.swap ? `<button data-act="how" data-id="${id}" aria-expanded="${open.has(`h:${id}`)}">How to</button>` : ''}
      ${video(!entry?.swap && !ex.custom && id, p.name)}
      ${p.count ? `<button data-act="add-set" data-id="${id}">Add set</button>` : ''}
      ${ex.alts?.length && !p.done ? `<button data-act="swap" data-id="${id}">Swap</button>` : ''}
      ${p.done ? '' : `<button data-act="skip" data-id="${id}">${entry?.skip ? 'Undo skip' : ex.custom ? 'Remove' : 'Skip'}</button>`}
      <button data-act="note" data-id="${id}">Note</button>`}</div>
    ${ex.cue && !entry?.swap && open.has(`h:${id}`) ? `<div class="cue"><p>${esc(ex.cue)}</p><p class="dim small">Works: ${esc(ex.part || ex.muscle)}. Rest ${ex.rest >= 60 ? `${+(ex.rest / 60).toFixed(1)} min` : `${ex.rest} s`}. ${esc(ex.effort || '')}</p></div>` : ''}
    ${entry?.note !== undefined ? `<input class="note" data-note="${id}" aria-label="Note for ${esc(p.name)}" placeholder="Felt off, new machine, left side weaker" value="${esc(entry.note)}">` : ''}
  </div></details>`;
}

function section(b) {
  const ps = b.items.map((ex) => [ex, plan(ex)]);
  const total = ps.reduce((n, [, p]) => n + p.count, 0);
  const done = ps.reduce((n, [, p]) => n + p.done, 0);
  const secs = ps.reduce((n, [ex, p]) => n + seconds(ex, Math.max(0, p.count - p.done)), 0);
  const count = b.items.length > 1 ? `${b.items.length} exercises, ` : '';
  const part = partOf(b);
  const no = part.did === 'no';
  const yes = part.did === 'yes';
  const meta = no ? `Not done${whyText(part) ? `: ${esc(whyText(part))}` : ''}` : yes && done < total ? `Did it, ${done}/${total} sets logged` : !total ? 'Nothing to do here today' : done >= total ? `Done, ${done} sets` : `${count}${done ? `${done}/${total}` : total} sets, ${minutes(secs)} min${done ? ' left' : ''}`;
  return `<details class="sec" ${panel(`b:${b.name}`)}><summary>${no ? NO : yes ? ring(1, 1) : ring(done, total)}<span class="name"><h2>${esc(b.name)}</h2><span class="meta">${meta}</span></span></summary>
    <div class="body">${askDid(`parts.${b.name}`, part)}${b.note && !no ? `<p class="why">${esc(b.note)}</p>` : ''}</div>${no ? '' : b.items.map(exercise).join('')}</details>`;
}

// Morning, warm-up, after-training and bedtime routines: a tick for each step, kept apart from the training log.
function steps(key, day = planDay()) {
  const { n } = planWeek(S.settings.startDate, date);
  const list = ROUTINES[key].items || ROUTINES[key][day[key]] || [];
  return list.filter((x) => n >= (x.startWeek || 1) && !(x.club && paused(S, date)));
}
function routine(key, day) {
  const list = steps(key, day);
  if (!list.length) return '';
  const r = session().routines?.[key] || {};
  const at = `routines.${key}`;
  const done = list.filter((x) => r.items?.[x.id]).length;
  const no = r.did === 'no';
  const mins = list.reduce((n, x) => n + x.mins, 0);
  const meta = no ? `Not done${whyText(r) ? `: ${esc(whyText(r))}` : ''}` : done >= list.length ? 'Done' : `${done ? `${done}/${list.length} done` : `${list.length} steps`}, about ${mins} min`;
  return `<details class="sec" ${panel(`r:${key}`)}><summary>${no ? NO : ring(done, list.length)}<span class="name"><h2>${ROUTINES[key].name}</h2><span class="meta">${meta}</span></span></summary>
    <div class="body">${askDid(at, r)}${no ? '' : `<p class="why">${esc(ROUTINES[key].notes?.[day[key]] || ROUTINES[key].note)}</p>`}</div>
    ${no ? '' : list.map((x) => {
      const on = !!r.items?.[x.id];
      const [k, label, usual] = x.field || [];
      return `<div class="step"><div class="row between"><details ${panel(`s:${key}.${x.id}`)}><summary><span class="name"><h3>${esc(x.name)}</h3><span class="meta">${esc(x.dose)}</span></span></summary><p>${esc(x.cue)}</p><p>${video(x.id, x.name)}</p>${x.warn ? `<p class="warn">${esc(x.warn)}</p>` : ''}</details>
        <button class="tick" data-act="step" data-k="${key}" data-id="${x.id}" aria-pressed="${on}" aria-label="${esc(x.name)} done">&#10003;</button></div>
        ${on && k ? `<label class="field">${label}<input type="number" inputmode="decimal" min="0" data-in="${at}.${k}" value="${esc(r[k] ?? usual)}"></label>` : ''}</div>`;
    }).join('')}</details>`;
}

function extra(x) {
  const e = session().extras?.[x.id] || {};
  const week = planWeek(S.settings.startDate, date);
  return `<div class="body extra"><div class="row between"><div><h3>${esc(x.name)}</h3><p class="why">${esc([x.time && x.time[0].toUpperCase() + x.time.slice(1), x.guide && x.guide(week.n)].filter(Boolean).join('. '))}</p></div></div>${askDid(`extras.${x.id}`, e, `Did you do ${x.id === 'climb' ? 'your climbing' : x.id === 'bike' ? 'the bike' : 'this class'}?`)}
    ${e.done ? `<div class="two field">${x.fields.map(([k, label]) => `<label>${label}<input type="number" inputmode="decimal" data-in="extras.${x.id}.${k}" value="${esc(e[k])}"></label>`).join('')}</div>` : ''}</div>`;
}

function extrasSection(day) {
  if (!day.extras?.length) return '';
  const all = day.extras.map((x) => session().extras?.[x.id] || {});
  const done = all.filter((e) => e.done).length;
  const no = all.every((e) => e.did === 'no');
  return `<details class="sec" ${panel('extras')}><summary>${no ? NO : ring(done, day.extras.length)}<span class="name"><h2>${day.extrasAt ? 'Before lifting' : !day.blocks?.length ? 'Do today' : day.blocks.some((b) => b.name === 'Lifting') ? 'After lifting' : 'After hangs'}</h2><span class="meta">${no ? `Not done${whyText(all[0]) ? `: ${esc(whyText(all[0]))}` : ''}` : esc(day.extras.map((x) => x.name).join(', '))}</span></span></summary>${day.extras.map(extra).join('')}</details>`;
}

function coachCard(c, heading) {
  if (!c) return '';
  return `<section class="card coach"><div class="row between"><span class="dim small">${heading}</span><span class="verdict">${{ push: 'Push', hold: 'Hold', ease: 'Ease off', rest: 'Rest' }[c.verdict]}</span></div>
    <h3>${esc(c.headline)}</h3><p>${esc(c.next)}</p>${c.watch ? `<p class="small"><b>Watch:</b> ${esc(c.watch)}</p>` : ''}</section>`;
}

// The last thing the coach said before this day, or its verdict on this session once it is finished.
function coachPanel(s) {
  const c = (S.coach.log || []).filter((x) => x.date < date || (x.date === date && (s.finishedAt || x.by === 'claude'))).at(-1);
  if (!c) return '';
  const mine = c.date === date;
  return `<details class="sec coach" ${panel('coach')}><summary><span class="name"><h3>${esc(c.headline)}</h3><span class="meta">Coach, ${mine ? 'on this session' : `after ${nice(c.date, { weekday: 'long' })}`}</span></span></summary>
    <div class="body"><p>${esc(c.next)}</p>${c.watch ? `<p><b>Watch:</b> ${esc(c.watch)}</p>` : ''}${mine ? reviewBody(c) : ''}</div></details>`;
}

function todayView() {
  resetOpen();
  const day = planDay();
  const s = session();
  const week = planWeek(S.settings.startDate, date);
  const mins = totalTime() ? minutes(totalTime()) : 0;
  const time = timeOf(S, date);
  const by = !time?.start && date === today && !s.finishedAt && startBy(day, mins && mins + steps('before', day).reduce((n, x) => n + x.mins, 0));
  const sets = items().map(plan);
  const total = sets.reduce((n, p) => n + p.count, 0);
  const done = sets.reduce((n, p) => n + p.done, 0);
  const missed = trained(s) === 'no';
  const next = !s.finishedAt && !missed && nextUp();
  return `<div data-color="${day.color}">
    <div class="row between small dim"><span>${date === today ? 'Today, ' : ''}${nice(date)}</span><span id="sync">${sync}</span></div>
    ${weekBar()}
    <h1>${esc(day.name)}</h1>
    <p class="facts">Week ${week.n}${week.light ? ', light' : ''}${mins && !missed ? `<span>${done && done < total ? `${minutes(leftTime())} min left` : `${mins} min`}</span><span>${done}/${total} sets</span>` : ''}${by && !done && !missed ? `<span>Start by ${by}</span>` : ''}${time?.start && !done && !missed ? `<span>Start at ${clock(time.start)}</span>` : ''}</p>
    ${total && !missed ? `<div class="track day"><i style="width:${(done / total) * 100}%"></i></div>` : ''}
    ${day.note ? `<p class="why">${esc(day.note)}</p>` : ''}${time?.note && !missed ? `<p class="why">${esc(time.note)}</p>` : ''}
    ${askTrained(day)}
    ${next ? `<button class="btn main go" data-act="next">${done ? 'Continue' : 'Start'}: ${esc(plan(next).name)}</button>` : ''}
    ${readiness()}
    ${coachPanel(s)}
    ${routine('morning', day)}
    ${checkin()}
    ${missed ? routine('bed', day) : ''}
    ${missed ? '' : `${routine('before', day)}
    ${blocks().map((b, i) => section(b) + (i + 1 === day.extrasAt ? extrasSection(day) : '')).join('')}
    ${day.extras?.some((x) => x.id === 'gi' || x.id === 'open-mat') ? routine('gi', day) : ''}
    ${day.extrasAt ? '' : extrasSection(day)}
    ${routine('after', day)}
    <details class="sec" ${panel('finish')}><summary>${ring(s.finishedAt ? 1 : 0, 1)}<span class="name"><h2>Finish</h2><span class="meta">${s.finishedAt ? `Saved${s.effort ? `, effort ${s.effort}/10` : ''}` : 'Rate it and get your next step'}</span></span></summary><div class="body">
      <div>How hard was it overall?${scale('effort', s.effort, 1, 10, 'Easy', 'All out')}</div>
      <div class="field"><label>How did it feel?<textarea data-in="feel" placeholder="Energy, technique, anything sore, how rolling went">${esc(s.feel)}</textarea></label></div>
      <div class="field"><button class="btn main" data-act="finish" ${busy ? 'disabled' : ''}>${busy ? 'Saving' : s.finishedAt ? 'Save changes' : 'Finish and get my next step'}</button></div></div></details>
    ${routine('bed', day)}
    <div class="chips"><button data-act="custom">Add exercise</button><button data-act="change-day" aria-expanded="${pickingDay}">Do a different day</button></div>`}
    ${pickingDay && !missed ? `<div class="card">${WEEK.map((k) => `<button class="log" data-act="set-day" data-v="${k}">${esc(dayPlan(S, date, k).name)}</button>`).join('')}</div>` : ''}
  </div>`;
}

function reviewBody(c) {
  const changes = (c.changed || []).map((id) => { const t = S.coach.targets[id]; const ex = findExercise(id); return t?.date === c.date && ex ? `<li><b>${esc(ex.name)}</b>: ${t.sets ? `${t.sets} \u00d7 ${range(t)}${t.weight !== null ? ` at ${t.weight} ${unit()}` : ''}` : 'leave out next time'}. ${esc(t.note)}</li>` : ''; }).join('');
  return `<p>${esc(c.review)}</p>
    ${c.focus?.length ? `<h3 style="margin-top:14px">Work on</h3><ul class="list">${c.focus.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}
    ${changes ? `<h3 style="margin-top:14px">Changed for next time</h3><ul class="list">${changes}</ul>` : ''}
    <p class="small dim">${c.by === 'claude' ? 'Reviewed by Claude.' : 'Quick check by the app. For a full review, tell Claude \u201cjudge today\u2019s workout\u201d.'}</p>`;
}

function planView() {
  return `<h1>The week</h1>${paused(S, today) ? `<p class="why">Jiu-jitsu and climbing start ${nice(S.settings.classesFrom)}. This is the week from then on. Until then, both are left out and Tuesday starts with finger hangs.</p>` : ''}${WEEK.map((k) => {
    const d = ACTIVE[k];
    const list = (d.blocks || []).flatMap((b) => b.items);
    const secs = list.reduce((n, e) => n + seconds(e), 0);
    const time = S.settings.times?.[k];
    return `<details class="card coach" data-color="${d.color}"><summary><span><span class="dim small">${nice(addDays(monday(today), WEEK.indexOf(k)), { weekday: 'long' })}${time?.start ? `, ${clock(time.start)}` : ''}${secs ? `, about ${minutes(secs)} min` : ''}</span><h3>${esc(d.name)}</h3></span></summary>${time?.note ? `<p class="small dim">${esc(time.note)}</p>` : ''}
      ${(d.blocks || []).map((b) => `<h4>${esc(b.name)}</h4><ul class="list">${b.items.map((e) => `<li><div class="row between"><b>${esc(e.name)}</b><span class="goal">${e.sets} \u00d7 ${range(e)}${reps(e)}</span></div><div class="row between"><span class="dim small">${esc(e.part || e.muscle)}</span>${video(e.id, e.name)}</div></li>`).join('')}</ul>`).join('')}
      <ul class="list">${(d.extras || []).map((x) => `<li><b>${esc(x.name)}</b> ${esc(x.time || '')}</li>`).join('')}${!list.length && !d.extras ? `<li>${esc(d.note)}</li>` : ''}</ul></details>`;
  }).join('')}
  <h2>Every day</h2>${[['Morning', ROUTINES.morning.items], ['Warm-up, pressing days', ROUTINES.before.push], ['Warm-up, pulling days', ROUTINES.before.pull], ['Warm-up, hangs and climbing', ROUTINES.before.climb], ['Warm-up, jiu-jitsu', ROUTINES.gi.items], ['After pressing days', ROUTINES.after.push], ['After pulling days', ROUTINES.after.pull], ['After the bike', ROUTINES.after.legs], ['Before bed', ROUTINES.bed.items]].map(([name, list]) => `<details class="card"><summary><span><span class="dim small">About ${list.reduce((n, x) => n + x.mins, 0)} min</span><h3>${name}</h3></span></summary><ul class="list">${list.map((x) => `<li><div class="row between"><b>${esc(x.name)}</b><span class="goal">${esc(x.dose)}</span></div><div class="row between"><span class="dim small">${x.startWeek ? `From week ${x.startWeek}` : ''}</span>${video(x.id, x.name)}</div></li>`).join('')}</ul></details>`).join('')}
  <h2>Why it is built this way</h2>${GUIDE.map((g) => `<details class="card"><summary><h3>${esc(g.title)}</h3></summary>${g.text.map((t) => `<p>${esc(t)}</p>`).join('')}${(g.links || []).map(([n, u]) => `<p class="small"><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(n)}</a></p>`).join('')}</details>`).join('')}`;
}

/* ---------- Progress ---------- */
function bestOf(ex, sets, day) {
  const loads = sets.map((s) => [Number(s.w) || 0, Number(s.r) || 0]);
  if (ex.assist) return Math.min(...loads.map(([w]) => w));
  if (ex.unit === 'sec') return Math.max(...loads.map(([w]) => w));
  if (!ex.bw) return Math.max(...loads.map(([w, r]) => e1rm(w, r)));
  const known = Object.keys(S.sessions).sort().filter((d) => S.sessions[d].checkin?.weight);
  const body = Number(S.sessions[known.filter((d) => d <= day).at(-1) || known[0]]?.checkin.weight) || 0;
  return body ? Math.max(...loads.map(([w, r]) => e1rm(w + body, r))) - body : Math.max(...loads.map(([w]) => w));
}
const measure = (ex) => (ex.assist ? 'Least help used (lower is better)' : ex.unit === 'sec' ? 'Most weight added' : ex.bw ? 'Best added weight, estimated for 1 rep' : 'Best set, estimated for 1 rep');

function chart(ex) {
  const pts = history(S, ex.id, ex.name).map((h) => ({ d: h.date, v: Math.round(bestOf(ex, h.sets, h.date) * 2) / 2 }));
  if (pts.length < 2) return `<p class="dim">Log ${esc(ex.name)} ${pts.length ? 'once more' : 'twice'} to see a trend.</p>`;
  const W = 340, H = 170, L = 38, R = 14, T = 18, B = 26;
  const t = (p) => +parse(p.d);
  const lo0 = Math.min(...pts.map((p) => p.v)), hi0 = Math.max(...pts.map((p) => p.v));
  const gap = Math.max(hi0 - lo0, 10) * 0.2;
  const lo = Math.max(0, lo0 - gap), hi = hi0 + gap;
  const x = (p) => L + ((t(p) - t(pts[0])) / (t(pts.at(-1)) - t(pts[0]))) * (W - L - R);
  const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const short = (d) => nice(d, { month: 'short', day: 'numeric' });
  return `<p class="small dim">${measure(ex)}, ${unit()}</p>
  <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(ex.name)}: ${pts[0].v} to ${pts.at(-1).v} ${unit()}">
    ${[lo0, hi0].filter((v, i, a) => a.indexOf(v) === i).map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('')}
    <polyline points="${pts.map((p) => `${x(p)},${y(p.v)}`).join(' ')}" fill="none" stroke="var(--blue)" stroke-width="2" stroke-linejoin="round"/>
    ${pts.map((p) => `<circle cx="${x(p)}" cy="${y(p.v)}" r="4" fill="var(--blue)" stroke="var(--card)" stroke-width="2"/>`).join('')}
    ${pts.map((p) => `<circle cx="${x(p)}" cy="${y(p.v)}" r="16" fill="transparent" data-tip="${short(p.d)}: ${p.v} ${unit()}"/>`).join('')}
    <text x="${L}" y="${H - 6}">${short(pts[0].d)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${short(pts.at(-1).d)}</text>
  </svg><p id="tip" class="small" role="status">Latest ${pts.at(-1).v} ${unit()}, ${pts.at(-1).v - pts[0].v >= 0 ? 'up' : 'down'} ${Math.abs(pts.at(-1).v - pts[0].v)} since ${short(pts[0].d)}. Tap a dot for its value.</p>
  <details><summary class="small dim">Show as a table</summary>${pts.map((p) => `<div class="row between small"><span>${short(p.d)}</span><span>${p.v} ${unit()}</span></div>`).join('')}</details>`;
}

function progressView() {
  const dates = Object.keys(S.sessions).filter((d) => d <= today && trained(S.sessions[d])).sort().reverse();
  const from = monday(today);
  const done = dates.filter((d) => didIt(S.sessions[d]));
  const lifts = allExercises().filter((e, i, a) => a.findIndex((x) => x.id === e.id) === i);
  const logged = lifts.filter((e) => history(S, e.id, e.name).length);
  const pick = lifts.find((e) => e.id === chartId) || logged.sort((a, b) => history(S, b.id, b.name).length - history(S, a.id, a.name).length)[0] || lifts[0];
  const goal = plannedSets(S, today);
  const week = weeklySets(S, today);
  const max = Math.max(...Object.values(goal), ...Object.values(week));
  return `<h1>Progress</h1>
    <div class="stats"><div><b>${done.filter((d) => d >= from).length}</b>sessions this week</div><div><b>${done.length}</b>sessions in total</div><div><b>${Object.values(week).reduce((a, b) => a + b, 0)}</b>sets this week</div></div>
    <h2>One lift over time</h2><section class="card"><label>Exercise<select data-act-change="chart">${lifts.map((e) => `<option value="${e.id}" ${e === pick ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select></label><div class="field">${chart(pick)}</div></section>
    <h2>Sets this week</h2><section class="card"><p class="small dim">Done out of planned, counting each lift once for its main muscle.</p>${Object.entries(goal).map(([m, g]) => `<div class="muscle"><span>${esc(m)}</span><div class="track"><i style="width:${((week[m] || 0) / max) * 100}%"></i></div><span>${week[m] || 0}/${g}</span></div>`).join('')}</section>
    <h2>Past sessions</h2>${dates.length ? dates.slice(0, 60).map((d) => { const s = S.sessions[d]; const n = Object.values(s.ex || {}).reduce((k, e) => k + doneSets(e).length, 0); return `<button class="log" data-act="date" data-v="${d}"><b>${esc(planDay(d).name)}</b><br><span class="dim small">${nice(d)}${n ? `, ${n} sets` : ''}${s.minutes ? `, ${s.minutes} min` : ''}${s.effort ? `, effort ${s.effort}/10` : ''}</span>${trained(s) === 'no' ? `<br><span class="small">Missed${whyText(s) ? `: ${esc(whyText(s).slice(0, 160))}` : ''}</span>` : ''}${s.feel ? `<br><span class="small">${esc(s.feel.slice(0, 120))}</span>` : ''}</button>`; }).join('') : '<p class="dim">Finish a session and it shows up here.</p>'}`;
}

function coachView() {
  const c = S.coach;
  return `<div data-color="blue"><h1>Coach</h1>
    ${c.latest ? coachCard(c.latest, `After ${nice(c.latest.date)}`) + `<section class="card">${reviewBody(c.latest)}</section>` : '<p class="dim" style="margin-top:10px">Finish a session and the coach will judge it and set your next one.</p>'}
    <h2>Get a full review</h2><section class="card"><p>Open your training chat with Claude and say \u201cjudge today\u2019s workout\u201d. Claude reads your log and saves the next step here.</p>
      <p class="small dim">In a different chat? Copy your log and paste it there.</p>
      <div class="chips"><button data-act="copy">Copy my log</button></div></section>
    <details class="sec"><summary><span class="name"><h2>Settings</h2><span class="meta">Units, about you, backup, sign out</span></span></summary><div class="body"><div class="two"><label>Unit<select data-setting="unit"><option ${unit() === 'lb' ? 'selected' : ''}>lb</option><option ${unit() === 'kg' ? 'selected' : ''}>kg</option></select></label>
      <label>Week 1 started<input type="date" data-setting="startDate" value="${esc(S.settings.startDate)}"></label></div>
      <div class="field"><label>Jiu-jitsu and climbing start<input type="date" data-setting="classesFrom" value="${esc(S.settings.classesFrom)}"></label><p class="small dim">Left out of your days before this date. Clear it to show them always.</p></div>
      <div class="field"><label>What the coach should know about you<textarea data-setting="about" rows="7" placeholder="Goals, injuries, pull-up numbers, bodyweight, class times">${esc(S.settings.about)}</textarea></label></div>
      <div class="tools"><button class="link" data-act="download">Download backup</button><button class="link" data-act="logout">Sign out</button></div></div></details></div>`;
}

let pickingDay = false;
function render() {
  document.body.dataset.color = '';
  view.innerHTML = { today: todayView, plan: planView, progress: progressView, coach: coachView }[tab]();
  $('#tabs').hidden = false;
  $('#tabs').innerHTML = [['today', 'Today'], ['plan', 'Plan'], ['progress', 'Progress'], ['coach', 'Coach']].map(([k, n]) => `<button data-act="tab" data-v="${k}" ${tab === k ? 'aria-current="page"' : ''}>${n}</button>`).join('');
}
// Redraw without closing panels or moving the page.
function refresh() {
  const loose = 'details:not([data-key])';
  const was = [...view.querySelectorAll(loose)].map((d) => d.open);
  const y = scrollY;
  render();
  view.querySelectorAll(loose).forEach((d, i) => { if (was[i] !== undefined) d.open = was[i]; });
  scrollTo(0, y);
}

function gate(needsSetup) {
  $('#tabs').hidden = true;
  view.innerHTML = `<div class="gate" data-color="red"><h1>${needsSetup ? 'Set your passcode' : 'Welcome back'}</h1>
    <p>${needsSetup ? 'This keeps your training log private. Use at least 8 characters, and not one you use elsewhere.' : 'Enter your passcode to open your log.'}</p>
    <form id="gate" data-mode="${needsSetup ? 'setup' : 'login'}"><label>Passcode<input type="password" name="passcode" autocomplete="${needsSetup ? 'new-password' : 'current-password'}" required minlength="${needsSetup ? 8 : 1}"></label>
    <button class="btn main">${needsSetup ? 'Set passcode' : 'Sign in'}</button></form></div>`;
}

/* ---------- Rest timer ---------- */
let audio;
const timerEl = $('#timer');
function startTimer(secs, label) {
  store.set('timer', { end: Date.now() + secs * 1000, label });
  tickTimer();
}
function tickTimer() {
  const t = store.get('timer', null);
  if (!t) { timerEl.hidden = true; return; }
  const left = Math.ceil((t.end - Date.now()) / 1000);
  if (left < -90) { store.set('timer', null); timerEl.hidden = true; return; }
  if (left <= 0 && !t.rang) {
    store.set('timer', { ...t, rang: true });
    navigator.vibrate?.([200, 100, 200]);
    if (audio) {
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = 880; g.gain.value = 0.15; o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.35);
    }
  }
  timerEl.hidden = false;
  timerEl.classList.toggle('over', left <= 0);
  timerEl.innerHTML = `<b class="num">${left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Go'}</b><span>${esc(t.label)}</span><button data-act="more">+30 s</button><button data-act="stop">${left > 0 ? 'Skip' : 'Close'}</button>`;
}
setInterval(tickTimer, 1000);

let lock;
const stayAwake = async () => { try { if (!lock || lock.released) lock = await navigator.wakeLock?.request('screen'); } catch { /* not allowed */ } };

/* ---------- Actions ---------- */
const setPath = (path, value) => {
  const keys = path.split('.');
  let o = edit();
  for (const k of keys.slice(0, -1)) o = o[k] ??= {};
  if (value === '') delete o[keys.at(-1)];
  else o[keys.at(-1)] = value;
  changed();
};

// The object an answer lives in, made if it is not there yet.
function slot(path) {
  let o = edit();
  for (const k of path ? path.split('.') : []) o = o[k] ??= {};
  return o;
}

const act = {
  tab: ({ v }) => { tab = v; if (v === 'today') date = today; pickingDay = false; render(); scrollTo(0, 0); },
  date: ({ v }) => { date = v; tab = 'today'; pickingDay = false; render(); scrollTo(0, 0); },
  scale: ({ k, v }) => { setPath(k, Number(v)); refresh(); },
  tick: ({ id, i }) => {
    audio ??= window.AudioContext && new AudioContext();
    const ex = items().find((e) => e.id === id);
    const p = plan(ex);
    const e = editEntry(id);
    while (e.sets.length <= i) e.sets.push({});
    const s = e.sets[i];
    if (s.done) { s.done = false; changed(); return refresh(); }
    if (s.w === undefined || s.w === '') {
      const before = e.sets.slice(0, i).map((x) => x.w).filter((w) => w !== undefined && w !== '').at(-1);
      s.w = before ?? p.t.weight ?? (ex.bw ? 0 : '');
    }
    if (s.w === '') {
      toast('Type the weight first');
      return view.querySelector(`[data-set="${id}|${i}|w"]`)?.focus();
    }
    if (s.r === undefined || s.r === '') s.r = p.t.reps;
    s.done = true;
    changed();
    stayAwake();
    const now = plan(ex);
    if (date === today) startTimer(now.done >= now.count ? 90 : ex.rest, now.done >= now.count ? 'Next exercise' : `Rest, then set ${now.done + 1} of ${now.count}`);
    if (now.done < now.count) return refresh();
    // Finished: fold this one away and open the next.
    open.delete(`e:${id}`);
    const next = nextUp(id);
    const from = blockOf(id);
    if (!next || blockOf(next.id).name !== from.name) open.delete(`b:${from.name}`);
    if (next) show(next.id); else open.add(planDay().extras?.length ? 'extras' : 'finish');
    refresh();
    if (next) reveal(next.id);
  },
  trained: ({ v }) => {
    const s = edit();
    s.trained = v;
    if (v === 'yes') { delete s.why; delete s.reason; delete s.instead; }
    changed(); refresh();
  },
  did: ({ p, v }) => {
    const o = slot(p);
    if (o.did === v) delete o.did; else o.did = v;
    o.done = o.did === 'yes';
    if (o.did !== 'no') { delete o.why; delete o.reason; delete o.instead; }
    if (p.startsWith('routines.')) {
      const list = steps(p.slice(9));
      o.items = o.did === 'yes' ? Object.fromEntries(list.map((x) => [x.id, true])) : {};
      for (const { field } of list) if (field) { if (o.did === 'yes') o[field[0]] ??= field[2]; else delete o[field[0]]; }
    }
    changed(); refresh();
  },
  step: ({ k, id }) => {
    const o = slot(`routines.${k}`);
    const list = steps(k);
    const { field } = list.find((x) => x.id === id);
    o.items ??= {};
    o.items[id] = !o.items[id];
    if (field) { if (o.items[id]) o[field[0]] ??= field[2]; else delete o[field[0]]; }
    const all = list.every((x) => o.items[x.id]);
    if (all) o.did = 'yes'; else delete o.did;
    o.done = all;
    if (all) open.delete(`r:${k}`);
    changed(); refresh();
  },
  why: ({ p, v }) => { const o = slot(p); if (o.why === v) delete o.why; else o.why = v; if (o.why === 'Sore or hurt') open.add('checkin'); changed(); refresh(); },
  missed: ({ p }) => {
    if (!p) edit().missedAt = Date.now();
    else if (p.startsWith('parts.')) open.delete(`b:${p.slice(6)}`);
    else if (p.startsWith('routines.')) open.delete(`r:${p.slice(9)}`);
    else open.delete('extras');
    changed(); push(); refresh();
    if (!p) scrollTo(0, 0);
    toast('Saved. Claude will see it at your next review.');
  },
  retrain: () => { const s = edit(); delete s.trained; delete s.missedAt; changed(); refresh(); },
  next: () => { const ex = nextUp(); show(ex.id); refresh(); reveal(ex.id); },
  how: ({ id }) => { const k = `h:${id}`; if (!open.delete(k)) open.add(k); refresh(); },
  'add-set': ({ id }) => { const n = plan(items().find((e) => e.id === id)).count; const e = editEntry(id); while (e.sets.length <= n) e.sets.push({}); changed(); refresh(); },
  swap: ({ id }) => {
    const ex = findExercise(id);
    const e = editEntry(id);
    const next = ex.alts[e.swap ? ex.alts.indexOf(e.swap) + 1 : 0];
    if (next) e.swap = next; else delete e.swap;
    e.sets = [];
    changed(); refresh();
  },
  skip: ({ id }) => {
    const e = editEntry(id);
    if (id.startsWith('x-')) delete S.sessions[date].ex[id]; else e.skip = !e.skip;
    changed(); refresh();
  },
  force: ({ id }) => { editEntry(id).force = true; changed(); refresh(); },
  note: ({ id }) => { editEntry(id).note ??= ''; refresh(); view.querySelector(`[data-note="${id}"]`)?.focus(); },
  custom: () => {
    const name = prompt('Exercise name')?.trim().slice(0, 60);
    if (!name) return;
    const id = `x-${Date.now()}`;
    editEntry(id).name = name;
    show(id);
    changed(); refresh();
  },
  'change-day': () => { pickingDay = !pickingDay; refresh(); },
  'set-day': ({ v }) => { pickingDay = false; openFor = ''; edit().day = v; changed(); render(); scrollTo(0, 0); },
  finish: async () => {
    const s = edit();
    const mins = s.startedAt && Math.round((Date.now() - s.startedAt) / 60000);
    if (!s.finishedAt && mins && mins < 300) s.minutes = mins;
    s.finishedAt ??= Date.now();
    open = new Set(['finish']);
    store.set('timer', null);
    changed();
    busy = 'finish';
    refresh();
    const asked = date;
    try {
      if (!(await push())) throw new Error('No connection. Your session is saved on this phone. Press Finish again when you are online.');
      S.coach = (await api('coach', 'POST', { date: asked })).coach;
      keep();
    } catch (e) { toast(e.message); }
    busy = '';
    open = new Set(['coach']);
    refresh();
    scrollTo(0, 0);
  },
  copy: async () => {
    const recent = Object.fromEntries(Object.entries(S.sessions).filter(([d]) => d >= addDays(today, -35)));
    await navigator.clipboard.writeText(JSON.stringify({ settings: S.settings, sessions: recent, coach: { targets: S.coach.targets, latest: S.coach.latest } }));
    toast('Copied the last 5 weeks');
  },
  download: () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' }));
    a.download = `training-log-${today}.json`;
    a.click();
  },
  logout: async () => {
    if (!(await push())) return toast('Go online first so nothing is lost.');
    await api('auth', 'POST', { action: 'logout' });
    localStorage.clear();
    location.reload();
  },
  more: () => { const t = store.get('timer', null); if (t) store.set('timer', { label: t.label, end: Math.max(t.end, Date.now()) + 30000 }); tickTimer(); },
  stop: () => { store.set('timer', null); tickTimer(); },
};

document.addEventListener('click', (e) => {
  const tip = e.target.closest?.('[data-tip]');
  if (tip) $('#tip').textContent = tip.dataset.tip;
  const el = e.target.closest?.('[data-act]');
  if (el && !el.disabled) act[el.dataset.act]?.({ ...el.dataset, i: Number(el.dataset.i) });
});
document.addEventListener('pointerover', (e) => { if (e.target.dataset?.tip) $('#tip').textContent = e.target.dataset.tip; });

document.addEventListener('toggle', (e) => {
  const key = e.target.dataset?.key;
  if (!key) return;
  if (!e.target.open) return void open.delete(key);
  open.add(key);
  // A section with one exercise opens straight to it.
  const inside = e.target.querySelectorAll('.ex');
  if (key.startsWith('b:') && inside.length === 1) inside[0].open = true;
}, true);
document.addEventListener('input', (e) => {
  const d = e.target.dataset;
  const num = e.target.type === 'number' && e.target.value !== '' ? Number(e.target.value) : e.target.value;
  if (d.in) setPath(d.in, num);
  else if (d.set) {
    const [id, i, k] = d.set.split('|');
    const en = editEntry(id);
    while (en.sets.length <= +i) en.sets.push({});
    en.sets[i][k] = k === 'rir' && num !== '' ? Number(num) : num;
    changed();
  } else if (d.note) { editEntry(d.note).note = e.target.value; changed(); }
  else if (d.pain) { setPath(`checkin.pain.${d.pain}`, Number(num)); e.target.closest('label').querySelector('output').textContent = num; }
  else if (d.setting) {
    S.settings[d.setting] = e.target.value;
    settingsDirty = true;
    keep();
    clearTimeout(pushTimer);
    pushTimer = setTimeout(push, 3000);
  }
});
document.addEventListener('change', (e) => {
  if (e.target.dataset.actChange === 'chart') { chartId = e.target.value; refresh(); }
  if (e.target.dataset.pain || /^checkin\./.test(e.target.dataset.in || '')) refresh();
});
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const button = form.querySelector('button');
  button.disabled = true;
  try {
    await api('auth', 'POST', { action: form.dataset.mode, passcode: form.passcode.value });
    await pull();
  } catch (err) {
    toast(err.message);
    button.disabled = false;
    if (err.status === 409) gate(!!err.needsSetup);
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') return void push();
  const now = iso(new Date());
  if (now !== today) { if (date === today) date = now; today = now; if (tab === 'today') render(); }
  // Pick up a review Claude saved while the app was in the background.
  if (!$('#tabs').hidden) pull();
});
addEventListener('online', push);

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});
if (Object.keys(S.sessions).length) render();
tickTimer();
pull();
