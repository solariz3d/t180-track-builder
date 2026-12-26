// app/home/world/areas/cave/rock.js: THE ROCK BEHIND A MOUTH, for the two places that live inside it (cave, cliffs): walls and roof broken in shells and beds,
// a floor with its scree, a hole through the roof, and the light that reaches in. All in the area's own frame (plan.js): z 0 the mouth, -z into the rock.
//
//   noise3(x, y, z)                  smooth, -1 to 1
//   makeShell(THREE, { mouth, land, depth, na, nd, fresh, dark, seed })   -> { geometry, roofAt(x, z), wallAt(z) }     walls, roof and back in one surface
//   makeBack(THREE, { mouth, depth, fresh, dark, seed, knit })            the face at the back. knit: its head runs on up through the roof in buttresses; without it the top edge hangs free under a roof as low as the dwellings'
//   makeFloor(THREE, { mouth, depth, step, relief, scree, worn })         -> { geometry, at(x, z) }
//   makeShaft(THREE, { shaft, roofAt, land, seed })                       the sides of the hole, from the roof up to the ground above
//   roomLight({ TSL, ctx, kit, mouth, S, dim, sun, sky, bounce, lamps })  what a kit surface takes as its `shadow`: S's own shadow, and the light of the room. bounce(P): how much of the sunlit ground's light comes back up there (left out: all)
//
// THE LIGHT. The kit lights a piece with the open sky and with the sun the land lets through, and in here the land knows only the mesa's top. So every shape in
// a room has its red mask (open sky) turned down by `dim` (inRoom), which takes the kit's own sky off it, and roomLight adds what is really there: the
// daylight of the mouth, the sun where it gets in, the lamps.
const hash = (i, j, k) => { let t = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1440662683); t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
const ease = (t) => t * t * (3 - 2 * t), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), step = (a, b, x) => ease(clamp((x - a) / (b - a)));
export function noise3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = ease(x - i), v = ease(y - j), w = ease(z - k), h = (a, b, c) => hash(i + a, j + b, k + c), l = (a, b, t) => a + (b - a) * t;
  return 2 * l(l(l(h(0, 0, 0), h(1, 0, 0), u), l(h(0, 1, 0), h(1, 1, 0), u), v), l(l(h(0, 0, 1), h(1, 0, 1), u), l(h(0, 1, 1), h(1, 1, 1), u), v), w) - 1;
}
// bowls a slab left when it fell: deepest at each one's middle, a sharp edge where two meet. 0 to 1
function bowls(u, v, size, seed) {
  const i = Math.floor(u / size), j = Math.floor(v / size); let best = 0;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const x = (i + a + hash(i + a, j + b, seed)) * size, y = (j + b + hash(i + a, j + b, seed + 1)) * size, r = size * (0.75 + 0.55 * hash(i + a, j + b, seed + 2)), d = ((u - x) ** 2 + (v - y) ** 2) / (r * r);
    if (d < 1) best = Math.max(best, 1 - d); }
  return best;
}
// the room's section at a share t of its depth, as landdraw.js has it, but open to the very back: the back wall is a face of its own (makeBack)
export const sizeAt = (p, t) => { const o = p.opening; return p.shaft ? [o.w * (1 + 0.42 * Math.sin(Math.PI * Math.min(1, t * 1.05))), o.h * (1 + 0.36 * Math.sin(Math.PI * Math.min(1, t * 1.1)))] : [o.w * (1 - 0.12 * t * t), o.h * (1 - 0.62 * t * t)]; };

