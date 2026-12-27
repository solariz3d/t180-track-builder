// app/home/world/areas/town_streets/cloth.js: WHAT OF A LOT WEARS THE HOUSES' SHEET (panels.js; baked by tools/blender/town_homes/). A Skin (house.js) that lays boards, stones and iron on it as they are drawn, and stands
// the houses made in Blender among them. What the sheet has no picture of (the yard's earth, panes and lamps, wires, washing) stays with home.js, in the same Skin.
//   bodyOf(part) -> a house of the file laid out plainly, once
//   new Cloth(plane)      .stand(body, { x, y, z, flip, wear, lit, chance })   puts one down in the frame the hand is in. flip -1: mirrored. wear: { wall, wallPaint, roof, roofPaint, trim, door, old }, lit: a bit a window
//                         .foot                 how high over the plane the ground lies under what is drawn next: sand gathers there
//                         .c                    what lies on the sheet: p, n, u, a (paint [r, g, b, k], kit/baked.js), f (foot), ix
//   clothShape(c, THREE)  its geometry, with aPaint and aFoot at every point
import { Skin, KIND } from './house.js';
import { PANELS, SIDE, place } from './panels.js';

export const SLOT = ['own', 'wall', 'trim', 'door', 'roof', 'glass', 'bulb', 'stone'];
// what the sheet's grey is times to be 1, for what takes paint; for the rest its own mean colour, so that a tone asked for can be told from it
const GREY = { laps: 2.05, batten: 2.2, stucco: 2, fair: 1.95, worn: 2, door: 2, shingle: 2.05, tin: 2.45 }, MEAN = { grey: [0.177, 0.14, 0.108], beam: [0.102, 0.072, 0.052], yardstone: [0.3, 0.233, 0.169], yardconcrete: [0.334, 0.272, 0.208], ties: [0.107, 0.073, 0.051] };
export const PAINTED = new Set(['laps', 'batten', 'stucco']);   // walls that take a paint; raw boards, cut stone and rough stone keep their own colour
// at noon the sun here burns pale things to one white: how much of its own brightness each keeps
const NOON = { paint: 0.8, yardstone: 0.6, yardconcrete: 0.62, ties: 0.85, grey: 0.85, beam: 0.9, own: 0.72, stone: 0.66 };
const NAME = Object.fromEntries(Object.entries(KIND).map(([k, v]) => [v, k])), light = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
// a kind of home.js -> [panel, how a face lies on it: 'strip' its width is the strip's, 'high' its v is the height over the ground, 'free' as it is]
function panelOf(kind, tone) { const k = Math.floor(kind + 0.02), worn = kind - k; switch (NAME[k]) { case 'paint': return [worn < 0.36 ? 'fair' : 'worn', 'strip', true]; case 'wood': return [light(tone) < 0.12 ? 'beam' : 'grey', 'strip', false]; case 'stone': return ['yardstone', 'low', false]; case 'stucco': return ['yardconcrete', 'low', false]; case 'batten': return ['batten', 'high', true]; case 'tin': return ['tin', 'free', true]; default: return null; } }
const held = (v, a, b) => Math.max(a, Math.min(b, v));

// a piece of a face between two u, its other numbers in step
function between(pts, a, b) { let out = pts; for (const [at, s] of [[a, 1], [b, -1]]) { const src = out; out = []; for (let i = 0; i < src.length; i++) { const p = src[i], q = src[(i + 1) % src.length], f = s * (p[3] - at), g = s * (q[3] - at); if (f >= -1e-7) out.push(p); if ((f > 1e-7 && g < -1e-7) || (f < -1e-7 && g > 1e-7)) { const t = f / (f - g); out.push(p.map((v, k) => v + (q[k] - v) * t)); } } if (out.length < 3) return []; } return out; }

