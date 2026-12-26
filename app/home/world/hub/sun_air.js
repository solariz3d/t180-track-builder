// app/home/world/hub/sun_air.js: THE SUN'S LIGHT IN THE ROOM'S AIR, before anyone looks: small cells, each holding how much of the sun (or the moon) reaches it, 0..1. They are filled from the
// building's shadow (sun_shadow.js) when that is taken, and read when the eye moves: sun_beams.js walks through them along every line of sight.
//
//   makeSunAir({ shadow, openR, bandR, edge, height })   metres: the opening in the slab, the outer face of the closed band of concrete round it, the room's side, and the slab's level
//     .draw(renderer, dir, levels)    fills them for a light from dir (a unit Vector3 toward it), from the shadow as it was last taken. levels: which of the LEVELS, one after another; all if not said
//     .version()                      how often they have been filled
//     .over(P), .reach(d)             TSL vec2: where (x, z) the light on its way to P comes through the slab's level, and how far that moves for a step d
//     .under(c, y), .beside(c, y)     TSL: where to read (tap) a place y m up whose light comes through that level at c: by the opening, or from past the band
//     .underCells(d, e, l), .besideCells(d, e, l)   TSL: how many cells of level l a way crosses whose light moves by e there while the place itself moves by d: what a walk needs to know to miss none
//     .tap(q, l)                      TSL: 0..1, between the cells of level l (a float, whole)
//     .underSize, .besideSize         m: a cell of level 0, across the light
//
// WHY NOT THE SHADOW ITSELF: a leaf's shadow there is a few hairs wide, and a walk whose steps are longer than that catches it at one pixel and misses it at the next: noise, or with a pattern in
// it a weave. A cell holds the mean over itself, so a walk that takes a step a cell has seen all there is, and neighbouring pixels agree.
// HOW THEY LIE. Light comes into the room by two ways only, so there are two blocks, one over the other in one picture: under the opening, and beside, from past the band. Both lie along the light: a
// cell is a place on the slab's level and a height, so a shaft of light is one cell wide from top to bottom, and the finest shaft between two leaves keeps its edge. Each level after the first
// holds the mean of four cells of the one before: for whoever looks from so far that a line of sight is wider than a cell.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
const { Fn, If, Loop, float, vec2, vec3, vec4, uniform, texture3D, screenCoordinate, select, max, dot, sqrt, abs, fract } = TSL;

const CELLS = [1280, 1024, 40], HALF = CELLS[1] / 2;   // across the light; toward it, half for each block; and up
export const LEVELS = 3;
const TAPS = 4, PAST = 1.5;                            // readings of the shadow in a cell; m taken in past the opening's rim and before the band's

/** how the cells lie for a light from dir: toward, the way to the light along the ground; lean, how far the light moves along the ground for a metre up (x, z); far, m of the slab's level past the band
 *  through which light still comes into a room `height` high */
export function airPlan(dir, height) {
  const l = Math.hypot(dir.x, dir.z), up = Math.max(Math.abs(dir.y), 1e-3), toward = l > 1e-4 ? [dir.x / l, dir.z / l] : [1, 0];
  return { toward, lean: [dir.x / up, dir.z / up], far: height * l / up + 2 * PAST };
}