// how a wall breaks: in beds of uneven thickness, each bed in blocks between upright joints, every block standing a little further in or out than the next, with a
// dark gap between. The same again at under half the size. Metres the face stands proud, 0 to about 2.3
function blocks(u, y, w, seed) { const q = y / (w * 0.62) + 0.55 * noise3(y * 0.11 / w * 5, seed, 1), i = Math.floor(q), f = q - i, wide = w * (0.75 + 0.8 * hash(i, 3, seed)), p = u / wide + 7.3 * hash(i, 5, seed) + 0.12 * noise3(y * 0.4, i, seed), j = Math.floor(p), g = p - j; return [hash(i, j, seed + 6), Math.min(Math.min(f, 1 - f) * w * 0.62, Math.min(g, 1 - g) * wide)]; }
export function crag(u, y, seed) { const [a, ea] = blocks(u + 0.8 * noise3(u * 0.13, y * 0.13, seed), y + 0.6 * noise3(u * 0.09, y * 0.1, seed + 1), 6.4, seed), [b, eb] = blocks(u, y, 2.6, seed + 31); return 1.75 * Math.pow(a, 1.2) + 0.55 * b - 0.75 * (1 - step(0, 0.7, ea)) - 0.25 * (1 - step(0, 0.5, eb)); }
// a roof comes away in slabs: the bowls in steps, each with its own sharp rim
const slabs = (k, n = 5) => { const q = k * n, i = Math.floor(q); return (i + step(0.72, 1, q - i)) / n; };

