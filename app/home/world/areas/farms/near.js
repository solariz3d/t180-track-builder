// app/home/world/areas/farms/near.js: THE FARMS CLOSE TO: the crops as plants with stems and leaves, the walls as courses of single stones, and tilled earth under the
// rows. Built the first time somebody comes near (index.js near()), and never from the hub.
//   crowd(...)     many copies of a few shapes, only those round the eye and in front of it, one draw a shape: eight numbers a copy, kept by squares of 16 m, the ones in
//                  reach copied out when the eye has moved or turned. Copies shrink into the ground at the edge of `reach`, so none pops
//   crops()        a plant of each kind { part, len }: len the metres of row one of them fills, z along the row
//   courses(R)     3 m of dry-stone wall, y 0 its top and down from there, x along it, z out of it. Its ends fit any other's
//   coursed(...)   the same courses drawn on the plain wall by the material, from where the single stones stop
//   earth(...)     the earth of the beds: hoed ridges, damp where water stands, shade under the rows
import { rng } from '../aqueduct/mesh.js';
import { Leaves, OLIVE, VINE, CLOVER, STRAW } from './leaves.js';

const D2 = Math.PI * 2, SQ = 16, unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); }, clamp = (a, b, v) => Math.max(a, Math.min(b, v));
export const DRAW = { crops: 88, walls: 58 };   // m: how far the plants and the single stones reach

export function crowd({ THREE, TSL }, { name, geometry, material, reach, most = 16000 }) {
  const squares = new Map(), g = new THREE.InstancedBufferGeometry(); for (const k in geometry.attributes) g.setAttribute(k, geometry.attributes[k]); g.setIndex(geometry.index);
  const make = (k) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4); g.setAttribute(k, b); return b; }, A = make('placeA'), B = make('placeB'); g.instanceCount = 0;
  const mesh = new THREE.Mesh(g, material); mesh.name = name; mesh.frustumCulled = false; mesh.userData.noShadow = true; let all = 0;
  const add = (x, y, z, w, a, b, c, d) => { const k = Math.floor(x / SQ) * 4096 + Math.floor(z / SQ); let q = squares.get(k); if (!q) squares.set(k, q = { x: (Math.floor(x / SQ) + 0.5) * SQ, z: (Math.floor(z / SQ) + 0.5) * SQ, v: [] }); q.v.push(x, y, z, w, a, b, c, d); all++; };
  // eye and look in the group's own frame, `half` the half angle of what is seen
  const fill = (eye, look, half) => { let n = 0; const flat = Math.hypot(look.x, look.z) || 1, lx = look.x / flat, lz = look.z / flat, c = Math.abs(look.y) > 0.8 ? -1 : Math.cos(Math.min(Math.PI, half)); for (const q of squares.values()) { const dx = q.x - eye.x, dz = q.z - eye.z, d = Math.hypot(dx, dz); if (d > reach + SQ * 0.71 || (d > SQ * 1.5 && (dx * lx + dz * lz) / d < c)) continue; const v = q.v; for (let i = 0; i < v.length && n < most; i += 8, n++) for (let j = 0; j < 4; j++) { A.array[n * 4 + j] = v[i + j]; B.array[n * 4 + j] = v[i + 4 + j]; } }
    g.instanceCount = n; for (const b of [A, B]) { b.clearUpdateRanges(); b.addUpdateRange(0, Math.max(4, n * 4)); b.needsUpdate = true; } mesh.visible = n > 0; return n; };
  return { mesh, add, fill, get all() { return all; }, tris: geometry.index.count / 3, dispose: () => g.dispose() };
}

