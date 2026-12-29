# Training Coach

A phone-first training log. It shows today's session, tells you what to lift, and times your rests. Afterwards Claude reads the log in a chat and saves the next step back into the app.

No framework and no build step: plain JavaScript in `public/`, three small Vercel Functions in `api/`.

## What it does

- **Today:** the session as a checklist, with last time's numbers, a target for every set, a time estimate and a start-by time.
- **One-tap logging:** tick a set and it fills in the target and starts the rest timer. Works offline and syncs later.
- **Did you do it?** A yes or no for the whole day and for each section. A no asks what got in the way and what was done instead, for the next review.
- **Daily routines:** morning walk and mobility, stretches after training, and a wind-down before bed, each step with how-to notes.
- **Check-in:** sleep, energy, soreness and joint pain. Pain of 3/10 or more pulls every lift that loads that joint.
- **Coach:** after each session built-in rules set the next weights. Claude can then read the log and save a full review, changing weights, reps or sets. Its numbers are clamped in code to a safe range. There is no paid AI call anywhere in the app.
- **Progress:** estimated one-rep max per lift, and sets done against sets planned for each muscle.

## How it fits together

| Path | Job |
| --- | --- |
| `public/plan.js` | The training week as data |
| `public/logic.js` | Progression, light weeks, pain rules and time estimates, shared by browser and server |
| `public/app.js` | The interface |
| `api/` | Sign-in, saving and the coach |
| `lib/store.js` | Two JSON files in a private Vercel Blob store, written with ETag checks |
| `lib/coach.js` | Checks and safety limits for reviews Claude saves |

Training logs, notes and the passcode hash live only in the private store. None of it is in this repository.

## Run it

```bash
npm install
npm run dev     # http://localhost:4321, data in .data/
npm test
```

To deploy your own: import the repo in Vercel, connect a **private** Blob store, and open the site to set a passcode straight away.

Forgot the passcode? Delete `prod/auth.json` from the Blob store and set a new one. The log is untouched.

This is a training tool, not medical advice.