// The shell is the long one (a sixteenth of a second for the dwellings'), so it is written to be made a row at a time: each `yield` is a place to stop.
// makeShell runs it through in one go; makeShellInSteps awaits rest() at every stop, so a loader can hand the frame back. The rock is the same either way
// (the lip, cave/lip.js, is made the same two ways)
export const whole = (steps) => { let r = steps.next(); while (!r.done) r = steps.next(); return r.value; };
export async function inSteps(steps, rest) { let r = steps.next(); while (!r.done) { await rest(); r = steps.next(); } return r.value; }
export function makeShell(THREE, o) { return whole(shellSteps(THREE, o)); }
export const makeShellInSteps = (THREE, o, rest) => inSteps(shellSteps(THREE, o), rest);
function* shellSteps(THREE, { mouth, depth = mouth.place.opening.depth, na = 230, nd = 165, fresh = null, dark = null, seed = 1, rough = 1, lean = 1.5 }) {
  const p = mouth.place, o = p.opening, W1 = na + 1, count = W1 * (nd + 1), pos = new Float32Array(count * 3), uv = new Float32Array(count * 2), dent = new Float32Array(count), ix = [];
  const archOf = (h, w, arch, x) => { const t = Math.abs(x) / (w / 2); if (t >= 1) return 0; const k = Math.max(0, (t - (1 - arch)) / arch); return h * Math.sqrt(1 - k * k); };
  const ring = []; // each depth's section at even steps of its own length, so no triangle is a sliver
  for (let j = 0; j <= nd; j++) { if (j % 4 === 3) yield; const t = Math.pow(j / nd, 1.1), z = -0.8 - t * (depth - 0.8), [W, H] = sizeAt(p, t), arch = o.arch + (1 - o.arch) * t, n = 400, q = [[W / 2, 0]];
    for (let i = 1; i < n; i++) { const x = W / 2 * Math.cos(i / n * Math.PI); q.push([x, archOf(H, W, arch, x)]); } q.push([-W / 2, 0]);
    const s = [0]; for (let i = 1; i <= n; i++) s.push(s[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
    const row = []; let k = 0; for (let i = 0; i <= na; i++) { const at = s[n] * i / na; while (k < n - 1 && s[k + 1] < at) k++; const f = clamp((at - s[k]) / Math.max(1e-6, s[k + 1] - s[k])); row.push([q[k][0] + (q[k + 1][0] - q[k][0]) * f, q[k][1] + (q[k + 1][1] - q[k][1]) * f, z, at - s[n] / 2]); }
    ring.push({ row, W, H }); }
  const P = (i, j) => ring[j].row[i];
  for (let j = 0; j <= nd; j++) for (let i = 0; i <= na; i++) {
    if (i === 0) yield;
    const c = P(i, j), a = P(Math.max(0, i - 1), j), b = P(Math.min(na, i + 1), j), e = P(i, Math.max(0, j - 1)), f = P(i, Math.min(nd, j + 1)), T = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], D = [f[0] - e[0], f[1] - e[1], f[2] - e[2]];
    let n = [T[1] * D[2] - T[2] * D[1], T[2] * D[0] - T[0] * D[2], T[0] * D[1] - T[1] * D[0]]; const l = Math.hypot(...n) || 1; n = n.map((v) => v / l); if (n[0] * c[0] + n[1] * (c[1] - ring[j].H * 0.3) + n[2] * (-(depth * 0.5) - c[2]) * -0.2 < 0) n = n.map((v) => -v);   // out of the room
    // how far the rock is set back here: big shells, small ones, the beds on the walls, grain
    const u = c[3], v = c[2], wall = 1 - Math.min(1, Math.abs(n[1]) * 1.15), big = bowls(u + 5 * noise3(u * 0.05, v * 0.05, seed), v, 23, seed), mid = bowls(u, v + 40, 8.5, seed + 9), small = bowls(u + 11, v, 3.4, seed + 21);
    const grain = noise3(c[0] * 0.42, c[1] * 0.8, c[2] * 0.42) * 0.28;
    const d = rough * (slabs(big) * 3.3 + slabs(mid, 3) * 0.95 * (0.4 + big) + small * 0.3 * (1 - wall) + (1.2 - crag(v + 0.35 * c[0] * (1 - wall), c[1] + 1.2 * noise3(c[0] * 0.03, 3, c[2] * 0.03), seed)) * wall + grain) - 0.7, edge = step(0, 7, j ? -c[2] : 0), foot = step(0, 1.6, c[1]) * 0.8 + 0.2;
    const k = 3 * (j * W1 + i), g = d * edge * (i === 0 || i === na ? 0.2 : foot); dent[j * W1 + i] = d; pos[k] = c[0] + n[0] * g; pos[k + 1] = i === 0 || i === na ? -0.6 : Math.max(0.05, c[1] + n[1] * g); pos[k + 2] = c[2] + n[2] * g * step(0, 14, -c[2]);
    // the front edge lies just behind the land's own leaning face, as landdraw.js has it
    if (-c[2] < 9) { const h = Math.min(1, pos[k + 1] / (p.shelf.top - p.y)); let lo = 0, hi = 1; for (let m = 0; m < 14; m++) { const q = (lo + hi) / 2; if (q * q * (3 - 2 * q) < h) lo = q; else hi = q; } pos[k + 2] -= (7 * lo + (pos[k + 1] > 0 ? 0.7 : 0)) * (1 - step(0, 9, -c[2])); }
  }
  // metres of rock along both ways of the surface
  for (let j = 0; j <= nd; j++) for (let i = 0; i <= na; i++) { const k = j * W1 + i, q = 2 * k, D = (a, b) => Math.hypot(pos[3 * a] - pos[3 * b], pos[3 * a + 1] - pos[3 * b + 1], pos[3 * a + 2] - pos[3 * b + 2]); uv[q + 1] = P(i, j)[3]; uv[q] = j ? uv[2 * (k - W1)] + D(k, k - W1) : 0; }
  for (let j = 1; j <= nd; j++) { let m = 0; for (let i = 0; i <= na; i++) m += uv[2 * (j * W1 + i)]; m /= W1; for (let i = 0; i <= na; i++) { const q = 2 * (j * W1 + i); uv[q] = uv[q] * 0.35 + m * 0.65; } }
  // the points beside a hole are drawn onto its rim, or its edge would be a stair of whole squares
  if (fresh && fresh.rim) for (let k = 0; k < count; k++) if (pos[3 * k + 1] > 20) { const q = fresh.rim(pos[3 * k], pos[3 * k + 2]); if (q) { pos[3 * k] = q[0]; pos[3 * k + 2] = q[1]; } }
  const inHole = (x, z) => fresh && fresh.hole && fresh.hole(x, z);
  for (let j = 0; j < nd; j++) for (let i = 0; i < na; i++) { const a = j * W1 + i, b = a + 1, c = a + W1, d = c + 1, mx = (pos[3 * a] + pos[3 * d]) / 2, my = (pos[3 * a + 1] + pos[3 * d + 1]) / 2, mz = (pos[3 * a + 2] + pos[3 * d + 2]) / 2; if (my > 20 && inHole(mx, mz)) continue; ix.push(a, b, c, b, d, c); }
  const col = new Float32Array(count * 4);
  for (let j = 0; j <= nd; j++) for (let i = 0; i <= na; i++) { if (i === 0) yield; const k = j * W1 + i; let mean = 0, m = 0; for (let a = -4; a <= 4; a += 2) for (let b = -4; b <= 4; b += 2) { const r = j + a, s = i + b; if (r < 0 || r > nd || s < 0 || s > na) continue; mean += dent[r * W1 + s]; m++; }
    const x = pos[3 * k], y = pos[3 * k + 1], z = pos[3 * k + 2], hollow = dent[k] - mean / m, ao = clamp(0.84 - hollow * 0.6, 0.15, 1) * (0.55 + 0.45 * step(0, 3.5, y));
    col.set([ao, fresh ? clamp(fresh.at(x, y, z)) : 0, dark ? clamp(dark(x, y, z, noise3)) : 0, 1], 4 * k); }
  // a flange round the front edge, sloping back behind the land's own face: no sky shows where the two do not quite meet. lean: metres it falls back, more where the land's face does
  const all = (a, more) => { const o = new Float32Array(a.length + more.length); o.set(a); o.set(more, a.length); return o; }, fp = [], fu = [], fc = [];
  for (let i = 0; i <= na; i++) { const x = pos[3 * i], y = pos[3 * i + 1], l = Math.hypot(x, y - 6) || 1, side = i < na / 2 ? 1 : -1, low = y < 6; fp.push(x + (low ? side : x / l) * 8, y + (low ? 0 : (y - 6) / l * 8), pos[3 * i + 2] - lean); fu.push(uv[2 * i] - 8, uv[2 * i + 1]); fc.push(0.12, 0, 1, 1); }
  for (let i = 0; i < na; i++) { const a = count + i, b = a + 1, c = i, d = c + 1; ix.push(a, b, c, b, d, c); }
  yield;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(all(pos, fp), 3)); g.setAttribute('uv', new THREE.BufferAttribute(all(uv, fu), 2)); g.setAttribute('color', new THREE.BufferAttribute(all(col, fc), 4)); g.setIndex(ix); g.computeVertexNormals();
  // which way the triangles face: into the room
  const N = g.attributes.normal, mid = (nd >> 1) * W1 + (na >> 1); if (N.getY(mid) > 0) { g.index.array.reverse(); g.computeVertexNormals(); }
  const roofAt = (x, z) => { const t = clamp((-z - 0.8) / (depth - 0.8)), j = Math.min(nd, Math.round(Math.pow(t, 1 / 1.1) * nd)); let y = 0, best = 1e9; for (let i = 0; i <= na; i++) { const k = 3 * (j * W1 + i), d = Math.abs(pos[k] - x) + (pos[k + 1] < 6 ? 50 : 0); if (d < best) { best = d; y = pos[k + 1]; } } return y; };
  return { geometry: g, roofAt, halfAt: (z) => sizeAt(p, clamp(-z / depth))[0] / 2 };
}