// where a copy stands: A x, y, z, turn; B length, height, tone, dryness. It bends a little in the wind, more the higher
export function standing(TSL, reach) { const { Fn, attribute, positionLocal, normalLocal, vec3, cos, sin, sub, time, modelWorldMatrix, vec4, cameraPosition, length, smoothstep, varying } = TSL;
  return { own: varying(attribute('placeB', 'vec4').zw), position: Fn(() => { const a = attribute('placeA', 'vec4'), b = attribute('placeB', 'vec4'), c = cos(a.w), s = sin(a.w), k = smoothstep(reach, reach * 0.86, length(modelWorldMatrix.mul(vec4(a.xyz, 1)).xyz.sub(cameraPosition))), p = positionLocal.mul(vec3(b.y, b.y, b.x)).mul(k), n = normalLocal.toVar(), y = p.y, sway = sin(time.mul(1.7).add(a.x.mul(0.7)).add(a.z.mul(0.45))).mul(0.014).mul(y).mul(y);
    normalLocal.assign(vec3(n.x.mul(c).add(n.z.mul(s)), n.y, n.z.mul(c).sub(n.x.mul(s)))); return vec3(p.x.mul(c).add(p.z.mul(s)).add(sway), y, p.z.mul(c).sub(p.x.mul(s))).add(a.xyz); })() }; }

