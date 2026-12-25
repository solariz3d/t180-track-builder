// app/home/world/areas/circuit_needle/lamps.js: THE NEEDLE'S LAMPS, and what their light does to the tower. Sums only, no three.js: node reads it.
//
//   lampsOf(lap, heightAt)       [{ at: [x, y, z], aim: [x, y, z], yaw }] in the world: on the inside of the ledge, between the run-off and the rock, each turned up the wall before it
//   lightOf({ tower, lamps, heightAt, rest, from })   { position, normal, light, index }: the tower's face on the land's own points, in metres from `from`, and how much light each point has from all the
//                                lamps together: less with the square of the way, more where the face looks at the lamp, none where rock stands between. rest: awaited between rows
import { needleOf, TOWER } from './shape.js';
const STEP = 1.25, EVERY = 24, ASIDE = 10.4, REACH = 150, POWER = 420, SPOT = -0.05, soft = (t) => t * t * (3 - 2 * t);   // m: the land's grid there; from lamp to lamp along the ledge; from the road's middle (6.5 of tar, then the run-off); how far one is worth asking; its strength; how far off its aim it still gives (cosine)

export function lampsOf(lap, heightAt) {
  const { p, s } = lap, at = needleOf(lap), out = []; let m = s[at.round] - 30;
  for (let i = at.round - 20 > 1 ? at.round - 20 : 1; i < at.low; i++) { if (s[i] < m) continue; const dx = TOWER.x - p[i][0], dz = TOWER.z - p[i][1], l = Math.hypot(dx, dz); if (l > 72) continue; if (s[i] > s[at.low] - 45) break; m = s[i] + EVERY;
    const x = p[i][0] + dx / l * ASIDE, z = p[i][1] + dz / l * ASIDE, aim = [dx / l * 0.34, 0.94, dz / l * 0.34]; out.push({ at: [x, heightAt(x, z) + 0.45, z], aim, yaw: Math.atan2(dx, dz) }); }
  return out;
}

export async function lightOf({ tower, lamps, heightAt, rest = async () => {}, from = null }) {
  const R = 50, x0 = Math.floor((tower.x - R) / STEP) * STEP, z0 = Math.floor((tower.z - R) / STEP) * STEP, n = Math.ceil(2 * R / STEP) + 1, H = new Float32Array(n * n), normal = new Float32Array(3 * n * n), light = new Float32Array(n * n), position = new Float32Array(3 * n * n);
  for (let j = 0; j < n; j++) { for (let i = 0; i < n; i++) H[j * n + i] = heightAt(x0 + i * STEP, z0 + j * STEP); if (j % 8 === 7) await rest(); }
  const h = (x, z) => { const a = Math.min(n - 1.001, Math.max(0, (x - x0) / STEP)), b = Math.min(n - 1.001, Math.max(0, (z - z0) / STEP)), i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * n + i; return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + n] * (1 - u) + H[k + n + 1] * u) * v; };
  for (let j = 0; j < n; j++) { for (let i = 0; i < n; i++) { const k = j * n + i, x = x0 + i * STEP, z = z0 + j * STEP, y = H[k], gx = (H[k + (i < n - 1 ? 1 : 0)] - H[k - (i ? 1 : 0)]) / (2 * STEP), gz = (H[k + (j < n - 1 ? n : 0)] - H[k - (j ? n : 0)]) / (2 * STEP), l = Math.hypot(gx, 1, gz), N = [-gx / l, 1 / l, -gz / l]; position.set([x, y, z], 3 * k); normal.set(N, 3 * k); let sum = 0;
      for (const q of lamps) { const dx = q.at[0] - x, dy = q.at[1] - y, dz = q.at[2] - z, d = Math.hypot(dx, dy, dz); if (d > REACH || d < 0.5) continue; const face = (dx * N[0] + dy * N[1] + dz * N[2]) / d, to = -(dx * q.aim[0] + dy * q.aim[1] + dz * q.aim[2]) / d; if (to < SPOT) continue; const wrap = Math.max(0, face * 0.85 + 0.15); if (!wrap) continue;
        let clear = 1; for (let t = 0.12; t < 0.95; t += Math.max(0.05, 1.6 / d)) clear = Math.min(clear, 1 - Math.max(0, Math.min(1, (h(x + dx * t, z + dz * t) - y - dy * t) / 4))); clear = 0.16 + 0.84 * clear;   // soft edges, for a lamp's glass is a metre wide; and a little comes round the rock all the same
        sum += clear * wrap * soft(Math.min(1, (to - SPOT) / 0.75)) * POWER / (d * d + 210); }
      light[k] = Math.min(1.5, sum); } await rest(); }
  const index = []; for (let j = 0; j + 1 < n; j++) for (let i = 0; i + 1 < n; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; if (light[a] + light[b] + light[c] + light[d] < 0.01) continue; index.push(a, c, b, b, c, d); }
  if (from) for (let i = 0; i < position.length; i += 3) for (let k = 0; k < 3; k++) position[i + k] -= from[k];
  return { position, normal, light, index: Uint32Array.from(index) };
}
