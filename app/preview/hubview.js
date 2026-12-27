// hubview.js: THE HUB'S OWN WORLD UNDER THE BUILDER'S ROAD. When the builder was opened from the hub it lies inside the hub's page (app/home/builderframe.js), and the world that stands there is drawn from the
// preview's camera onto the canvas under the road (app/home/world/lend.js). Nothing is read, built or compiled for it, so the land is there with the first frame. The same view as worldview.js gives, which is
// what the builder falls back to wherever there is no such hub.
//
//   openHubView({ canvas, hub, onFail }) -> Promise of the view; it rejects where the hub has no world to lend. hub: window.parent.T180BuilderFrame (builderframe.js)
// THE ONE DEVICE: when it is lost, both views are. The builder says so and goes on without the land; the hub makes its world anew when he goes back to it (hub.spoilt)
//     depthTiles() is empty: the hub gives its land's points back once the card has them, so the road goes by the depth picture alone
import { openWorldDepth } from './worlddepth.js';
import { openNeeds } from './needs.js';

const NEAR = 0.5, FAR = 20000;   // m: app/camera/math.js NEAR and FAR, as worldview.js has them: the two canvases must agree to the pixel
const FIRST = { eye: [-2300, 1500, 3900], at: [150, 0, 300] };   // m: worldview.js FIRST
const HAND = 500, AGAIN = 500, LAST = 2000, AFTER = 1500;   // ms: as worldview.js

export async function openHubView({ canvas, hub, onFail } = {}) {
  if (!canvas || !hub || typeof hub.world !== 'function' || typeof onFail !== 'function') throw new Error('hubview: needs a canvas, the hub\'s world and onFail');
  const take = await hub.world(), L = take({ canvas }), win = canvas.ownerDocument.defaultView;
  let closed = false, depth = null, picture = null, down = false, stands = false, handAt = -Infinity, actAt = -Infinity, poseWas = '', movedAt = 0, paintedAt = -Infinity, inAt = Infinity, asked = 0, calls = 0, draws = 0, standing = null;
  const hand = (e) => { handAt = performance.now(); if (e.type !== 'pointermove' && e.type !== 'blur') actAt = handAt; if (e.type === 'pointerdown') down = true; else if (e.type === 'pointerup' || e.type === 'pointercancel' || e.type === 'blur') down = false; };
  const HANDS = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'wheel', 'keydown', 'blur']; for (const t of HANDS) win.addEventListener(t, hand, { capture: true, passive: true });
  let needs = null; const dispose = () => { if (closed) return; closed = true; for (const t of HANDS) win.removeEventListener(t, hand, { capture: true }); if (needs) needs.dispose(); if (depth) depth.dispose(); L.back(); };
  try { L.lens(NEAR, FAR); depth = openWorldDepth({ device: L.device, turned: true }); } catch (e) { dispose(); throw e; }
  L.lost((why) => { hub.spoilt(); if (!closed) onFail(new Error(`the graphics device was lost (${why})`)); });

  L.rush(() => !stands && !down && performance.now() - actAt > AFTER);   // nobody needs even frames until every place stands: the loader works flat out while he neither presses nor flies
  needs = openNeeds({ doc: canvas.ownerDocument, areas: () => L.areas() });
  // the ground under a click is the hub's to answer; were it to fail there, the builder works it out itself, as it does over a world of its own (core/startarrow.js)
  let land = null, near = false; L.ground().then((ground) => { land = { ...L.land(), ground }; }, (e) => { console.error(`the hub does not tell the ground: ${e && e.message || e}`); land = L.land(); });
  const areas = () => L.areas(), settled = () => performance.now() - inAt > LAST;
  // a frame in which the camera stands: the world works on while places come in, and is drawn again now and then for them, never under a hand that is pressed (worldview.js rest)
  const rest = (t) => {
    if (settled()) return !down && paintedAt < inAt + LAST;
    if (!asked && t - movedAt > 200) { const n = asked = ++calls; areas().settled().then(() => { if (asked === n) inAt = performance.now(); }, (e) => { console.error(e); if (asked === n) inAt = performance.now(); }); }
    L.beat(); return !down && t - paintedAt > AGAIN; };
  const whole = (async () => { await areas().come(); stands = true; if (closed) throw new Error('the world was taken away');
    const out = [areas().info(), areas().stops()].flatMap((l) => (l ? Object.entries(l.failed) : [])); if (out.length) throw new Error(`left out of the world: ${out.map(([n, why]) => `${n} (${why})`).join(', ')}`); })();
  whole.catch(() => {});

  return {
    whole, first: FIRST,
    count: () => { const c = areas().count(); return { in: c.in + 1, of: c.of + 1 }; },
    draw(pose, w, h) {
      if (closed) throw new Error('hubview: drawn after it was disposed');
      if (!(Number.isInteger(w) && Number.isInteger(h) && w > 0 && h > 0)) throw new Error(`hubview: a canvas of ${w} x ${h} cannot be drawn`);
      if (![...pose.eye, ...pose.target, ...pose.up, pose.fov].every(Number.isFinite)) throw new Error('hubview: the camera pose is not finite');
      if (!near && !(near = L.nearing(pose.eye))) return;   // the first picture waits some frames for the land's tiles: made in one go they were a stop
      const t = performance.now(), key = [...pose.eye, ...pose.target, ...pose.up, pose.fov, pose.far || 0, w, h].join(' ');
      needs.tell(pose, t); L.hand(down || t - handAt < HAND);
      if (key !== poseWas) { poseWas = key; movedAt = t; asked = 0; inAt = Infinity; } else if (!rest(t)) return;
      L.draw(pose, w, h); draws++; paintedAt = t;
      depth.take(L.depth(), w, h); picture = { canvas: depth.canvas };
    },
    depthTiles: () => standing || (standing = []),
    depthPicture: () => picture,
    land: () => land,
    state: () => ({ settled: settled(), draws, calls: 0, compiles: 0, areas: areas().info(), stops: areas().stops() }),
    dispose,
  };
}
