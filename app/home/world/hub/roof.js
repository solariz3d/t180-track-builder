// app/home/world/hub/roof.js: THE OPEN ROOF AND THE UPPER RING. The deck with its painted bays and lane, the planter wall and rail round the opening over
// the spiral, the solar panels fanned over that opening, the ring that stands over the bays on its own even pillars, and the terrace outside it.
//
//   build(ctx, S, mats) -> { group, footprints, dispose, troughs, look, info }        (the contract is sizes.js's)
//     troughs      where the green goes: { name, r0, r1, y, arcs: null | [[a0, a1], ...] } (soil level y; arcs: the parts that are planted, null all round)
//     look         roof_light.js roofLight: the light above the slab, for whatever else stands up here or outside
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { noise as mx_noise_float } from './noise.js';   // three's, quicker to compile
import { mergeGeometries } from '../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { roofPlan, TAU, WALL, WALL_H, inArc } from './roof_plan.js';
import { revolve, strip, around, kerbBar, Marks, number, arrow } from './roof_parts.js';
import { pillarGeo, pillarOutline } from './shell_geo.js';
import { roofLight, fallTo, SAND, SKY } from './roof_light.js';
const { Fn, float, vec2, vec3, positionWorld, positionLocal, cameraPosition, normalize, dot, abs, floor, fract, length, smoothstep, mix, max, min, step, atan, hash, fwidth, pow } = TSL;

const pulse = (x, w, f) => { const h = f.max(1e-5).mul(0.5); return min(x.add(h), w).sub(max(x.sub(h), -w)).max(0).div(h.mul(2)).min(1); };   // a line's coverage of a pixel
const edgeOf = (u) => min(u, float(1).sub(u));                                                                                               // 0 at either end of 0..1

