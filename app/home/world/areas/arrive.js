// app/home/world/areas/arrive.js: A PLACE COMES IN WHILE NOBODY LOOKS AT IT, with no DOM and no three.js. node --test app/test/world-arrive.test.js
//
// A place out there is made for seconds and then stood there from one picture to the next, a dam behind an arch where there was red rock. Here what is ready waits until the eye does not see it:
// it lies outside the picture, or the picture itself is another one (a cut of the idle cameras). He turns, and it has always been there.
//
//   const arrive = createArrivals({ now, soft })   soft: veil.js's, or null
//     arrive.wait({ x, y, z, r, near, show })   a ball round what is ready, m; near: the distance from which its close version is drawn; show(how) is called once, when it may be seen from the next picture on; how: tell.js says the words
//     arrive.look(camera)                       once a frame, before the scene is drawn: { matrixWorld, matrixWorldInverse, projectionMatrix }, three's own
//     arrive.all()                              shows whatever still waits
//     arrive.waiting()                          how many
//
// ONE A FRAME, the oldest first, but at a cut all of them: the whole picture is new, and a place missing from it would come in within it.
// BEFORE A RESTING EYE IT COMES IN SOFTLY. Once the eye has not stirred for STILL ms and a place has waited SOON ms, a veil (veil.js: the picture as it was) is laid, up to FEW places are shown under it, one a frame,
// and the veil fades. If the eye stirs it is dropped, and what has not come yet waits again.
// NOT FOR EVER. Where there is no veil, an eye that is CLOSE gets the place at once, whether it moves or stands: he went there to see it, and bare sand is worse than a place that comes in. One that rests on the spot from far off gets
// it after REST ms, and one on its way (it has gone further than ROAM from where it was when the place was ready) after AWAY ms. And what the eye stands in the middle of can never lie outside its picture: that one comes while the eye turns.
export const REST = 60000, AWAY = 4000, ROAM = 60;   // ms; ms; m
export const SOON = 1500, STILL = 500, FEW = 3;   // ms; ms; places under one veil
export const CUT = { m: 5, turn: Math.cos(15 * Math.PI / 180) };   // from one frame to the next further than any hand or flight goes: another picture
const TURNS = Math.cos(0.15 * Math.PI / 180), WIDE = 1.03;   // a turn in one frame that hides a small change; the picture's edge, a little wider than it is

/** does a ball lie outside the picture? w: matrixWorldInverse, p: projectionMatrix (their elements) */
export function outside({ x, y, z, r }, w, p) {
  const X = w[0] * x + w[4] * y + w[8] * z + w[12], Y = w[1] * x + w[5] * y + w[9] * z + w[13], far = -(w[2] * x + w[6] * y + w[10] * z + w[14]);   // far: before the eye
  if (far < -r) return true;
  const past = (v, scale) => { const t = WIDE / scale; return (Math.abs(v) - far * t) / Math.hypot(1, t) > r; };   // m past the slanting side of the picture
  return past(X, p[0]) || past(Y, p[5]);
}

export function createArrivals({ now = () => performance.now(), soft = null } = {}) {
  let line = [], veil = null, stirred = now(); const was = { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0, had: false };
  const go = (q, how) => { line = line.filter((o) => o !== q); q.show(how); };
  return { wait: (q) => { line.push({ ...q, from: now(), at: null }); }, waiting: () => line.length, all: () => { for (const q of [...line]) go(q, 'asked'); },
    look({ matrixWorld: { elements: m }, matrixWorldInverse: { elements: w }, projectionMatrix: { elements: p } }) {
      const x = m[12], y = m[13], z = m[14], dx = -m[8], dy = -m[9], dz = -m[10], went = Math.hypot(x - was.x, y - was.y, z - was.z), same = dx * was.dx + dy * was.dy + dz * was.dz, had = was.had, t = now(), stirs = !had || went > 1e-4 || Math.abs(dx - was.dx) + Math.abs(dy - was.dy) + Math.abs(dz - was.dz) > 1e-6;
      Object.assign(was, { x, y, z, dx, dy, dz, had: true }); if (stirs) { stirred = t; if (veil) { veil = null; soft.drop(); } else if (soft && !soft.can()) soft.drop(); }
      if (veil) { if (!veil.lies) { if (t - veil.from > STILL) { veil = null; soft.drop(); } return; } const q = veil.of.find((o) => line.includes(o)); if (q) go(q, 'soft'); else { veil = null; soft.uncover(); } return; }
      if (!line.length) return;
      if (had && (went > CUT.m || same < CUT.turn)) { for (const q of [...line]) go(q, 'cut'); return; }
      for (const q of line) { if (!q.at) q.at = [x, y, z]; const d = Math.hypot(q.x - x, q.y - y, q.z - z), on = Math.hypot(x - q.at[0], y - q.at[1], z - q.at[2]) > ROAM;
        const how = outside(q, w, p) ? 'unseen' : (d < q.r && had && same < TURNS) ? 'turning' : d < (q.near || 0) ? 'close' : t - q.from > REST ? 'rested' : on && t - q.from > AWAY ? 'passing' : null; if (how) { go(q, how); return; } }
      if (!soft || t - stirred < STILL || !soft.can()) return; const of = line.filter((q) => t - q.from >= SOON).slice(0, FEW); if (!of.length) return;
      const mine = veil = { of, lies: false, from: t }; soft.cover(() => { mine.lies = true; }); } };
}