// the back wall: a rough face with its corners drawn in toward the room, so it meets walls and roof in rock and not in a line
export function makeBack(THREE, { mouth, depth, fresh = null, dark = null, seed = 1, cell = 1.1, knit = 0 }) {
  const [W, H] = sizeAt(mouth.place, 1), w = W + 10, h = H + 9, tall = h + 11 * knit, nx = Math.ceil(w / cell), ny = Math.ceil(tall / cell), V = nx + 1, pos = [], uv = [], col = [], ix = [], dent = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = -w / 2 + w * i / nx, y = -0.6 + tall * j / ny, r = Math.max(Math.abs(x) / (w / 2), knit ? 0 : y / h) + 0.13 * noise3(x * 0.07, y * 0.07, seed + 8) + 0.05 * noise3(x * 0.21, y * 0.21, seed), d = bowls(x + 4 * noise3(x * 0.06, y * 0.06, seed), y, 19, seed + 3) * 3.4 + bowls(x, y + 30, 7, seed + 5) * 0.9 + (1.2 - crag(x, y + noise3(x * 0.04, 1, 1), seed + 2)) + 0.2 * noise3(x * 0.5, y * 0.9, 4);
    let z = -depth - d + 1.5 + 3.5 * noise3(x * 0.045, y * 0.05, seed + 2) + 13 * Math.pow(clamp((r - 0.45) / 0.55), 2);
    if (knit) { const up = step(H * 0.3, H * 0.85, y), out = 2.6 + 5.5 * noise3(x * 0.06, y * 0.03, seed + 11) + 3 * noise3(x * 0.19, y * 0.1, seed + 12); z += knit * up * out; z = Math.max(z, -depth + 1.2 - (1 - up) * 9); }   // never behind the roof's own last edge
    dent.push(d); pos.push(x, y, z); uv.push(x, y); }
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const k = j * V + i; let m = 0, c = 0; for (let a = -4; a <= 4; a += 2) for (let b = -4; b <= 4; b += 2) { const r = j + a, s = i + b; if (r < 0 || r > ny || s < 0 || s > nx) continue; m += dent[r * V + s]; c++; } const [x, y, z] = pos.slice(3 * k, 3 * k + 3); col.push(clamp(0.86 - (dent[k] - m / c) * 0.42, 0.22, 1) * (0.55 + 0.45 * step(0, 3.5, y)), fresh ? clamp(fresh.at(x, y, z)) : 0, dark ? clamp(dark(x, y, z, noise3)) : 0, 1); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * V + i, b = a + 1, c = a + V, d = c + 1; ix.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

