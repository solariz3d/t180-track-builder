// needs.js: WHERE HE LOOKS AND WHERE HIS ROAD RUNS, told to the loader of the places (app/home/world/areas/index.js need), so that what he is about to see comes first. No DOM but the document's events.
//
//   openNeeds({ doc, areas }) -> { tell(pose, t), dispose() }
//     areas()        the loader, or null while there is none; one that has no need() is told nothing
//     tell(pose, t)  call it for every frame: pose { eye, target } in the world's metres, t in ms
const EVERY = 100, STEP = 40, CALM = 0.3;   // ms between two tellings; m between two points of the road; s: the speed is the mean over about this long, so one uneven frame is no flight

/** The road as { x, z } about every STEP metres, its last point with it; null where nothing is laid. */
export function roadOf(path) {
  const l = path && Array.isArray(path.samples) ? path.samples : [], out = []; let from = null;
  for (const [i, { pos }] of l.entries()) if (!from || i === l.length - 1 || Math.hypot(pos[0] - from[0], pos[2] - from[2]) >= STEP) { out.push({ x: pos[0], z: pos[2] }); from = pos; }
  return out.length ? out : null;
}

export function openNeeds({ doc, areas }) {
  const win = doc.defaultView; let road = null, was = null, at = 0, speed = 0, told = -Infinity;
  const take = (e) => { road = roadOf(e.detail && e.detail.path); };
  doc.addEventListener('t180:track', take); doc.dispatchEvent(new win.CustomEvent('t180:track-request', { detail: { reply: (track) => { road = roadOf(track && track.path); } } }));
  return {
    tell(pose, t) {
      const e = pose.eye, dt = (t - at) / 1000; if (was && dt > 0) { const v = Math.hypot(e[0] - was[0], e[1] - was[1], e[2] - was[2]) / dt; speed += (v - speed) * Math.min(1, dt / CALM); } was = [...e]; at = t;
      if (t - told < EVERY) return; const A = areas(); if (!A || typeof A.need !== 'function') return; told = t;
      const d = pose.target.map((v, k) => v - e[k]), n = Math.hypot(...d) || 1;
      A.need({ eye: { x: e[0], y: e[1], z: e[2] }, heading: { x: d[0] / n, y: d[1] / n, z: d[2] / n }, speed, road });
    },
    dispose: () => doc.removeEventListener('t180:track', take),
  };
}
