// app/home/world/hub/scans.js: THE KIT'S SCANS FOR A SURFACE THAT MIXES ITS OWN (the roads, the rock over the hangars), and the noise that breaks them up.
//   scan(name) -> { at(q in metres, w 0..1) -> { rgb: near 1, the scan over its own mean, slope: vec2 }, ready, pics, dispose }      pics: its two textures, for whoever sends them to the card ahead; fetched once, shared by all who ask;
//                 plain and flat until its files are on hand, so nothing waits for it. w mixes two layers of it, so its repeat does not show
//                 loose(q, w) the same for what has no grain of its own way, gravel and tar: its second layer lies turned, and the grain goes where a repeat is only some dots wide (kit/surface.js seen)
//                 scan(name, 'trees') is one of the trees' own (assets/trees: bark, palm, leaf); read(uv, dx, dy) is one plain look at it, uv in repeats and up the picture, with its slopes: { rgb, slope }
//   wears(material, scan)       the scan is let go with its material, and material.userData.ready is when its pictures are on hand (or failed: it stays plain then)
//   noisePicture() -> a seamless picture of four noises, r g b a, kept for the life of the page
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { fetchDds, turned, seen } from '../kit/surface.js';
const { vec2, vec3, texture, uniform, mix } = TSL;
const DIRS = { kit: new URL('../assets/kit/', import.meta.url), trees: new URL('../assets/trees/', import.meta.url) }, tables = {};

// four seamless noises in one small picture, each of four octaves: a feature is about a quarter of a repeat, then finer
let picture = null;
export function noisePicture() {
  if (picture) return picture;
  picture = drawNoise(); return picture;
}
function drawNoise() {
  const S = 256, d = new Uint8Array(S * S * 4), h = (i, j, s) => { let t = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 982451653); t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; }, f = (t) => t * t * (3 - 2 * t);
  [101, 211, 307, 401].forEach((seed, c) => { const v = new Float32Array(S * S); let lo = 9, hi = -9;
    for (let o = 0, n = 4, amp = 1; o < 5; o++, n *= 2, amp *= 0.55) for (let y = 0; y < S; y++) { const gy = y / S * n, j = Math.floor(gy), b = f(gy - j); for (let x = 0; x < S; x++) { const gx = x / S * n, i = Math.floor(gx), a = f(gx - i), i1 = (i + 1) % n, j1 = (j + 1) % n;
      v[y * S + x] += amp * ((h(i, j, seed + o) * (1 - a) + h(i1, j, seed + o) * a) * (1 - b) + (h(i, j1, seed + o) * (1 - a) + h(i1, j1, seed + o) * a) * b); } }
    for (const q of v) { lo = Math.min(lo, q); hi = Math.max(hi, q); } v.forEach((q, i) => { d[i * 4 + c] = Math.round((q - lo) / (hi - lo) * 255); }); });
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
export function wears(m, s) { let on = true; m.addEventListener('dispose', () => { if (on) s.dispose(); on = false; }); m.userData.ready = s.ready.catch(() => {}); return m; }
// a turned layer's slope (x, and y up the picture) in the first one's frame
const backOf = (s) => vec2(s.x.mul(0.79).add(s.y.mul(0.613)), s.y.mul(0.79).sub(s.x.mul(0.613)));
// a scan: its colour over its own mean, and its slope, flat and plain until the files are on hand
const have = new Map();
export function scan(name, dir = 'kit') {
  const KIT = DIRS[dir], key = `${dir}/${name}`, old = have.get(key); if (old) { old.users++; return old; }
  tables[dir] = tables[dir] || fetch(new URL('surfaces.json', KIT)).then((r) => { if (!r.ok) throw new Error(`scans: surfaces.json answered ${r.status}`); return r.json(); }); const info = tables[dir];
  const pic = (srgb, format, bytes) => { const t = new THREE.CompressedTexture([{ data: new Uint8Array(bytes), width: 4, height: 4 }], 4, 4, format); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t; };
  const c = pic(true, THREE.RGBA_BPTC_Format, 16), n = pic(false, THREE.RGBA_S3TC_DXT5_Format, 16), on = uniform(0), mean = uniform(new THREE.Vector3(1, 1, 1)), size = uniform(2);
  const put = (t, d) => { t.mipmaps = d.mips; t.image = { width: d.w, height: d.h }; t.format = d.format; t.dispose(); t.needsUpdate = true; };
  const ready = Promise.all([info, fetchDds(new URL(`${name}_c.dds`, KIT), true), fetchDds(new URL(`${name}_n.dds`, KIT), false)]).then(([rows, a, b]) => { put(c, a); put(n, b); mean.value.set(...rows[name].mean); size.value = rows[name].size; on.value = 1; });
  // two layers a part of a repeat aside, mixed in patches (w), so no patch repeats where its neighbour does
  const at = (q, w) => { const a = q.div(size), b = a.mul(0.83).add(vec2(0.417, 0.183)), k = mix(texture(n, a), texture(n, b), w); return { rgb: mix(vec3(1), mix(texture(c, a).rgb, texture(c, b).rgb, w).div(mean), on), slope: vec2(k.a, k.g).mul(2).sub(1).mul(on) }; };
  const loose = (q, w) => { const a = q.div(size), b = turned(a), k = seen(a).mul(on), slope = (t) => vec2(t.a, t.g).mul(2).sub(1); return { rgb: mix(vec3(1), mix(texture(c, a).rgb, texture(c, b).rgb, w).div(mean), k), slope: mix(slope(texture(n, a)), backOf(slope(texture(n, b))), w).mul(k) }; };
  const read = (uv, dx, dy) => { const g = (t) => texture(t, vec2(uv.x, uv.y.negate())).grad(vec2(dx.x, dx.y.negate()), vec2(dy.x, dy.y.negate())), k = g(n); return { rgb: mix(vec3(1), g(c).rgb.div(mean), on), slope: vec2(k.a, k.g).mul(2).sub(1).mul(on) }; };
  ready.catch((e) => console.error(`the ${name} scan did not load: ${e && e.message}`));
  const it = { at, loose, read, ready, pics: [c, n], users: 1, dispose() { if (--it.users) return; have.delete(key); c.dispose(); n.dispose(); } }; have.set(key, it); return it;
}
