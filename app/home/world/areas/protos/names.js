// app/home/world/areas/protos/names.js: THE NAMES, in cut letters that stand on the blocks behind the plates, and once more let into the plate before the car's nose, for a high tail hides those behind it. All in one picture and one draw. Dark by day; after dark they are lit, as the floor's lamps are.
//   nameBoards(P, names, night) -> { mesh, dispose() }     P: plan.js protosPlan; names: one a bay, in the bays' order; night: the kit's own 0 to 1. In the place's own metres
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { texture, uv, vec3, mix, smoothstep } from '../../../../vendor/three/build/three.tsl.js';
import { BAY_R } from './plan.js';

const W = 1024, H = 200, BLOCK = 1.05, HIGH = 0.5, HALF = HIGH * W / H / 2, OUT = BAY_R + 1.12, FOOT = 8, FLAT = { near: 3.12, far: 2.72, y: 0.178 };   // px; m: the block's top (index.js), the letters' room over it, half its width, how far out from the car's middle it stands; px the letters stand off the picture's edge; m from the plate's middle, and up, where the flat ones lie
export function nameBoards(P, names, night) {
  const n = names.length, canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H * n; const c = canvas.getContext('2d'); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  names.forEach((name, i) => { const t = String(name).trim().toUpperCase(); let size = 210; const font = () => { c.font = `600 ${size}px "Bahnschrift", "Segoe UI", Arial, sans-serif`; }; font(); while (size > 24 && c.measureText(t).width > W - 24) { size -= 4; font(); } c.fillText(t, W / 2, H * (i + 1) - FOOT); });
  const tex = new THREE.CanvasTexture(canvas); tex.anisotropy = 8; const pos = [], nor = [], uvs = [], ix = [];
  P.bays.slice(0, n).forEach((b, i) => { const a = Math.atan2(b.z, b.x), ca = Math.cos(a), sa = Math.sin(a), v0 = pos.length / 3, y0 = P.top + BLOCK - HIGH * FOOT / H;
    // across: to the right of one who stands in the middle and reads it
    for (const [t, s] of [[0, -1], [0, 1], [1, 1], [1, -1]]) { pos.push(b.x + OUT * ca - s * HALF * sa, y0 + t * HIGH, b.z + OUT * sa + s * HALF * ca); nor.push(-ca, 0, -sa); uvs.push((s + 1) / 2, 1 - (i + 1 - t) / n); } ix.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3);
    const half = (FLAT.near - FLAT.far) * W / H / 2, v1 = pos.length / 3; for (const [t, s] of [[0, -1], [0, 1], [1, 1], [1, -1]]) { const o = t ? -FLAT.far : -FLAT.near; pos.push(b.x + o * ca - s * half * sa, P.top + FLAT.y, b.z + o * sa + s * half * ca); nor.push(0, 1, 0); uvs.push((s + 1) / 2, 1 - (i + 1 - t) / n); } ix.push(v1, v1 + 1, v1 + 2, v1, v1 + 2, v1 + 3); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(ix);
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.name = 'protos-names'; m.setupEnvironment = () => null; m.colorNode = mix(vec3(0.02, 0.024, 0.03), vec3(1, 0.8, 0.54).mul(1.5), smoothstep(0.35, 0.8, night)); m.opacityNode = texture(tex, uv()).a;
  const mesh = new THREE.Mesh(g, m); mesh.name = 'protos-names'; mesh.userData.noShadow = true; return { mesh, dispose() { g.dispose(); m.dispose(); tex.dispose(); } };
}