export function makeFloor(THREE, { mouth, depth, cell = 1.6, relief = 0.25, scree = 2.6, worn = null, seed = 5, front = 3.2 }) {
  const half = (z) => sizeAt(mouth.place, clamp(-z / depth))[0] / 2, nz = Math.ceil((depth + front) / cell), nx = 72, pos = [], uv = [], col = [], ix = [];
  const at = (x, z) => { if (z > -1) return 0.29 * step(3, 0.2, z) + 0.05 - 0.12 * step(front - 2.5, front, z + 2.4 * noise3(x * 0.13, 7, seed) + 0.8 * noise3(x * 0.6, 3, seed)) + (z < 3 ? 0.05 : 0.02) * noise3(x * 0.3, z * 0.3, seed); const e = half(z) - Math.abs(x), back = depth + z, m = Math.min(e, back), in4 = step(0, 9, -z), fan = scree * (0.65 + 0.5 * noise3(x * 0.07, z * 0.07, seed)) * Math.pow(clamp(1 - m / 9), 2);
    return 0.3 + in4 * (relief * (noise3(x * 0.09, z * 0.09, seed) + 0.4 * noise3(x * 0.4, z * 0.4, seed + 1) + 0.6) * step(1, 8, m + 4) + fan); };
  for (let j = 0; j <= nz; j++) { const z = front - j / nz * (depth + front - 0.5), w = half(z) + 1.2; for (let i = 0; i <= nx; i++) { const x = -w + 2 * w * i / nx, y = at(x, z), m = Math.min(w - Math.abs(x), depth + z); pos.push(x, y, z); uv.push(x, -z); col.push(clamp(0.35 + 0.65 * step(-1, 7, m)), 0, worn ? clamp(worn(x, z, noise3)) : 0, 1); } }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; ix.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(ix); g.computeVertexNormals();
  return { geometry: g, at, half };
}

