// app/home/world/hub/sun_beams.js: THE BEAMS AS THE EYE HAS THEM: one picture of the whole view that says, for every line of sight, how many metres of lit air lie along it up to SLICES places on its way
// through the room. What stands in the room does not come into it: a surface asks how far along its own line it is and reads what lies before it.
//
//   makeBeams({ cells, inRoom, sunlit, openR, bandR })   cells: the lit air (sun_air.js); inRoom(P, eye) -> vec2, the share of the way at which it comes into the room and leaves it; sunlit: TSL, 1
//                                                        while there is a sun or a moon; openR, bandR: the opening, and the closed band of concrete round it
//     .along(P)     TSL: metres of lit air from the eye to P
//     .info()       .dispose()          .again()   the picture is taken at the next look, whether anything moved or not
//
// THE PLACES STAND ONLY WHERE LIGHT CAN BE. The slab and the lower ring are one closed band, so a line of sight has at most three lengths with light in them: before the band's shadow, under the
// opening, and past it. Places are counted along those alone; over the whole line they would stand metres apart, and a wall would be given light that lies behind it.
// IT IS TAKEN AGAIN ONLY WHEN THE EYE OR THE LIGHT HAS MOVED, just before whatever camera draws a surface that asks (the room's capture too): a hub that stands still draws it once. The light in the air
// has no edge finer than a leaf's shaft some way off, so the picture is coarser than the screen; and as nothing solid is in it, no edge of anything can bleed.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { LEVELS } from './sun_air.js';
const { Fn, If, Loop, float, vec2, vec3, vec4, uniform, texture, screenCoordinate, floor, ceil, length, dot, sqrt, max, min, step, cameraPosition } = TSL;

const W = 768, H = 432, SLICES = 32, ACROSS = 4, DOWN = SLICES / 4 / ACROSS;   // lines of sight across and down, and places along each: four to a texel, so the picture is ACROSS by DOWN of the view
const STEPS = 96, CELLS_A_STEP = 1.5;    // of a walk between two places: its most steps, and how many cells of the lit air one of them crosses, of the level whose cells are as wide as the line is there
const BEYOND = 400;                      // m: past the room whichever way one looks

