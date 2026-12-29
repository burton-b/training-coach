// The week. load: which joint an exercise stresses, so the app can pull it when that joint hurts.
// secs = time under one set (one side if uni), rest = seconds between sets, step = smallest jump in lb.
const BIG = 'Stop 1 to 2 reps before failure.';
const ISO = 'Go to 0 to 1 reps before failure.';

const lift = (id, name, muscle, sets, lo, hi, o = {}) => ({ id, name, muscle, sets, lo, hi, rest: 120, secs: 35, setup: 150, effort: ISO, ...o });
const big = (id, name, muscle, sets, lo, hi, o = {}) => lift(id, name, muscle, sets, lo, hi, { rest: 180, setup: 300, effort: BIG, ...o });

const incline = () => big('incline-press', 'Incline press', 'Chest', 3, 5, 8, { load: ['shoulder'], cue: 'Machine or Smith at about 30 degrees. Elbows slightly in, lower until you feel the upper chest stretch, then drive up and in.', alts: ['Incline dumbbell press', 'Low-to-high cable press'] });
const squat = () => big('squat', 'Squat pattern', 'Quads', 2, 4, 6, { step: 10, cue: 'Hack squat or pendulum if you have one. Feet low, knees forward, go as deep as you can control.', alts: ['Smith squat', 'Leg press'] });
const legExt = () => lift('leg-extension', 'Leg extension', 'Quads', 2, 8, 12, { part: 'Quads, mostly rectus femoris', cue: 'Lean the seat back so your hips are open. Pause for a beat at the top.' });
const lateral = () => lift('lateral-raise', 'Cable lateral raise', 'Side delts', 3, 10, 15, { uni: true, rest: 60, step: 2.5, load: ['shoulder'], cue: 'Cable at about hand height, crossing in front of you. Lead with the elbow, stop at shoulder height.', alts: ['Dumbbell lateral raise', 'Machine lateral raise'] });
const adductor = () => lift('adductor', 'Adductor machine', 'Adductors', 1, 8, 12, { cue: 'Open as wide as is comfortable and control the way out.' });
const crunch = () => lift('crunch', 'Machine crunch', 'Abs', 2, 8, 12, { rest: 90, cue: 'Curl your ribs to your hips. The hips stay still.', alts: ['Cable crunch'] });
const overhead = () => lift('triceps-overhead', 'Overhead cable extension', 'Triceps', 2, 8, 12, { part: 'Triceps, long head', load: ['elbow'], cue: 'Face away from a low cable, upper arms by your ears. Let the elbows bend fully behind your head, then straighten.', alts: ['Dumbbell overhead extension'] });
const crossbody = () => lift('triceps-crossbody', 'Cross-body cable extension', 'Triceps', 2, 8, 12, { part: 'Triceps, lateral and medial heads', uni: true, rest: 60, step: 2.5, load: ['elbow'], cue: 'Cable at about shoulder height on the far side, no handle, grip the ball. Upper arm down by your side, straighten across your body.', alts: ['Rope pushdown'] });

const row = () => big('wide-row', 'Chest-supported wide row', 'Upper back', 2, 6, 10, { load: ['grip'], cue: 'Elbows out at about 60 degrees. Let the shoulder blades spread at the bottom, squeeze them together at the top. Use straps to save your fingers.', alts: ['Seated cable row, wide grip'] });
const hinge = () => big('hinge', 'Hinge', 'Hamstrings', 2, 5, 8, { step: 10, load: ['grip'], cue: 'Romanian deadlift with straps. Soft knees, push the hips back until the hamstrings stop you.', alts: ['45-degree back extension'] });
const legCurl = () => lift('leg-curl', 'Seated leg curl', 'Hamstrings', 2, 8, 12, { cue: 'Seated beats lying for growth because the hamstring is longer. Lean slightly forward.', alts: ['Lying leg curl'] });
const rear = () => lift('rear-delt', 'Rear delt cable fly', 'Rear delts', 2, 10, 15, { rest: 90, step: 2.5, load: ['shoulder'], cue: 'Cables crossed at shoulder height, no handles. Sweep out, not back.', alts: ['Reverse pec deck'] });
const calf = () => lift('calf-raise', 'Standing calf raise', 'Calves', 2, 8, 12, { rest: 90, cue: 'Knees straight. Sit in the bottom stretch for a second on every rep.', alts: ['Leg press calf raise'] });

const hangs = () => lift('hangs', 'Finger hangs', 'Fingers', 5, 10, 10, { kind: 'hang', unit: 'sec', bw: true, rest: 120, secs: 12, setup: 420, step: 2.5, load: ['grip', 'elbow'], effort: 'Keep a few seconds in reserve on every hang.', cue: 'Edge about one finger pad deep (18 to 22 mm). Sets 1 to 3 half crimp, sets 4 and 5 open hand. Add weight only when all 5 are clean and pain-free.' });
const oneArm = () => big('one-arm', 'Assisted one-arm pull-up', 'Lats', 3, 2, 4, { uni: true, assist: true, secs: 15, rest: 150, setup: 180, load: ['grip', 'elbow', 'shoulder'], cue: 'Free hand on a strap or band. Log how much help you used. When both arms get 3 sets of 4, use less help. Log the weaker arm.' });

