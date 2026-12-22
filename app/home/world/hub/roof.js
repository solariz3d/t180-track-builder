// app/home/world/hub/roof.js: THE OPEN ROOF AND THE UPPER RING. The roof's deck with its painted bays, the planter wall and rail round the opening over
// the spiral, the solar panels fanned over that opening, and the ring that stands over the bays on its own even pillars.
//
//   build(ctx, S, mats) -> { group, footprints, dispose, troughs, sunOn, info }
//     footprints   the solid things seen from above: { kind: 'disc'|'ring'|'panel', ... }, for the sun's maps
//     troughs      where the green goes: { r0, r1, y, arc: null | [a0, a1] } (soil level y; arc: the part that is planted, null all round)
//     sunOn(P)     a node: 0..1, whether the point P is in the sun past the ring, its pillars and the panels. Worked from the shapes themselves, no map
//
// The sun up here is not the room's: the room's test asks whether a ray leaves by the open sides under the slab, and everything over the slab fails it.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { mergeGeometries } from '../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { roofPlan, TAU, WALL, WALL_H, wrap } from './roof_plan.js';
const { Fn, float, vec2, vec3, positionWorld, positionLocal, normalWorld, cameraPosition, normalize, dot, abs, sin, floor, fract, length, smoothstep, mix, max, min, step, select,
  sqrt, atan, hash, fwidth, mx_noise_float, pow } = TSL;

const SUN_I = 4.0, SKY = 0.4 / 0.095;                 // as the room's: the sun on a face square to it; the open sky's light over the core's
const SAND = [0.46, 0.27, 0.17];                      // the desert's dust, blown into the corners

const fallTo = (a, b, x) => float(1).sub(smoothstep(a, b, x));
const pulse = (x, w, f) => { const h = f.max(1e-5).mul(0.5); return min(x.add(h), w).sub(max(x.sub(h), -w)).max(0).div(h.mul(2)).min(1); };   // a line's coverage of a pixel

