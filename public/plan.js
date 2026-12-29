// The week. load: which joint an exercise stresses, so the app can pull it when that joint hurts.
// secs = time under one set (one side if uni), rest = seconds between sets, step = smallest jump in lb.
const BIG = 'Stop 1 to 2 reps before failure.';
const ISO = 'Go to 0 to 1 reps before failure.';

const lift = (id, name, muscle, sets, lo, hi, o = {}) => ({ id, name, muscle, sets, lo, hi, rest: 120, secs: 35, setup: 150, effort: ISO, ...o });
const big = (id, name, muscle, sets, lo, hi, o = {}) => lift(id, name, muscle, sets, lo, hi, { rest: 180, setup: 300, effort: BIG, ...o });

const incline = () => big('incline-press', 'Incline press', 'Chest', 3, 5, 8, { load: ['shoulder'], cue: 'Machine or Smith at about 30 degrees. Elbows slightly in, lower until you feel the upper chest stretch, then drive up and in.', alts: ['Incline dumbbell press', 'Low-to-high cable press'] });
const squat = () => big('squat', 'Squat pattern', 'Quads', 2, 4, 6, { step: 10, load: ['back'], cue: 'Hack squat or pendulum if you have one. Feet low, knees forward, go as deep as you can without your lower back rounding.', alts: ['Smith squat', 'Leg press'] });
const legExt = () => lift('leg-extension', 'Leg extension, leaned back', 'Quads', 2, 8, 12, { part: 'Quads, with extra for the rectus femoris', cue: 'Set the seat back so your hips are only bent about 40 degrees. Pause for a beat at the top.' });
const lateral = () => lift('lateral-raise', 'Lateral raise', 'Side delts', 3, 10, 15, { uni: true, rest: 60, step: 2.5, load: ['shoulder'], cue: 'One arm at a time, cable at about hand height crossing in front of you. Lead with the elbow. Dumbbells grew the side delt just as much, so use either.', alts: ['Dumbbell lateral raise', 'Machine lateral raise'] });
const adductor = () => lift('adductor', 'Adductor machine', 'Adductors', 1, 8, 12, { cue: 'Open as wide as is comfortable and control the way out.' });
const crunch = () => lift('crunch', 'Machine crunch', 'Abs', 2, 8, 12, { rest: 90, load: ['back'], cue: 'Curl your ribs to your hips. The hips stay still. Start light, and stop if your lower back feels it.', alts: ['Cable crunch'] });
const overhead = () => lift('triceps-overhead', 'Overhead cable extension', 'Triceps', 2, 8, 12, { part: 'Triceps, long head first but good for all three', load: ['elbow'], cue: 'Back to the cable post, hips against it, torso bent over, upper arms by your ears. Let the elbows bend fully, keep the upper arms still, then straighten.', alts: ['Dumbbell overhead extension'] });
const katana = () => lift('triceps-katana', 'Katana extension', 'Triceps', 2, 10, 15, { part: 'Triceps, long head with the arm overhead', rest: 105, step: 2.5, load: ['elbow', 'shoulder'], cue: 'Two cables near waist height behind you. Cross your arms overhead to grab the opposite cables, elbows a little forward of straight out, then straighten both like drawing swords.', alts: ['Overhead cable extension'] });
const underhand = () => lift('triceps-underhand', 'Underhand pushdown', 'Triceps', 2, 8, 12, { part: 'Triceps, long head with the arm at your side (TNF and YO\u2019s pick)', load: ['elbow'], cue: 'Palms up, upper arms vertical and still. TNF\u2019s setup: loop straps on your wrists take the load while your hands hold an unattached bar, so the wrists cannot twist.', alts: ['Cross-body cable pushdown', 'Rope pushdown'] });
const jm = () => big('triceps-jm', 'Smith JM press', 'Triceps', 2, 6, 10, { part: 'Triceps, lateral and medial heads', startWeek: 3, load: ['elbow'], cue: 'Smith or one-arm machine. Halfway between a close-grip bench and a skull crusher: the bar comes toward your throat, elbows bend deeply, then press. Drop it first if your elbows complain.', alts: ['Close-grip Smith press'] });
const crossbody = () => lift('triceps-crossbody', 'Cross-body cable pushdown', 'Triceps', 2, 8, 12, { part: 'Triceps, long head with the arm at your side', uni: true, rest: 75, step: 2.5, load: ['elbow'], cue: 'High cable on the far side, cuff or bare cable. Upper arm vertical and still, straighten across your body.', alts: ['Rope pushdown'] });