export function crops() {
  const out = {}, make = (name, len, seed, f) => { const m = new Leaves(), R = rng(seed); f(m, R, (a = 1) => (R() - 0.5) * 2 * a); out[name] = { m, len }; };
  // how a sprig in a row is lit: as a part of a rounded bank `h` high; and how much sky reaches it
  const bank = (w, h) => (p) => unit([p[0] / w * 1.5, 0.35 + 0.9 * p[1] / h, 0.25 * Math.sin(p[2] * 9)]), sky = (w, h, low = 0.3) => (p) => clamp(low, 1, low + (1 - low) * Math.max(0.95 * p[1] / h, 0.8 * Math.abs(p[0]) / w)), any = (R) => unit([R() - 0.5, (R() - 0.5) * 0.7, R() - 0.5]);
  const WOOD = [0.17, 0.125, 0.085], CANE = [0.30, 0.235, 0.145];
  make('vines', 1.35, 3, (m, R, j) => { const c = [0.100, 0.120, 0.056], lit = bank(0.5, 1.5), open = sky(0.5, 1.4, 0.26); m.stem([[0, -0.1, 0, 0.045], [0.03, 0.25, 0.03, 0.032], [-0.02, 0.5, -0.02, 0.03], [0.01, 0.82, 0, 0.026]], WOOD, 5, [0.3, 0.5, 0.4, 0.3]); for (const s of [-1, 1]) m.stem([[0.01, 0.80, 0, 0.022], [0.03 * s, 0.90, 0.3 * s, 0.017], [-0.02, 0.88, 0.68 * s, 0.010]], WOOD, 3, 0.35); m.stem([[0.06, -0.1, 0.09, 0.022], [0.06, 1.52, 0.09, 0.019]], CANE, 4, 0.7);
    for (let i = 0; i < 25; i++) { const z = -0.66 + 1.32 * (i + 0.5) / 25 + j(0.06), g = i % 2 ? 1 : -1, y = 0.68 + R() * 0.42, up = R(); m.card(VINE, [j(0.07), y, z], [g * (0.35 + R() * 0.6), up < 0.3 ? -0.35 : 0.5 + R() * 0.7, j(0.6)], any(R), 0.42 + R() * 0.2, 0.40 + R() * 0.16, c.map((v) => v * (0.86 + R() * 0.28)), lit, open, 0.10 + R() * 0.12); }
    for (let i = 0; i < 4; i++) m.card(VINE, [j(0.1), 1.0 + R() * 0.12, j(0.6)], [j(0.35), 1, j(0.5)], any(R), 0.5 + R() * 0.16, 0.34, c.map((v) => v * 1.15), lit, open, 0.05); });
  make('beans', 0.9, 5, (m, R, j) => { const c = [0.092, 0.116, 0.056], lit = bank(0.42, 0.9), open = sky(0.42, 0.9, 0.24); for (const z of [-0.3, 0.02, 0.31]) { const x = j(0.05); m.stem([[x, -0.05, z, 0.011], [x + j(0.04), 0.5, z + j(0.05), 0.007]], [0.15, 0.17, 0.08], 3, 0.4); m.stem([[x + 0.05, -0.1, z, 0.012], [x * 0.3, 1.12 + R() * 0.16, z + 0.1, 0.009]], CANE, 3, 0.8);
      for (let i = 0; i < 8; i++) { const a = i * 2.4 + z * 9; m.card(VINE, [x + j(0.05), 0.14 + 0.62 * i / 8, z + j(0.06)], [Math.cos(a) * 0.9, 0.35 + R() * 0.6, Math.sin(a) * 0.7], any(R), 0.30 + R() * 0.12, 0.29 + R() * 0.1, c.map((v) => v * (0.85 + R() * 0.3)), lit, open, 0.08); } } });
  make('maize', 0.8, 7, (m, R, j) => { const c = [0.124, 0.143, 0.064]; for (const z of [-0.27, 0.0, 0.27]) { const x = j(0.09), H = 1.55 + R() * 0.4, a0 = R() * D2; m.stem([[x, -0.05, z + j(0.03), 0.017], [x + j(0.03), H * 0.55, z, 0.013], [x + j(0.06), H, z + j(0.05), 0.005]], [0.17, 0.19, 0.085], 3, [0.3, 0.6, 1]); for (let i = 0; i < 9; i++) { const t = (i + 0.6) / 9.6, low = i < 2; m.blade([x, H * (0.10 + 0.82 * t), z], a0 + i * Math.PI + j(0.5), 0.52 + 0.36 * Math.sin(Math.PI * t) + R() * 0.12, 0.078, low ? 0.03 : 0.16 + 0.14 * t, low ? [0.26, 0.20, 0.105] : c.map((v) => v * (0.86 + R() * 0.3)), 0.32 + 0.68 * t); }
      m.card(STRAW, [x + j(0.03), H - 0.06, z], [j(0.2), 1, j(0.2)], [1, 0, R()], 0.34, 0.2, [0.27, 0.22, 0.115], () => [0, 1, 0], () => 1, 0); } });
  make('alfalfa', 0.8, 9, (m, R, j) => { const c = [0.092, 0.114, 0.055], lit = bank(0.6, 0.6), open = sky(0.75, 0.55, 0.22); for (let i = 0; i < 15; i++) { const x = j(0.42), z = j(0.4); m.card(CLOVER, [x, -0.03, z], [x * 0.9 + j(0.35), 1, j(0.4)], any(R), 0.36 + R() * 0.36, 0.42 + R() * 0.14, c.map((v) => v * (0.84 + R() * 0.32)), lit, open, 0.05 + R() * 0.07); } });
  make('shade', 0.62, 11, (m, R, j) => { const c = [0.114, 0.142, 0.066], lit = bank(0.4, 0.45), open = sky(0.4, 0.42, 0.26); for (const z of [-0.16, 0.16]) for (let i = 0; i < 9; i++) { const a = i * 2.4 + z * 5, x = j(0.05); m.card(VINE, [x, 0.02, z], [Math.cos(a), i < 5 ? 0.6 : 1.8, Math.sin(a)], [-Math.sin(a), 0.1, Math.cos(a)], 0.28 + R() * 0.16, 0.26 + R() * 0.1, c.map((v) => v * (0.85 + R() * 0.3)), lit, open, 0.08); } });
  // straw: standing stalks in tufts, and what fell lies between the rows
  make('straw', 0.7, 13, (m, R, j) => { const c = [0.395, 0.285, 0.155], open = sky(0.6, 0.6, 0.35); for (let i = 0; i < 15; i++) { const x = j(0.36), z = j(0.32); m.card(STRAW, [x, -0.02, z], [x * 1.2 + j(0.3), 1, j(0.35)], any(R), 0.58 + R() * 0.24, 0.50, c.map((v) => v * (0.85 + R() * 0.3)), bank(0.5, 0.7), open, 0.04 + R() * 0.10); }
    for (let i = 0; i < 3; i++) { const a = R() * D2; m.card(STRAW, [j(0.5), 0.035, j(0.4)], [Math.cos(a), 0.02, Math.sin(a)], [-Math.sin(a), 0, Math.cos(a)], 0.5, 0.42, c.map((v) => v * 0.95), () => [0, 1, 0], () => 0.8, 0.02); } });
  return out;
}

