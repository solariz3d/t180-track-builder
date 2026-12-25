// app/home/world/props/painter.js: THE PAINTER'S WALLS. One hand painted the wall at VISITORS and these, far apart along the roads; tools/hub-painter.cjs makes the sheet they are all on.
//
//   painting(w, which, x, y, z, turn, wide, { round, on, cut })   puts one down in the frame w is in: x y z its middle, `wide` metres across, its height by its own shape
//       which   tank 3:1   barn 2:1   lorry 3:1   screen 2:1   rock 1:1, with a ragged edge   last 2:1, not finished: the bare wall shows   hare 1:1, a small one for a door
//       round   bent about an upright tank of that radius whose middle is x, z      on: (u, v) => metres it stands out there (u, v from 0 to 1: a rock's own face)
//   paintings(w, kit, S)  -> { group, own }   all that were put down, as one mesh; index.js calls it
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { mergeGeometries } from '../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { fetchDds } from '../kit/surface.js';

const SIDE = 2048, SHEET = { tank: [0, 0, 1536, 512], rock: [1536, 0, 512, 512], lorry: [0, 512, 1536, 512], hare: [1536, 512, 512, 512], barn: [0, 1024, 1024, 512], screen: [1024, 1024, 1024, 512], last: [0, 1536, 1024, 512] };   // tools/hub-painter.cjs has the same table
export const PICTURES = Object.keys(SHEET);
const { Fn, float, uv, texture, positionWorld, normalWorld, normalize } = TSL, PROUD = 0.02;   // m it lies before its wall

export function painting(w, which, x, y, z, turn = 0, wide = 6, { round = 0, on = null } = {}) {
  const at = SHEET[which]; if (!at) throw new Error(`props: the painter has no picture called "${which}": ${PICTURES.join(', ')}`);
  const [px, py, pw, ph] = at, high = wide * ph / pw, across = round ? Math.max(8, Math.ceil(wide / round * 8)) : on ? 16 : 1, g = new THREE.PlaneGeometry(wide, high, across, on ? 16 : 1), p = g.attributes.position, t = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const u = t.getX(i), v = t.getY(i);
    if (round) { const a = (u - 0.5) * wide / round, r = round + PROUD; p.setXYZ(i, r * Math.sin(a), p.getY(i), r * Math.cos(a)); } else p.setZ(i, PROUD + (on ? on(u, v) : 0));
    t.setXY(i, (px + 1.5 + u * (pw - 3)) / SIDE, (py + 1.5 + (1 - v) * (ph - 3)) / SIDE); }   // (a hair inside its own edge, or its neighbour on the sheet shows there)
  if (round || on) g.computeVertexNormals(); g.rotateY(turn).translate(x, y, z).applyMatrix4(w.m); (w.pictures ||= []).push(g); return w; }

// the sheet itself: fetched once for all who want it, freed with the last of them
let sheet = null;
async function take(kit) { if (!sheet) { const mine = sheet = { users: 0, t: null, ready: null }; mine.ready = fetchDds(new URL('../assets/props/painter.dds', import.meta.url), true).then(async (d) => { const t = new THREE.CompressedTexture(d.mips, d.w, d.h, d.format); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.generateMipmaps = false; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.needsUpdate = true; mine.t = t; await kit.send([t]); }); mine.ready.catch(() => { if (sheet === mine) sheet = null; }); }
  const s = sheet; s.users++; let held = true; const drop = () => { if (!held) return; held = false; if (--s.users === 0) { if (sheet === s) sheet = null; if (s.t) s.t.dispose(); } }; try { await s.ready; } catch (e) { drop(); throw e; } return { t: s.t, dispose: drop }; }

export async function paintings(w, kit, S) { const group = new THREE.Group(); if (!w.pictures) return { group, own: [] };
  const s = await take(kit), K = kit.light, g = mergeGeometries(w.pictures.map((q) => (q.index ? q.toNonIndexed() : q))), m = new THREE.MeshBasicNodeMaterial({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4, alphaTest: 0.5 }); m.name = 'props-painter'; m.setupEnvironment = () => null;
  m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), c = texture(s.t, uv()), alb = c.rgb.mul(0.72); return TSL.vec4(K.fog(K.lit({ P, N, alb, rough: float(0.92), shadow: S.at(P, N) }).add(S.lampsOn(P, N, K.U).mul(alb)), P), c.a); })();
  const mesh = new THREE.Mesh(g, m); mesh.name = 'props-paintings'; mesh.userData.noShadow = true; group.add(mesh); return { group, own: [g, m, s] }; }