const row = () => big('wide-row', 'Chest-supported wide row', 'Upper back', 2, 6, 10, { load: ['grip'], cue: 'Elbows out wide. Let the shoulder blades spread at the bottom, squeeze them together at the top. Use straps to save your fingers.', alts: ['Seated cable row, wide grip'] });
const narrowRow = () => big('narrow-row', 'Chest-supported narrow row', 'Lats', 2, 6, 10, { part: 'Upper lats and mid-back', load: ['grip'], cue: 'Elbows tucked, pull toward your hips, stop when the elbow passes your torso. Straps on.', alts: ['One-arm cable row'] });
const flap = () => lift('keenan-flap', 'Keenan flap', 'Lats', 2, 8, 12, { part: 'Lats and teres major, no grip or biceps', uni: true, rest: 75, step: 2.5, load: ['shoulder'], cue: 'Pulley just above head height. Straddle an upright bench set at a right angle to the cable. Cuff just above the elbow, elbow bent 90 degrees. Pull the elbow down to your side without shrugging.', alts: ['Cable pullover'] });
const hinge = () => big('hinge', 'Hinge', 'Hamstrings', 2, 5, 8, { step: 10, load: ['grip', 'back'], cue: 'Romanian deadlift with straps. Soft knees, push the hips back until the hamstrings stop you. Same flat back on every rep: end the set when it starts to round.', alts: ['45-degree back extension'] });
const legCurl = () => lift('leg-curl', 'Seated leg curl', 'Hamstrings', 2, 8, 12, { cue: 'Seated beat lying for growth in the one trial that compared them. Lean slightly forward.', alts: ['Lying leg curl'] });
const rear = () => lift('rear-delt', 'Rear delt cable fly', 'Rear delts', 2, 10, 15, { rest: 90, step: 2.5, load: ['shoulder'], cue: 'Cables crossed at shoulder height, no handles. Sweep out, not back.', alts: ['Reverse pec deck'] });
const calf = () => lift('calf-raise', 'Standing calf raise', 'Calves', 2, 8, 12, { rest: 90, cue: 'Knees straight. Sit in the bottom stretch for a second on every rep.', alts: ['Leg press calf raise'] });

const hangs = () => lift('hangs', 'Finger hangs', 'Fingers', 5, 10, 10, { kind: 'hang', unit: 'sec', bw: true, rest: 120, secs: 12, setup: 420, step: 2.5, load: ['grip', 'elbow'], effort: 'Keep a few seconds in reserve on every hang.', cue: 'Edge about one finger pad deep (18 to 22 mm). Sets 1 to 3 half crimp, sets 4 and 5 open hand. Add weight only when all 5 are clean and pain-free.' });
const oneArm = () => big('one-arm', 'Assisted one-arm pull-up', 'Lats', 3, 2, 4, { uni: true, assist: true, secs: 15, rest: 150, setup: 180, load: ['grip', 'elbow', 'shoulder'], cue: 'Free hand on a strap or band. Log how much help you used. When both arms get 3 sets of 4, use less help. Log the weaker arm.' });