// ---- walls ----
const LEN = 3, TALL = 2.72, LEAN = 0.107;
export const COURSES = (() => { const R = rng(31), h = []; let y = 0; while (y < TALL - 0.16) { const t = Math.min(TALL - y, 0.13 + R() * 0.17 + 0.05 * (y / TALL)); h.push([y, y + t, 0.10 + R() * 0.22]); y += t; } h[h.length - 1][1] = TALL; return h; })();   // from the coping down: top, bottom, where the stone over the joint ends
export function courses(Mesher, seed) {
  const m = new Mesher(), s = m.set('sandstone'), R = rng(seed), back = (y) => -y * LEAN; let tone;
  const put = (p, n, u, r, g) => { s.p.push(...p); s.n.push(...n); s.u.push(...u); s.c.push(r, g, tone, 1); return s.p.length / 3 - 1; };
  // one stone: a chamfered outline deep in the joint, dark; its worn shoulder; a face that looks a little its own way
  const stone = (x0, x1, y0, y1, out, k = 1) => { const w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, q = Math.min(w, h), cut = () => q * (0.12 + R() * 0.24), pts = [], du = R() * 20, dv = R() * 20, tx = (R() - 0.5) * 0.12, ty = (R() - 0.5) * 0.16; tone = R() < 0.22 ? 0.75 + R() * 0.25 : R() * 0.45; const pale = R() < 0.16 ? 0.75 : 0.1 + R() * 0.25, jig = () => (R() - 0.5) * 0.022;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const e = cut(), f = cut(), A = [cx + a * w / 2, cy + b * (h / 2 - f)], B = [cx + a * (w / 2 - e), cy + b * h / 2]; for (const [x, y] of a * b > 0 ? [A, B] : [B, A]) pts.push([x + jig(), y + jig()]); }
    const N = pts.length, deep = pts.map(([x, y]) => put([x, y, back(y) + 0.015], unit([(x - cx) / w, (y - cy) / h, 0.5]), [x + du, y + dv], 0.05, 0)), z = (x, y) => back(y) + out + tx * (x - cx) + ty * (y - cy), inn = 1 - Math.min(0.34, 0.028 / q * 2), ring = pts.map(([x, y]) => [cx + (x - cx) * (1 - 0.05 / w), cy + (y - cy) * (inn * 0.5 + 0.5 - 0.02)]);
    const shoulder = ring.map(([x, y]) => put([x, y, z(x, y) - 0.018], unit([(x - cx) / w * 1.7, (y - cy) / h * 1.7, 0.75]), [x + du, y + dv], 0.62, pale + 0.22)), top = unit([-tx, LEAN - ty, 1]), face = ring.map(([x, y]) => { const X = cx + (x - cx) * (1 - 0.035 / w * 1.6), Y = cy + (y - cy) * (1 - 0.035 / h * 1.6); return put([X, Y, z(X, Y) + (R() - 0.5) * 0.008], unit([top[0] + (x - cx) / w * 0.35, top[1] + (y - cy) / h * 0.35, top[2]]), [X + du, Y + dv], 1, pale); });
    for (let i = 0; i < N; i++) { const j = (i + 1) % N; s.ix.push(deep[i], deep[j], shoulder[j], deep[i], shoulder[j], shoulder[i], shoulder[i], shoulder[j], face[j], shoulder[i], face[j], face[i]); m.tris += 4; } for (let i = 1; i + 1 < N; i++) { s.ix.push(face[0], face[i], face[i + 1]); m.tris++; } };
  for (const [a, b, at] of COURSES.slice(1)) { let x = at; const h = b - a, end = LEN + at; while (x < end - 1e-6) { let w = h * (0.9 + R() * 2.1) + 0.05; if (end - x - w < 0.18) w = end - x; const g = 0.007 + R() * 0.008; if (w > 0.34 && h > 0.2 && R() < 0.22) { const y = a + h * (0.4 + R() * 0.2); stone(x + g, x + w - g, -b + g, -y - g * 0.7, 0.09 + R() * 0.05); stone(x + g, x + w - g, -y + g * 0.7, -a - g, 0.09 + R() * 0.05); } else stone(x + g, x + w - g, -b + g, -a - g, 0.085 + R() * 0.065); x += w; } }
  // the coping: flat stones laid across the top, a hand proud of the face
  { let x = COURSES[0][2]; const end = LEN + x, h = COURSES[0][1]; while (x < end - 1e-6) { let w = 0.45 + R() * 0.5; if (end - x - w < 0.3) w = end - x; const o = 0.15 + R() * 0.07, deep = -0.40 - R() * 0.06, y1 = 0.07 + R() * 0.014, g = 0.008; stone(x + g, x + w - g, -h + g, y1, o); const zf = o - 0.02, r = { r: 1, g: 0.25, b: tone * 0.6 }; m.quad('sandstone', [x + g, y1, zf], [x + w - g, y1, zf], [x + w - g, y1 + 0.01, deep], [x + g, y1 + 0.01, deep], r); for (const [X, a, b] of [[x + g, deep, zf], [x + w - g, zf, deep]]) m.quad('sandstone', [X, -h * 0.4, a], [X, -h * 0.4, b], [X, y1, b], [X, y1, a], { ...r, r: [0.3, 0.3, 0.9, 0.9] }); x += w; } }
  tone = 0.4; { const v = [[0, -TALL], [LEN, -TALL], [LEN, -0.02], [0, -0.02]].map(([x, y]) => put([x, y, back(y) + 0.02], [0, 0, 1], [x, y], 0.04, 0)); s.ix.push(v[0], v[1], v[2], v[0], v[2], v[3]); m.tris += 2; }   // the dark behind the joints
  return m;
}
export const WALL = { LEN, TALL };
// A x, y, z of the top's start, how much it falls over its length; B the way it runs (x, z), its length over LEN, its tone
export function laid(TSL, reach) { const { Fn, float, attribute, positionLocal, normalLocal, vec3, vec4, modelWorldMatrix, cameraPosition, length, smoothstep, varying } = TSL;
  return { own: varying(attribute('placeB', 'vec4').w), position: Fn(() => { const a = attribute('placeA', 'vec4'), b = attribute('placeB', 'vec4'), p = positionLocal.toVar(), n = normalLocal.toVar(), k = smoothstep(reach, reach * 0.9, length(modelWorldMatrix.mul(vec4(a.xyz, 1)).xyz.sub(cameraPosition))), x = p.x.mul(b.z), z = p.z.sub(float(1).sub(k).mul(0.22));
    normalLocal.assign(vec3(b.x.mul(n.x).sub(b.y.mul(n.z)), n.y, b.y.mul(n.x).add(b.x.mul(n.z)))); return a.xyz.add(vec3(b.x.mul(x).sub(b.y.mul(z)), p.y.add(a.w.mul(p.x).div(LEN)), b.y.mul(x).add(b.x.mul(z)))); })() }; }   // at the edge of their reach the stones sink into the wall behind them

