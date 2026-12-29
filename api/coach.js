import { body, guard, json } from '../lib/auth.js';
import { setAside } from '../lib/budget.js';
import { load, update } from '../lib/store.js';
import { ruleReview } from '../public/logic.js';

const DAILY_LIMIT = 15; // AI calls, so a bug or a stuck button cannot burn the credits
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const why = (e) => {
  if (e?.code === 'limit') return 'Daily AI limit reached.';
  if (e?.code === 'budget') return 'The free AI allowance is used up for now, so the AI is paused and nothing is charged.';
  if (/customer_verification_required/.test(e?.message)) return 'The AI coach is off until a card is added under AI Gateway on Vercel.';
  if (e?.status === 402 || e?.status === 403) return 'Claude is not part of the free Vercel plan, so nothing was charged. Use Copy my log for Claude in Settings instead.';
  if (e?.status === 429) return 'The AI coach is rate limited right now.';
  return 'The AI coach did not answer.';
};

async function spend(today) {
  await update('state', (s) => {
    const used = s.coach.calls?.date === today ? s.coach.calls.n : 0;
    if (used >= DAILY_LIMIT) throw Object.assign(new Error('limit'), { code: 'limit' });
    s.coach.calls = { date: today, n: used + 1 };
    return s;
  });
}

const wallet = {
  async hold(usd) {
    const id = crypto.randomUUID();
    await update('state', (s) => {
      s.coach.spent = setAside(s.coach.spent, { id, t: Date.now(), usd }, Date.now());
      return s;
    });
    return (real) => update('state', (s) => {
      s.coach.spent = (s.coach.spent || []).map((x) => (x.id === id ? { ...x, usd: real } : x)).filter((x) => x.usd > 0);
      return s;
    });
  },
};

export async function POST(request) {
  const denied = await guard(request);
  if (denied) return denied;
  const input = await body(request, 5000);
  if (!input || !DATE.test(input.date)) return json({ error: 'Bad request' }, 400);
  const state = await load('state');
  if (!state) return json({ error: 'Nothing logged yet.' }, 400);
  const today = new Date().toISOString().slice(0, 10);

  if (input.question) {
    const question = String(input.question).slice(0, 1000);
    try {
      await spend(today);
      const { answer } = await import('../lib/coach.js');
      const { text, model } = await answer(state, input.date, question, wallet);
      const saved = await update('state', (s) => {
        s.coach.chat = [...(s.coach.chat || []), { date: input.date, q: question, a: text, model }].slice(-30);
        return s;
      });
      return json({ coach: saved.coach });
    } catch (e) {
      console.error(e);
      return json({ error: why(e) }, 502);
    }
  }

  if (!state.sessions[input.date]) return json({ error: 'Log the session first.' }, 400);
  let result;
  let targets = {};
  try {
    await spend(today);
    const { review, safeTargets } = await import('../lib/coach.js');
    result = { ...(await review(state, input.date, wallet)), by: 'ai' };
    targets = safeTargets(result.targets, state, input.date);
  } catch (e) {
    console.error(e);
    result = { ...ruleReview(state, input.date), by: 'rules', reason: why(e) };
  }
  const { targets: _, ...summary } = result;
  const latest = { ...summary, date: input.date, changed: Object.keys(targets) };
  const saved = await update('state', (s) => {
    s.coach.targets = { ...s.coach.targets, ...targets };
    s.coach.latest = latest;
    s.coach.log = [...(s.coach.log || []).filter((x) => x.date !== input.date), latest].slice(-90);
    return s;
  });
  return json({ coach: saved.coach });
}