export function makeSunAir({ shadow, openR, bandR, edge, height }) {
  if (!(openR > 0 && bandR > edge && edge > openR && height > 0)) throw new Error(`sun air: needs an opening inside a room inside a band, and a height above 0 (${openR}, ${edge}, ${bandR}, ${height})`);
  const [nx, ny, nz] = CELLS, rim = openR + PAST, from = bandR - PAST;
  const rts = Array.from({ length: LEVELS }, (_, l) => new THREE.RenderTarget3D(nx >> l, ny >> l, nz, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter }));
  const toward = uniform(new THREE.Vector2(1, 0)), lean = uniform(new THREE.Vector2()), far = uniform(1), slice = uniform(0), across = vec2(toward.y.negate(), toward.x);
  const starts = (u) => sqrt(float(from * from).sub(u.mul(u)).max(0));   // the band's outer face, as far toward the light as it lies at u across it

  const mat = new THREE.NodeMaterial(); mat.fragmentNode = Fn(() => { const sum = float(0).toVar(), at = screenCoordinate.xy.floor().toVar(), side = at.y.greaterThanEqual(HALF).toVar();
    Loop(TAPS, ({ i }) => { const k = i.toFloat(), a = at.add(vec2(k.mod(2), k.div(2).floor()).mul(0.5).add(0.25)), x = a.x.div(nx).mul(2).sub(1), t = a.y.mod(HALF).div(HALF), y = slice.add(fract(k.mul(0.618034).add(0.2))).div(nz).mul(height);
      const u = x.mul(select(side, float(edge), float(rim))), v = select(side, starts(u).add(t.mul(far)), t.mul(2).sub(1).mul(rim)), c = across.mul(u).add(toward.mul(v)).sub(lean.mul(float(height).sub(y)));
      sum.addAssign(shadow.tap(vec3(c.x, y, c.y))); });
    return vec4(sum.div(TAPS), 0, 0, 1); })();
  const coarse = rts.slice(1).map((_, l) => { const m = new THREE.NodeMaterial(); m.fragmentNode = Fn(() => vec4(texture3D(rts[l].texture, vec3(screenCoordinate.xy.div(vec2(nx >> (l + 1), ny >> (l + 1))), slice.add(0.5).div(nz))).level(0).r, 0, 0, 1))(); return m; });
  const quads = [mat, ...coarse].map((m) => new THREE.QuadMesh(m));

  let version = 0;
  const draw = (renderer, dir, levels = rts.map((_, l) => l)) => { version++;
    const p = airPlan(dir, height); toward.value.set(...p.toward); lean.value.set(...p.lean); far.value = p.far;
    const was = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), mrt = renderer.getMRT(); renderer.setMRT(null);
    try { for (const l of levels) for (let k = 0; k < nz; k++) { slice.value = k; renderer.setRenderTarget(rts[l], k); quads[l].render(renderer); } } finally { renderer.setRenderTarget(was, face); renderer.setMRT(mrt); } };

  const over = (P) => P.xz.add(vec2(lean).mul(float(height).sub(P.y))), reach = (d) => d.xz.sub(vec2(lean).mul(d.y));
  const row = (t) => t.clamp(2 / HALF, 1 - 2 / HALF).mul(0.5);   // kept half a cell of the last level from the other block
  const under = (c, y) => vec3(dot(c, across).div(2 * rim).add(0.5), row(dot(c, toward).div(2 * rim).add(0.5)), y.div(height));
  const beside = (c, y) => { const u = dot(c, across).toVar(); return vec3(u.div(2 * edge).add(0.5), row(dot(c, toward).sub(starts(u)).div(far)).add(0.5), y.div(height)); };
  const most = (d, x, t, l) => max(max(x.mul(nx), t.mul(HALF)).div(TSL.exp2(l)), abs(d.y).mul(nz / height));
  const underCells = (d, e, l) => most(d, abs(dot(e, across)).div(2 * rim), abs(dot(e, toward)).div(2 * rim), l), besideCells = (d, e, l) => most(d, abs(dot(e, across)).div(2 * edge), abs(dot(e, toward)).add(abs(dot(e, across)).mul(0.5)).div(far), l);
  const tap = (q, l) => { const at = (n) => texture3D(rts[n].texture, q).level(0).r, v = float(0).toVar(); If(l.lessThan(0.5), () => { v.assign(at(0)); }).ElseIf(l.lessThan(1.5), () => { v.assign(at(1)); }).Else(() => { v.assign(at(2)); }); return v; };
  return { draw, version: () => version, over, reach, under, beside, underCells, besideCells, tap, underSize: 2 * rim / nx, besideSize: 2 * edge / nx, info: () => ({ cells: CELLS, far: +far.value.toFixed(2) }), dispose: () => { for (const o of [...rts, mat, ...coarse]) o.dispose(); } };
}