export function makeBeams({ cells, inRoom, sunlit, openR, bandR }) {
  const target = () => new THREE.RenderTarget(ACROSS * W, DOWN * H, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
  const parts = target(), rt = target();   // the light between a place and the first of its four; and from the eye on, which is what is read
  const eye = uniform(new THREE.Vector3()), rays = uniform(new THREE.Matrix4()), seen = uniform(new THREE.Matrix4()), wide = uniform(0);   // from the view's square to the world, and back; how much wider a line of sight gets with each metre
  const tileOf = (n) => vec2(n.mod(ACROSS), floor(n.div(ACROSS)));

  // a line of sight through the room: where it comes in, how long it is there, and its lengths with light, one after another. (Half a metre more than the light has, for its soft edge)
  const lineOf = (from, rd) => { const t = inRoom(from.add(rd.mul(BEYOND)), from).mul(BEYOND).toVar(), long = t.y.sub(t.x).toVar(), first = from.add(rd.mul(t.x)).toVar();
    const a = cells.over(first).toVar(), d = cells.reach(rd).toVar(), dd = dot(d, d).max(1e-9), ad = dot(a, d), mid = ad.negate().div(dd);   // the light of the place s m on crosses the slab's level at a + d s
    const span = (r) => { const h = sqrt(ad.mul(ad).sub(dd.mul(dot(a, a).sub(r * r))).max(0)).div(dd); return vec2(mid.sub(h), mid.add(h)).clamp(0, long).toVar(); };   // the length in which it does so inside a circle; none: one place twice
    const band = span(bandR - 0.5), hole = span(openR + 0.5), under = hole.y.sub(hole.x).toVar();
    return { from: t.x, long, first, a, d, runs: [[float(0), float(0), band.x], [band.x, hole.x, under], [band.x.add(under), band.y, long.sub(band.y)]], all: band.x.add(under).add(long.sub(band.y)).toVar() }; };   // a run: metres of light before it, where it begins, how long it is

  const walks = new THREE.NodeMaterial(); walks.fragmentNode = Fn(() => {
    const px = screenCoordinate.xy, size = vec2(W, H), tile = floor(px.div(size)).toVar(), uv = px.sub(tile.mul(size)).div(size), q = rays.mul(vec4(uv.x.mul(2).sub(1), float(1).sub(uv.y.mul(2)), 0.5, 1));
    const rd = q.xyz.div(q.w).sub(eye).normalize().toVar(), line = lineOf(eye, rd), part = line.all.div(SLICES).toVar(), base = tile.x.add(tile.y.mul(ACROSS)).mul(4).toVar(), out = vec4(0).toVar();
    If(sunlit.greaterThan(0).and(line.long.greaterThan(0)), () => { Loop(4, ({ i }) => { const k = i.toFloat().toVar(), u0 = base.add(k).mul(part).toVar(), u1 = u0.add(part).toVar(), sum = float(0).toVar();
      line.runs.forEach(([before, begins, long], r) => { const count = r === 1 ? cells.underCells : cells.besideCells, where = r === 1 ? cells.under : cells.beside, cell = r === 1 ? cells.underSize : cells.besideSize;
        const u = max(before, u0).toVar(), way = min(before.add(long), u1).sub(u).max(0).toVar(), from = u.sub(before).add(begins).toVar(), got = float(0).toVar();
        const l = TSL.log2(line.from.add(from).add(way.mul(0.5)).mul(wide).div(cell).max(1)).add(0.5).floor().min(LEVELS - 1).toVar(), n = ceil(way.mul(count(rd, line.d, l)).div(CELLS_A_STEP)).min(STEPS).toVar(), dt = way.div(n.max(1)).toVar();
        Loop({ start: 0, end: n.toInt(), type: 'int', condition: '<', name: 'j' }, ({ j }) => { const s = from.add(j.toFloat().add(0.5).mul(dt)).toVar(); got.addAssign(cells.tap(where(line.a.add(line.d.mul(s)), line.first.y.add(rd.y.mul(s))), l)); });
        sum.addAssign(got.mul(dt)); });
      out.addAssign(step(vec4(k), vec4(0, 1, 2, 3)).mul(sum)); }); });
    return out; })();
  // and each four given all that lies before them
  const adds = new THREE.NodeMaterial(); adds.fragmentNode = Fn(() => { const px = screenCoordinate.xy.floor(), size = vec2(W, H), tile = floor(px.div(size)).toVar(), at = px.sub(tile.mul(size)).toVar(), n = tile.x.add(tile.y.mul(ACROSS)), own = (k) => TSL.textureLoad(parts.texture, TSL.ivec2(tileOf(k).mul(size).add(at)));
    const v = own(n).toVar(), before = float(0).toVar(); Loop({ start: 0, end: n.toInt(), type: 'int', condition: '<' }, ({ i }) => { before.addAssign(own(i.toFloat()).w); }); return v.add(before); })();
  const quads = [walks, adds].map((m) => new THREE.QuadMesh(m)), now = new Float64Array(33), then = new Float64Array(33).fill(NaN), info = { draws: 0 };

  const draw = (renderer, camera) => {
    now.set(camera.matrixWorld.elements, 0); now.set(camera.projectionMatrix.elements, 16); now[32] = cells.version(); let same = true; for (let i = 0; i < 33 && same; i++) same = now[i] === then[i]; if (same) return;
    eye.value.setFromMatrixPosition(camera.matrixWorld); wide.value = 2 / Math.abs(camera.projectionMatrix.elements[5]) / H; rays.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); seen.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const was = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), mip = renderer.getActiveMipmapLevel(), mrt = renderer.getMRT(); renderer.setMRT(null);
    try { renderer.setRenderTarget(parts); quads[0].render(renderer); renderer.setRenderTarget(rt); quads[1].render(renderer); } finally { renderer.setRenderTarget(was, face, mip); renderer.setMRT(mrt); }
    info.draws++; if (renderer._rehearsalPromises) then.fill(NaN); else then.set(now); };   // (what a rehearsal draws is not kept: PATCHES.md, patch 1)
  // asked by every surface that reads it, once for each camera's look, before that look is drawn
  seen.updateBeforeType = THREE.NodeUpdateType.RENDER; seen.updateBefore = (frame) => { draw(frame.renderer, frame.camera); };

  const along = (P) => Fn(() => { const v = float(0).toVar(), seg = P.sub(cameraPosition).toVar(), L = length(seg).toVar(), at = seen.mul(vec4(P, 1)).toVar();
    If(sunlit.greaterThan(0), () => { const line = lineOf(cameraPosition, seg.div(L).toVar()), s = L.sub(line.from).clamp(0, line.long.max(0)).toVar(), lit = line.runs.map(([, begins, long]) => s.sub(begins).clamp(0, long.max(0))).reduce((a, b) => a.add(b));
      If(s.greaterThan(0), () => { const w = lit.div(line.all.max(1e-4)).clamp(0, 1).mul(SLICES).toVar(), k = floor(w.div(4)).min(SLICES / 4 - 1).toVar(), uv = at.xy.div(at.w).mul(vec2(0.5, -0.5)).add(0.5).clamp(vec2(0.5 / W, 0.5 / H), vec2(1 - 0.5 / W, 1 - 0.5 / H)).toVar();
        const four = (n) => texture(rt.texture, uv.add(tileOf(n)).div(vec2(ACROSS, DOWN))).level(0), c = four(k).toVar(), before = float(0).toVar(), e = w.sub(k.mul(4)).sub(vec4(0, 1, 2, 3)).clamp(0, 1);
        If(k.greaterThan(0.5), () => { before.assign(four(k.sub(1)).w); }); v.assign(before.add(dot(c.sub(vec4(before, c.xyz)), e))); }); });
    return v; })();
  return { along, info: () => ({ view: [W, H, SLICES], draws: info.draws }), again: () => { then.fill(NaN); }, dispose: () => { for (const o of [parts, rt, walks, adds]) o.dispose(); } };
}