// a profile [[r, y], ...] swept round the centre from a0 to a1: smooth round the circle, sharp at every corner of the profile. Capped at its ends if it
// is not a whole turn and the profile is closed
function revolve(prof, n, a0 = 0, a1 = TAU, closed = true) {
  const pos = [], nor = [], m = prof.length, at = (r, a) => [Math.cos(a) * r, Math.sin(a) * r];
  const tri = (p, q) => { pos.push(...p); nor.push(...q); };
  for (let j = 0; j < (closed ? m : m - 1); j++) { const [r0, y0] = prof[j], [r1, y1] = prof[(j + 1) % m], L = Math.hypot(r1 - r0, y1 - y0); if (L < 1e-6) continue;
    const nr = (y1 - y0) / L, ny = -(r1 - r0) / L;   // outward for a profile that runs anticlockwise in (r, y)
    for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n, V = (r, y, t) => { const [x, z] = at(r, t); return [x, y, z]; }, N = (t) => [Math.cos(t) * nr, ny, Math.sin(t) * nr];
      const A = V(r0, y0, a), B = V(r1, y1, a), C = V(r1, y1, b), D = V(r0, y0, b);
      tri(A, N(a)); tri(B, N(a)); tri(C, N(b)); tri(A, N(a)); tri(C, N(b)); tri(D, N(b)); } }
  if (closed && a1 - a0 < TAU - 1e-6) for (const [a, s] of [[a0, -1], [a1, 1]]) { const sh = new THREE.Shape(prof.map(([r, y]) => new THREE.Vector2(r, y))), g = new THREE.ShapeGeometry(sh).toNonIndexed(), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const [x, z] = at(p.getX(k), a); tri([x, p.getY(k), z], [-Math.sin(a) * s, 0, Math.cos(a) * s]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}
const strip = (g) => { g = g.index ? g.toNonIndexed() : g; if (g.attributes.uv) g.deleteAttribute('uv'); return g; };

// a pillar, x outward along its own radius, y up from the deck: slim at the foot, its two sides curving apart until the head carries the ring's whole
// width, chamfered so its edges catch the light. outline: optional, (t 0..1 up the pillar) -> [x inside, x outside, half thickness], to match another's
export function pillarGeo({ h, inX, outX, foot = 0.85, outline }, levels = 28) {
  const f = outline || ((t) => { const k = Math.pow(Math.max(0, (t - 0.28) / 0.72), 2.6), lean = 0.12 * t; return [-foot + lean - (-inX - foot + 0.12) * k, foot + lean + (outX - foot - 0.12) * k, 0.24 + 0.14 * k]; });
  const loop = (t) => { const [a, b, w] = f(t), c = Math.min(0.09, w * 0.4), y = t * h; return [[a + c, y, -w], [b - c, y, -w], [b, y, -w + c], [b, y, w - c], [b - c, y, w], [a + c, y, w], [a, y, w - c], [a, y, -w + c]]; };
  const pos = []; let p = loop(0);
  for (let i = 1; i <= levels; i++) { const q = loop(i / levels); for (let j = 0; j < 8; j++) { const k = (j + 1) % 8; pos.push(...p[j], ...q[j], ...q[k], ...p[j], ...q[k], ...p[k]); } p = q; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}

const around = (geo, mat, angles, r = 0, y = 0) => {   // one instance at each angle, its x along the radius
  const im = new THREE.InstancedMesh(geo, mat, angles.length), M = new THREE.Matrix4(), T = new THREE.Matrix4();
  angles.forEach((a, i) => im.setMatrixAt(i, M.makeRotationY(-a).setPosition(Math.cos(a) * r, y, Math.sin(a) * r)));
  im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); return im; };

// whether P is in the sun: its ray to the sun against the ring (a flat hoop, met at three heights), the pillars (a circle of short walls) and the panels
export function sunTest(plan, toSun) {
  const { ring: R, panels: V } = plan, up = max(toSun.y, 0.02), dir = vec2(toSun.x, toSun.z).div(up);   // metres along the ground for each metre up
  const n = R.n, st = TAU / n, cell = TAU / V.n;
  return Fn(([P]) => {
    const hit = (y) => vec2(P.x, P.z).add(dir.mul(max(y.sub(P.y), 0)));
    let v = float(1);
    const band = (y) => { const q = length(hit(float(y))), soft = float(0.03).add(max(float(y).sub(P.y), 0).mul(0.012)); return smoothstep(soft.negate(), soft, q.sub(R.r0)).mul(fallTo(soft.negate(), soft, q.sub(R.r1))).mul(step(P.y.add(0.02), y)); };
    v = v.mul(float(1).sub(max(max(band(R.y0 + 0.1), band(R.y0 + 0.8)), band(R.y0 + R.h).mul(smoothstep(R.r1 - 0.9, R.r1 - 0.4, length(hit(float(R.y0 + R.h))))))));
    // the pillars: where the ray's track over the ground crosses their circle, and how high it is there
    const hl = max(length(dir), 1e-4), d = dir.div(hl), p2 = vec2(P.x, P.z), b = dot(p2, d), disc = b.mul(b).sub(dot(p2, p2)).add(R.pillarR * R.pillarR), root = sqrt(max(disc, 0));
    const pier = (s) => { const q = p2.add(d.mul(s)), a = atan(q.y, q.x), y = P.y.add(s.div(hl)), er = q.div(R.pillarR), cr = max(abs(dot(d, er)), 0.15), ct = abs(d.x.mul(er.y).sub(d.y.mul(er.x)));
      const t = y.sub(plan.deckY).div(R.y0 - plan.deckY).clamp(0, 1), half = float(0.85).add(pow(max(t.sub(0.28), 0).div(0.72), float(2.6)).mul(2.6));
      const off = abs(fract(a.sub(R.a0).div(st).add(0.5)).sub(0.5)).mul(st * R.pillarR), w = float(0.27).add(half.mul(ct).div(cr)), soft = float(0.03).add(s.mul(0.008));
      return fallTo(w.sub(soft), w.add(soft), off).mul(step(0.05, s)).mul(step(y, R.y0)).mul(step(0, disc)); };
    v = v.mul(float(1).sub(max(pier(root.sub(b)), pier(root.negate().sub(b)))));
    // the panels: their height at the radius where the ray meets them, found in two goes
    const yAt = (r) => r.sub(V.r0).div(V.r1 - V.r0).clamp(0, 1).mul(V.tilt).add(V.y), q1 = hit(float(V.y + V.tilt / 2)), y2 = yAt(length(q1)), q = hit(y2), r = length(q);
    const off = abs(fract(atan(q.y, q.x).div(cell)).sub(0.5)).mul(cell).mul(r), w = r.mul(cell * V.cover / 2), soft = float(0.03).add(max(y2.sub(P.y), 0).mul(0.008));
    v = v.mul(float(1).sub(fallTo(w.sub(soft), w.add(soft), off).mul(smoothstep(V.r0 - 0.05, V.r0 + 0.05, r)).mul(fallTo(V.r1 - 0.05, V.r1 + 0.05, r)).mul(step(P.y.add(0.1), y2))));
    return v;
  });
}

export function build(ctx, S, mats) {
  const plan = roofPlan(S), { ring: R, deckY, openR, edgeR, wallR, panels: V, landing } = plan, { toSun, sunCol, uAmb, uDay, haze, concrete, basic } = mats;
  const group = new THREE.Group(); group.name = 'roof';
  const test = sunTest(plan, toSun);
  const night = float(1).sub(uDay);

  // ---- the light up here: the open sky, the sun past the ring and the panels, the sunlit deck's warm light thrown up ----
  const facing = (P) => { const N = normalize(normalWorld); return select(dot(N, cameraPosition.sub(P)).greaterThan(0), N, N.negate()); };
  const under = (P) => { const r = length(P.xz); return smoothstep(R.r0 - 3, R.r0 + 2, r).mul(fallTo(R.r1 - 2, R.r1 + 3, r)).mul(step(P.y, R.y0 + 0.05)); };   // how far under the ring
  const LAMP = vec3(1.0, 0.78, 0.5);
  const light = (alb, P, N) => {
    const open = float(1).sub(under(P).mul(0.5)), sky = vec3(0.9, 0.96, 1.06).mul(uAmb).mul(SKY).mul(N.y.mul(0.3).add(0.7)).mul(open);
    const warm = sunCol.mul(vec3(0.95, 0.72, 0.52)).mul(max(toSun.y, 0)).mul(N.y.mul(-0.5).add(0.5)).mul(0.62);
    const lamp = LAMP.mul(under(P)).mul(night).mul(0.35).mul(N.y.mul(0.35).add(0.65));   // the light line under the ring, after dark
    return alb.mul(sky.add(warm).add(lamp).add(sunCol.mul(SUN_I).mul(dot(N, toSun).max(0)).mul(test(P.add(N.mul(0.06))))));
  };
  const mat = (alb) => { const m = basic(); m.colorNode = Fn(() => { const P = positionWorld, N = facing(P); return haze(light(alb(P, N), P, N), P); })(); return m; };
  const arc = (P) => { const r = length(P.xz); return atan(P.z, P.x).mul(r); };
  const cast = (k = 1) => mat((P, N) => { const flat = step(0.75, abs(N.y)), r = length(P.xz), c = concrete(arc(P), mix(P.y, r, flat));
    // the pours: a joint at every pillar, rain streaks below the lip, the dust that has settled on what faces up
    const j = abs(fract(atan(P.z, P.x).sub(R.a0).div(R.step)).sub(0.5)).sub(0.5).abs().mul(R.step).mul(r), joint = smoothstep(0.012, 0.03, j).mul(0.45).add(0.55);
    const rain = smoothstep(0.1, 0.7, mx_noise_float(vec3(arc(P).mul(1.7), P.y.mul(0.12), 4.0))).mul(float(1).sub(flat)).mul(0.22);
    return mix(c.mul(joint).mul(float(1).sub(rain)), vec3(...SAND).mul(0.8), max(N.y, 0).mul(0.28)).mul(k); });
  const conc = cast(1.05), steel = mat((P) => vec3(0.2, 0.205, 0.21));
  const soilM = mat((P) => vec3(0.05, 0.036, 0.024).mul(mx_noise_float(vec3(P.xz.mul(6), 2.0)).mul(0.4).add(0.8)));
  const glow = basic(); glow.colorNode = LAMP.mul(mix(3.2, 0.5, uDay));
  const add = (g, m) => { const o = g.isObject3D ? g : new THREE.Mesh(g, m); group.add(o); return o; };

  // ---- the deck: poured concrete with its bays painted on. The paint is in the shader, each line filtered over its pixel, so it neither crawls far off
  // nor fights the deck for depth ----
  { const deck = new THREE.RingGeometry(openR, edgeR, 240, 1).rotateX(-Math.PI / 2).translate(0, deckY, 0); deck.deleteAttribute('uv');
    const gone = landing ? [landing[0], wrap(landing[1] - landing[0])] : null;
    add(deck, mat((P) => {
      const r = length(P.xz), a = atan(P.z, P.x), fr = fwidth(r), N = vec3(P.xz, 0);
      const st = fract(a.sub(R.a0).div(R.step)), jr = min(st, float(1).sub(st)).mul(R.step).mul(r), rf = r.sub(openR).div(5.2), jc = min(fract(rf), float(1).sub(fract(rf))).mul(5.2), jd = min(jr, jc);
      const pour = hash(floor(rf).mul(31).add(floor(a.sub(R.a0).add(4 * Math.PI).div(R.step))).add(5)).mul(0.12).sub(0.06);
      const tone = mx_noise_float(vec3(N.xy.mul(0.16), 1.7)).mul(0.17).add(0.86), grit = mx_noise_float(vec3(N.xy.mul(7), 8.8)).mul(0.05), stain = smoothstep(0.55, 0.85, mx_noise_float(vec3(N.xy.mul(0.5), 3.9)).mul(0.5).add(0.5)).mul(0.22);
      const mid = (plan.lane[0] + plan.lane[1]) / 2, tyre = pulse(abs(r.sub(mid)).sub(0.95), 0.34, max(fr, 0.5)).mul(mx_noise_float(vec3(r.mul(3), a.mul(9), 2)).mul(0.25).add(0.6)).mul(0.2);   // where the lane is worn
      let c = vec3(0.38, 0.36, 0.33).mul(tone.add(pour).add(grit)).mul(float(1).sub(stain)).mul(float(1).sub(tyre)).mul(smoothstep(0.006, 0.03, jd).mul(0.4).add(0.6));
      let paint = float(0);
      for (const w of plan.rows) { const s = fract(a.sub(w.a0).div(w.da)).sub(0.5), off = float(0.5).sub(abs(s)).mul(w.da).mul(r), f = fwidth(P.xz.x).add(fwidth(P.xz.y));
        const inRow = smoothstep(w.r0 - 0.03, w.r0 + 0.03, r).mul(fallTo(w.r1 - 0.03, w.r1 + 0.03, r));
        const keep = w.open.length < w.n && gone ? step(gone[1] + 1.5 * w.da, fract(a.sub(gone[0] - 1.0 * w.da).div(TAU)).mul(TAU)) : float(1);
        const head = w === plan.rows[0] ? w.r1 : w.r0;
        paint = max(paint, max(pulse(off, 0.055, f).mul(inRow), pulse(r.sub(head), 0.055, fr)).mul(keep)); }
      const worn = smoothstep(0.25, 0.6, mx_noise_float(vec3(N.xy.mul(1.4), 5.5)).add(0.62));
      c = mix(c, vec3(0.62, 0.6, 0.54), paint.mul(worn).mul(0.85));
      const drift = max(fallTo(0.1, 1.8, r.sub(wallR)), fallTo(0.1, 2.4, float(edgeR).sub(r))).mul(smoothstep(0.35, 0.75, mx_noise_float(vec3(N.xy.mul(0.7), 11)).mul(0.5).add(0.55)));   // sand against the walls
      return mix(c, vec3(...SAND), drift.mul(0.6)); })); }

  // ---- the opening: a planter wall with a steel rail on its inside, left open where the spiral comes out ----
  const wallArc = landing ? [landing[1], landing[0] + (landing[0] < landing[1] ? TAU : 0)] : [0, TAU], wa = [wallArc[0], wallArc[1], landing ? 200 : 240];
  { const r0 = openR, r1 = wallR, y = deckY, h = WALL_H, t = 0.2, sweep = (p, closed) => revolve(p, wa[2], wa[0], wa[1], closed);
    add(sweep([[r0, y], [r1 + 0.06, y], [r1, y + h - 0.06], [r1 - 0.05, y + h], [r1 - t, y + h], [r1 - t, y + h - 0.18], [r0 + t, y + h - 0.18], [r0 + t, y + h], [r0, y + h]]), conc);
    add(new THREE.RingGeometry(r0 + t, r1 - t, wa[2], 1, wa[0], wa[1] - wa[0]).scale(1, -1, 1).rotateX(-Math.PI / 2).scale(1, 1, 1).translate(0, y + h - 0.16, 0), soilM).material.side = THREE.DoubleSide;
    const tube = (r, yy, k) => sweep([[r - k, yy - k], [r + k, yy - k], [r + k, yy + k], [r - k, yy + k]]), rr = r0 + 0.08;
    add(mergeGeometries([tube(rr, y + h + 0.42, 0.028), tube(rr, y + h + 0.22, 0.01)].map(strip)), steel);
    const nP = Math.round((wa[1] - wa[0]) * rr / 1.8), posts = Array.from({ length: nP + 1 }, (_, i) => wa[0] + (wa[1] - wa[0]) * i / nP).slice(0, landing ? nP + 1 : nP);
    add(around(strip(new THREE.BoxGeometry(0.05, 0.44, 0.02).translate(0, 0.22, 0)), steel, posts, rr, y + h)); }

  // ---- the upper ring: a deep band with a planted trough at each edge, a flat underside the pillars open into, a light line in a groove under its lip ----
  { const { r0, r1, y0, h } = R, lip = y0 + h, bed = y0 + h - 0.45, roof = y0 + 1.0, n = 288;
    add(revolve([[r0 + 0.35, y0], [r1 - 1.35, y0], [r1 - 1.35, y0 + 0.07], [r1 - 1.15, y0 + 0.07], [r1 - 1.15, y0], [r1 - 0.45, y0 + 0.02], [r1, y0 + 0.42], [r1, lip - 0.05], [r1 - 0.05, lip], [r1 - 0.38, lip], [r1 - 0.38, bed], [r1 - 2.0, bed],
      [r1 - 2.0, bed + 0.18], [r1 - 2.25, bed + 0.18], [r1 - 2.25, roof], [r0 + 1.55, roof], [r0 + 1.55, roof + 0.4], [r0 + 1.35, roof + 0.4], [r0 + 1.35, roof + 0.25], [r0 + 0.25, roof + 0.25], [r0 + 0.25, roof + 0.45], [r0, roof + 0.45], [r0, y0 + 0.3]], n), conc);
    add(revolve([[r1 - 1.34, y0 + 0.055], [r1 - 1.16, y0 + 0.055]], n, 0, TAU, false), glow);
    const soil = (a, b, y) => new THREE.RingGeometry(a, b, 240, 1).rotateX(-Math.PI / 2).translate(0, y, 0);
    add(mergeGeometries([soil(r1 - 2.0, r1 - 0.38, bed + 0.02), soil(r0 + 0.25, r0 + 1.35, roof + 0.27)].map(strip)), soilM);
    const g = pillarGeo({ h: y0 - deckY + 0.03, inX: r0 + 0.5 - R.pillarR, outX: r1 - 1.6 - R.pillarR, outline: S.pillarOutline });
    add(around(g, conc, plan.pillars, R.pillarR, deckY)); }

  // ---- the panels: a fan of blades over the opening, each on its own beam, carried by raking posts off the planter wall and tied by a hoop at each end ----
  { const cell = TAU / V.n, len = V.r1 - V.r0, half = (x) => (V.r0 + x) * cell * V.cover / 2, yy = (x) => x / len * V.tilt, th = 0.05, pos = [], tri = (...p) => p.forEach((q) => pos.push(...q));
    const c = (x, s, up) => [x, yy(x) + up, s * half(x)], quad = (a, b, d, e) => tri(a, b, d, a, d, e);
    quad(c(0, -1, th), c(0, 1, th), c(len, 1, th), c(len, -1, th)); quad(c(0, -1, 0), c(len, -1, 0), c(len, 1, 0), c(0, 1, 0));
    quad(c(0, 1, 0), c(len, 1, 0), c(len, 1, th), c(0, 1, th)); quad(c(0, -1, 0), c(0, -1, th), c(len, -1, th), c(len, -1, 0)); quad(c(len, -1, 0), c(len, -1, th), c(len, 1, th), c(len, 1, 0)); quad(c(0, -1, 0), c(0, 1, 0), c(0, 1, th), c(0, -1, th));
    const blade = new THREE.BufferGeometry(); blade.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); blade.computeVertexNormals();
    // glass over dark cells: a module every 1.05 m along the blade, six cells across it, thin silver between; it mirrors the sky more the flatter it is seen
    const pv = basic(); pv.colorNode = Fn(() => { const P = positionWorld, N = facing(P), l = positionLocal, x = l.x, w = x.add(V.r0).mul(cell * V.cover / 2), z = l.z.div(w), f = fwidth(x).add(fwidth(l.z));
      const near = (u, p) => { const k = fract(u.div(p)); return min(k, float(1).sub(k)).mul(p); }, cells = max(pulse(near(x, 0.175), 0.004, f), pulse(near(l.z, 0.175), 0.004, f)), frame = max(pulse(near(x, 1.05), 0.022, f), pulse(float(1).sub(abs(z)).mul(w), 0.045, f));
      const topSide = step(0, N.y), tint = hash(floor(x.div(1.05)).add(20)).mul(0.25).add(0.9), alb = mix(mix(vec3(0.012, 0.02, 0.045).mul(tint), vec3(0.16, 0.17, 0.18), cells.mul(0.5)), vec3(0.4, 0.41, 0.42), frame);
      const view = normalize(P.sub(cameraPosition)), ref = view.sub(N.mul(dot(view, N).mul(2))), F = pow(float(1).sub(abs(dot(view, N))), float(5)).mul(0.9).add(0.045);
      const skyR = mix(vec3(0.62, 0.66, 0.72), vec3(0.2, 0.34, 0.6), smoothstep(0, 0.6, ref.y)).mul(uAmb.mul(SKY * 1.5)), sunR = sunCol.mul(pow(max(dot(ref, toSun), 0), float(900)).mul(60));
      const through = sunCol.mul(vec3(0.5, 0.62, 0.8)).mul(max(toSun.y, 0)).mul(float(1).sub(topSide)).mul(cells.mul(0.5).add(0.06));   // from below: the light between the cells
      return haze(light(alb, P, N).add(skyR.add(sunR).mul(F).mul(topSide)).add(through), P); })();
    add(around(blade, pv, V.angles, V.r0, V.y));
    const rake = Math.atan2(V.tilt, len), beam = new THREE.BoxGeometry(Math.hypot(len, V.tilt), 0.2, 0.09).translate(Math.hypot(len, V.tilt) / 2, -0.12, 0).rotateZ(rake);
    add(around(strip(beam), steel, V.angles, V.r0, V.y));
    const hoop = (r, y, k) => revolve([[r - k, y - k], [r + k, y - k], [r + k, y + k], [r - k, y + k]], 192), post = openR + WALL / 2, foot = deckY + WALL_H - 0.2, onX = post - V.r0;
    add(mergeGeometries([hoop(V.r0 + 0.12, V.y - 0.14, 0.1), hoop(post - 1.3, V.y + yy(onX - 1.3) - 0.3, 0.08)].map(strip)), steel);
    // the posts: one to every other blade, none in the landing; where the landing takes them the hoops carry on
    const legs = V.angles.filter((a, i) => i % 2 === 0 && !(landing && wrap(a - landing[0] + 0.06) < wrap(landing[1] - landing[0]) + 0.12)), top = V.y + yy(onX - 1.3) - 0.3 - foot, L = Math.hypot(1.3, top);
    add(around(strip(new THREE.CylinderGeometry(0.06, 0.085, L, 10).translate(0, L / 2, 0).rotateZ(Math.atan2(1.3, top))), steel, legs, post, foot)); }

  const troughs = [{ name: 'opening', r0: openR + 0.2, r1: wallR - 0.2, y: deckY + WALL_H - 0.16, arc: landing ? wallArc : null }, { name: 'ring out', r0: R.r1 - 2.0, r1: R.r1 - 0.38, y: R.y0 + R.h - 0.43, arc: null },
    { name: 'ring in', r0: R.r0 + 0.25, r1: R.r0 + 1.35, y: R.y0 + 1.27, arc: null }];
  const footprints = [{ kind: 'ring', r0: R.r0, r1: R.r1, y0: R.y0, y1: R.y0 + R.h }, ...plan.pillars.map((a) => ({ kind: 'disc', x: R.pillarR * Math.cos(a), z: R.pillarR * Math.sin(a), r: 0.85, y0: deckY, y1: R.y0 })),
    ...V.angles.map((a) => ({ kind: 'panel', a, r0: V.r0, r1: V.r1, half: TAU / V.n * V.cover / 2, y0: V.y, y1: V.y + V.tilt }))];
  const seen = new Set(), dispose = () => group.traverse((o) => { if (o.isMesh) for (const x of [o.geometry, o.material]) if (!seen.has(x)) { seen.add(x); x.dispose(); } if (o.isInstancedMesh) o.dispose(); });
  return { group, footprints, dispose, troughs, sunOn: (P) => test(P), info: { pillars: plan.pillars.length, bays: plan.rows.map((w) => w.open.length), panels: V.n } };
}
