// app/home/world/areas/well/passage.js: THE ONE BEFORE: the way the last one went, kept as a short list, and the light that reads it back. Pure: no page, no clock of its own.
//
//   keeper({ step, turn, pause, most })   -> { add(t, x, z), passage() }   told each frame where somebody is (t in seconds, x and z in the world's metres), it keeps few places: one every `step`
//                                            metres, sooner where the way bends by `turn` metres off the straight, and both ends of a stop of `pause` seconds or more
//   a passage                             -> { p: [[t, x, z], ...] }, t from 0; null while it is no way at all (under two places)
//   where(passage, t)                     -> { x, z, pace }   where they were t seconds in, and how fast, m/s
//   light(passage, age)                   -> { x, z, t, pace, slow, still }   where the light is, and how far into their way (t, s), `age` seconds after they left. It goes their way over and over, at first at their own pace, then slower
//                                            and slower while nobody comes, and at last it stands where they stopped. It is worked out from the age alone, so it has moved on when one comes back,
//                                            and two who look at one moment see it at one place
// Nobody yet: there is no passage, and so no light. None is ever made up.
export const LASTS = 2 * 86400;   // s: the way it goes in all, in time as they spent it. After this many days it goes at 1/e of their pace; after some ten it has as good as stopped

export function keeper({ step = 12, turn = 1.5, pause = 2, most = 6000 } = {}) {
  let kept = [], since = [], stands = null, tail = null;   // since: the way since the last kept place, a step apart, however long somebody stands; tail: the last place told
  const last = () => kept[kept.length - 1], far = (a, b) => Math.hypot(a[1] - b[1], a[2] - b[2]);
  // how far the places since the last kept one lie off the straight from it to q
  const off = (q) => { const a = last(), dx = q[1] - a[1], dz = q[2] - a[2], l = Math.hypot(dx, dz); let most = 0; for (const s of since) most = Math.max(most, l < 1e-9 ? far(a, s) : Math.abs((s[1] - a[1]) * dz - (s[2] - a[2]) * dx) / l); return most; };
  const keep = (q) => { kept.push(q); since = []; if (kept.length > most) kept = kept.filter((_, i) => i === 0 || i === kept.length - 1 || i % 2 === 0); };   // too long: every second place goes, the ends stay
  return {
    add(t, x, z) { if (![t, x, z].every(Number.isFinite)) throw new Error(`the one before: no place at ${t}, ${x}, ${z}`); const q = [t, x, z]; if (!kept.length) { kept.push(q); stands = tail = q; return; }
      const before = tail; if (t <= before[0]) return;   // a frame drawn twice, or a clock set back
      if (far(stands, q) > 0.3) { if (before[0] - stands[0] >= pause) { if (last()[0] < stands[0]) keep(stands); if (last()[0] < before[0]) keep(before); } stands = q; }
      if (since.length && (far(last(), q) >= step || off(q) > turn)) keep(far(last(), q) >= step ? q : before); if (last()[0] < t && far(since[since.length - 1] || last(), q) > 0.3) since.push(q); tail = q; },
    passage() { const p = kept.length && tail[0] > last()[0] ? [...kept, tail] : kept; if (p.length < 2) return null; const t0 = p[0][0]; return { p: p.map(([t, x, z]) => [+(t - t0).toFixed(2), +x.toFixed(1), +z.toFixed(1)]) }; } }; }

export function where({ p }, t) { const n = p.length - 1; if (t >= p[n][0]) return { x: p[n][1], z: p[n][2], pace: 0 }; let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; if (p[m][0] <= t) a = m; else b = m; }
  const A = p[a], B = p[b], T = B[0] - A[0], k = Math.max(0, (t - A[0]) / T); return { x: A[1] + (B[1] - A[1]) * k, z: A[2] + (B[2] - A[2]) * k, pace: Math.hypot(B[1] - A[1], B[2] - A[2]) / T }; }

export function light(passage, age) { const D = passage.p[passage.p.length - 1][0], times = Math.max(1, Math.round(LASTS / D)), all = times * D, a = Math.max(0, age), gone = all * (1 - Math.exp(-a / all)), slow = Math.exp(-a / all), left = all - gone;
  // the last metre of a slowing thing takes for ever: under a tenth of a second of their way left, it is there
  if (left < 0.1) return { ...where(passage, D), t: D, pace: 0, slow: 0, still: true }; const w = where(passage, gone % D); return { ...w, t: gone % D, pace: w.pace * slow, slow, still: false }; }
