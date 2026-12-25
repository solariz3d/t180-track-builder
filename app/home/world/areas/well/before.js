// app/home/world/areas/well/before.js: THE ONE BEFORE, DRAWN in the small desert. All of it in the LARGE desert's own metres round the hub (x west, z north, y over the sea); index.js sets it down small.
//   before(ctx, s) -> { group, tick(dt, { camera }), dispose }      s: index.js, from ctx.small
// The line in the sand is where everybody went, the older the fainter. The warm light goes the last one's way at the last one's pace (passage.js). The pale one is whoever is here now.
// Nobody yet, and there is no line and no warm light. What it reads is came.js `here`; what is kept there it only shows.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { here } from './came.js';
import { light } from './passage.js';
const { Fn, attribute, uniform, float, vec3, vec4, positionLocal, positionWorld, cross, length, max, mix, normalize, smoothstep, uv, varying } = TSL;

// ---- the lines, pure: for every way a band of quads over the land. spots (x, y, z), sides (across x and z, -1 or 1, how fresh: 1 the last one's, the older the less),
// when (s into their way, for the last one's alone; else far in the past) ----
const STEP = 40, MOST = 60000, FAINT = 0.1;   // m between two places, or the line would run through the rocks; how many there may be in all; the oldest is never fainter
export function lines(ways, at) { const long = ways.map(({ p }) => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2]); return l; }), step = Math.max(STEP, long.reduce((a, b) => a + b, 0) / MOST), mid = [], side = [], when = [], index = [];
  ways.forEach(({ p }, w) => { const fresh = Math.max(FAINT, 0.8 ** (ways.length - 1 - w)), on = [[p[0][1], p[0][2], p[0][0]]], last = w === ways.length - 1; for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], d = Math.hypot(b[1] - a[1], b[2] - a[2]); if (d < 0.5) continue; const n = Math.ceil(d / step); for (let k = 1; k <= n; k++) on.push([a[1] + (b[1] - a[1]) * k / n, a[2] + (b[2] - a[2]) * k / n, a[0] + (b[0] - a[0]) * k / n]); } if (on.length < 2) return;
    on.forEach(([x, z, t], i) => { const a = on[Math.max(0, i - 1)], b = on[Math.min(on.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, y = at(x, z), v = mid.length / 3; for (const k of [-1, 1]) { mid.push(x, y, z); side.push(nx * k, nz * k, k, fresh); when.push(last ? t : -1e6); } if (i) index.push(v - 2, v - 1, v, v, v - 1, v + 1); }); });
  return { mid: new Float32Array(mid), side: new Float32Array(side), when: new Float32Array(when), index: new Uint32Array(index) }; }

