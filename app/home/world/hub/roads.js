// app/home/world/hub/roads.js: THE DRIVE: the path through the gate, the loop, the way in, the spiral and its landing, with their kerbs, walls and rails.
//
//   build(ctx, S, mats) -> { group, footprints, dispose, info }      the contract is sizes.js's; info() counts what was made
//
// The shape is roads_shape.js's (no three.js, held by app/test/hub-roads.test.js). This file gives it its surfaces. The lanes lie AT the floor's height (0), so
// a car rolls from a bay on to the loop with no edge; where the floor is drawn under them the depth offset below lets the lane win.
// THE LIGHT is the one that is right anywhere (mats.sun.lightOf and its air): one surface runs from the desert through the room to the roof.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { noise as mx_noise_float } from './noise.js';   // three's, quicker to compile
import { roadShape } from './roads_shape.js';
import { openRoads } from './roads_surface.js';
const { Fn, float, vec2, vec3, uv, attribute, positionWorld, abs, fract, floor, length, smoothstep, mix, hash, max, min, fwidth, step } = TSL;

const LAMP = [1.0, 0.78, 0.5];                   // the lit line on the spiral's walls
const line = (x, w, f) => { const h = max(f, 1e-5).mul(0.5); return min(x.add(h), w).sub(max(x.sub(h), -w)).max(0).div(h.mul(2)).min(1); };   // a line half w wide at x, filtered over its pixel

