// app/home/world/hub/roads.js: THE DRIVE: the path through the gate, the loop, the way in, the spiral and its landing, with their kerbs, walls and rails.
//
//   build(ctx, S, mats) -> { group, footprints, dispose, info }      the contract is sizes.js's; info() counts what was made
//
// The shape is roads_shape.js's (no three.js, held by app/test/hub-roads.test.js). This file gives it its surfaces. The lanes lie AT the floor's height (0), so
// a car rolls from a bay on to the loop with no edge; where the floor is drawn under them the depth offset below lets the lane win.
// THE LIGHT: under the ceiling, the room's (mats.sun.lightOf and its air); in the open (the path outside, the top of the spiral) the sky's and the sun's own.
// One surface passes from one to the other, so the two are mixed by place (openness, below), never switched.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { roadShape, FALL } from './roads_shape.js';
const { Fn, float, vec2, vec3, uv, attribute, positionWorld, abs, fract, floor, length, smoothstep, mix, hash, mx_noise_float, max, min, dot, fwidth, step } = TSL;

const SUN_I = 4.0, SKY = 2.4;                    // the sun on a face square to it (sun.js SUN_I); the open sky beside the room's own light
const EARTH = [0.47, 0.30, 0.20];                // the track in the desert, which the path turns into
const LAMP = [1.0, 0.78, 0.5];                   // the lit line on the spiral's walls
const line = (x, w, f) => { const h = max(f, 1e-5).mul(0.5); return min(x.add(h), w).sub(max(x.sub(h), -w)).max(0).div(h.mul(2)).min(1); };   // a line half w wide at x, filtered over its pixel

