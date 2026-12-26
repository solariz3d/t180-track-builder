// app/home/world/areas/farms/farplants.js: WHAT GROWS ON THE FARMS, FROM AFAR (far.js): the rows with fewer points, and every tree and palm in one piece. Pure but for THREE.
//
//   thinRows(strips, { most, off })   strips: index.js's rows, five points across at every five metres. Gives one strip set with three points across, and along the row only as
//                                     many as its line needs: at most `most` steps in one, and never more than `off` metres from where the row runs. Height and tone are the mean
//                                     of what is left out. uv.y starts at 0.3: over the five points a row is on the mean that far up in its leaves, and its shader goes by it
//   farTrees(THREE, { palms, fruit }) one geometry: position, normal, uv, color as leaves.js draws them, and aOwn, the plant's own two numbers. fruit, palms: [{ x, y, z, yaw, scale,
//                                     tone }], tone its number in its square (list.js), so a palm keeps the fullness it has near to
//   ownOf(n)                          those two numbers, as the leaves' shader works them out from n
import { rng } from '../aqueduct/mesh.js';
//   farPalm(), farOlive()             the same two for a joined list whose copies bring their own two numbers (the drive's beds), each a Leaves. One palm for all: it has every frond,
//                                     and uv.y the order they are lost in, as the near one has (plants.js), so the shader makes each as full as its numbers say. Both wear the
//                                     palms' material, so what is never lost, wood and the olive's leaves, has 0 there
import { Leaves } from './leaves.js';

const ACROSS = 5;
// thinSteps and treeSteps are the same in steps (whole(it) runs one to its end; soon(it, rest) with a rest between): all of the rows in one go held the hub's picture
export const whole = (it) => { for (;;) { const r = it.next(); if (r.done) return r.value; } };
export const soon = async (it, rest) => { for (;;) { const r = it.next(); if (r.done) return r.value; await rest(); } };
export const thinRows = (strips, how) => whole(thinSteps(strips, how));
export function* thinSteps(strips, { most = 8, off = 0.5 } = {}) {
  const out = { p: [], n: [], u: [], c: [], ix: [] };
  for (const G of strips) { yield;
    const n = G.p.length / 3 / ACROSS, at = (s, k, a) => G.p[(s * ACROSS + k) * 3 + a], linked = new Uint8Array(n); for (let i = 0; i < G.ix.length; i += (ACROSS - 1) * 6) linked[G.ix[i] / ACROSS] = 1;   // a station joined to the next one
    const strays = (a, b) => { for (let m = a + 1; m < b; m++) { const t = (at(m, 0, 2) - at(a, 0, 2)) / (at(b, 0, 2) - at(a, 0, 2)); for (const q of [0, 1]) if (Math.abs(at(m, 0, q) - at(a, 0, q) - (at(b, 0, q) - at(a, 0, q)) * t) > off) return true; } return false; };
    for (let s = 0; s < n;) { let e = s; yield; while (linked[e]) e++; if (e === s) { s++; continue; }
      const kept = [s]; for (let i = s; i < e;) { let j = Math.min(e, i + most); while (j > i + 1 && strays(i, j)) j--; kept.push(j); i = j; }
      let was = -1; kept.forEach((m, i) => { const lo = i ? Math.floor((kept[i - 1] + m) / 2) + 1 : m, hi = i + 1 < kept.length ? Math.max(m, Math.floor((m + kept[i + 1]) / 2)) : m, c = [0, 0, 0, 0]; let h = 0; for (let q = lo; q <= hi; q++) { h += at(q, 2, 1) - at(q, 0, 1); for (let k = 0; k < 4; k++) c[k] += G.c[(q * ACROSS + 2) * 4 + k]; }
        const o = out.p.length / 3, w = hi - lo + 1, mid = (at(m, 0, 0) + at(m, 4, 0)) / 2, half = (at(m, 4, 0) - at(m, 0, 0)) / 2, y = at(m, 0, 1), z = at(m, 0, 2);
        [[-half, 0, 0.3], [0, h / w, 1], [half, 0, 0.3]].forEach(([d, up, v], k) => { out.p.push(mid + d, y + up, z); out.n.push((k - 1) * 0.8 * Math.sign(half), 0.7, 0); out.u.push(z, v); out.c.push(...c.map((q) => q / w)); });
        if (was >= 0) for (const j of [0, 1]) out.ix.push(was + j, was + j + 1, o + j, o + j, was + j + 1, o + j + 1); was = o; });
      s = e + 1; } }
  return out;
}