const gi = { id: 'gi', name: 'Gi class', club: true, time: 'evening', fields: [['minutes', 'Minutes'], ['rounds', 'Rounds']], guide: () => 'One round with light grips and slow, steady breathing. Gi grips count as finger work.' };
const openMat = {
  id: 'open-mat', name: 'Open mat', club: true, time: 'evening', fields: [['rounds', 'Rounds'], ['faded', 'Round your pace dropped']],
  guide: (w) => (w % 5 === 0 ? '3 easy rounds.' : w <= 2 ? '3 to 4 rounds at about 60 to 70% effort.' : w <= 4 ? '4 to 5 rounds, 1 of them hard.' : w <= 8 ? '5 to 6 rounds, every second one hard.' : '6 or more rounds, 3 of them hard.'),
};
const bike = {
  id: 'bike', name: 'Bike', time: 'around midday', fields: [['minutes', 'Minutes'], ['heart', 'Average heart rate']],
  guide: (w) => (w % 5 === 0 ? '20 min easy.' : w <= 2 ? '25 min easy. You should be able to talk.' : w <= 4 ? '30 min easy. You should be able to talk.' : `5 min easy, ${w <= 8 ? 8 : 10} x 1 min hard with 1 min easy between, 5 min easy.`),
};
const climb = { id: 'climb', name: 'Climbing', club: true, fields: [['minutes', 'Minutes'], ['grade', 'Hardest grade (V)']], guide: (w) => (w % 5 === 0 ? 'Light week: easy climbs only.' : 'Your main climbing day. Stop while your fingers still feel strong.') };
const climbEasy = { ...climb, time: 'afternoon', guide: () => 'Easy day: good technique on big holds, at least two grades under your best. Finish a couple of hours before class. If three sessions is too much, drop the bike.' };

export const PLAN = {
  mon: { before: 'push', after: 'push', name: 'Anterior A', color: 'red', plate: 88, doneBy: '16:00', extras: [gi], blocks: [
    { name: 'Lifting', items: [incline(), big('dip', 'Weighted dip', 'Chest', 3, 5, 8, { bw: true, load: ['shoulder', 'elbow'], cue: 'Lean forward, elbows slightly out, go to a depth your shoulders like.', alts: ['Decline machine press'] }), squat(), legExt(), lateral(), overhead(), crossbody(), adductor(), crunch()] }] },
  tue: { before: 'pull', after: 'pull', name: 'One-arm and Posterior A', pausedName: 'Hangs, one-arm and Posterior A', color: 'blue', plate: 80, blocks: [
    // Only until climbing starts. After that Wednesday's climb takes this place in the finger budget.
    { name: 'Fingers', pausedOnly: true, note: 'Skip these if your fingers are stiff.', items: [hangs()] },
    { name: 'One-arm pull-up', items: [oneArm()] },
    { name: 'Lifting', items: [big('pull-up', 'Weighted pull-up', 'Lats', 2, 3, 5, { bw: true, load: ['grip', 'elbow'], cue: 'Dead hang to chin over the bar. No swing.' }), row(), hinge(), legCurl(), rear(), lift('incline-curl', 'Incline curl', 'Biceps', 2, 8, 12, { step: 2.5, load: ['elbow'], cue: 'Lie back on an incline bench so your arms hang behind your body. Keep the elbows there.', alts: ['Cable curl, arm behind you'] }), calf()] }] },
  wed: { before: 'wall', after: 'legs', name: 'Bike, easy climb and gi class', pausedName: 'Bike', color: 'green', plate: 58, extras: [bike, climbEasy, gi], note: 'No lifting today.' },
  thu: { before: 'pull', after: 'pull', name: 'One-arm and Posterior B', color: 'blue', plate: 80, blocks: [
    { name: 'One-arm pull-up', pausedNote: '', note: 'Skip this if your fingers or elbows are stiff from yesterday\u2019s climb and class.', items: [oneArm()] },
    { name: 'Lifting', items: [narrowRow(), flap(), hinge(), legCurl(), rear(), lift('preacher-curl', 'Preacher hammer curl', 'Biceps', 2, 8, 12, { part: 'Brachialis and brachioradialis', step: 2.5, load: ['elbow', 'grip'], cue: 'Upper arm on the pad, thumbs up. Palm down hits the forearm side harder but is rougher on elbows after hangs or gi.', alts: ['Reverse curl', 'Hammer curl'] }), calf()] }] },
  fri: { before: 'push', after: 'push', name: 'Anterior B', color: 'red', plate: 88, doneBy: '16:00', extras: [openMat], blocks: [
    { name: 'Lifting', items: [incline(), lift('pec-fly', 'Pec fly', 'Chest', 3, 8, 12, { load: ['shoulder'], cue: 'Hug a barrel. Open until you feel a stretch, not a pinch.' }), big('shoulder-press', 'Shoulder press', 'Front delts', 1, 5, 8, { load: ['shoulder'], cue: 'Machine, elbows slightly forward.' }), squat(), legExt(), lateral(), jm(), underhand(), katana(), adductor(), crunch()] }] },
  sat: { name: 'Full rest', color: 'white', plate: 44, note: 'Nothing today. Eat, sleep, walk.' },
  sun: { before: 'climb', after: 'pull', name: 'Hangs and climbing', pausedName: 'Hangs', color: 'yellow', plate: 66, extras: [climb], blocks: [{ name: 'Fingers', pausedNote: 'Skip them if your fingers are stiff.', note: 'Do these before climbing. Skip them if your fingers are stiff.', items: [hangs()] }] },
};

