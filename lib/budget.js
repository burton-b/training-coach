// Keeps AI spending under Vercel's free monthly credit ($5), so the app never costs money.
// Money is set aside before a call at its worst case, then corrected to what the call really used.
export const LIMIT = 4; // dollars in any 31 days
const WINDOW = 31 * 24 * 60 * 60 * 1000;
export const MAX_OUTPUT = 12000;

// Dollars per million tokens: input, output. Includes the 10% regional surcharge.
const PRICES = {
  'anthropic/claude-opus-5.6': [4.4, 22],
  'anthropic/claude-sonnet-5.6': [2.2, 11],
  'anthropic/claude-haiku-5.5': [0.55, 2.75],
};
const DEAREST = [20, 100]; // for a model this file does not know

const price = (model) => PRICES[model] || DEAREST;
export const worstCase = (model, chars) => ((chars / 2) * price(model)[0] + MAX_OUTPUT * price(model)[1]) / 1e6;
export function cost(model, u) {
  const input = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + 1.25 * (u.cache_creation_input_tokens || 0);
  return (input * price(model)[0] + (u.output_tokens || 0) * price(model)[1]) / 1e6;
}

export const recent = (list, now) => (list || []).filter((x) => now - x.t < WINDOW);
export const total = (list, now) => recent(list, now).reduce((n, x) => n + x.usd, 0);

export function setAside(list, entry, now) {
  if (total(list, now) + entry.usd > LIMIT) throw Object.assign(new Error('budget'), { code: 'budget' });
  return [...recent(list, now), entry];
}
