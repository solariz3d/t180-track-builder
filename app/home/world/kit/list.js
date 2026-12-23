// app/home/world/kit/list.js: WHERE EACH REPEATED THING STANDS, as plain data: no three.js, nothing that JSON would lose. The hub draws it (pack.js) and anything else that
// must put the same things on the same spots reads the same rows.
//
//   { masters: { palm: { mirrored: false } },
//     rows: [{ of: 'palm', at: [x, y, z], turn: [x, y, z, w], size: [x, y, z], tone: 3 }] }
//
//   of     which master     at  metres, in the frame its place is built in     turn  a quaternion, so a rock can lie on its side     size  a share of the master's own, a way each
//   tone   what a copy's own shade is drawn by: a whole number for the kit's surfaces, or up to four numbers for a material that reads more. It is IN THE ROW: a copy that is
//          left out, or drawn by another list, never changes the shade of the rest
//   rise   (seldom) metres up for a metre along its own x: a length of wall that follows a slope while its ends stay upright
//
//   listOf({ palm: places, rock_m: { places, tile, mirrored: true } })   places as kit.many() takes them ({ x, y, z, yaw, scale }), and also turn, size, tone, rise; or Matrix4s.
//                          Where no tone is given it is the copy's number in its square of `tile` metres, the shade kit.many() gives it with the same tile
//   checked(list)          the list itself, or an error that names the row and what is wrong with it
//   matrixOf(row)          its sixteen numbers, column by column: the one place where a row becomes a spot. Every reader goes through it
//   squares(rows, tile)    the rows by squares of `tile` metres      parts(rows, n)   in at most n lists by place: the longest is halved until there are n
//
// MIRRORED. A copy that is flipped (a size below 0, a matrix that turns left into right) would show its faces inside out. It is refused, unless its master is a mirrored one:
// a model of its own, flipped in x and its faces put right. The row then says where that model stands, and its size is above 0 like any other.
const fail = (why) => { throw new Error(`kit list: ${why}`); }, finite = (v, n) => Array.isArray(v) && v.length === n && v.every(Number.isFinite);

// sixteen numbers taken apart: where, turned how, how large. A flipped one has a size below 0 in x
function apart(e, who) {
  if (!finite(e, 16)) fail(`${who}: its matrix has a number that is not finite`);
  const col = (c) => [e[c * 4], e[c * 4 + 1], e[c * 4 + 2]], [X, Y, Z] = [0, 1, 2].map(col), size = [X, Y, Z].map((v) => Math.hypot(...v)); if (size.some((s) => !(s > 0))) fail(`${who} has no size one way`);
  if (X[0] * (Y[1] * Z[2] - Y[2] * Z[1]) - X[1] * (Y[0] * Z[2] - Y[2] * Z[0]) + X[2] * (Y[0] * Z[1] - Y[1] * Z[0]) < 0) size[0] = -size[0];
  const [a, b, c] = [X, Y, Z].map((v, i) => v.map((q) => q / size[i])), dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2]; if (Math.max(Math.abs(dot(a, b)), Math.abs(dot(b, c)), Math.abs(dot(a, c))) > 1e-4) fail(`${who} is pulled out of square: only rise can say that`);
  const [m00, m10, m20] = a, [m01, m11, m21] = b, [m02, m12, m22] = c, t = m00 + m11 + m22; let q;
  if (t > 0) { const s = 2 * Math.sqrt(t + 1); q = [(m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, s / 4]; }
  else if (m00 > m11 && m00 > m22) { const s = 2 * Math.sqrt(1 + m00 - m11 - m22); q = [s / 4, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]; }
  else if (m11 > m22) { const s = 2 * Math.sqrt(1 + m11 - m00 - m22); q = [(m01 + m10) / s, s / 4, (m12 + m21) / s, (m02 - m20) / s]; }
  else { const s = 2 * Math.sqrt(1 + m22 - m00 - m11); q = [(m02 + m20) / s, (m12 + m21) / s, s / 4, (m10 - m01) / s]; }
  return { at: [e[12], e[13], e[14]], turn: q, size };
}

