// app/home/world/areas/dam/channels.js: WHERE THE TWO HIGH CHANNELS RUN: from the ends of the dam's middle gallery along the canyon's walls to the farms' top steps, always a
// little out from the rock. Pure: heights in, lines out. The dam's own metres; the farms' own z is 760 less than the dam's, turned the same way.
//   highChannels({ ground, y0, from }) -> [{ side, path: [[x, y, z], ...] }]     y0 the water's level where they leave
export const TO_FARMS = 760, TOP = { x: 392, z: -296 };   // the farms' centre is this much farther down the canyon; where the top step begins, in the farms' metres
export function highChannels({ ground, y0, from }) {
  return [-1, 1].map((side) => { const last = TO_FARMS + TOP.z, zs = []; for (let z = 18; z < last; z += 12) zs.push(z);
    const y = (z) => y0 - 0.0045 * (z - 6), free = zs.map((z) => { let far = 110; while (far < 420 && ground(side * far, z) < y(z) - 5) far += 2; return far - 7; });   // how far out the rock leaves room
    const room = free.map((_, k) => Math.min(TOP.x, ...free.slice(Math.max(0, k - 1), k + 2))); let x = from; const xs = room.map((r) => (x = Math.min(x + 9, r)));
    for (let k = xs.length - 2; k >= 0; k--) xs[k] = Math.min(xs[k], xs[k + 1] + 9);
    const path = [[side * from, y0, 6], ...zs.map((z, k) => [side * xs[k], y(z), z]), [side * TOP.x, y(last), last]]; return { side, path: ease(path) }; });
}
const ease = (p) => { let q = p; for (let k = 0; k < 3; k++) q = q.map((v, i) => (i === 0 || i === q.length - 1 ? v : [(q[i - 1][0] + 2 * v[0] + q[i + 1][0]) / 4, v[1], v[2]])); return q; };
