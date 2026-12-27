// app/home/world/props/marks.js: WHAT THINGS LEAVE ON THE GROUND: the dark where one meets the sand, oil, drips, a tyre's print. One picture (tools/blender/props_small/marks.py), one draw a place, near only: the land's
// own colour is times what the picture says, so a mark is right on any ground and by day and night.
//
//   under(w, x, z, turn, wide, long, k)     the dark under a thing of that foot. put() lays one for whatever it stands on the land
//   mark(w, 'oil' | 'drips', x, z, size, turn, k)     a patch, size metres across. k: how strong, 0 to 1. Turn and size each one, or it is seen that they are one
//   prints(w, [[x, z], ...], k)              two wheels' prints along a line of points
//   marksOf(w, kit) -> { mesh, own }         all of a place's, as one mesh; index.js calls it
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { fetchDds } from '../kit/surface.js';

const CELL = { under: [0, 0], oil: [0.5, 0], drips: [0, 0.5], prints: [0.5, 0.5] }, OVER = 0.065, SOFT = 0.34, INSET = 0.004;   // OVER: m over the land, clear of a yard laid on it (w.over: a place whose floor is known has them lie closer, or a pale line is left under a tyre); SOFT: m the dark reaches past a thing's foot
// a net of points across (us) and along (vs), [metres, share of the picture] each, in a frame turned by `turn` at x, z
function net(w, cell, x, z, turn, us, vs, k) { const [cu, cv] = CELL[cell], G = w.ground, c = Math.cos(turn), s = Math.sin(turn), n = us.length, M = (w.marks ||= { p: [], uv: [], k: [], ix: [] }), from = M.k.length, at = (t) => INSET + t * (0.5 - 2 * INSET);
  for (const [b, v] of vs) for (const [a, u] of us) { const X = x + a * c + b * s, Z = z - a * s + b * c; M.p.push(X, G(X, Z) + (w.over ?? OVER), Z); M.uv.push(cu + at(u), cv + at(v)); M.k.push(k); }
  for (let j = 0; j + 1 < vs.length; j++) for (let i = 0; i + 1 < n; i++) { const a = from + j * n + i; M.ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); } return w; }
const cuts = (size, parts) => Array.from({ length: parts + 1 }, (_, i) => [(i / parts - 0.5) * size, i / parts]);
export function under(w, x, z, turn, wide, long, k = 1) { if (!w.ground) return w; const side = (size) => { const n = Math.max(1, Math.round(size / 1.2)), half = size / 2; return [[-half - SOFT, 0], ...Array.from({ length: n + 1 }, (_, i) => [-half + size * i / n, 0.25 + 0.5 * i / n]), [half + SOFT, 1]]; }; return net(w, 'under', x, z, turn, side(wide), side(long), k); }
export const mark = (w, which, x, z, size, turn = 0, k = 1) => { if (which !== 'oil' && which !== 'drips') throw new Error(`props: no mark called "${which}": oil, drips`); const n = cuts(size, Math.max(2, Math.ceil(size / 0.9))); return net(w, which, x, z, turn, n, n, k); };
export function prints(w, pts, k = 1) { const line = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z))), long = line.getLength(), n = Math.max(2, Math.round(long / 0.8)), P = line.getSpacedPoints(n), [cu, cv] = CELL.prints, M = (w.marks ||= { p: [], uv: [], k: [], ix: [] }), at = (t) => INSET + t * (0.5 - 2 * INSET), G = w.ground;
  // the picture is one turn of 2 m: each length of 0.8 m takes its own part of it, whole blocks, so it runs on without a seam
  for (const side of [-0.74, 0.74]) for (let i = 0; i < n; i++) { const from = M.k.length; for (const [q, v] of [[i, 0], [i + 1, 1]]) { const p = P[q], a = P[Math.max(0, q - 1)], b = P[Math.min(n, q + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, dx = (b.z - a.z) / l, dz = -(b.x - a.x) / l; for (const [off, u] of [[-0.13, 0], [0.13, 1]]) { const X = p.x + dx * (side + off), Z = p.z + dz * (side + off); M.p.push(X, G(X, Z) + (w.over ?? OVER), Z); M.uv.push(cu + at(u), cv + at(((i % 2) * 10 + v * 10) / 22)); M.k.push(k * Math.min(1, q / 3, (n - q) / 3)); } }
    M.ix.push(from, from + 2, from + 1, from + 1, from + 2, from + 3); } return w; }

// the picture: fetched once for all who want it, freed with the last of them
let sheet = null;
async function take(kit) { if (!sheet) { const mine = sheet = { users: 0, t: null, ready: null }; mine.ready = fetchDds(new URL('../assets/props_small/marks_c.dds', import.meta.url), false).then(async (d) => { const t = new THREE.CompressedTexture(d.mips, d.w, d.h, d.format); t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.generateMipmaps = false; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.needsUpdate = true; mine.t = t; await kit.send([t]); }); mine.ready.catch(() => { if (sheet === mine) sheet = null; }); }
  const s = sheet; s.users++; let held = true; const drop = () => { if (!held) return; held = false; if (--s.users === 0) { if (sheet === s) sheet = null; if (s.t) s.t.dispose(); } }; try { await s.ready; } catch (e) { drop(); throw e; } return { t: s.t, dispose: drop }; }

export async function marksOf(w, kit) { const M = w.marks; if (!M) return null; const s = await take(kit), g = new THREE.BufferGeometry(), light = kit.light;
  g.setAttribute('position', new THREE.Float32BufferAttribute(M.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(M.uv, 2)); g.setAttribute('aStrong', new THREE.Float32BufferAttribute(M.k, 1)); g.setIndex(M.ix);
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, blending: THREE.MultiplyBlending, premultipliedAlpha: true }); m.name = 'props-marks'; m.setupEnvironment = () => null;
  m.colorNode = TSL.Fn(() => TSL.mix(TSL.vec3(1), TSL.texture(s.t, TSL.uv()).rgb, TSL.attribute('aStrong', 'float').mul(TSL.float(1).sub(light.haze(TSL.positionWorld)))))();
  const mesh = new THREE.Mesh(g, m); mesh.name = 'props-marks'; mesh.renderOrder = 0.98; mesh.userData.noShadow = true; return { mesh, own: [g, m, s] }; }   // over a yard's floor (hub/roads_yards.js), under the shade laid on the land