// a bench of rock left standing on a floor: a broken face along a line of points [x, z] (the open side on the left of the way it runs), and a flat top behind it
export function makeBench(THREE, { line, back, h, seed = 7, cell = 0.7 }) {
  const curve = new THREE.CatmullRomCurve3(line.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'), n = Math.ceil(curve.getLength() / cell), P = curve.getSpacedPoints(n), up = Math.ceil((h + 0.8) / 0.45), rows = up + 4, V = rows + 1, pos = [], col = [], uv = [], ix = [];
  P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l, u = i * cell, top = h + 0.35 * noise3(u * 0.12, 4, seed);
    for (let j = 0; j <= rows; j++) { const t = Math.min(1, j / up), y = -0.8 + (top + 0.8) * t, d = crag(u, y + 3, seed) * 1.25 - 0.9 - 0.8 * t * t + 1.1 * noise3(u * 0.11, 2, seed) - (t > 0.8 ? 0.9 * Math.max(0, noise3(u * 0.35, 9, seed)) : 0), inn = j > up ? [0, 0.5, 1.4, 2.8, 4.6][j - up] : 0, k = d - inn; pos.push(p.x + nx * k, j > up ? top - 0.05 * (j - up) + 0.08 * noise3(u * 0.5, j, seed) : y, p.z + nz * k); uv.push(u, y); col.push(clamp(0.5 + 0.5 * t - (j < up ? (0.9 - d) * 0.12 : 0), 0.2, 1), j === up || j === up - 1 ? 0.3 : 0.05, Math.max(0, 0.5 * noise3(u * 0.3, y * 0.05, seed)), 1); } });
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) { const a = i * V + j, b = a + 1, c = a + V, d = c + 1; ix.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(ix); g.computeVertexNormals();
  const m = (n >> 1) * V + rows; if (g.attributes.normal.getY(m) < 0) { g.index.array.reverse(); g.computeVertexNormals(); }
  // the top, a little under the face's own rim
  const x0 = Math.min(...line.map((p) => p[0])) + 2, x1 = Math.max(...line.map((p) => p[0])), z1 = Math.max(...line.map((p) => p[1])) - 2.6, t = new THREE.PlaneGeometry(x1 - x0, z1 - back, Math.ceil((x1 - x0) / 2), Math.ceil((z1 - back) / 2)).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, h - 0.16, (z1 + back) / 2), q = t.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) + 0.1 * noise3(q.getX(i) * 0.3, q.getZ(i) * 0.3, seed)); t.computeVertexNormals();
  t.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: q.count }, () => [0.8, 0, 0, 1]).flat(), 4)); for (let i = 0; i < q.count; i++) t.attributes.uv.setXY(i, q.getX(i), -q.getZ(i)); return { face: g, top: t };
}

// the sides of the hole: torn wide where the roof gave way, and up to the ground, whose own edge is a circle of radius shaft.r. land(x, z): the ground's height
export function makeShaft(THREE, { shaft, roofAt, land, seed = 3, flare = 5 }) {
  const n = 72, m = 14, pos = [], uv = [], col = [], ix = [];
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = (i % n) / n * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), top = land(shaft.x + (shaft.r + 1.2) * c, shaft.z + (shaft.r + 1.2) * s) + 0.12, t = j / m;
    const wild = noise3(c * 2.2 + 5, s * 2.2, t * 2.5 + seed) * 1.9 + noise3(c * 6, s * 6, t * 7 + seed) * 0.8, r = shaft.r + 0.9 + (flare * Math.pow(1 - t, 1.6)) + Math.abs(wild) * Math.sin(Math.PI * Math.min(1, t * 1.08)) + (t > 0.98 ? 1.6 : 0);
    const low = roofAt(shaft.x + (shaft.r + flare) * c, shaft.z + (shaft.r + flare) * s) - 1.2, y = low + (top - low) * Math.min(1, t * 1.04);
    pos.push(shaft.x + r * c, y, shaft.z + r * s); uv.push(a * shaft.r, y); col.push(0.75 + 0.25 * t, 0.9, clamp(0.55 - t * 0.8 + 0.3 * noise3(c * 3, s * 3, 9)), 1); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; ix.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