const TAIL = 22;   // s: the light leaves its way glowing behind it so long, so one sees which way it goes and, by the tail's length, how fast somebody was
const WIDE = 5, WARM = [1, 0.50, 0.16], PALE = [0.62, 0.82, 1];   // m: half a line's width where one stands beside it; from further off none is under a dot
export function before(ctx, s) {
  const group = new THREE.Group(), { lit, U } = ctx.light, own = [], gone = uniform(0); group.name = 'who-came';
  const sand = new THREE.MeshBasicNodeMaterial(); own.push(sand); sand.name = 'who-came-line'; sand.setupEnvironment = () => null; sand.side = THREE.DoubleSide; sand.transparent = true; sand.depthWrite = false;
  { const a = attribute('aSide', 'vec4'), away = length(positionLocal.sub(s.eye)), half = max(float(WIDE), away.mul(0.0008)); sand.positionNode = positionLocal.add(vec3(a.x.mul(half), away.mul(0.003).add(0.6), a.y.mul(half))); const across = varying(a.z), fresh = varying(a.w), since = gone.sub(varying(attribute('aWhen', 'float'))), tail = TSL.select(since.greaterThan(-0.5), TSL.exp(since.max(0).mul(-1 / TAIL)), float(0));
    sand.colorNode = Fn(() => { const P = positionWorld, B = s.large(P).toVar(), groove = smoothstep(1.0, 0.35, across.abs()), alb = mix(vec3(0.80, 0.53, 0.33), vec3(0.20, 0.10, 0.06), smoothstep(0.55, 0.1, across.abs())); return vec4(lit(alb, vec3(0, 1, 0), P, s.shadeOf(P, B)).add(vec3(1, 0.72, 0.44).mul(U.night).mul(fresh).mul(0.16)).add(vec3(...WARM).mul(tail).mul(mix(float(0.7), float(1.3), U.night))), groove.mul(max(fresh.mul(0.75).add(0.05), tail))); })(); }
  let line = null, seen = -1; const draw = () => { const came = here.came; seen = came ? came.version : -1; if (line) { group.remove(line); line.geometry.dispose(); line = null; } const ways = came ? came.list() : []; if (!ways.length) return; const { mid, side, when, index } = lines(ways, (x, z) => ctx.land.at(x, z)); if (!index.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(mid, 3)); g.setAttribute('aSide', new THREE.BufferAttribute(side, 4)); g.setAttribute('aWhen', new THREE.BufferAttribute(when, 1)); g.setIndex(new THREE.BufferAttribute(index, 1)); line = new THREE.Mesh(g, sand); line.name = 'who-came-line'; line.frustumCulled = false; line.renderOrder = 0.96; group.add(line); };

  // ---- a light: a small ball of it, and what it throws into the air round it. Turned to the eye; never smaller than about two dots ----
  const quad = new THREE.PlaneGeometry(2, 2); own.push(quad);
  const lamp = (colour, name) => { const at = uniform(new THREE.Vector3()), power = uniform(1), set = new THREE.Group(); set.name = name; set.visible = false;
    for (const [size, dot, add] of [[7, 0.0013, false], [70, 0.016, true]]) { const m = new THREE.MeshBasicNodeMaterial(); own.push(m); m.name = `${name}-${add ? 'air' : 'ball'}`; m.setupEnvironment = () => null; m.transparent = true; m.depthWrite = false; m.side = THREE.DoubleSide; if (add) m.blending = THREE.AdditiveBlending;
      const to = s.eye.sub(at), away = length(to), n = to.div(away.max(1)), x = normalize(cross(vec3(0, 1, 0), n).add(vec3(1e-5, 0, 0))), y = cross(n, x), R = max(float(size), away.mul(dot)); const middle = at.add(vec3(0, 1, 0).mul(max(float(9), away.mul(0.0013)))), clip = (p) => TSL.cameraProjectionMatrix.mul(TSL.modelViewMatrix).mul(vec4(p, 1));
      // it is as deep as a place some way before its own middle, all of it: else the ground it stands on would cut it in half. A cliff well before it still hides it
      { const c = clip(middle.add(x.mul(positionLocal.x).add(y.mul(positionLocal.y)).mul(R))).toVar(), d = clip(middle.add(n.mul(R.mul(3).min(away.mul(0.5))))).toVar(); m.vertexNode = vec4(c.xy, d.z.div(d.w).mul(c.w), c.w); }
      m.colorNode = Fn(() => { const r = length(uv().sub(0.5)).mul(2), c = vec3(...colour); return add ? vec4(c.mul(smoothstep(1, 0, r).pow(2.6)).mul(mix(float(0.35), float(0.9), U.night)).mul(power), 1) : vec4(mix(c, vec3(1), smoothstep(0.9, 0.1, r).mul(0.75)).mul(1.6), smoothstep(1, 0.75, r)); })();
      const o = new THREE.Mesh(quad, m); o.frustumCulled = false; o.renderOrder = add ? 3 : 2; set.add(o); } group.add(set); return { set, at, power }; };
  const last = lamp(WARM, 'the-one-before'), now = lamp(PALE, 'who-is-here'), eye = new THREE.Vector3();
  const put = (l, x, z) => { l.at.value.set(x, ctx.land.at(x, z), z); l.set.visible = true; };
  return { group,
    tick(dt, { camera }) { const came = here.came; if ((came ? came.version : -1) !== seen) draw(); const w = came && came.latest(); if (w) { const l = light(w, (Date.now() - w.at) / 1000); put(last, l.x, l.z); gone.value = l.t; } else last.set.visible = false;
      eye.setFromMatrixPosition(camera.matrixWorld); if (here.someone) put(now, eye.x, eye.z); else now.set.visible = false; },
    dispose() { if (line) line.geometry.dispose(); own.forEach((o) => o.dispose()); } }; }