const gi = { id: 'gi', name: 'Gi class', time: 'evening', fields: [['minutes', 'Minutes'], ['rounds', 'Rounds']], guide: () => 'One round with light grips and slow, steady breathing. Gi grips count as finger work.' };
const openMat = {
  id: 'open-mat', name: 'Open mat', time: 'evening', fields: [['rounds', 'Rounds'], ['faded', 'Round your pace dropped']],
  guide: (w) => (w % 5 === 0 ? '3 easy rounds.' : w <= 2 ? '3 to 4 rounds at about 60 to 70% effort.' : w <= 4 ? '4 to 5 rounds, 1 of them hard.' : w <= 8 ? '5 to 6 rounds, every second one hard.' : '6 or more rounds, 3 of them hard.'),
};
const bike = {
  id: 'bike', name: 'Bike', time: 'around midday', fields: [['minutes', 'Minutes'], ['heart', 'Average heart rate']],
  guide: (w) => (w % 5 === 0 ? '20 min easy.' : w <= 2 ? '25 min easy. You should be able to talk.' : w <= 4 ? '30 min easy. You should be able to talk.' : `5 min easy, ${w <= 8 ? 8 : 10} x 1 min hard with 1 min easy between, 5 min easy.`),
};
const climb = { id: 'climb', name: 'Climbing', fields: [['minutes', 'Minutes'], ['grade', 'Hardest grade (V)']], guide: () => 'Stop while your fingers still feel strong.' };

export const PLAN = {
  mon: { name: 'Anterior A', color: 'red', plate: 88, doneBy: '16:00', extras: [gi], blocks: [
    { name: 'Lifting', items: [incline(), big('dip', 'Weighted dip', 'Chest', 3, 5, 8, { bw: true, load: ['shoulder', 'elbow'], cue: 'Lean forward, elbows slightly out, go to a depth your shoulders like.', alts: ['Decline machine press'] }), squat(), legExt(), lateral(), overhead(), crossbody(), adductor(), crunch()] }] },
  tue: { name: 'Hangs, one-arm and Posterior A', color: 'blue', plate: 80, blocks: [
    { name: 'Fingers', note: 'Skip these if your fingers are stiff from Monday\u2019s gi grips.', items: [hangs()] },
    { name: 'One-arm pull-up', items: [oneArm()] },
    { name: 'Lifting', items: [big('pull-up', 'Weighted pull-up', 'Lats', 2, 3, 5, { bw: true, load: ['grip', 'elbow'], cue: 'Dead hang to chin over the bar. No swing.' }), row(), hinge(), legCurl(), rear(), lift('curl', 'Bicep curl', 'Biceps', 2, 8, 12, { step: 2.5, load: ['elbow'], cue: 'Cable behind you or an incline bench, so the arm starts behind your body.' }), calf()] }] },
  wed: { name: 'Bike and gi class', color: 'green', plate: 58, extras: [bike, gi], note: 'No lifting today.' },
  thu: { name: 'One-arm and Posterior B', color: 'blue', plate: 80, blocks: [
    { name: 'One-arm pull-up', items: [oneArm()] },
    { name: 'Lifting', items: [row(), lift('pullover', 'Cable pullover', 'Lats', 2, 8, 12, { load: ['shoulder'], cue: 'Lean forward, arms nearly straight, pull from overhead to your thighs.', alts: ['Keenan flap'] }), hinge(), legCurl(), rear(), lift('hammer-curl', 'Hammer curl', 'Biceps', 2, 8, 12, { part: 'Brachialis and brachioradialis', step: 2.5, load: ['elbow', 'grip'], cue: 'Thumbs up, elbows still.' }), calf()] }] },
  fri: { name: 'Anterior B', color: 'red', plate: 88, doneBy: '16:00', extras: [openMat], blocks: [
    { name: 'Lifting', items: [incline(), lift('pec-fly', 'Pec fly', 'Chest', 3, 8, 12, { load: ['shoulder'], cue: 'Hug a barrel. Open until you feel a stretch, not a pinch.' }), big('shoulder-press', 'Shoulder press', 'Front delts', 1, 5, 8, { load: ['shoulder'], cue: 'Machine, elbows slightly forward.' }), squat(), legExt(), lateral(), overhead(), crossbody(), adductor(), crunch()] }] },
  sat: { name: 'Hangs and climbing', color: 'yellow', plate: 66, extras: [climb], blocks: [{ name: 'Fingers', note: 'Do these before climbing. Skip them if your fingers are stiff.', items: [hangs()] }] },
  sun: { name: 'Full rest', color: 'white', plate: 44, note: 'Nothing today. Eat, sleep, walk.' },
};

export const GUIDE = [
  { title: 'Effort and adding weight', text: ['Big lifts stop 1 to 2 reps short of failure. Smaller lifts go to 0 or 1 short.', 'When every set reaches the top of its range, the app adds the smallest step.', 'Four weeks build and the fifth is light: half the sets and no hangs.'] },
];
