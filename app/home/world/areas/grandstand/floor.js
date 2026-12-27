// app/home/world/areas/grandstand/floor.js: WHAT THE GROUND BEFORE THE STAND REMEMBERS: thirty years of wheels on a level floor. Hard, swept ground where most
// of them went, thrown stones along its rims, tyre marks that cross and circle, oil where things stood, sand banked on the walls and blown over the lowest rows, pebbles, broken
// boards and wire. It is use, not a route: nothing here leads anywhere. All of it lies on the bare land, which shows through wherever a layer is thin.
//   buildFloor(ctx, place, here, G, rest) -> a promise of { group, marks, light, solids(S, kit, rest), tris, dispose }
//     here(x, z)   the ground's height, own metres; G   the kit's scans over their own mean (dress.js grains)
//     group        the worn ground, for every distance; marks, light: what the wheels left on it, whole for near by and in as few pieces as its bends need for afar; solids()   a promise of what stands up, in the place's shadow S
import { noise, plain } from './rock.js';
import { ROWS } from './layout.js';
import { leanAt } from '../../outside/grounds.js';
import { Lod } from '../../kit/place.js';
import { areaPoint } from './dress.js';

let seed = 77; const R = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8 & 0xffff) / 65536; }, between = (a, b) => a + (b - a) * R();
const SERVICE = [[-300, 190], [-262, 146], [-222, 141], [-168, 141], [0, 141.5], [168, 141], [240, 146], [300, 190]];
const smooth = (p, step) => { const g = (i) => p[Math.max(0, Math.min(p.length - 1, i))], out = []; for (let i = 0; i + 1 < p.length; i++) { const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)], n = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)); for (let k = 0; k < n; k++) { const t = k / n; out.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3))); } } out.push(p[p.length - 1]); return out; };

// where the wheels went: a car let go from a point, its steering drifting; some passes follow an older one; a few turned on the spot for the joy of it
function wheels() {
  const out = [], drive = (x, z, a, len, turn, w) => { const p = [[x, z]]; let k = between(-turn, turn); for (let s = 0; s < len; s += 2) { k += (between(-turn, turn) - k) * 0.05; a += k * 2; x += Math.sin(a) * 2; z += Math.cos(a) * 2; if (z < 219 || z > 660 || Math.abs(x) > 430) break; p.push([x, z]); } if (p.length > 5) out.push({ p, w }); return p; };
  for (let i = 0; i < 96; i++) { const gap = i % 3 === 0, x = gap ? between(-40, 52) : between(-330, 330), z = gap ? 221 : between(230, 620), p = drive(x, z, gap ? between(-1.2, 1.2) : between(-3.14, 3.14), between(60, 330), between(0.004, 0.028), between(0.5, 1));
    for (let k = 0; k < (i % 4 === 1 ? 4 : 0); k++) { const o = between(-2.6, 2.6), q = between(-1.8, 1.8); out.push({ p: p.slice(Math.floor(R() * p.length * 0.4)).map(([a, b], j) => [a + o + Math.sin(j * 0.07 + k) * 0.6, b + q]), w: between(0.4, 0.9) }); } }
  for (let i = 0; i < 48; i++) { const x = i % 4 ? between(-62, 40) : between(-110, 100), p = drive(x, between(600, 658), 3.14 + between(-0.45, 0.45), between(90, 400), between(0.002, 0.012), between(0.7, 1)); for (let k = 0; k < i % 3; k++) { const o = between(-3, 3); out.push({ p: p.map(([a, b], j) => [a + o + Math.sin(j * 0.05 + k * 2) * 0.8, b]), w: between(0.4, 0.8) }); } }   // most come from the hub's side of the floor, wide apart
  for (const [x, z, r, turns] of [[-28, 318, 9, 2.6], [22, 336, 12, 1.7], [172, 292, 7, 3.1], [-190, 402, 14, 1.3], [48, 560, 8, 2.2], [-96, 536, 11, 1.4], [262, 470, 10, 2.1], [-34, 574, 7, 1.8], [24, 588, 9, 0.8], [-76, 352, 8, 1.9]]) { const p = [], a0 = R() * 6.28; let cx = x, cz = z; for (let a = 0; a < turns * 6.28; a += 0.16) { cx += between(-0.16, 0.2); cz += between(-0.16, 0.18); const q = r * (1 + 0.12 * Math.sin(a * 0.7)); p.push([cx + Math.cos(a0 + a) * q, cz + Math.sin(a0 + a) * q]); } out.push({ p, w: 1, dark: 1 }); }
  return out;
}