const hashed = (n) => { const s = (Math.imul(n, 747796405) + 2891336453) >>> 0, w = Math.imul(((s >>> ((s >>> 28) + 4)) ^ s) >>> 0, 277803737) >>> 0; return (((w >>> 22) ^ w) >>> 0) / 4294967296; };
export const ownOf = (n) => [hashed(n + 5), hashed(n + 41)];

const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); }, GOLD = 2.399963;
// the fruit tree: fourteen loose clumps, a triangle each, on a trunk of two sheets crossed. What makes it the near one's equal is measured on that (plants.js): the crown lies low
// and wide, half of its leaf more than 1.2 m out, so it reads as a strip along the wall and not as a ball over it; and ground and sky come through it. Near to, sprigs lean every
// way and some always catch the sun: here each clump leans its own way, every other one is lighter, and the top is lighter than the foot
const CROWN = { clumps: 14, mid: 2.17, out: 1.25, up: 0.6, size: 0.8, tone: [0.146, 0.161, 0.096], lean: 0.9, uneven: 0.45, rise: 0.5 };
function fruitTree() { const g = new Leaves(), R = rng(23), J = rng(41), C = CROWN, mid = [0, C.mid, 0], open = (p) => Math.max(0.35, Math.min(1, 0.72 + 0.24 * (p[1] - mid[1])));
  for (const [x, z] of [[1, 0], [0, 1]]) { const o = [[-0.17, -0.15], [0.17, -0.15], [0.10, 1.35], [-0.10, 1.35]].map(([d, y]) => g.at([x * d, y, z * d], [z, 0.2, x], [-1, y], [0.17, 0.125, 0.085], 0.5)); g.ix.push(o[0], o[1], o[2], o[0], o[2], o[3]); }
  for (let i = 0; i < C.clumps; i++) { const lean = unit([J() - 0.5, J() - 0.5, J() - 0.5]).map((q) => q * C.lean), own = 1 + C.uneven * (i % 2 ? 1 : -1) * (0.6 + 0.8 * J()), lit = (p) => unit(unit(p.map((v, k) => v - mid[k] + (k === 1 ? 0.7 : 0))).map((v, k) => v + lean[k]));
    const a = i * GOLD, y = 1 - 2 * (i + 0.5) / C.clumps, r = Math.sqrt(1 - y * y), n = [Math.cos(a) * r, y, Math.sin(a) * r], up = unit([n[0] * 0.5, 0.8, n[2] * 0.5]), side = unit([-Math.sin(a + R() - 0.5), 0.15 * (R() - 0.5), Math.cos(a + R() - 0.5)]);
    const c = C.tone.map((v) => v * own * (1 + C.rise * y) * (0.92 + R() * 0.16)), at = [n[0] * C.out, mid[1] + y * C.up, n[2] * C.out], turn = R() * 6.28;
    g.ix.push(...[0, 1, 2].map((q) => { const b = turn + q * 2.094, p = at.map((v, k) => v + (side[k] * Math.cos(b) + up[k] * Math.sin(b)) * C.size * (0.8 + 0.4 * R())); return g.at(p, lit(p), [-0.75, 0], c, open(p)); })); }
  return g; }

export function farOlive() { const g = fruitTree(); for (let i = 1; i < g.u.length; i += 2) g.u[i] = 0; return g; }

// a palm's stem, and how its fronds are laid on it: two triangles each. c: a frond's colour, or its colour at 0..1 along it. order: when the leaves' shader loses it
const GREENS = 11, DEADS = 4;
function barePalm() { const g = new Leaves(), R = rng(5), hub = [0.35, 6.7, 0.02], lit = (p) => unit(p.map((v, k) => v - hub[k])), open = (p) => Math.max(0.3, Math.min(1, 0.62 + 0.30 * (p[1] - 7.4)));
  g.stem([[0, -0.15, 0, 0.29], [0.35, 7.6, 0.02, 0.19]], [0.19, 0.145, 0.10], 3, 0.7);
  const frond = (a, e0, bend, L, foot, half, c, order) => { const p = [[...foot]]; for (let k = 0; k < 6; k++) { const e = e0 - bend * Math.pow((k + 0.5) / 6, 1.3); p.push([p[k][0] + Math.cos(e) * Math.cos(a) * L / 6, p[k][1] + Math.sin(e) * L / 6, p[k][2] + Math.cos(e) * Math.sin(a) * L / 6]); }
    const s = [-Math.sin(a) * half, 0, Math.cos(a) * half], o = [p[0], p[3].map((v, k) => v - s[k]), p[3].map((v, k) => v + s[k]), p[6]].map((q, k) => g.at(q, lit(q), [-0.75, order], k ? (typeof c === 'function' ? c([0, 0.5, 0.5, 1][k]) : c) : mixed(typeof c === 'function' ? c(0) : c, [0.19, 0.145, 0.10], 0.6), open(q) * 0.85)); g.ix.push(o[0], o[1], o[2], o[1], o[3], o[2]); };
  const green = (i, t, c, order = 0) => frond(i * GOLD, 1.42 - 1.55 * Math.pow(t, 0.8), 0.62 + 0.55 * t, 2.7 + 1.25 * Math.min(1, t * 2.4), [0.35, 7.85 - 0.5 * t, 0.02], 0.27, c, order);
  const dead = (i, order = 0) => frond(i * GOLD + 1, -0.7, 0.95, 2.1, [0.35, 7.2, 0.02], 0.2, [0.19, 0.135, 0.083], order);
  return { g, R, green, dead }; }