// the wall's own material with the courses drawn on it: `lit` a kit surface's colour. fall: how much the courses drop a metre along
export function coursed({ THREE, TSL }, lit, { fall, rise }) { const { Fn, vec2, vec3, float, uv, hash, floor, fract, smoothstep, mix, fwidth, mx_noise_float, normalWorld } = TSL, m = new THREE.MeshBasicNodeMaterial(); m.name = 'farm-wall'; m.setupEnvironment = () => null;
  m.colorNode = Fn(() => { const U = uv(), v0 = U.y.add(U.x.mul(fall)), v = v0.add(TSL.sin(v0.mul(7.3)).mul(0.07)).add(TSL.sin(v0.mul(17.1)).mul(0.022)).add(mx_noise_float(vec3(U.mul(vec2(0.7, 1.1)), 2)).mul(0.06)).add(mx_noise_float(vec3(U.mul(vec2(2.6, 3.1)), 8)).mul(0.035)).add(400).toVar()   // courses of unlike heights, none of them straight
     , H = 0.235, row = floor(v.div(H)), y = fract(v.div(H)), w = hash(row.add(9)).mul(0.26).add(0.30), a = U.x.add(400).div(w).add(hash(row).mul(7)).add(mx_noise_float(vec3(U.x.mul(2.1), row, 5)).mul(0.35)), col = floor(a), x = fract(a), id = hash(row.mul(131).add(col)), id2 = hash(row.mul(57).add(col.mul(3)).add(11));
    // each joint fades by its own width on the screen: along a wall seen from its end the upright ones go first and the courses stay
    const face = smoothstep(0.8, 0.5, normalWorld.y.abs()), fu = fwidth(U.x), fv = fwidth(U.y), ex = x.min(float(1).sub(x)).mul(w), ey = y.min(float(1).sub(y)).mul(H), up = smoothstep(0.30, 0.06, fu).mul(face), bed = smoothstep(0.13, 0.04, fv).mul(face), gapX = mix(float(0.86), smoothstep(0.002, fu.mul(0.9).add(0.016), ex).mul(0.68).add(0.32), up), gapY = mix(float(0.80), smoothstep(0.002, fv.mul(0.9).add(0.016), ey).mul(0.68).add(0.32), bed);
    const tone = mix(float(0.97), id.mul(0.70).add(0.66), up).mul(mix(float(1), hash(row.add(77)).mul(0.24).add(0.88), bed)), lip = smoothstep(0.55, 0.9, y).mul(0.16).sub(smoothstep(0.35, 0.05, y).mul(0.20)).mul(bed); return vec3(lit).mul(mix(float(1), gapX.min(gapY).mul(tone).mul(lip.add(1)), face)).mul(mix(vec3(1), vec3(0.90, 1.02, 1.10), id2.mul(up))); })(); return m; }

