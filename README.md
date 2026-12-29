# Training Coach

A phone-first training log. It shows today's session, tells you what to lift, times your rests, and has Claude read the log afterwards and set the next session.

No framework and no build step: plain JavaScript in `public/`, three small Vercel Functions in `api/`.

## What it does

- **Today:** the session as a checklist, with last time's numbers, a target for every set, a time estimate and a start-by time.
- **One-tap logging:** tick a set and it fills in the target and starts the rest timer. Works offline and syncs later.
- **Check-in:** sleep, energy, soreness and joint pain. Pain of 3/10 or more pulls every lift that loads that joint.
- **Coach:** after each session Claude judges the log and can change weights, reps or sets for next time. Its numbers are clamped in code to a safe range. If the AI is unavailable, built-in rules take over.
- **Progress:** estimated one-rep max per lift, and sets done against sets planned for each muscle.

## How it fits together

| Path | Job |
| --- | --- |
| `public/plan.js` | The training week as data |
| `public/logic.js` | Progression, light weeks, pain rules and time estimates, shared by browser and server |
| `public/app.js` | The interface |
| `api/` | Sign-in, saving and the coach |
| `lib/store.js` | Two JSON files in a private Vercel Blob store, written with ETag checks |
| `lib/coach.js` | The Claude prompt, output schema and safety limits, through Vercel AI Gateway |

Training logs, notes and the passcode hash live only in the private store. None of it is in this repository.

## Run it

```bash
npm install
npm run dev     # http://localhost:4321, data in .data/
npm test
```

To deploy your own: import the repo in Vercel, connect a **private** Blob store, and open the site to set a passcode straight away. The coach uses the project's AI Gateway credits. Set `COACH_MODELS` to a comma-separated list to change models.

Forgot the passcode? Delete `prod/auth.json` from the Blob store and set a new one. The log is untouched.

This is a training tool, not medical advice.