// a ribbon with fewer cross lines, for afar: those are kept without which some point of either border would lie more than OFF metres from the one drawn (up and down
// UP, for it lies a hand over the land), or its strength more than FADE from what it was. The lines kept are the ribbon's own, so nothing is moved
export const OFF = 0.3, UP = 0.02, FADE = 0.12;
export function fewer({ base, rows, cols }, { pos, t, m }, out) {
  const W = cols + 1, keep = new Set([0, rows - 1]), err = (a, b, i) => { let e = 0; for (const k of cols > 1 ? Array.from({ length: W }, (_, q) => q) : [0, 1]) { const [A, B, I] = [a, b, i].map((q) => base + q * W + k), p = (v, c) => pos[3 * v + c], dx = p(B, 0) - p(A, 0), dz = p(B, 2) - p(A, 2), l = dx * dx + dz * dz, f = l ? Math.min(1, Math.max(0, ((p(I, 0) - p(A, 0)) * dx + (p(I, 2) - p(A, 2)) * dz) / l)) : 0;
    e = Math.max(e, Math.hypot(p(A, 0) + f * dx - p(I, 0), p(A, 2) + f * dz - p(I, 2)) / OFF, Math.abs(p(A, 1) + f * (p(B, 1) - p(A, 1)) - p(I, 1)) / UP, Math.abs(m[4 * A + 2] + f * (m[4 * B + 2] - m[4 * A + 2]) - m[4 * I + 2]) / FADE); } return e; };
  const cut = [[0, rows - 1]]; while (cut.length) { const [a, b] = cut.pop(); let worst = 1, at = -1; for (let i = a + 1; i < b; i++) { const e = err(a, b, i); if (e > worst) { worst = e; at = i; } } if (at > 0) { keep.add(at); cut.push([a, at], [at, b]); } }
  [...keep].sort((a, b) => a - b).forEach((i, n) => { for (let k = 0; k < W; k++) { const v = base + i * W + k, j = out.pos.length / 3; out.pos.push(...pos.slice(3 * v, 3 * v + 3)); out.t.push(...t.slice(2 * v, 2 * v + 2)); out.m.push(...m.slice(4 * v, 4 * v + 4)); if (n && k) { const r = j - W; out.ix.push(r - 1, r, j - 1, r, j, j - 1); } } });
}