export function build(ctx, S, mats) {
  const group = new THREE.Group(), { toSun, sunCol, uAmb, uDay, haze, concrete, basic } = mats, { lightOf, air, facing } = mats.sun, shape = roadShape(S), made = [];
  group.name = 'hub-roads';
  const add = (name, m, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(m.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(m.nor, 3));
    if (m.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(m.uv, 2)); if (m.lane) g.setAttribute('lane', new THREE.Float32BufferAttribute(m.lane, 4)); g.setIndex(m.idx);
    const o = new THREE.Mesh(g, mat); o.name = 'hub-roads-' + name; group.add(o); made.push(g, mat); return o; };

  // ---- the light ----
  const outside = (P) => smoothstep(S.edge - 4, S.lower.r1 + 2, length(P.xz)), above = (P) => smoothstep(S.ceil - 3.2, S.deckY, P.y);   // past the pillars; up through the opening
  const lit = (alb) => Fn(() => { const P = positionWorld, N = facing(P), a = alb(P, N), o = max(outside(P), above(P));
    const sky = vec3(0.9, 0.96, 1.06).mul(uAmb).mul(SKY).mul(N.y.mul(0.3).add(0.7)), warm = sunCol.mul(vec3(0.95, 0.72, 0.52)).mul(max(toSun.y, 0)).mul(N.y.mul(-0.5).add(0.5)).mul(0.6);
    const open = a.mul(sky.add(warm).add(sunCol.mul(SUN_I).mul(dot(N, toSun).max(0))));
    const room = lightOf(a, P, N).add(0);
    return haze(mix(room, open, o), P).add(air(P).mul(float(1).sub(outside(P)))); })();
  const mat = (alb, glow = null) => { const m = basic(); m.colorNode = glow ? lit(alb).add(Fn(() => glow(positionWorld))()) : lit(alb); return m; };

  // ---- the lanes: fine dark concrete, floated smooth; a joint every 6 m, two worn wheel lines, a pale edge line. Outside it gathers sand until, where it
  // reaches the desert's track, it is the track ----
  // the metres to the lane's edge: the mesh carries them, straight between its points; round the mouths' corners they are taken from the corner's own circle
  const edgeAt = (d, P) => shape.corners.reduce((e, c) => { const v = P.xz.sub(vec2(c.x, c.z)), k = c.rim[0] * c.lane[1] - c.rim[1] * c.lane[0], a = v.x.mul(c.lane[1]).sub(v.y.mul(c.lane[0])).div(k), b = v.y.mul(c.rim[0]).sub(v.x.mul(c.rim[1])).div(k);
    const near = step(0, a).mul(step(0, b)).mul(step(length(v), c.R + 1.2)).mul(step(P.y, 1)); return mix(e, length(v).sub(c.R), near); }, d);
  const road = mat((P) => {
    const q = attribute('lane', 'vec4'), edge = edgeAt(q.x, P), off = q.y, run = q.z, one = smoothstep(0.55, 1.0, q.w), f = max(fwidth(edge), 0.002), r = length(P.xz), up = P.y;
    const tone = mx_noise_float(vec3(P.xz.mul(0.16), up.mul(0.4).add(1.7))).mul(0.16).add(0.9), grit = mx_noise_float(vec3(P.xz.mul(11), up)).mul(0.07), drag = mx_noise_float(vec3(off.mul(9), run.mul(0.35), 4.4)).mul(0.05);
    const pour = hash(floor(run.div(6)).add(11)).mul(0.1).sub(0.05).mul(one), joint = line(abs(fract(run.div(6)).sub(0.5)).sub(0.5).mul(6), 0.008, fwidth(run)).mul(one).mul(0.5);
    const wheel = smoothstep(0.42, 0.1, abs(abs(off).sub(0.82))).mul(one).mul(mx_noise_float(vec3(off.mul(3), run.mul(0.22), 2.0)).mul(0.3).add(0.7));
    const stain = smoothstep(0.58, 0.86, mx_noise_float(vec3(P.xz.mul(0.6), up.add(3.9))).mul(0.5).add(0.5)).mul(0.25), damp = smoothstep(0.5, 0.0, edge).mul(0.16);
    let c = vec3(0.175, 0.176, 0.18).mul(tone.add(grit).add(drag).add(pour)).mul(float(1).sub(wheel.mul(0.3))).mul(float(1).sub(stain)).mul(float(1).sub(damp)).mul(float(1).sub(joint));
    const worn = smoothstep(0.2, 0.55, mx_noise_float(vec3(P.xz.mul(1.5), up.add(5.5))).add(0.66)).mul(0.5).add(0.5), inHub = smoothstep(S.gate.r1 + 9, S.gate.r1 + 2, r);
    c = mix(c, vec3(0.6, 0.585, 0.54), line(edge.sub(0.32), 0.055, f).mul(worn).mul(0.8).mul(inHub));
    // the desert: sand drifted in from the edges, further in the further out, and the earth track at its end
    const far = smoothstep(S.gate.r1 - 4, S.flatR - 14, r), n = mx_noise_float(vec3(P.xz.mul(0.35), 31)).mul(0.5).add(mx_noise_float(vec3(P.xz.mul(1.9), 9)).mul(0.22));
    const sand = smoothstep(0.35, -0.35, edge.sub(far.mul(2.6)).add(n.mul(1.5))).mul(smoothstep(0, 0.12, far)), earth = vec3(...EARTH).mul(mx_noise_float(vec3(P.xz.mul(0.9), 3)).mul(0.14).add(0.95));
    const rut = smoothstep(0.75, 0.25, abs(abs(off).sub(1.35))), dusty = earth.mul(rut.mul(0.2).add(1));
    c = mix(c, dusty, max(sand.mul(0.9), smoothstep(S.gate.r1 + FALL.over, S.flatR - 4, r)));
    return c;
  }, (P) => { const e = attribute('lane', 'vec4').x;                               // after dark the walls' lit line falls on the lane beside it
    return vec3(...LAMP).mul(float(1).sub(uDay)).mul(e.mul(-1.5).exp().mul(0.05).add(e.mul(-0.5).exp().mul(0.012))).mul(smoothstep(0.12, 0.6, P.y)); });
  road.polygonOffset = true; road.polygonOffsetFactor = -1; road.polygonOffsetUnits = -4;
  add('drive', shape.drive, road);

  // ---- the kerbs, walls, soffit and fins: the building's board-formed concrete, a little dust on what faces up, damp at the foot ----
  const cast = mat((P, N) => { const c = concrete(uv().x, uv().y), foot = smoothstep(0.5, 0.0, P.y).mul(0.22);
    return mix(c.mul(float(1).sub(foot)), vec3(0.42, 0.37, 0.31), max(N.y, 0).mul(0.3)); });
  add('concrete', shape.concrete, cast);
  add('rail', shape.rail, mat(() => vec3(0.16, 0.165, 0.17)));
  const glow = basic(); glow.colorNode = vec3(...LAMP).mul(mix(float(3.0), float(1.1), uDay)); add('light', shape.light, glow);

  // ---- seen from above, for the sun's maps: the spiral in short steps, its fins ----
  const n = 32, P = S.spiral, footprints = [];
  for (let i = 0; i < n; i++) { const a0 = P.a0 + (P.a1 - P.a0) * i / n, a1 = P.a0 + (P.a1 - P.a0) * (i + 1) / n, y0 = P.y((a0 - P.a0) * P.rc), y1 = P.y((a1 - P.a0) * P.rc); footprints.push({ kind: 'ring', r0: P.r0 - P.wallT, r1: P.wallR, a0, a1, y0: Math.max(0, y0 - 0.32), y1 }); }
  for (const f of shape.fins) footprints.push({ kind: 'box', x: f.r * Math.cos(f.a), z: f.r * Math.sin(f.a), hr: f.hr, ht: f.ht, a: f.a, y0: 0, y1: f.y1 });

  return { group, footprints, dispose() { for (const x of made) x.dispose(); },
    info: () => ({ triangles: group.children.reduce((s, o) => s + o.geometry.index.count / 3, 0), meshes: group.children.length, fins: shape.fins.length }) };
}