// a palm as full as its own numbers say: the leaves' shader drops a near one's fronds by the same two (leaves.js, crown)
function palmTree([x, y]) { const { g, R, green, dead } = barePalm(), n = Math.round(GREENS * (0.54 + 0.46 * x)), m = Math.round(DEADS * y);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, k = 0.9 + 0.2 * R(); green(i, t, (t < 0.7 ? [0.102, 0.118, 0.067] : [0.150, 0.138, 0.076]).map((v) => v * k)); }
  for (let i = 0; i < m; i++) dead(i);
  return g; }

// the near palm's own hues by a frond's age t and the way s along it, and its own order (plants.js). A third of the green fronds never go, a third go oldest first, a third by
// chance: with so few of these that chance is said here, evenly spread. 1.04: a near leaflet is lighter toward its tip
const YOUNG = [0.118, 0.136, 0.072], GREEN = [0.098, 0.112, 0.066], OLD = [0.205, 0.165, 0.085], DEAD = [0.215, 0.150, 0.092], CHANCE = [5 / 6, 1 / 6, 1 / 2], mixed = (p, q, t) => p.map((v, k) => v + (q[k] - v) * t);
export function farPalm() { const { g, R, green, dead } = barePalm(); for (let i = 0; i < g.u.length; i += 2) { g.u[i] = -1; g.u[i + 1] = 0; }
  for (let i = 0; i < GREENS; i++) { const t = (i + 0.5) / GREENS, k = 1.04 * (0.88 + 0.24 * R()), c = t < 0.3 ? mixed(YOUNG, GREEN, t / 0.3) : mixed(GREEN, OLD, Math.pow((t - 0.3) / 0.7, 2.2));
    green(i, t, (s) => mixed(c, DEAD, Math.max(0, t - 0.55) * 1.5 * s * s).map((v) => v * k), i % 3 === 0 ? 0 : 0.35 + 0.65 * (i % 3 === 1 ? t : CHANCE[(i - 2) / 3])); }
  for (let i = 0; i < DEADS; i++) dead(i, 1.01 + 0.98 * (i + 0.5) / DEADS);
  return g; }

export const farTrees = (THREE, them) => whole(treeSteps(THREE, them));
export function* treeSteps(THREE, { palms, fruit }) {
  const q = { position: [], normal: [], uv: [], color: [], aOwn: [], ix: [] }, tree = fruitTree();
  const stand = (g, { x, y, z, yaw = 0, scale = 1 }, own) => { const o = q.position.length / 3, c = Math.cos(yaw), s = Math.sin(yaw); for (let i = 0; i < g.p.length; i += 3) { const [a, b, d] = [g.p[i] * scale, g.p[i + 1] * scale, g.p[i + 2] * scale]; q.position.push(x + a * c + d * s, y + b, z - a * s + d * c); q.normal.push(g.n[i] * c + g.n[i + 2] * s, g.n[i + 1], g.n[i + 2] * c - g.n[i] * s); q.aOwn.push(...own); }
    for (const v of g.u) q.uv.push(v); for (const v of g.c) q.color.push(v); for (const i of g.ix) q.ix.push(o + i); };
  for (const t of fruit) { stand(tree, t, ownOf(t.tone)); yield; } for (const t of palms) { yield; const own = ownOf(t.tone); stand(palmTree(own), t, own); }
  return yield* shapeSteps(THREE, q, { position: 3, normal: 3, uv: 2, color: 4, aOwn: 2 });
}
export const shapeOf = (THREE, q, sizes) => whole(shapeSteps(THREE, q, sizes));
export function* shapeSteps(THREE, q, sizes) { const g = new THREE.BufferGeometry(); for (const [k, n] of Object.entries(sizes)) { g.setAttribute(k, new THREE.Float32BufferAttribute(q[k], n)); yield; } g.setIndex(q.ix); yield; g.computeBoundingBox(); g.computeBoundingSphere(); return g; }