// Daily routines around the training. mins = rough time for the item. startWeek works as it does for lifts.
const step = (id, name, dose, mins, cue, o = {}) => ({ id, name, dose, mins, cue, ...o });
const couch = step('couch', 'Couch stretch', '2 \u00d7 45 s each side', 3, 'Back shin up a wall or couch, other foot in front. Squeeze the glute of the back leg and stay tall. You should feel the front of the hip, not the lower back.');
const frog = step('frog', 'Frog stretch', '2 \u00d7 60 s', 2, 'Hands and knees, knees wide, shins parallel. Sit your hips back slowly with a flat back. Back off if the knees or the front of the hips pinch.');
const squatHold = step('squat-hold', 'Deep squat hold', '45 s', 1, 'Heels down, hold a door frame if you need to. Go only as low as your back stays long, and breathe.', { startWeek: 3 });
const pullApart = step('pull-apart', 'Band pull-apart', '15 reps', 1, 'Arms straight at shoulder height, pull the band to your chest and return slowly. Use a light band. No band: do 10 slow arm circles each way.');
const scapPull = step('scap-pull-up', 'Shoulder blade pull-up', '2 \u00d7 5', 1, 'Hang from the bar with straight arms. Pull only your shoulder blades down, pause, let them rise. The elbows never bend. Keep a foot on a box if it feels heavy.');
const legSwings = step('leg-swings', 'Leg swings', '10 each way, each leg', 1, 'Hold something. Swing forward and back, then side to side, a little higher each time. Move at the hip and keep your lower back still.');
const fingerRamp = step('finger-ramp', 'Easy finger hangs, feet on the floor', '4 \u00d7 10 s', 2, 'Big edge first, most of your weight on your feet. Take a bit more weight each time, but stop well short of hard. Skip hangs and hard gripping today if a finger hurts.');
const wall = 'Do this right before you climb. Take your time and build up slowly, because your fingers take the most load.';
const hangFirst = 'Do this first. Take your time and build up slowly, because your fingers take the most load.';
const wallWarmUp = (club) => [
  { ...pullApart, club }, { ...scapPull, club }, { ...legSwings, club: true }, { ...fingerRamp, club },
  step('easy-climb', 'Easy climbing', '10 min', 10, 'After your hangs, on days you have them. Big holds and easy routes first, then one grade harder at a time. Keep hard crimps and big jumps for when you feel warm. The video shows a full warm-up, so pick what you need.', { club: true }),
];
export const ROUTINES = {
  before: { name: 'Warm-up', names: { wall: 'Climbing warm-up' }, notes: { climb: hangFirst, wall }, note: 'Do this right before you start. After it, build up to your first big lift: about 8 reps at half the weight, 4 at 70%, 2 at 85%. Save long stretches for after.', push: [
    pullApart,
    step('scap-push-up', 'Shoulder blade push-up', '10 reps', 1, 'Push-up position, elbows locked. Let your chest sink between your shoulder blades, then push the floor away. Knees down is fine.'),
    legSwings,
    step('easy-squat', 'Slow bodyweight squat', '10 reps', 1, 'Three seconds down, stand up normally. Go as low as you can without your lower back rounding.'),
  ], pull: [
    pullApart, scapPull, fingerRamp,
    step('hinge-drill', 'Hip hinge with a stick', '10 reps', 1, 'Hold a broomstick along your back so it touches your head, upper back and tailbone. Push your hips back and keep all three touching. Same shape as your hinge later.'),
  ], climb: wallWarmUp(false), wall: wallWarmUp(true) },
  gi: { name: 'Jiu-jitsu warm-up', note: 'Do this before class, on the mat if you can. If your coach runs a full warm-up, do the first two and join in. Start your first round light.', items: [
    legSwings,
    step('hip-switch', '90/90 hip switch', '8 each side', 1, 'Sit with both knees bent and your hands on the floor behind you. Turn both knees to one side, then the other. Keep your chest tall and do not slump.'),
    step('bridge', 'Bridge', '8 each side', 1, 'On your back, feet close to your hips. Drive your hips up and turn over one shoulder. Push from the feet and glutes, not by arching your lower back.'),
    step('shrimp', 'Shrimp (hip escape)', '10 each side', 1, 'On your back, bridge a little, turn to one side and push your hips away from your feet. Start slowly.'),
    step('stand-up', 'Technical stand-up', '5 each side', 1, 'One hand and the other foot on the floor, lift your hips, swing the free leg back under you and stand. Keep your other hand up in front.'),
  ] },
  morning: { name: 'Morning', note: 'Walk first, then the floor. Your back is stiffest right after bed, so keep it flat and save toe touches for later in the day.', items: [
    step('walk', 'Walking pad', '15 min, brisk', 15, 'Fast, but you can still talk. Water first is fine, and so is no food. Eat first if you feel dizzy.', { field: ['minutes', 'Minutes walked', 15] }),
    step('child-rocker', 'Child rocker (GOATA)', '20 slow reps', 1, 'All fours, knees slightly out, big toes together, heels flared out. Keep shins and the tops of your feet on the floor. Rock your hips back toward your heels, chest up, then forward. Go back only as far as your lower back stays flat. Rolled towel under the ankles if they lift.'),
    step('toe-rocker', 'Toe-tuck rocker (GOATA)', '10 to 20 reps', 1, 'Same rock with your toes tucked under, on the balls of your feet, heels straight. It stretches the bottom of the foot hard. Pillow under your knees if it is too much.'),
    step('bow-hip', 'Bow hip stretch (GOATA)', '40 s each side', 2, 'From all fours, bring one shin under you and send the other leg back, like an easy pigeon. Turn your chest toward the front knee and sit back into the hip. Stop if the front knee hurts.'),
    step('shoulders', 'Shoulder circles', '10 each way, each arm', 1, 'Biggest slow circle you can make without your ribs or lower back moving. Gets the shoulders ready for pulling and pressing.'),
    step('side-rocker', 'Side-to-side rocker (GOATA)', '20 each side', 2, 'All fours, knees about two fists apart, heels out. Sit halfway back and sway your hips from side to side, loading each leg in turn.', { startWeek: 3 }),
  ] },
  after: { name: 'After training stretch', note: 'This builds flexibility. It will not make you less sore, so skip it before you skip sleep or food.', push: [
    couch,
    step('doorway', 'Doorway chest stretch', '2 \u00d7 45 s', 2, 'Forearms on the frame, elbows just below shoulder height, step through. Feel the chest, not the front of the shoulder.'),
    frog,
  ], pull: [
    step('lat', 'Lat stretch', '2 \u00d7 45 s each side', 3, 'Hold a post or the edge of a bench with one hand, thumb up, and sit your hips back and away. Breathe into your side. No hanging needed, so your fingers rest.'),
    step('forearm', 'Forearm stretch', '2 \u00d7 30 s each side', 2, 'Arm straight, palm up, gently pull the whole hand back. Pull on the palm, not on the fingertips. Skip it if a finger or elbow is sore.'),
    step('figure-four', 'Figure-four hip stretch', '60 s each side', 2, 'On your back, ankle over the other knee, pull that thigh in. Keep your tailbone on the floor.'),
  ], legs: [couch, frog, squatHold] },
  bed: { name: 'Before bed', note: 'Slow and easy. Do the hang first so your blood pressure has time to settle.', items: [
    step('decompress', 'Upside-down decompression', '2 to 3 \u00d7 1 min', 5, 'Check the bar and both ankle locks every time. Hang loose and breathe, no swinging or twisting. The video also shows upside-down crunches: skip those. Come up slowly, then sit for a minute before the next one. Never more than 3 minutes in one go. Come down straight away for a headache, blurry vision, eye pain, dizziness, or pain or tingling down a leg.', { warn: 'Skip it with high blood pressure, any eye, heart or circulation problem, a disc injury, an ear infection, or after alcohol or a big meal. Have someone in the house.' }),
    step('child-rocker', 'Child rocker (GOATA)', '20 slow reps', 1, 'Same as the morning, slower.'),
    step('hamstring', 'Lying hamstring stretch', '60 s each side', 2, 'On your back with a strap or belt around one foot. Raise the leg until you feel a mild pull, knee nearly straight. Ease off if it tingles or shoots down the leg.'),
    step('breathing', 'Slow breathing', '2 min', 2, 'On your back, in for 4 seconds, out for 6. Phone away after this.'),
  ] },
};

