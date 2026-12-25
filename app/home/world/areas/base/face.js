// app/home/world/areas/base/face.js: THE ROCK THE HANGARS GO INTO. The land is a sheet of heights, so nothing can be hollow in it: this face stands in front of the
// land's own cut wall, with a hole for each vault, and hides what is between. The area's own metres (plan.js).
//   HANGARS [{ x, kind }]   FACE_Z      where each vault's mouth stands, and the plane their origins lie in
//   faceGeometry(THREE)     its shape alone; faceSteps the same as steps to be run one by one
//   buildFace(ctx, rest)    -> a promise of { mesh, tris }     rest(): awaited between rows, since the hub is drawing meanwhile
import { noise, sheet, rockMaterial } from '../grandstand/rock.js';
import { whole, inSteps } from '../cave/rock.js';

export const FACE_Z = -560, HANGARS = [{ x: -186, kind: 'shut' }, { x: 60, kind: 'open' }, { x: 306, kind: 'shut' }];
const X0 = -324, X1 = 446, BACK = -627, HALF = 39.8, CROWN = 24.4;
const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// a vault's outline, a little squarer than an ellipse: 1 on it
const arch = (dx, y) => Math.pow(Math.pow(Math.abs(dx) / HALF, 2.4) + Math.pow(Math.max(0, y) / CROWN, 2.4), 1 / 2.4);
const inside = (x, y) => { let e = 9; for (const h of HANGARS) e = Math.min(e, arch(x - h.x, y)); return e; };

export const faceGeometry = (THREE) => whole(faceSteps(THREE));
export function* faceSteps(THREE) {
  const nu = 308, H = []; for (let y = -1; y < 74; y += y < 34 ? 1.6 : 3) H.push(y);
  const nv = H.length + 5, V = [];
  for (let j = 0; j <= nv; j++) { yield; for (let i = 0; i <= nu; i++) {
    let x = X0 + (X1 - X0) * i / nu, y = H[Math.min(j, H.length - 1)], over = Math.max(0, j - H.length + 1);
    // pull the points nearest a vault on to its outline, so the hole's edge is clean and lies inside the shell
    for (const h of HANGARS) { const e = arch(x - h.x, y); if (y > 0 && e > 0.9 && e < 1.0) { x = h.x + (x - h.x) / e; y /= e; } }
    const ends = 1 - step(X0, X0 + 46, x) * step(X1, X1 - 46, x), block = Math.floor(x / 31 + 0.5 * noise(x * 0.03, 8, 8)), rim = 62 + 12 * noise(block * 2.7, 3, 1) + 1.2 * noise(x * 0.09, 5, 1), up = Math.min(1, y / rim);
    const bed = Math.floor((y + 2 * noise(x * 0.02, 1, 7)) / 6.3), ledge = 0.9 * noise(bed * 3.7, 1.5, x * 0.012) + 0.4 * noise(bed * 1.3, x * 0.05, 9), lean = 7 * up * up, crack = 2.6 * Math.pow(1 - Math.min(1, Math.abs(noise(x * 0.055, y * 0.006, 21)) * 5), 2), big = 4.5 * noise(x * 0.018, y * 0.012, 13) + 3.4 * noise(block * 1.9, 2, Math.floor(y / 19 + 0.6 * noise(block * 1.1, 4, 4)) * 1.7);
    const calm = Math.min(1, Math.max(0, (inside(x, y) - 1) * 4)), foot = 3.5 * Math.pow(Math.max(0, 1 - y / 5), 2) * (0.5 + 0.5 * noise(x * 0.12, 2, 2)) * calm;
    let z = FACE_Z - lean - (crack + ledge - big * 0.8) * (0.15 + 0.85 * calm) + foot; z += (BACK - z) * ends;
    if (y > rim) { over += (y - rim) / 7; y = rim; } if (over) { z += (BACK - 4 - z) * Math.min(1, over / 5); y += 1.5 * noise(x * 0.1, over, 4) * Math.min(1, over); }
    V.push([x, y, z]); } }
  yield;
  const W = nu + 1, geo = sheet(THREE, nu, nv, (i, j) => V[j * W + i], (i, j) => { const q = [V[j * W + i], V[j * W + i + 1], V[(j + 1) * W + i], V[(j + 1) * W + i + 1]], mx = q.reduce((s, p) => s + p[0], 0) / 4, my = q.reduce((s, p) => s + p[1], 0) / 4; return inside(mx, my) < 0.985; });
  return geo;
}

export async function buildFace(ctx, rest = async () => {}) {
  const geo = await inSteps(faceSteps(ctx.THREE), rest), mesh = new ctx.THREE.Mesh(geo, rockMaterial(ctx, { pale: 0.35 })); mesh.name = 'base-face';
  // light: once the place's lamps are known; y: the place's height in the world. The material it had is the caller's to let go: the far face (far.js) still wears it
  return { mesh, tris: geo.index.count / 3, light: (S, y) => { mesh.material = rockMaterial(ctx, { pale: 0.35, lamps: S, lampTop: [y + 12, y + 46] }); } };
}