export async function buildFloor(ctx, place, here, G, rest = async () => {}) {
  const { THREE, TSL } = ctx, { vec2, vec3, float, mix, smoothstep, abs, dot, fract, step, length, attribute, uv, fwidth, mx_noise_float, cameraPosition, positionWorld: P, positionLocal, normalWorld, normalize, sin } = TSL, L = ctx.light, U = L.U, group = new THREE.Group(), owned = []; let tris = 0, marks, light;
  const to = areaPoint(ctx, place), A = to.point(P), a = A.xz, sun = to.turn(vec3(U.toSun)), across = sun.xz.div(length(sun.xz).max(0.05));
  const n = (f, k, q = a) => mx_noise_float(vec3(q.mul(f), k)), wide = fwidth(a.x).max(fwidth(a.y)), fine = (f) => smoothstep(0.7, 0.25, wide.mul(f)), lum = (c) => dot(c, vec3(1 / 3)), up = vec3(0, 1, 0);
  // a scan lying flat, its stones lit from the sun's side
  const lying = (g, scale, k = 0.9) => { const q = a.mul(scale), c = g.at(q); return c.mul(lum(c).sub(lum(g.at(q.add(across.mul(0.018))))).mul(k).div(sun.y.max(0.25)).add(1).clamp(0.35, 1.8)); };
  const put = (g, mat, name, order = 0) => { tris += g.index.count / 3; const m = new THREE.Mesh(g, mat); m.name = name; m.renderOrder = order; m.userData.noShadow = true; owned.push(g); if (!owned.includes(mat)) owned.push(mat); return m; };
  const geom = (pos, ix, more = {}) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); for (const [k, [v, s]] of Object.entries(more)) g.setAttribute(k, new THREE.Float32BufferAttribute(v, s)); g.setIndex(ix); return g; };
  const land = mix(vec3(0.55, 0.255, 0.135), vec3(0.70, 0.405, 0.24), mx_noise_float(vec3(P.xz.mul(0.004), 1)).mul(0.5).add(0.5)).mul(leanAt(P));   // the bare land's own drifting colour (outside/desert.js)
  const shine = (alb) => L.fog((L.onLand || L.lit)(alb, up, P), P);

  // ---- the worn ground: one sheet. `use` is how much a place was driven over; hard ground where it is high, thrown stones at its rim, bare land where it is low
  { const pos = [], ix = [], half = [20, 40, 60, 80, 100, 120, 140, 160, 166, 172, 178, 184, 192, 204, 230, 256, 272, 284, 294, 302, 310, 318, 326, 334, 342, 350, 358, 372, 440], xs = [...half.map((x) => -x).reverse(), 0, ...half], X = xs.length - 1;   // its points stand close where the ground is uneven, by the walls' ends and the road behind the stand, and far apart on the level
    const zs = [126, 130, 134, 138, 142, 146, 150, 154, 158, 162, 166, 170, 175, 180, 185, 191, 199, 210, 230, 300, 420, 500, 580, 676, 772], Z = zs.length - 1; for (let j = 0; j <= Z; j++) for (let i = 0; i <= X; i++) { const x = xs[i], z = zs[j]; pos.push(x, here(x, z) + 0.03, z); if (i && j) { const q = j * (X + 1) + i, r = q - X - 1; ix.push(r - 1, q - 1, r, r, q - 1, q); } }
    const high = smoothstep(120, 520, length(P.sub(cameraPosition))), big = n(0.012, 1).add(n(0.034, 2).mul(0.6)), mid = n(0.16, 3), small = n(1.1, 4).mul(fine(1.1)), tiny = n(8, 5).mul(fine(8));
    const front = smoothstep(130, 20, abs(A.z.sub(262))).mul(smoothstep(330, 170, abs(A.x))).max(smoothstep(430, 560, A.z).mul(smoothstep(150, 40, abs(A.x))).mul(0.75)), use = big.mul(0.85).add(mid.mul(0.42)).add(small.mul(0.13)).add(tiny.mul(0.07)).add(front.mul(0.3)).add(0.13);
    const rim = smoothstep(440, 330, abs(A.x).add(big.mul(60))).mul(smoothstep(690, 610, A.z.add(big.mul(50)))).mul(smoothstep(126, 160, A.z)), e = wide.mul(0.12).add(0.012).add(high.mul(0.55));   // from the air no edge of it is sharp
    const hard = smoothstep(high.mul(-0.2), e, use.sub(0.2)), core = smoothstep(0.2, 0.75, use), stones = lying(G.gravel, 0.62), clay = mix(lying(G.clay, 0.62, 0.5).pow(vec3(0.7)), vec3(1), core.mul(0.45)), sand = lying(G.sand, 0.8, 0.7);
    // swept along the way things drive past the stand, and across it where they turn
    const swept = n(1, 6, vec2(a.x.mul(0.035), a.y.mul(1.3))).mul(fine(1.3)).add(n(1, 7, vec2(a.x.mul(0.5).add(a.y.mul(0.3)), a.y.mul(0.03).sub(a.x.mul(0.02)))).mul(0.8));
    // stones lie one by one: the scan's own bright ones stand first, more of them the nearer the rim
    const thick = smoothstep(0.17, 0, abs(use.sub(0.17))).mul(0.8).add(smoothstep(0.2, 0.5, mid.add(small.mul(0.5))).mul(0.45)), shown = smoothstep(0, 0.16, lum(stones).sub(float(1.8).sub(thick.mul(1.45)))), pebbled = mix(thick.mul(0.5), shown, fine(4));
    // sand lies back over the hard ground in thin tongues
    const veil = smoothstep(high.mul(-0.22).add(0.02), high.mul(0.25).add(0.07), n(1, 8, vec2(a.x.mul(0.05), a.y.mul(0.19))).add(small.mul(0.2)).add(tiny.mul(0.09)).sub(0.12));
    const ground = mix(land.mul(vec3(0.78, 0.84, 0.92)), land.mul(vec3(0.54, 0.60, 0.68)), core).mul(clay).mul(swept.mul(0.2).add(1)), loose = land.mul(sand).mul(1.03), rock = land.mul(vec3(0.60, 0.68, 0.78)).mul(stones.min(vec3(2.4)).pow(vec3(0.6)));   // no stone here is as white as the scan's
    const body = mix(ground, loose, veil.mul(0.85)), alpha = hard.mul(core.mul(0.25).add(0.7)).max(fine(6).mul(0.62)).max(pebbled.mul(0.92)).mul(rim).mul(high.mul(-0.4).add(1));
    group.add(put(geom(pos, ix), plain(ctx, shine(mix(mix(loose, body, hard), rock, pebbled)), { transparent: true, alpha, offset: 4 }), 'stand-worn')); }

  await rest();
  // ---- marks on it: ribbons with uv in metres along and across, and aM = (kind, seed, strength, dark). Kinds: 0 a pair of tyres, 1 oil, 2 the gravel service road
  { const pos = [], t = [], m = [], ix = [];
    const ribbons = [], ribbon = async (p, w, lift, M, cols = 1) => { let s = 0; const base = pos.length / 3; ribbons.push({ base, rows: p.length, cols }); for (const [i, c] of p.entries()) { if (i % 24 === 23) await rest(); const q = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - q[0], b[1] - q[1]) || 1, nx = -(b[1] - q[1]) / l, nz = (b[0] - q[0]) / l; if (i) s += Math.hypot(c[0] - p[i - 1][0], c[1] - p[i - 1][1]); const end = M[0] ? 1 : Math.min(1, i / 4, (p.length - 1 - i) / 6);
      for (let k = 0; k <= cols; k++) { const e = (k / cols - 0.5) * w, x = c[0] + nx * e, z = c[1] + nz * e; pos.push(x, here(x, z) + lift, z); t.push(s, e); m.push(M[0], M[1], M[2] * end, M[3]); if (i && k) { const v = base + i * (cols + 1) + k, r = v - cols - 1; ix.push(r - 1, r, v - 1, r, v, v - 1); } } } await rest(); };
    await ribbon(smooth(SERVICE, 5), 8.6, 0.05, [2, 0, 1, 0], 4);
    for (const { p, w, dark = 0 } of wheels()) await ribbon(p, 2.3, 0.045, [0, R() * 90, w, dark]);
    for (let i = 0; i < 90; i++) { const c = i % 5, x = c < 2 ? between(-164, 164) : between(-230, 230), z = c < 2 ? between(170, 181) : c === 2 ? between(138, 145) : between(222, 420), r = i % 6 ? between(0.12, 0.6) : between(0.8, 2.1); await ribbon([[x - r * 2, z], [x + r * 2, z]], r * 4, 0.055, [1, R() * 90, r, R()]); }
    const M = attribute('aM', 'vec4'), s = uv().x, e = uv().y, px = fwidth(e), near = smoothstep(0.06, 0.025, fwidth(s)), sand = lying(G.sand, 0.95, 0.8), grit = lum(sand).sub(1).mul(fine(3)), tiny = n(9, 11).mul(fine(9)), small = n(1.4, 12), gone = n(1, 13, vec2(s.mul(0.045), M.y)).add(small.mul(0.35)).add(tiny.mul(0.2)).add(grit.mul(0.35));
    // a tyre: pressed flat with its blocks showing near by, a low ridge of pushed dust to each side
    const off = abs(abs(e).sub(0.8)).add(tiny.mul(0.025)).add(grit.mul(0.05)), tyre = smoothstep(float(0.125).add(px), float(0.115).sub(px.mul(0.4)), off), ridge = smoothstep(0.12, 0.15, off).mul(smoothstep(float(0.235).add(px), 0.17, off)), block = smoothstep(0.28, 0.36, abs(fract(s.div(0.11).add(off.mul(3.5))).sub(0.5)));
    const kept = smoothstep(-0.24, -0.12, gone.add(M.z.sub(0.6).mul(0.5))).mul(M.z), pressed = tyre.mul(kept).mul(mix(float(0.8), block.mul(0.45).add(0.5), near)), pushed = ridge.mul(kept).mul(0.5);
    const track = mix(land.mul(vec3(0.42, 0.43, 0.47)), vec3(0.10, 0.07, 0.06), M.w.mul(0.8)).mul(sand), dust = land.mul(vec3(1.2, 1.22, 1.25)).mul(sand);
    // oil: a dark middle that soaked in, a paler ring, drops about it
    const len = M.z.mul(2), far = length(vec2(s.sub(len), e)).div(M.z), lobe = far.add(n(1.7, 14).mul(0.55)).add(small.mul(0.3)).add(tiny.mul(0.12)), oil = smoothstep(1.02, 0.94, lobe).mul(0.5).add(smoothstep(0.72, 0.5, lobe).mul(0.38)).max(smoothstep(0.3, 0.36, n(6.5, 15)).mul(smoothstep(1.9, 1.0, far)).mul(0.6).mul(fine(6.5)));
    const stones = lying(G.gravel, 0.9), rut = smoothstep(0.75, 0.2, abs(abs(e).sub(1.05)).add(small.mul(0.25))), dens = smoothstep(4.0, 2.2, abs(e).add(small.mul(1.0)).add(n(0.09, 16).mul(2.2)).add(n(0.35, 17).mul(1.8))).sub(rut.mul(0.3)), laid = smoothstep(0, 0.14, lum(stones).sub(float(1.55).sub(dens.mul(1.45)))).mul(smoothstep(4.3, 3.8, abs(e)));
    const is = (k) => step(abs(M.x.sub(k)), 0.5), alb = mix(mix(track, dust, pushed.div(pushed.add(pressed).add(0.001))), vec3(0.115, 0.075, 0.052), is(1)), all = mix(alb, land.mul(vec3(0.72, 0.78, 0.86)).mul(rut.mul(-0.2).add(1)).mul(stones.min(vec3(2.4)).pow(vec3(0.7))), is(2));
    const alpha = pressed.mul(0.8).add(pushed).mul(is(0)).add(oil.mul(is(1))).add(laid.mul(0.95).mul(is(2)));
    const mat = plain(ctx, shine(all), { transparent: true, alpha, offset: 6 }); marks = put(geom(pos, ix, { uv: [t, 2], aM: [m, 4] }), mat, 'stand-marks', 0.1);
    const few = { pos: [], t: [], m: [], ix: [] }; for (const r of ribbons) { await rest(); fewer(r, { pos, t, m }, few); } light = put(geom(few.pos, few.ix, { uv: [few.t, 2], aM: [few.m, 4] }), mat, 'stand-marks', 0.1); }

  // ---- what stands up from it, in the place's shadow
  const solids = async (S, kit, rest = async () => {}) => { const g = new THREE.Group(), K = kit.light, N = normalize(normalWorld), lit = (alb, nor, ao = float(1), rough = float(0.95)) => K.fog(K.lit({ P, N: nor, alb, rough, ao, shadow: S.at(P, N) }).add(S.lampsOn(P, nor, K.U).mul(alb)), P);
    // sand against the walls: a steep lee, a sharp crest, a long tail to windward, cut off where the ground comes up through it
    const pos = [], nor = [], ix = [], strip = (rows) => { const b = pos.length / 3, w = rows[0].length, q = geom(rows.flat(2), []), id = []; rows.forEach((r, i) => { if (i) for (let k = 1; k < w; k++) id.push((i - 1) * w + k - 1, (i - 1) * w + k, i * w + k - 1, (i - 1) * w + k, i * w + k, i * w + k - 1); }); q.setIndex(id); q.computeVertexNormals(); const v = q.attributes.normal; let f = 0; for (let i = 0; i < v.count; i++) f += v.getY(i); f = f < 0 ? -1 : 1; if (f < 0) for (let i = 0; i < id.length; i += 3) [id[i], id[i + 1]] = [id[i + 1], id[i]]; for (let i = 0; i < v.count; i++) { pos.push(q.attributes.position.getX(i), q.attributes.position.getY(i), q.attributes.position.getZ(i)); nor.push(v.getX(i) * f, v.getY(i) * f, v.getZ(i) * f); } for (const k of id) ix.push(b + k); q.dispose(); };
    for (const [z, s, k, open] of [[184.22, 1, 1.0, 0], [183.72, -1, 0.95, 0], [215.78, -1, 1.1, 1], [216.28, 1, 0.8, 1], [129.3, 1, 1.5, 0]]) { let lee = [], tail = []; const flush = async () => { if (lee.length > 2) { strip(lee); await rest(); strip(tail); } lee = []; tail = []; };
      for (let x = -168; x <= 168; x += 0.5) { await rest(); const h = k * (noise(x * 0.055, z, 3) * 0.9 + noise(x * 0.21, z, 8) * 0.35 + 0.09), y = here(x, z); if (h < -0.05 || (open && x > -54 && x < 66)) { await flush(); continue; }
        const c = 0.22 + h * 0.5 + 0.12 * noise(x * 0.5, z, 5), w = 0.35 + h * (4.2 + 1.6 * noise(x * 0.13, z, 6)); lee.push([[x, y + h * 0.93, z], [x, y + h, z + s * c]]); const r = []; for (let j = 0; j <= 6; j++) { const f = j / 6; r.push([x + f * h * 1.2, here(x, z + s * (c + w * f)) + (h + 0.05) * (1 - f) ** 1.45 - 0.05, z + s * (c + w * f)]); } tail.push(r); }
      await flush(); }
    // sand over the lowest rows of some bays: a slope laid on the steps' own rake; the steps come through it where it is thin
    for (const [x0, x1, t, deep, k] of [[-168, -143, 0, 13, 1], [-66, -38, 0, 7, 0.85], [96, 131, 0, 10, 0.95], [152, 168, 0, 15, 1], [-128, -95, 1, 8, 0.9], [38, 60, 1, 6, 0.8], [150, 168, 1, 12, 1], [-168, -152, 2, 9, 1], [66, 98, 2, 6, 0.85]]) { const { y, z } = ROWS[t], C = Math.ceil((x1 - x0) / 0.45), D = Math.ceil((deep + 3.4) / 0.3), rows = [];
      for (let j = t ? 12 : 0; j <= D; j++) { await rest(); const r = [], q = -3.4 + j * 0.3; for (let i = 0; i <= C; i++) { const x = x0 + (x1 - x0) * i / C, end = Math.min(1, x1 > 167 || i < C / 2 ? 1 : (C - i) / C * 3.2, x0 < -167 || i > C / 2 ? 1 : i / C * 3.2), full = k * end * Math.min(1, 1.15 - (q / deep) + 0.5 * noise(x * 0.16, q * 0.1, t)) + 0.16 * noise(x * 0.33, q * 0.3, t + 4) + 0.05 * noise(x * 1.3, q * 1.1, 2), flat = Math.max(0, q) * 0.511, foot = q < 0 ? full * 0.5 * (1 + q / 3.4) - 0.07 : -0.6 + full * 0.72 + 0.1 * end; r.push([x, y + flat + foot + (q < 0.6 && q >= 0 ? (0.6 - q) * 0.45 * full : 0), z - q]); } rows.push(r); }
      await rest(); strip(rows); }
    await rest();
    { const q = geom(pos, ix, { normal: [nor, 3] }), ripple = sin(a.x.mul(9).add(a.y.mul(26)).add(n(0.7, 21).mul(7))).mul(fine(7)).mul(smoothstep(-0.1, 0.3, n(0.4, 22))), sand = lying(G.sand, 0.8, 0.8), m = plain(ctx, lit(land.mul(1.04).mul(sand).mul(n(0.6, 23).mul(0.12).add(1)), normalize(N.add(vec3(0, 0, 1).mul(ripple.mul(0.1)))))); m.side = THREE.DoubleSide; g.add(put(q, m, 'stand-drift')); }
    await rest();

    // stones, broken boards, ends of wire: each with its own shadow, laid on the level floor along the sun
    const col = (q, f) => { const c = new Float32Array(q.attributes.position.count * 3); for (let i = 0; i < c.length / 3; i++) c.set(f(i), i * 3); q.setAttribute('aC', new THREE.BufferAttribute(c, 3)); return q; };
    const stone = (k) => { const q = new THREE.IcosahedronGeometry(0.5, 0), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], r = 1 + 0.32 * noise(x * 3 + k * 7, y * 3, z * 3), cut = Math.min(y * r * 0.7, 0.24); p.setXYZ(i, x * r * 1.15, cut + 0.13, z * r * 0.85); } q.computeVertexNormals(); return col(q, () => [0.36, 0.225, 0.155]); };
    const board = (k) => { const q = new THREE.BoxGeometry(1, 0.12, 0.2, 5, 1, 2), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setXYZ(i, x + (Math.abs(x) > 0.49 ? 0.16 * noise(z * 23, k, x * 9) : 0), p.getY(i) + 0.07 + 0.05 * noise(x * 2, k, 1) + (x + 0.5) * 0.05, z * (1 - 0.35 * k * Math.max(0, x)) ); } const f = q.toNonIndexed(); q.dispose(); f.computeVertexNormals(); return col(f, () => (k ? [0.33, 0.29, 0.245] : [0.40, 0.33, 0.25])); };
    const wire = (k) => { const p = []; for (let i = 0; i <= 16; i++) { const t = i / 16; p.push(new THREE.Vector3(0.5 * Math.cos(t * (5 + 3 * k)) * (1 - 0.45 * t * k), 0.03 + 0.16 * Math.abs(Math.sin(t * 7 + k)), 0.5 * Math.sin(t * (5 + 3 * k)) + t * 0.5 * (1 - k))); } return col(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 34, 0.012, 4), () => [0.15, 0.075, 0.045]); };
    const kinds = [stone(0), stone(1), stone(2), board(0), board(1), wire(0), wire(1)], tiles = new Map(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), W = new THREE.Vector3();
    const lay = (k, x, z, sz) => { const y = here(x, z); if (Math.abs(y) > 0.05) return; E.set(k < 3 ? between(-0.2, 0.2) : 0, R() * 6.28, 0); const m = new THREE.Matrix4().compose(V.set(x, y - (k < 3 ? sz * 0.06 : 0), z), Q.setFromEuler(E), W.set(sz, sz * (k < 3 ? between(0.7, 1.1) : 1), sz)), id = `${k},${Math.floor(x / 75)},${Math.floor(z / 75)}`; if (!tiles.has(id)) tiles.set(id, []); tiles.get(id).push(m); };
    const size = () => 0.055 + 0.42 * R() ** 5;
    for (let c = 0; c < 460; c++) { await rest(); const x = between(-340, 340), z = between(188, 640), r = between(1, 9), t = R() * 3.14; for (let i = 0, count = 5 + R() * 22; i < count; i++) { const u = (R() + R() - 1) * r * 2.2, v = (R() + R() - 1) * r * 0.5; lay(i % 3, x + u * Math.cos(t) + v * Math.sin(t), z + v * Math.cos(t) - u * Math.sin(t), size()); } }
    for (let i = 0; i < 1500; i++) { if (i % 16 === 15) await rest(); const s = i % 2, x = between(-167, 167); if (s && x > -56 && x < 68) continue; lay(i % 3, x, s ? 215.4 - 3 * R() ** 2 : 184.6 + 3 * R() ** 2, size() * 0.8); }
    for (let i = 0; i < 110; i++) { const s = i % 3; lay(3 + i % 2, between(-200, 200), s === 0 ? between(222, 330) : s === 1 ? 185 + 2 * R() : 182.6 - 5 * R(), between(0.25, 1.3)); if (i % 2) lay(5 + (i >> 1) % 2, between(-200, 200), s === 0 ? between(222, 300) : s === 1 ? 214 - 2 * R() : 182 - 6 * R(), between(0.4, 1)); }
    await rest();
    const things = plain(ctx, lit(attribute('aC', 'vec3').mul(TSL.hash(TSL.instanceIndex).mul(0.6).add(0.7)).mul(mx_noise_float(P.mul(38)).mul(0.35).add(1)), N, float(0.9), float(0.85))); things.side = THREE.DoubleSide; owned.push(things);
    await rest();
    // each corner sent down the sun's ray to the ground; a moon or a sun at the skyline throws none
    const ray = sun.xz.div(sun.y.max(0.09)), cast = plain(ctx, mix(vec3(1), (() => { const amb = vec3(U.oAmb), sunE = vec3(U.sunCol).mul(U.oSun).mul(sun.y.max(0)); return amb.div(amb.add(sunE).max(0.0001)); })(), S.at(P, up).mul(float(1).sub(K.haze(P))).mul(smoothstep(0.02, 0.09, sun.y))), { transparent: true, offset: 3 });
    cast.positionNode = vec3(positionLocal.x.sub(ray.x.mul(positionLocal.y.max(0))), 0.02, positionLocal.z.sub(ray.y.mul(positionLocal.y.max(0)))); cast.blending = THREE.MultiplyBlending; cast.premultipliedAlpha = true; owned.push(cast);   // one side only, so a closed shape darkens the ground once
    owned.push(...kinds); for (const [id, list] of tiles) { await rest(); const k = kinds[+id[0]], im = new THREE.InstancedMesh(k, things, list.length); list.forEach((m, i) => im.setMatrixAt(i, m)); im.computeBoundingSphere(); im.name = 'stand-litter'; im.userData.noShadow = true;
      const sh = new THREE.InstancedMesh(k, cast, list.length); sh.instanceMatrix = im.instanceMatrix; sh.boundingSphere = im.boundingSphere; sh.name = 'stand-litter-shade'; sh.renderOrder = 0.9; sh.userData.noShadow = true;
      const near = new THREE.Group(), lod = new Lod(), mid = im.boundingSphere.center; near.add(im, sh); lod.position.copy(mid); near.position.copy(mid).negate(); lod.addLevel(near, 0); lod.addLevel(new THREE.Object3D(), 190); g.add(lod); tris += list.length * 20; }
    return g; };
  return { group, marks, light, solids, get tris() { return tris; }, dispose() { owned.forEach((o) => o.dispose()); } };
}