const pm = (n) => `https://europepmc.org/article/MED/${n}`;
// A YouTube how-to for every lift and routine step, by id. The tests fail if one is missing.
export const VIDEOS = {
  // Lifting
  'incline-press': 'whaV86_J6HY', squat: 'fE5BWPy7uRc', 'leg-extension': '8mrVVzqj9qk', 'lateral-raise': 'MKe2vF802nc', adductor: 'MLBm7i341Rw', crunch: '0kLWho-pEdQ',
  'triceps-overhead': 'GzmlxvSFE7A', 'triceps-katana': 'nVv1fZ0eL4E', 'triceps-underhand': 'wVoQMlUEuxM', 'triceps-jm': '6oaUT4GYHkw', 'triceps-crossbody': 'xzs9RTtt5y8',
  dip: '2i3o0bFZT_s', 'pec-fly': '3jYo5cMU3d4', 'shoulder-press': '3R14MnZbcpw', 'pull-up': 'HuuyDNGrCI8', 'wide-row': 'vD1L2SQ21ak', 'narrow-row': 'Lg_moHoZRMM', 'keenan-flap': 'w6pWZe6NRmo',
  hinge: '3VXmecChYYM', 'leg-curl': 'Wy1SwoY2aaQ', 'rear-delt': 'URcJcDpvyYg', 'calf-raise': 'SVtg-1loH4c', 'incline-curl': 'HhHHBj3qTJ4', 'preacher-curl': 'NRTIe-GHQVk',
  hangs: 'OOhN9u9sTzc', 'one-arm': 'XJfl85VGohg',
  // Warm-ups
  'pull-apart': 'stwYTTPXubo', 'scap-push-up': 'm1x3Q4ALX3o', 'scap-pull-up': 'kCoCVLZvI8E', 'leg-swings': 'RdL35MpuoQs', 'easy-squat': 'P-yaD24bUE8', 'finger-ramp': 'KsWXWtwvvlA',
  'hinge-drill': '45DQiwq4oKk', 'easy-climb': 'Lfiyx_DNl2w', 'hip-switch': 'qq_Z7sAmVrA', bridge: 'Qdn0gNR8PyU', shrimp: 'yiA-UfMxq8s', 'stand-up': 'yC_sSqO4Vx0',
  // Morning, after training and before bed
  walk: 'q3JYT_jKs7Y', 'child-rocker': 'oKWbEqy6GF4', 'toe-rocker': 'rJ7h6-wGl1Y', 'bow-hip': 'ZZ6AXrrYQAM', 'side-rocker': '8K-50XUxDx0', shoulders: 'CLWFwun1BfQ',
  couch: 'fHKndvWwenc', frog: '6-JQqiI_Plo', 'squat-hold': 'IHApHfNA2Ag', doorway: 'CEQMx4zFwYs', lat: 'Arr07oLSFlg', forearm: 'QiMiia4F7Xg', 'figure-four': 'Xb5gHdYtHnk',
  decompress: 'IgeUgBeuijs', hamstring: 'Il1L75v6gq0', breathing: 'iPUSygaoEGo',
};