export function build(ctx, S, mats) {
  const plan = roofPlan(S), { ring: R, deckY, openR, edgeR, wallR, panels: V, landing, lane, rows, terrace: E } = plan, { toSun, sunCol, uAmb, uDay, basic } = mats;
  const group = new THREE.Group(); group.name = 'hub-roof';
  const look = roofLight(plan, mats), { mat, light, facing, steel, soil, timber, LAMP } = look, conc = look.cast(1.05);
  const glow = basic(); glow.colorNode = LAMP.mul(mix(3.2, 0.5, uDay));
  const add = (g, m) => { const o = g.isObject3D ? g : new THREE.Mesh(g, m); group.add(o); return o; };
  const box = (w, h, d, x = 0, y = 0, z = 0) => strip(new THREE.BoxGeometry(w, h, d).translate(x, y, z));

  // ---- the deck. Its joints, wear and long lines are in the shader, each filtered over its pixel, so they neither crawl far off nor fight the deck for
  // depth. Inside the pillars it is broom-finished concrete; outside them a terrace of ground pavers ----
  { const deck = new THREE.RingGeometry(openR, edgeR, 240, 1).rotateX(-Math.PI / 2).translate(0, deckY, 0); deck.deleteAttribute('uv');
    const way = S.spiral ? { rc: S.spiral.rc, half: S.spiral.width / 2, a: S.spiral.landing.a } : null;
    add(deck, mat((P) => {
      const r = length(P.xz), a = atan(P.z, P.x), fr = fwidth(r), f = fwidth(P.xz.x).add(fwidth(P.xz.y)), q = P.xz, far = fallTo(0.004, 0.02, f);
      // the pours: a joint at every pillar and every 5.2 m out, each pour its own tone
      const st = fract(a.sub(R.a0).div(R.step)), rf = r.sub(openR).div(5.2), jd = min(edgeOf(st).mul(R.step).mul(r), edgeOf(fract(rf)).mul(5.2)), pid = floor(rf).mul(31).add(floor(a.sub(R.a0).add(4 * Math.PI).div(R.step)));
      const joint = float(1).sub(pulse(jd, 0.008, f).mul(0.75)), tone = hash(pid.add(5)).mul(0.13).sub(0.065).add(mx_noise_float(vec3(q.mul(0.11), 1.7)).mul(0.1)).add(0.95);
      // the broom's fine lines run out from the centre; sand grains; cracks that wander, thin and few, filled with dust
      const broom = mx_noise_float(vec3(a.mul(r).mul(42), r.mul(1.1), 2)).mul(0.055).mul(far), grit = mx_noise_float(vec3(q.mul(24), 8.8)).mul(0.07).mul(far).add(mx_noise_float(vec3(q.mul(3.1), 1.2)).mul(0.045));
      const cw = mx_noise_float(vec3(q.mul(0.23), 21)).add(mx_noise_float(vec3(q.mul(1.3), 5)).mul(0.18)), crack = pulse(cw.div(fwidth(cw).max(1e-5)).mul(f), 0.004, f).mul(smoothstep(0.12, 0.4, mx_noise_float(vec3(q.mul(0.07), 33)))).mul(0.55);
      let c = vec3(0.37, 0.352, 0.325).mul(tone.add(broom).add(grit)).mul(look.grain(q, 0.5)).mul(joint).mul(float(1).sub(crack));
      // the lane: tyres have darkened two tracks and polished them; a drain slot along its outer side
      const mid = (lane[0] + lane[1]) / 2, wander = mx_noise_float(vec3(a.mul(6), 1, 2)).mul(0.5), off = abs(abs(r.sub(mid).add(wander)).sub(0.95));
      const tyre = fallTo(0.05, 0.42, off).mul(mx_noise_float(vec3(r.mul(5), a.mul(14), 2)).mul(0.3).add(0.7)).mul(0.3);
      const slotR = abs(r.sub(lane[1] - 0.55)), bars = step(0.42, fract(a.mul(r).div(0.05))).mul(far).add(float(0.55).mul(float(1).sub(far)));
      c = mix(c.mul(float(1).sub(tyre)), vec3(0.07, 0.07, 0.072).mul(bars.mul(1.6).add(0.4)), pulse(slotR, 0.09, fr));
      // oil in the middle of the bays, darker where cars have stood longest
      let paint = float(0);
      for (const w of rows) { const u = a.sub(w.a0).div(w.da), s = fract(u).sub(0.5), id = floor(u), across = s.mul(w.da).mul(r), offL = float(0.5).sub(abs(s)).mul(w.da).mul(r), inR = smoothstep(w.r0 - 0.03, w.r0 + 0.03, r).mul(fallTo(w.r1 - 0.03, w.r1 + 0.03, r));
        const keep = w.gap ? step(w.gap[1] - w.gap[0] - 0.003, fract(a.sub(w.gap[0] + 0.001).div(TAU)).mul(TAU)) : float(1);
        const spot = length(vec2(across.add(hash(id.add(11)).sub(0.5).mul(0.5)), r.sub((w.r0 + w.r1) / 2 + (w === rows[0] ? 0.9 : -0.9)))).add(mx_noise_float(vec3(q.mul(3), 6)).mul(0.22));
        c = c.mul(float(1).sub(fallTo(0.1, 0.5, spot).mul(step(0.45, hash(id.add(77)))).mul(keep).mul(0.42)));
        paint = max(paint, max(pulse(offL, 0.055, f).mul(inR), pulse(r.sub(w === rows[0] ? w.r1 : w.r0), 0.055, fr)).mul(keep)); }
      // the lane off the spiral: its two edge lines out to the lane round the roof, and the broken line where it gives way
      if (way) { const ca = Math.cos(way.a), sa = Math.sin(way.a), ac = q.x.mul(ca).add(q.y.mul(sa)), al = q.y.mul(ca).sub(q.x.mul(sa)), on = step(0, al).mul(step(r, lane[0] + 0.1)), inside = step(abs(ac.sub(way.rc)), way.half - 0.1);
        paint = paint.mul(float(1).sub(inside.mul(on))); paint = max(paint, pulse(abs(ac.sub(way.rc)).sub(way.half - 0.2), 0.06, f).mul(on));
        paint = max(paint, pulse(r.sub(lane[0] + 0.05), 0.1, fr).mul(step(abs(ac.sub(way.rc)), way.half - 0.2)).mul(step(0, al)).mul(step(0.45, fract(a.mul(r).div(1.0))))); }
      const worn = smoothstep(-0.32, 0.12, mx_noise_float(vec3(q.mul(1.4), 5.5)).add(mx_noise_float(vec3(q.mul(17), 3)).mul(0.35).mul(far))).mul(float(1).sub(tyre.mul(1.8)));
      c = mix(c, vec3(0.66, 0.64, 0.58), paint.mul(worn.mul(0.75).add(0.15)));
      // the terrace: ground pavers in courses round the circle, 0.6 m deep and about 1.2 m long, joints broken from course to course
      const row = r.sub(E.r0).div(0.6), rid = floor(row), n = float(R.n * E.per), pu = a.sub(R.a0).div(TAU).mul(n).add(rid.mul(0.5)), pd = min(edgeOf(fract(row)).mul(0.6), edgeOf(fract(pu)).mul(TAU).div(n).mul(r));
      const chip = mx_noise_float(vec3(q.mul(38), 4)).mul(0.22).mul(far), pt = hash(rid.mul(57).add(floor(pu)).add(900)).mul(0.22).add(0.86), pv = vec3(0.40, 0.335, 0.27).mul(pt.add(chip).mul(look.grain(q.mul(1.7), 0.8)).add(mx_noise_float(vec3(q.mul(0.3), 9)).mul(0.1))).mul(float(1).sub(pulse(pd, 0.007, f).mul(0.65)));
      c = mix(c, pv, smoothstep(-0.01, 0.01, r.sub(E.r0)));
      c = c.mul(float(1).sub(pulse(r.sub(E.r0), 0.02, fr).mul(0.6)));
      // sand, blown against the walls and the pillars' lee
      const nz = mx_noise_float(vec3(q.mul(0.7), 11)).mul(0.5).add(0.55), drift = max(max(fallTo(0.05, 1.5, r.sub(wallR)), fallTo(0.05, 1.9, float(edgeR).sub(r))).mul(smoothstep(0.35, 0.75, nz)), smoothstep(0.72, 1.0, nz).mul(0.35));
      return mix(c, vec3(...SAND).mul(grit.mul(1.5).add(1)), drift.mul(0.62)); })); }

  // ---- paint in shapes: a number at the mouth of every bay, arrows round the lane ----
  { const k = new Marks(deckY + 0.006); let n = 1;
    rows.forEach((w, i) => { for (const a of w.open) number(k, n++, i ? w.r1 - 0.3 : w.r0 + 0.3, a, 0, 0.62, i === 1); });
    const nA = Math.max(6, Math.round(TAU * plan.mid / 24)); for (let i = 0; i < nA; i++) arrow(k, plan.mid, (landing ? landing[1] : 0) + (i + 0.6) * TAU / nA, 3.2);
    const m = mat((P) => mix(vec3(0.37, 0.352, 0.325), vec3(0.66, 0.64, 0.58), smoothstep(-0.35, 0.1, mx_noise_float(vec3(P.xz.mul(2.1), 5.5)).add(mx_noise_float(vec3(P.xz.mul(19), 3)).mul(0.35))).mul(0.8).add(0.1)));
    m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4; add(k.geometry(), m); }

  // ---- what stands in the bays: a stop for the wheels, and a charging post between every second pair, under the ring that carries the panels' cable ----
  { const stop = kerbBar(1.7, 0.17, 0.11, 0.11);
    const rubber = mat((P) => mix(vec3(0.045), vec3(0.5, 0.36, 0.05), step(0.5, fract(look.arcOf(P).div(0.5))).mul(0.85)));
    rows.forEach((w, i) => add(around(stop, rubber, w.open, i ? w.r0 + 0.75 : w.r1 - 0.75, deckY)));
    const shell = mat((P) => vec3(0.52, 0.53, 0.53).mul(mx_noise_float(P.mul(3)).mul(0.08).add(0.96))), dark = mat(() => vec3(0.03, 0.032, 0.036)), live = basic(); live.colorNode = vec3(0.15, 1.0, 0.72).mul(mix(1.6, 0.55, uDay));
    const cable = strip(new THREE.TorusGeometry(0.2, 0.017, 6, 20, Math.PI).rotateZ(Math.PI).translate(0, 0.86, 0).rotateY(Math.PI / 2));
    for (const [g, m] of [[mergeGeometries([box(0.24, 1.42, 0.4, 0, 0.77, 0), box(0.34, 0.06, 0.5, 0, 0.03, 0)]), shell], [mergeGeometries([box(0.02, 0.34, 0.26, -0.125, 1.18, 0), cable.clone().translate(-0.15, 0, 0), box(0.08, 0.16, 0.07, -0.16, 0.84, 0.2)]), dark], [mergeGeometries([box(0.02, 0.03, 0.4, -0.125, 1.44, 0), box(0.02, 0.6, 0.025, -0.125, 0.55, -0.17)]), live]])
      add(around(g, m, plan.posts, rows[0].r1 + 0.28, deckY)); }

  // ---- the opening: a planter wall with a steel rail on its inside, left open where the spiral comes out ----
  const wallArc = landing ? [landing[1], landing[0] + (landing[0] < landing[1] ? TAU : 0)] : [0, TAU], turns = landing ? 200 : 240;
  // the lane crosses the wall at a slant: on its inner side the wall ends along the lane's own line, against the end of the spiral's wall. Cut straight, it left a hole there
  const P = landing && S.spiral, ends = [P ? (r) => P.landing.a + Math.acos(Math.min(1, (P.rc - P.width / 2) / r)) : () => wallArc[0], () => wallArc[1]];
  { const r0 = openR, r1 = wallR, y = deckY, h = WALL_H, t = 0.2, sweep = (p, closed) => revolve(p, turns, ...ends, closed);
    add(sweep([[r0, y], [r1 - 0.06, y], [r1 - 0.06, y + 0.09], [r1, y + 0.13], [r1, y + h - 0.05], [r1 - 0.05, y + h], [r1 - t, y + h], [r1 - t, y + h - 0.18], [r0 + t, y + h - 0.18], [r0 + t, y + h], [r0 + 0.04, y + h], [r0, y + h - 0.04]]), conc);
    add(sweep([[r1 - 0.05, y + 0.035], [r1 - 0.05, y + 0.085]], false), glow);   // the light at its foot
    add(sweep([[r1 - t, y + h - 0.16], [r0 + t, y + h - 0.16]], false), soil);
    const tube = (r, yy, k) => sweep([[r - k, yy - k], [r + k, yy - k], [r + k, yy + k], [r - k, yy + k]]), rr = r0 + 0.08;
    add(mergeGeometries([tube(rr, y + h + 0.42, 0.028), tube(rr, y + h + 0.28, 0.008), tube(rr, y + h + 0.14, 0.008)].map(strip)), steel);
    const p0 = ends[0](rr), p1 = ends[1](rr), nP = Math.round((p1 - p0) * rr / 1.8), posts = Array.from({ length: nP + 1 }, (_, i) => p0 + (p1 - p0) * i / nP).slice(0, landing ? nP + 1 : nP);
    add(around(box(0.05, 0.44, 0.02, 0, 0.22, 0), steel, posts, rr, y + h)); }

  // ---- the upper ring: a deep band with a planted trough at each edge, a flat underside the pillars open into, a light line in a groove under its lip ----
  { const { r0, r1, y0, h } = R, lip = y0 + h, bed = lip - 0.45, roof = y0 + 1.0, n = 288;
    add(revolve([[r0 + 0.35, y0], [r1 - 1.35, y0], [r1 - 1.35, y0 + 0.07], [r1 - 1.15, y0 + 0.07], [r1 - 1.15, y0], [r1 - 0.45, y0 + 0.02], [r1 - 0.05, y0 + 0.36], [r1, y0 + 0.46], [r1, y0 + 0.92], [r1 - 0.04, y0 + 0.94], [r1 - 0.04, y0 + 0.985], [r1, y0 + 1.005], [r1, lip - 0.05], [r1 - 0.05, lip], [r1 - 0.38, lip], [r1 - 0.38, bed], [r1 - 2.0, bed],
      [r1 - 2.0, bed + 0.18], [r1 - 2.25, bed + 0.18], [r1 - 2.25, roof], [r0 + 1.55, roof], [r0 + 1.55, roof + 0.4], [r0 + 1.35, roof + 0.4], [r0 + 1.35, roof + 0.25], [r0 + 0.25, roof + 0.25], [r0 + 0.25, roof + 0.45], [r0 + 0.04, roof + 0.45], [r0, roof + 0.41], [r0, y0 + 0.3]], n), conc);
    add(revolve([[r1 - 1.34, y0 + 0.055], [r1 - 1.16, y0 + 0.055]], n, 0, TAU, false), glow);
    const bedOf = (a, b, y) => new THREE.RingGeometry(a, b, 240, 1).rotateX(-Math.PI / 2).translate(0, y, 0);
    add(mergeGeometries([bedOf(r1 - 2.0, r1 - 0.38, bed + 0.02), bedOf(r0 + 0.25, r0 + 1.35, roof + 0.27)].map(strip)), soil);
    add(around(strip(pillarGeo(y0 - deckY, pillarOutline(r0 + 0.5 - R.pillarR, r1 - 1.6 - R.pillarR), -0.02)), conc, plan.pillars, R.pillarR, deckY)); }

  // ---- the terrace outside the ring: a raised bed opposite every gap between pillars, a timber bench along its inner side, looking out past the rim ----
  { const { b0, b1, h, half } = E, y = deckY, t = 0.16, n = 14, bed = revolve([[b0, y], [b1, y], [b1, y + h - 0.04], [b1 - 0.04, y + h], [b1 - t, y + h], [b1 - t, y + h - 0.14], [b0 + t, y + h - 0.14], [b0 + t, y + h], [b0 + 0.04, y + h], [b0, y + h - 0.04]], n, -half, half);
    add(around(strip(bed), conc, plan.beds), conc);
    add(around(strip(new THREE.RingGeometry(b0 + t, b1 - t, n, 1, -half + t / b0, 2 * half - 2 * t / b0).rotateX(-Math.PI / 2).translate(0, y + h - 0.12, 0)), soil, plan.beds));
    const bh = half * 0.82, seat = revolve([[b0 - 0.56, y + 0.38], [b0 - 0.03, y + 0.38], [b0 - 0.03, y + 0.45], [b0 - 0.56, y + 0.45]], n, -bh, bh);
    add(around(strip(seat), timber, plan.beds));
    const legs = [-0.86, -0.3, 0.3, 0.86].map((k) => strip(new THREE.BoxGeometry(0.44, 0.38, 0.07).translate(b0 - 0.3, y + 0.19, 0).rotateY(-bh * k))); add(around(mergeGeometries(legs), steel, plan.beds)); }

  // ---- the panels: a fan of blades over the opening, each on its own beam, carried by raking posts off the planter wall and tied by a hoop at each end ----
  { const cell = TAU / V.n, len = V.r1 - V.r0, half = (x) => (V.r0 + x) * cell * V.cover / 2, yy = (x) => x / len * V.tilt, th = 0.05, pos = [], tri = (...p) => p.forEach((q) => pos.push(...q));
    const c = (x, s, up) => [x, yy(x) + up, s * half(x)], quad = (a, b, d, e) => tri(a, b, d, a, d, e);
    quad(c(0, -1, th), c(0, 1, th), c(len, 1, th), c(len, -1, th)); quad(c(0, -1, 0), c(len, -1, 0), c(len, 1, 0), c(0, 1, 0));
    quad(c(0, 1, 0), c(len, 1, 0), c(len, 1, th), c(0, 1, th)); quad(c(0, -1, 0), c(0, -1, th), c(len, -1, th), c(len, -1, 0)); quad(c(len, -1, 0), c(len, -1, th), c(len, 1, th), c(len, 1, 0)); quad(c(0, -1, 0), c(0, 1, 0), c(0, 1, th), c(0, -1, th));
    const blade = new THREE.BufferGeometry(); blade.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); blade.computeVertexNormals();
    // glass over dark cells: a module every 1.05 m along the blade, thin silver between the cells; it mirrors the sky more the flatter it is seen. Dust lies
    // along each module's lower edge, where the rain leaves it
    const pv = basic(); pv.colorNode = Fn(() => { const P = positionWorld, N = facing(P), l = positionLocal, x = l.x, w = x.add(V.r0).mul(cell * V.cover / 2), z = l.z.div(w), f = fwidth(x).add(fwidth(l.z));
      const near = (u, p) => { const k = fract(u.div(p)); return min(k, float(1).sub(k)).mul(p); }, cells = max(pulse(near(x, 0.175), 0.004, f), pulse(near(l.z, 0.175), 0.004, f)), frame = max(pulse(near(x, 1.05), 0.022, f), pulse(float(1).sub(abs(z)).mul(w), 0.045, f));
      const topSide = step(0, N.y), tint = hash(floor(x.div(1.05)).add(20)).mul(0.25).add(0.9), dust = fallTo(0.0, 0.3, fract(x.div(1.05))).mul(0.5).add(0.14).mul(mx_noise_float(vec3(P.xz.mul(2.2), 3)).mul(0.5).add(0.6)).mul(topSide);
      const alb = mix(mix(mix(vec3(0.012, 0.02, 0.045).mul(tint), vec3(0.16, 0.17, 0.18), cells.mul(0.5)), vec3(0.4, 0.41, 0.42), frame), vec3(...SAND), dust.mul(0.3));
      const view = normalize(P.sub(cameraPosition)), ref = view.sub(N.mul(dot(view, N).mul(2))), F = pow(float(1).sub(abs(dot(view, N))), float(5)).mul(0.9).add(0.045);
      const skyR = mix(vec3(0.62, 0.66, 0.72), vec3(0.2, 0.34, 0.6), smoothstep(0, 0.6, ref.y)).mul(uAmb.mul(SKY * 1.5)), sunR = sunCol.mul(pow(max(dot(ref, toSun), 0), float(900)).mul(60));
      const through = sunCol.mul(vec3(0.5, 0.62, 0.8)).mul(max(toSun.y, 0)).mul(float(1).sub(topSide)).mul(cells.mul(0.5).add(0.06));   // from below: the light between the cells
      return light(alb, P, N).add(skyR.add(sunR).mul(F).mul(topSide)).add(through); })();
    add(around(blade, pv, V.angles, V.r0, V.y));
    const rake = Math.atan2(V.tilt, len), L0 = Math.hypot(len, V.tilt), beam = new THREE.BoxGeometry(L0, 0.2, 0.09).translate(L0 / 2, -0.12, 0).rotateZ(rake);
    const cross = Array.from({ length: Math.floor(len / 2.1) }, (_, i) => { const x = (i + 0.5) * len / Math.floor(len / 2.1); return new THREE.BoxGeometry(0.06, 0.07, 2 * half(x) - 0.1).translate(x, yy(x) - 0.035, 0); });
    add(around(mergeGeometries([beam, ...cross].map(strip)), steel, V.angles, V.r0, V.y));
    const hoop = (r, y, k) => revolve([[r - k, y - k], [r + k, y - k], [r + k, y + k], [r - k, y + k]], 192), post = openR + WALL / 2, foot = deckY + WALL_H - 0.2, onX = post - V.r0;
    add(mergeGeometries([hoop(V.r0 + 0.12, V.y - 0.14, 0.1), hoop(post - 1.3, V.y + yy(onX - 1.3) - 0.3, 0.08)].map(strip)), steel);
    // the posts: one to every other blade, none in the landing; there the hoops carry on
    const legs = V.angles.filter((a, i) => i % 2 === 0 && !(landing && inArc(a, landing, 0.06))), top = V.y + yy(onX - 1.3) - 0.3 - foot, L = Math.hypot(1.3, top);
    add(around(strip(new THREE.CylinderGeometry(0.06, 0.085, L, 10).translate(0, L / 2, 0).rotateZ(Math.atan2(1.3, top))), steel, legs, post, foot)); }

  const troughs = [{ name: 'opening', r0: openR + 0.2, r1: wallR - 0.2, y: deckY + WALL_H - 0.16, arcs: landing ? [wallArc] : null }, { name: 'ring out', r0: R.r1 - 2.0, r1: R.r1 - 0.38, y: R.y0 + R.h - 0.43, arcs: null },
    { name: 'ring in', r0: R.r0 + 0.25, r1: R.r0 + 1.35, y: R.y0 + 1.27, arcs: null }, { name: 'terrace', r0: E.b0 + 0.16, r1: E.b1 - 0.16, y: deckY + E.h - 0.12, arcs: plan.beds.map((a) => [a - E.half + 0.01, a + E.half - 0.01]) }];
  const footprints = [{ kind: 'ring', r0: R.r0, r1: R.r1, y0: R.y0, y1: R.y0 + R.h }, ...plan.pillars.map((a) => ({ kind: 'box', x: R.pillarR * Math.cos(a), z: R.pillarR * Math.sin(a), hr: 0.8, ht: 0.25, a, y0: deckY, y1: R.y0 })),
    ...V.angles.map((a) => ({ kind: 'panel', a, r0: V.r0, r1: V.r1, half: TAU / V.n * V.cover / 2, y0: V.y, y1: V.y + V.tilt }))];
  const dispose = () => { const seen = new Set(); group.traverse((o) => { if (!o.isMesh) return; for (const x of [o.geometry, o.material]) if (!seen.has(x)) { seen.add(x); x.dispose(); } if (o.isInstancedMesh) o.dispose(); }); };
  return { group, footprints, dispose, troughs, look, info: { pillars: plan.pillars.length, bays: rows.map((w) => w.open.length), panels: V.n, posts: plan.posts.length, beds: plan.beds.length } };
}
