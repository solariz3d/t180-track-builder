// app/home/world/roadside/tunnel.js: THE SHAPE OF A TUNNEL, placed nowhere yet: a lining that runs along a road, and a portal at each mouth. No road of the map has one; the
// land is drawn over a mouth until it is left open there, as the caves' mouths are (outside/landdraw.js mouthsOf). Pure, and in the form bridge.js states.
//
//   make(line, spots, { tunnel: [from, to] }) -> { strips, copies }     metres along the road; without `tunnel`, nothing
import { strip } from './lay.js';

export const TUNNEL = { clear: 4.5, crown: 5.5, beside: 0.75, wall: 3, thick: 0.6, lip: 1.2 };   // m: room over all of the tar; and over its middle; past the tar on each side; where the vault begins; the lining at a mouth; how far a mouth stands out of the rock
export const CHANGE = 400;

// the lining from the right foot over the top to the left, `more` metres outside its inner face: [[v, up], ...]
export function vault(half, more = 0, turn = 12) {
  const w = half + TUNNEL.beside + more, rise = TUNNEL.crown - TUNNEL.wall + more, out = [[w, -0.6]];
  for (let i = 0; i <= turn; i++) { const a = Math.PI * i / turn; out.push([w * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.7, TUNNEL.wall + rise * Math.sin(a)]); }
  out.push([-w, -0.6]); return out;
}

export function make(line, spots, { tunnel = null } = {}) {
  const strips = []; if (!tunnel) return { strips, copies: [] }; const [from, to] = tunnel; if (!(to - from > 2 * TUNNEL.lip)) throw new Error(`tunnel on ${line.road.name}: from ${from} to ${to}`);
  for (const level of ['near', 'far']) { const turn = level === 'near' ? 12 : 6, inner = vault(line.half, 0, turn), outer = vault(line.half, TUNNEL.thick, turn), put = (part, list) => { for (const m of list) strips.push({ part, mat: 'concrete', level, lift: false, bridge: null, ...m }); };
    put('lining', strip(line, from, to, inner, { side: 0, every: level === 'near' ? 0 : 12, smooth: true }));
    // a mouth: the lining's end, a ring of its thickness, and the outside of it as far as the rock
    for (const [s, e] of [[from, 1], [to, -1]]) { put('mouth', strip(line, Math.min(s, s + e * TUNNEL.lip), Math.max(s, s + e * TUNNEL.lip), [...outer].reverse(), { side: 0, smooth: true })); put('mouth', [ring(line, s, e, inner, outer)]); } }
  return { strips, copies: [] };
}

function ring(line, s, e, inner, outer) {
  const at = ([v, up]) => { const [x, , z] = line.point(s, 0, v, 0, 'level'); return [x, line.height(s, Math.max(-line.half, Math.min(line.half, v))) + up, z]; }, st = line.at(s), n = [-e * st.t[0], 0, -e * st.t[1]], position = [], normal = [], uv = [], sv = [], index = [];
  inner.forEach((q, i) => { for (const p of [q, outer[i]]) { position.push(...at(p)); normal.push(...n); uv.push(...p); sv.push(s, p[0]); } if (i) { const a = 2 * i - 2; index.push(...(e > 0 ? [a, a + 1, a + 2, a + 1, a + 3, a + 2] : [a, a + 2, a + 1, a + 1, a + 2, a + 3])); } });
  return { position: Float32Array.from(position), normal: Float32Array.from(normal), uv: Float32Array.from(uv), sv: Float32Array.from(sv), index: Uint16Array.from(index) };
}