export function build(ctx, S, mats) {
  const group = new THREE.Group(), { uDay, haze, concrete, basic } = mats, { lightOf, air, facing } = mats.sun, shape = roadShape(S), made = [];
  group.name = 'hub-roads';
  const add = (name, m, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(m.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(m.nor, 3));
    if (m.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(m.uv, 2)); if (m.lane) g.setAttribute('lane', new THREE.Float32BufferAttribute(m.lane, 4)); g.setIndex(m.idx);
    const o = new THREE.Mesh(g, mat); o.name = 'hub-roads-' + name; group.add(o); made.push(g, mat); return o; };

  // ---- the light ----
  const lit = (alb) => Fn(() => { const P = positionWorld, N = facing(P), a = alb(P, N); return haze(lightOf(a, P, N), P).add(air(P)); })();
  const mat = (alb, glow = null) => { const m = basic(); m.colorNode = glow ? lit(alb).add(Fn(() => glow(positionWorld))()) : lit(alb); return m; };

  // ---- the lanes: fine dark concrete, floated smooth; a joint every 6 m, two worn wheel lines, a pale edge line. It stops at a
  // joint outside the gate; from there it is the canyon's own road (below) ----
  // the metres to the lane's edge: the mesh carries them, straight between its points; round the mouths' corners they are taken from the corner's own circle
  const edgeAt = (d, P) => shape.corners.reduce((e, c) => { const v = P.xz.sub(vec2(c.x, c.z)), k = c.rim[0] * c.lane[1] - c.rim[1] * c.lane[0], a = v.x.mul(c.lane[1]).sub(v.y.mul(c.lane[0])).div(k), b = v.y.mul(c.rim[0]).sub(v.x.mul(c.rim[1])).div(k);
    const near = step(0, a).mul(step(0, b)).mul(step(length(v), c.R + 1.2)).mul(step(P.y, 1)); return mix(e, length(v).sub(c.R), near); }, d);
  const road = mat((P) => {
    // on the roof the lane is one circle, so there its lines are taken from the circle and not from the mesh, whose rows fan out to the opening's edge
    const L = S.spiral.landing, up = P.y, on = step(S.deckY - 0.002, up), [cx, cz] = [L.path[0].x, L.path[0].z], round = length(P.xz.sub(vec2(cx, cz))).sub(L.r);
    const q = attribute('lane', 'vec4'), edge = mix(edgeAt(q.x, P), float(S.spiral.width / 2).sub(abs(round)), on), off = mix(q.y, round, on), run = q.z, one = smoothstep(0.55, 1.0, q.w), f = max(fwidth(edge), 0.002);
    const tone = mx_noise_float(vec3(P.xz.mul(0.16), up.mul(0.4).add(1.7))).mul(0.16).add(0.9), grit = mx_noise_float(vec3(P.xz.mul(11), up)).mul(0.07), drag = mx_noise_float(vec3(off.mul(9), run.mul(0.35), 4.4)).mul(0.05);
    const pour = hash(floor(run.div(6)).add(11)).mul(0.1).sub(0.05).mul(one), joint = line(abs(fract(run.div(6)).sub(0.5)).sub(0.5).mul(6), 0.008, fwidth(run)).mul(one).mul(0.5);
    const wheel = smoothstep(0.42, 0.1, abs(abs(off).sub(0.82))).mul(one).mul(mx_noise_float(vec3(off.mul(3), run.mul(0.22), 2.0)).mul(0.3).add(0.7));
    const stain = smoothstep(0.58, 0.86, mx_noise_float(vec3(P.xz.mul(0.6), up.add(3.9))).mul(0.5).add(0.5)).mul(0.25), damp = smoothstep(0.5, 0.0, edge).mul(0.16);
    let c = vec3(0.175, 0.176, 0.18).mul(tone.add(grit).add(drag).add(pour)).mul(float(1).sub(wheel.mul(0.3))).mul(float(1).sub(stain)).mul(float(1).sub(damp)).mul(float(1).sub(joint));
    const worn = smoothstep(0.2, 0.55, mx_noise_float(vec3(P.xz.mul(1.5), up.add(5.5))).add(0.66)).mul(0.5).add(0.5);
    // on the roof the outer line stops where the lane there begins, for from it on the two run together; and the dark concrete thins out into the roof's own pale one
    const joined = step(0, off).mul(step(L.lane0, length(P.xz))).mul(on), gone = smoothstep(shape.joins - 16, shape.joins - 0.5, run.add(mx_noise_float(vec3(P.xz.mul(0.7), 3.1)).mul(2.5))).mul(on);
    c = mix(c, vec3(0.6, 0.585, 0.54), line(edge.sub(0.32), 0.055, f).mul(worn).mul(0.8).mul(float(1).sub(joined)));
    c = mix(c, vec3(0.37, 0.352, 0.325).mul(tone.add(grit).add(0.05)), gone);
    return c;
  }, (P) => { const e = attribute('lane', 'vec4').x;                               // after dark the walls' lit line falls on the lane beside it
    return vec3(...LAMP).mul(float(1).sub(uDay)).mul(e.mul(-1.5).exp().mul(0.05).add(e.mul(-0.5).exp().mul(0.012))).mul(smoothstep(0.12, 0.6, P.y)).mul(smoothstep(S.openR + 3.5, S.openR + 1.6, length(P.xz))); });   // on the roof only as far as the walls go
  road.polygonOffset = true; road.polygonOffsetFactor = -1; road.polygonOffsetUnits = -4;
  // ---- outside: old tar that breaks up the further out it is, on the packed earth it was laid over, and the land's own sand over both (roads_surface.js) ----
  const look = openRoads(), out = basic(), JOINT = S.gate.r1 + 3; made.push(look); out.transparent = true; out.depthWrite = false; out.polygonOffset = true; out.polygonOffsetFactor = -1; out.polygonOffsetUnits = -4;
  out.colorNode = Fn(() => { const P = positionWorld, N = facing(P), q = attribute('lane', 'vec4'), r = length(P.xz), at = { P, N, v: q.y, s: q.z, half: S.gate.pathHalf };
    const T = look.look({ ...at, paved: true, end: smoothstep(JOINT + 24, S.flatR - 24, r).mul(0.98).add(0.02) }), D = look.look({ ...at, paved: false }), seam = smoothstep(0.06, 0.02, abs(r.sub(JOINT + 0.6))).mul(0.7), t = T.alpha, d = D.alpha.mul(float(1).sub(t)), all = t.add(d);
    const alb = T.alb.mul(t).add(D.alb.mul(d)).div(all.max(1e-3)).mul(float(1).sub(seam)), n = TSL.normalize(mix(D.N, T.N, t)); return TSL.vec4(haze(lightOf(alb, P, n), P).add(air(P)), all); })();
  // the one surface in two draws: every triangle past the joint is the outside's
  const far = [], home = [], D = shape.drive, rOf = (i) => Math.hypot(D.pos[3 * i], D.pos[3 * i + 2]); for (let i = 0; i < D.idx.length; i += 3) { const t = D.idx.slice(i, i + 3); (t.every((k) => rOf(k) > JOINT) ? far : home).push(...t); }
  add('drive', { ...D, idx: home }, road); add('path', { ...D, idx: far }, out); add('over', shape.over, road);

  // ---- the kerbs, walls, soffit and fins: the building's board-formed concrete, a little dust on what faces up, damp at the foot ----
  const cast = mat((P, N) => { const c = concrete(uv().x, uv().y).mul(vec3(0.76, 0.725, 0.665)), foot = smoothstep(0.5, 0.0, P.y).mul(0.22);
    return mix(c.mul(float(1).sub(foot)), vec3(0.42, 0.37, 0.31), max(N.y, 0).mul(0.3)); });
  add('concrete', shape.concrete, cast);
  add('rail', shape.rail, mat(() => vec3(0.16, 0.165, 0.17)));
  const glow = basic(); glow.colorNode = vec3(...LAMP).mul(mix(float(3.0), float(1.1), uDay)); add('light', shape.light, glow);

  // ---- seen from above, for the sun's maps: the spiral in short steps, its fins ----
  const n = 32, P = S.spiral, footprints = [];
  for (let i = 0; i < n; i++) { const a0 = P.a0 + (P.a1 - P.a0) * i / n, a1 = P.a0 + (P.a1 - P.a0) * (i + 1) / n, y0 = P.y((a0 - P.a0) * P.rc), y1 = P.y((a1 - P.a0) * P.rc); footprints.push({ kind: 'ring', r0: P.r0 - P.wallT, r1: P.wallR, a0, a1, y0: Math.max(0, y0 - 0.32), y1 }); }
  { const L = P.landing, m = 14, [a0, a1] = [L.a, L.angleAt(-P.width / 2, S.openR)], q = L.r - P.width / 2, e = L.r - P.rc;   // the way off it, inside the opening
    for (let i = 0; i < m; i++) { const f = a0 + (a1 - a0) * i / m, t = a0 + (a1 - a0) * (i + 1) / m, d = (f + t) / 2 - L.a, r0 = Math.sqrt(q * q - (e * Math.sin(d)) ** 2) - e * Math.cos(d); if (r0 < S.openR - 0.05) footprints.push({ kind: 'ring', r0, r1: S.openR, a0: f, a1: t, y0: S.deckY - 0.32, y1: S.deckY }); } }
  for (const f of shape.fins) footprints.push({ kind: 'box', x: f.r * Math.cos(f.a), z: f.r * Math.sin(f.a), hr: f.hr, ht: f.ht, a: f.a, y0: 0, y1: f.y1 });

  return { group, footprints, dispose() { for (const x of made) x.dispose(); },
    info: () => ({ triangles: group.children.reduce((s, o) => s + o.geometry.index.count / 3, 0), meshes: group.children.length, fins: shape.fins.length }) };
}