export const GUIDE = [
  { title: 'Triceps: hitting each head', text: [
    'The leverage view, from TNF and YO: a still upper arm by your side works the long head, and pressing movements like the JM press and dips work the lateral and medial heads.',
    'The growth data disagrees on one point. In a 12-week MRI trial, overhead extensions beat arm-at-side extensions for every head: long +28.5% against +19.6%, lateral and medial +14.6% against +10.5%.',
    'So you do both positions. Monday has overhead and cross-body work, with dips covering the lateral and medial heads. Friday has underhand and katana extensions, plus a JM press from week 3 if your elbows feel fine.',
    'No growth trial was found for cross-body, underhand, katana or JM press on their own. Those picks rest on mechanics and lifters\u2019 experience.'],
    links: [['Overhead against neutral extension trial', pm(35819335)], ['Bench against lying extension trial', pm(32149887)], ['TNF on triceps', 'https://www.youtube.com/watch?v=5AEI61YHZLg'], ['YO on triceps', 'https://www.youtube.com/watch?v=seEbNR2CmfU']] },
  { title: 'Science-based claims, checked', text: [
    'One or two sets per exercise: fine per exercise, weak as a cap for a whole muscle. More weekly sets grow more, with smaller returns each time.',
    '4 to 8 reps is best: true for strength, not for size. Size is similar across loads when sets go close to failure.',
    'Stop 0 to 2 reps short: supported for size.',
    'Long rests: supported. Small benefit above 60 seconds, and 3 minutes beat 1 minute for strength.',
    'The stretch grows more: overstated as a rule. It holds up for seated leg curls and standing calf raises.',
    'Neuromechanical matching: a plausible theory, but shown in breathing muscles and it clashes with the overhead triceps result.',
    'Machines and single-arm cable setups: a fair preference. They grow about as much as free weights and two-arm lifts.'],
    links: [['Weekly sets', pm(41343037)], ['Load and size', pm(33433148)], ['Distance from failure', pm(38970765)], ['Rest between sets', pm(39205815)], ['Longer muscle lengths', pm(40570881)], ['Neuromechanical matching', pm(30985474)]] },
  { title: 'Other muscles', text: [
    'Seated leg curls grew hamstrings more than lying (+14% against +9%).',
    'Leaning back on leg extensions grew the rectus femoris more. The outer quad did not care.',
    'Incline curls and preacher curls grow different parts of the arm, so you get one on each pulling day.',
    'Tuesday\u2019s row is wide for the upper back. Thursday\u2019s is tucked for the lats.',
    'Keenan flaps replace pullovers. The cuff gives your fingers and elbows a break. Some coaches argue they mainly train the teres major.'],
    links: [['Seated against lying leg curl', pm(33009197)], ['Leg extension hip angle', pm(39699974)], ['Incline against preacher curl', pm(42829982)], ['Keenan flap setup', 'https://www.youtube.com/watch?v=w6pWZe6NRmo']] },
  { title: 'Warming up', text: [
    'Before training you want to be warm and moving. In a review of 31 upper-body studies, active warm-ups with some load did the most for strength and power.',
    'Short stretches barely matter, but holding one for over 60 seconds a muscle cost about 4 to 7.5% of strength. That is why the long ones come after.',
    'That review found no studies on whether an upper-body warm-up prevents injury, and no finished trial turned up for a jiu-jitsu or climbing warm-up. The exercises here are coaching judgment.',
    'Fingers get their own steps because hangs and climbing load them hard from the first pull.'],
    links: [['Upper-body warm-up review', pm(25694615)], ['Stretching before training', 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6895680/']] },
  { title: 'Morning, GOATA and stretching', text: [
    'GOATA came from watching slow-motion video of athletes who rarely got hurt. Its idea is to move with your weight on the back of the body, hips behind the ribs and the inside ankle bone high.',
    'No published study has tested GOATA. The injury claims come from the people who sell it. The rockers are still a gentle way to work ankles, feet and hips, so they earn a few minutes as mobility work.',
    'Keep your lifting technique as it is, and do not force a new walking style at speed.',
    'Walk before you bend. Discs hold more fluid in the early morning, and people with ongoing back pain hurt less when they avoided bending then.',
    'Walking before food does not burn more body fat over time than walking after food. Do it because it is easy cardio you actually do.',
    'Stretching after training did not reduce soreness or speed up strength recovery in 11 small trials. It does build flexibility, with gains levelling off at about 10 minutes a week for each muscle.',
    'Lifting through a full range builds about as much flexibility as stretching, so the stretches here cover what your lifts miss.'],
    links: [['GOATA child rocker', 'https://www.goatamovement.com/childrocker'], ['Morning bending and back pain', pm(9854759)], ['Fasted against fed cardio', pm(25429252)], ['Stretching after training', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8133317/'], ['How much stretching', pm(39614059)], ['Lifting against stretching', pm(33917036)]] },
  { title: 'Looking after your lower back', text: [
    'Rate lower back pain in Check in. At 3/10 or more, squats, hinges and crunches come out for the day.',
    'Discs often settle without surgery. On scans, about 13% of bulges shrank, against 41% of protrusions and 70% of extrusions, so a back can feel fine whether or not the scan has changed.',
    'Exercise lowers the chance of back pain coming back. Keep lifting, keep the back flat on hinges, and add weight slowly.',
    'Early-morning bending is the one to avoid, so the morning steps keep your back flat.'],
    links: [['How often discs shrink', pm(25009200)], ['Exercise and back pain coming back', pm(20091596)], ['Morning bending and back pain', pm(9854759)]] },
  { title: 'Hanging upside down safely', text: [
    'It does open up the lower back a little: 0.3 to 4 mm on X-ray. Nobody has shown that this lasts, and the evidence that it helps back pain is weak.',
    'In healthy young adults, hanging by the ankles took blood pressure from about 110/77 to 130/90 and doubled the pressure inside the eyes. Both came back down on standing up.',
    'In a study of 20 people with back pain, using sessions of up to 20 minutes, three got lasting headaches and three got lasting blurred vision.',
    'So keep each hang to about a minute, 3 at the very most, and stop at any warning sign.'],
    links: [['Eye and blood pressure upside down', pm(6517124)], ['X-rays and side effects', pm(3155939)], ['Gravity boots in healthy adults', pm(18802266)]] },
  { title: 'Effort and adding weight', text: ['Big lifts stop 1 to 2 reps short of failure. Smaller lifts go to 0 or 1 short.', 'For the first two weeks, keep 2 reps in the tank on triceps work. It is new volume for your elbows.', 'When every set reaches the top of its range, the app adds the smallest step.', 'Four weeks build and the fifth is light: half the sets and no hangs.'] },
];