export class Cloth extends Skin {
  constructor(plane) { super(plane); this.foot = 0; this.c = { p: [], n: [], u: [], a: [], f: [], ix: [] }; }
  get tris() { return (this.ix.length + this.c.ix.length) / 3; }
  // one flat piece on the sheet: pts [x, y, z, u, v, open] where the hand is, against the clock
  laid(panel, paint, k, pts) { const { p: P, n: N, u: U, a: A, f: F, ix } = this.c, w = pts.map((q) => this.spot(q[0], q[1], q[2])), [a, b, c] = w, e = b.map((v, i) => v - a[i]), f = c.map((v, i) => v - a[i]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n), o = P.length / 3; if (!(l > 1e-9)) return;
    w.forEach((v, i) => { const h = this.plane(v[0], v[2]), q = pts[i], s = q[5]; P.push(v[0], v[1] + h, v[2]); N.push(n[0] / l, n[1] / l, n[2] / l); U.push(...place(panel, q[3], q[4])); A.push(paint[0] * s, paint[1] * s, paint[2] * s, k); F.push(this.foot + h); }); for (let i = 2; i < w.length; i++) ix.push(o, o + i - 1, o + i); }
  face(kind, tone, pts, uv, q = 1, seed = this.chance()) {
    const to = panelOf(kind, tone); if (!to) { super.face(kind, tone, pts, uv, q, seed); return; }
    const [panel, way, paints] = to, [, , , , W, H] = PANELS[panel], us = uv.map((t) => t[0]), vs = uv.map((t) => t[1]), u0 = Math.min(...us) - seed * W, v0 = Math.min(...vs), span = Math.max(...vs) - v0, room = way === 'strip' ? H - 0.01 : H, fit = way === 'high' ? 1 : span > room ? room / span : 1, lift = way === 'high' ? 0 : (room - span * fit) * (way === 'strip' ? seed : 0);
    const paint = tone.map((v, i) => (paints ? v * NOON.paint : held(v / MEAN[panel][i], 0.6, 1.15) * NOON[panel])), all = pts.map((p, i) => [...p, us[i] - u0, way === 'high' ? vs[i] : (vs[i] - v0) * fit + lift, Array.isArray(q) ? q[i] : q]), end = Math.max(...all.map((t) => t[3])), cuts = [0]; for (let k = Math.floor(seed + 1e-6) + 1; k * W < end - 1e-4; k++) cuts.push(k * W); cuts.push(end + 1);
    for (let i = 0; i + 1 < cuts.length; i++) { const some = cuts.length === 2 ? all : between(all, cuts[i], cuts[i + 1]); if (some.length < 3) continue; const t = Math.floor((some.reduce((s, r) => s + r[3], 0) / some.length) / W); this.laid(panel, paint, paints ? GREY[panel] : 0, some.map((r) => { const s = r[3] - t * W; return [r[0], r[1], r[2], t & 1 ? W - s : s, r[4], r[5]]; })); }
  }
  stand(B, { x = 0, y = 0, z = 0, flip = 1, wear: w, lit = 0, chance = 0 }) {
    const { p: P, n: N, u: U, a: A, f: F, ix } = this.c, o = P.length / 3, [fx, fy, fz, c, s] = this.f, move = (from, to) => [(PANELS[to][0] - PANELS[from][0]) / SIDE, (PANELS[from][1] - PANELS[to][1]) / SIDE], still = [0, 0];
    const wall = w.wall === 'laps' ? still : move('laps', w.wall), roof = w.roof === 'shingle' ? still : move('shingle', w.roof), trim = w.old ? move('fair', 'worn') : still, shade = 0.94 + 0.12 * chance;
    const sun = (c, k) => c.map((v) => v * k), dress = [[sun([1, 1, 1], NOON.own), 0, still], PAINTED.has(w.wall) ? [sun(w.wallPaint, NOON.paint + 0.06), GREY[w.wall], wall] : [sun(w.wallPaint, NOON.own), 0, wall], [sun(w.trim, NOON.paint), w.old ? GREY.worn : GREY.fair, trim], [w.door, GREY.door, still], [sun(w.roofPaint, 0.9), GREY[w.roof], roof], null, null, [sun([1, 1, 1], NOON.stone), 0, still]];
    const laps = PANELS.laps, onLaps = (u, v) => u * SIDE < laps[2] && (1 - v) * SIDE < laps[3];   // of a wall only what lies on the lapped boards changes with the kind; battens and scales stay
    for (let i = 0; i < B.count; i++) { const X = flip * B.p[3 * i], Y = B.p[3 * i + 1], Z = B.p[3 * i + 2], a = x + X, b = z + Z, wx = fx + a * c + b * s, wz = fz - a * s + b * c, h = this.plane(wx, wz), nx = flip * B.n[3 * i], nz = B.n[3 * i + 2], slot = B.slot[i], open = B.open[i], u = B.u[2 * i], v = B.u[2 * i + 1]; P.push(wx, fy + y + Y + h, wz); N.push(nx * c + nz * s, B.n[3 * i + 1], nz * c - nx * s); F.push(fy + y + h);
      let d = dress[slot]; if (!d) { U.push(0, 0); A.push(0, 0, 0, 0); continue; } let [paint, k, m] = d; if (slot === 1 && !onLaps(u, v)) { k = GREY.batten; m = still; paint = w.oddPaint ? sun(w.oddPaint, NOON.paint) : paint; } if (slot === 2 && w.old && !((1 - v) * SIDE > PANELS.fair[1] && (1 - v) * SIDE < PANELS.worn[1] && u * SIDE > PANELS.fair[0])) m = still; if (slot === 4 && u * SIDE > PANELS.fair[0] && (1 - v) * SIDE > PANELS.tin[1] + 512) { k = GREY.worn; m = still; }
      const q = open * shade; U.push(u + m[0], v + m[1]); A.push(paint[0] * q, paint[1] * q, paint[2] * q, k); }
    for (const t of B.solid) ix.push(o + B.ix[t], o + B.ix[flip < 0 ? t + 2 : t + 1], o + B.ix[flip < 0 ? t + 1 : t + 2]);
    // the panes and the lamp by the door are home.js's
    const at = (i) => [x + flip * B.p[3 * i], y + B.p[3 * i + 1], z + B.p[3 * i + 2]];
    for (const l of B.panes) { const q = flip < 0 ? [...l].reverse() : l, n = B.window[l[0]]; super.face(KIND.glass, w.trim, q.map(at), q.map((i) => [B.u[2 * i], B.u[2 * i + 1]]), n < 15 && (lit >> n) & 1 ? 1 : 0, (n * 0.6180339 + chance * 7.31) % 1); }
    for (const t of B.lamp) { const q = [B.ix[t], B.ix[flip < 0 ? t + 2 : t + 1], B.ix[flip < 0 ? t + 1 : t + 2]]; super.face(KIND.bulb, [1, 0.7, 0.38], q.map(at), [[0, 0], [1, 0], [1, 1]], lit & 1 ? 1 : 0, 0.5); }
  }
}