export function listOf(groups) {
  const masters = {}, rows = [];
  for (const [of, g] of Object.entries(groups)) { const { places, tile = 160, mirrored = false } = Array.isArray(g) ? { places: g } : g, counts = new Map(); if (!Array.isArray(places)) fail(`${of} has no places`); if (!(tile > 0)) fail(`${of}: a square of ${tile} m`);
    masters[of] = { mirrored };
    places.forEach((p, i) => { const who = `${of} ${i}`, r = p.isMatrix4 ? { of, ...apart([...p.elements], who) } : { of, at: [p.x, p.y ?? 0, p.z], turn: p.turn ? [...p.turn] : [0, Math.sin((p.yaw ?? 0) / 2), 0, Math.cos((p.yaw ?? 0) / 2)], size: Array.isArray(p.size) ? [...p.size] : [1, 1, 1].map(() => p.size ?? p.scale ?? 1) };
      if (p.rise) r.rise = p.rise;
      // a flip in y is a flip in x turned half round z, and so on: said in x, it is what the mirrored master already is
      const flips = r.size.map((s) => s < 0); if (flips.filter(Boolean).length % 2) { if (!mirrored) fail(`${who} is mirrored and "${of}" is not a mirrored master: it would turn inside out`); }
      if (flips.some(Boolean)) { const [x, y, z, w] = r.turn, k = r.size.map((s) => (s < 0 ? -1 : 1)), odd = k[0] * k[1] * k[2], h = [k[0] * odd, k[1], k[2]];   // h: what is left when the flip in x is taken out: nothing, or half a turn about one axis
        const half = h[0] < 0 ? (h[1] < 0 ? 2 : 1) : h[1] < 0 ? 0 : -1; if (half === 0) r.turn = [w, z, -y, -x]; if (half === 1) r.turn = [-z, w, x, -y]; if (half === 2) r.turn = [y, -x, w, -z]; r.size = r.size.map(Math.abs); if (r.rise && h[0] < 0) r.rise = -r.rise; }
      const key = `${Math.floor(r.at[0] / tile)},${Math.floor(r.at[2] / tile)}`, n = counts.get(key) || 0; counts.set(key, n + 1); r.tone = p.tone === undefined ? n : Array.isArray(p.tone) ? [...p.tone] : p.tone; rows.push(r); }); }
  return checked({ masters, rows });
}

export function checked(list) {
  if (!list || !list.masters || !Array.isArray(list.rows)) fail('it needs masters and rows');
  list.rows.forEach((r, i) => { const who = `row ${i} (${r && r.of})`; if (!r || !Object.hasOwn(list.masters, r.of)) fail(`${who} is of no master in the list`);
    for (const [k, n] of [['at', 3], ['turn', 4], ['size', 3]]) if (!finite(r[k], n)) fail(`${who}: ${k} is not ${n} finite numbers (${r[k]})`);
    if (Math.abs(Math.hypot(...r.turn) - 1) > 1e-4) fail(`${who}: its turn is not one (${r.turn})`);
    if (r.size.some((s) => !(s > 0))) fail(`${who}: its size is not above 0 (${r.size}); a mirrored copy stands on a mirrored master`);
    const t = Array.isArray(r.tone) ? r.tone : [r.tone]; if (!t.length || t.length > 4 || !t.every(Number.isFinite)) fail(`${who}: its tone is not one to four finite numbers (${r.tone})`);
    if (r.rise !== undefined && (!Number.isFinite(r.rise) || r.turn[0] || r.turn[2])) fail(`${who}: rise is a finite number, for a thing that stands upright`); });
  return list;
}

export function matrixOf({ at, turn: [x, y, z, w], size: [a, b, c], rise = 0 }) {
  return [(1 - 2 * (y * y + z * z)) * a, 2 * (x * y + z * w) * a + rise * a, 2 * (x * z - y * w) * a, 0, 2 * (x * y - z * w) * b, (1 - 2 * (x * x + z * z)) * b, 2 * (y * z + x * w) * b, 0,
    2 * (x * z + y * w) * c, 2 * (y * z - x * w) * c, (1 - 2 * (x * x + y * y)) * c, 0, ...at, 1];
}

export function squares(rows, tile) { const m = new Map(); for (const r of rows) { const k = `${Math.floor(r.at[0] / tile)},${Math.floor(r.at[2] / tile)}`; if (!m.has(k)) m.set(k, []); m.get(k).push(r); } return [...m.values()]; }

export function parts(rows, n = 1) {
  if (!(n >= 1)) fail(`${n} lists`); const span = (l, k) => { let lo = Infinity, hi = -Infinity; for (const r of l) { lo = Math.min(lo, r.at[k]); hi = Math.max(hi, r.at[k]); } return [hi - lo, (lo + hi) / 2, k]; }, long = (l) => [span(l, 0), span(l, 2)].sort((a, b) => b[0] - a[0])[0];
  const out = rows.length ? [rows] : [];
  while (out.length < n) { const [i, [size, mid, k]] = out.map((l, j) => [j, long(l)]).sort((a, b) => b[1][0] - a[1][0])[0] || [0, [0]]; if (!(size > 0)) break; out.splice(i, 1, out[i].filter((r) => r.at[k] <= mid), out[i].filter((r) => r.at[k] > mid)); }
  return out;
}