// turns a shape's red mask down for a room (once per shape: a file's parts are shared)
export function inRoom(part, dim) { for (const p of part.prims) { const c = p.geometry.attributes.color; if (p.geometry.userData.dim) continue; p.geometry.userData.dim = dim; const top = c.normalized && c.array.BYTES_PER_ELEMENT < 4 ? 1 : 1; for (let i = 0; i < c.count; i++) c.setX(i, c.getX(i) * dim * top); c.needsUpdate = true; } return part; }

// roomLight -> an object with the kit shadow's own face. sun(P): the share of the sun that gets in at a point (a node); sky(P, N): how much of the mouth's daylight;
// lamps [{ at: [x, y, z] own frame, to: [x, y, z] | null, colour, power, reach, night }]: burning all day unless night is set
export function roomLight({ TSL, THREE, ctx, mouth, S, dim, sun, sky, bounce = null, extra = null, lamps = [] }) {
  const { vec3, float, dot, normalize, length, smoothstep, attribute, mix } = TSL, U = ctx.light.U, p = mouth.place, a = (90 - p.heading) * Math.PI / 180, M = new THREE.Matrix4().makeRotationY(a).setPosition(p.x, p.y, p.z), W = (q) => new THREE.Vector3(...q).applyMatrix4(M);
  const list = lamps.map((l) => { const at = W(l.at), to = l.to ? W(l.to).sub(at).normalize() : null; return { ...l, at, to }; });
  const lampsOn = (P, N, _, known = null) => {   // known: the lamps' share, where it is worked out already
    const ao = attribute('color', 'vec4').x.div(dim).min(1), open = sky(P, N), back = vec3(0.29, 0.18, 0.12).mul(U.oSun).mul(1.05), day = vec3(U.oAmb).add(bounce ? back.mul(bounce(P)) : back);
    let sum = day.mul(open).mul(ao);
    const s = sun(P); sum = sum.add(vec3(U.sunCol).mul(U.oSun).mul(dot(N, vec3(U.toSun)).max(0)).mul(s).mul(S ? S.at(P, N) : float(1)));
    if (extra) sum = sum.add(extra(P, N, ao));
    return sum.add(known || lit(P, N, ao)); };
  // the lamps alone
  const lit = (P, N, ao = attribute('color', 'vec4').x.div(dim).min(1)) => { let sum = vec3(0);
    for (const l of list) { const v = vec3(l.at.x, l.at.y, l.at.z).sub(P), d = length(v), L = v.div(d.max(0.05)), k = smoothstep(l.reach, l.reach * 0.25, d); let q = vec3(...(l.colour || [1, 0.78, 0.5])).mul(l.power).mul(k).mul(dot(N, L).mul(0.88).add(0.12).max(0)).div(d.mul(d).add(l.soft || 6));
      if (l.to) { const c = dot(L.negate(), vec3(l.to.x, l.to.y, l.to.z)); q = q.mul(smoothstep(l.wide ?? 0.45, 0.92, c).mul(0.94).add(0.06)); }
      if (l.night) q = q.mul(smoothstep(0.35, 0.8, U.night)); sum = sum.add(q.mul(ao.mul(0.6).add(0.4))); }
    return sum; };
  const o = { dim, at: (P, N) => (S ? S.at(P, N) : float(1)), lampsOn, lit, lamps: list };
  if (S) Object.defineProperty(o, 'later', { get: () => S.later, set: (v) => { S.later = v; } }); return o;
}