export function bodyOf(part) { const g = part.prims[0].geometry, { position: p, normal: n, uv, color } = g.attributes, count = p.count, B = { count, p: new Float32Array(count * 3), n: new Float32Array(count * 3), u: new Float32Array(count * 2), open: new Float32Array(count), slot: new Uint8Array(count), window: new Uint8Array(count), ix: Uint32Array.from(g.index.array), solid: [], panes: [], lamp: [] };
  for (let i = 0; i < count; i++) { B.p.set([p.getX(i), p.getY(i), p.getZ(i)], 3 * i); B.n.set([n.getX(i), n.getY(i), n.getZ(i)], 3 * i); B.u.set([uv.getX(i), uv.getY(i)], 2 * i); B.open[i] = color.getX(i); B.slot[i] = Math.round(color.getY(i) * 15); B.window[i] = Math.round(color.getZ(i) * 15); }
  const glass = []; for (let t = 0; t < B.ix.length; t += 3) { const s = SLOT[B.slot[B.ix[t]]]; if (s === 'glass') glass.push([B.ix[t], B.ix[t + 1], B.ix[t + 2]]); else (s === 'bulb' ? B.lamp : B.solid).push(t); }
  // the two halves of a pane are one again
  while (glass.length) { const a = glass.shift(), k = glass.findIndex((b) => b.filter((i) => a.includes(i)).length === 2); if (k < 0) throw new Error(`town: half a pane in ${part.name}`); const b = glass.splice(k, 1)[0], other = b.find((i) => !a.includes(i)), lone = a.findIndex((i) => !b.includes(i)); B.panes.push([a[lone], a[(lone + 1) % 3], other, a[(lone + 2) % 3]]); }
  return B; }

export function clothShape(c, THREE, at = [0, 0, 0]) { const g = new THREE.BufferGeometry(), n = c.p.length / 3, P = new Float32Array(c.p), N = new Int8Array(4 * n), F = new Float32Array(c.f); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { P[3 * i + k] -= at[k]; N[4 * i + k] = Math.round(127 * c.n[3 * i + k]); } F[i] -= at[1]; }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(c.u), 2)); g.setAttribute('aPaint', new THREE.BufferAttribute(new Float32Array(c.a), 4)); g.setAttribute('aFoot', new THREE.BufferAttribute(F, 1)); g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(c.ix) : new Uint32Array(c.ix), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