// ---- earth: `lit` the kit's clay. The colour attribute's blue is damp; `bed` is where in the rows a point lies (0 and 1 between plants, 0.5 under them), how solid, how
// much stands on it, and the metres along ----
export function earth({ THREE, TSL, light }, lit, { across }) { const { Fn, vec2, vec3, float, attribute, uv, positionWorld, cameraPosition, length, smoothstep, mix, mx_noise_float, fract, cos, sin, dot, uniform } = TSL, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }); m.name = 'farm-earth'; m.setupEnvironment = () => null; const side = uniform(across);
  m.colorNode = Fn(() => { const P = positionWorld, U = uv(), b = attribute('bed', 'vec4'), p = fract(b.x), hoe = mx_noise_float(vec3(U.x.mul(1.6), U.y.mul(7.5), 1)), clod = mx_noise_float(vec3(U.mul(13), 3)), d = length(P.sub(cameraPosition)), close = smoothstep(60, 15, d), slope = sin(p.mul(6.2832)).add(hoe.mul(0.7)).add(clod.mul(0.9).mul(close)), sun = dot(side, vec3(light.U.toSun));
    const under = smoothstep(0.34, 0.06, p.sub(0.5).abs()).mul(b.z).mul(clod.mul(0.4).add(0.8)); return vec3(lit).mul(mix(vec3(1), vec3(0.46, 0.42, 0.40), smoothstep(0.35, 0.95, attribute('color', 'vec4').z.add(clod.mul(0.25))))).mul(slope.mul(sun).mul(0.34).add(1).max(0.45)).mul(clod.mul(0.22).mul(close).add(1)).mul(float(1).sub(under.mul(0.62))); })();
  m.opacityNode = Fn(() => { const U = uv(), b = attribute('bed', 'vec4'), n = mx_noise_float(vec3(U.mul(0.9), 7)).mul(0.5).add(mx_noise_float(vec3(U.mul(4.3), 2)).mul(0.3)); return smoothstep(0.25, 0.7, b.y.add(n.mul(float(1).sub(b.y).mul(1.6)))).mul(smoothstep(190, 95, length(positionWorld.sub(cameraPosition)))).mul(0.92); })();
  return m; }
