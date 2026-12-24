// tools/hub-stars.cjs: THE NIGHT SKY'S FILES, made again from their sources: app/home/world/assets/sky/ (drawn by app/home/world/outside/stars_draw.js).
//
//   node tools/hub-stars.cjs [cache folder]     Node 22 or newer, ffmpeg on the PATH, and the internet the first time. What is fetched is kept in the cache
//                                               folder (HUB_DOWNLOADS, else a folder in the system's temp), never in the repo
//
//   stars.bin      every star the eye can see (to magnitude 6.5): 'STR1', the count, then 6 bytes a star, brightest first (outside/stars.js reads it)
//   milkyway.dds   the Milky Way with its stars taken out, for the sky itself
//   soft.dds       the same, softened, with the bright stars as soft glows: for whatever mirrors the sky
//
// SOURCES. Stars: Wikidata, whose data is CC0 (https://www.wikidata.org/wiki/Wikidata:Licensing). The Milky Way: ESO's panorama by S. Brunier, CC BY 4.0
// (https://www.eso.org/public/images/eso0932a/, https://www.eso.org/public/copyright/): the credit "ESO/S. Brunier" stands in README.md and in the manifest.
//
// THE CHECK IN IT. The two sources know nothing of each other, so each proves the other: the panorama is turned until its bright dots lie under the brightest
// stars (it stands about 4 deg off the galactic frame), or this stops; and a star of magnitude 2 or brighter that is not burnt out white there is left out and
// named. (Fainter ones are not asked: among the dots of the Milky Way a wrong place finds one as easily as a right one.)
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const OUT = path.join(__dirname, '..', 'app/home/world/assets/sky'), D = Math.PI / 180, FAINT = 6.5;
const PANORAMA = 'https://cdn.eso.org/images/large/eso0932a.jpg', V_BAND = 'wd:Q4892529', B_BAND = 'wd:Q6746395';

// ---- the star list ----
async function ask(query) {   // a long answer can break off in the middle, so one that does not read whole is asked again
  let last; for (let k = 0; k < 5; k++) { try {
    const r = await fetch('https://query.wikidata.org/sparql', { method: 'POST', headers: { 'User-Agent': 'star-list-maker/1.0', Accept: 'application/sparql-results+json', 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'query=' + encodeURIComponent(query), signal: AbortSignal.timeout(58000) });
    if (!r.ok) throw new Error(`answered ${r.status}`); return JSON.parse(await r.text()).results.bindings; } catch (e) { last = e; await new Promise((ok) => setTimeout(ok, 2000 * (k + 1))); } }
  throw new Error(`Wikidata: ${last.message}`);
}
const idOf = (x) => x.value.split('/').pop();
async function threeAtATime(jobs) { let i = 0; await Promise.all([0, 1, 2].map(async () => { while (i < jobs.length) await jobs[i++](); })); }
const inParts = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n).map((q) => 'wd:' + q).join(' '));
async function fetchStars() {
  const found = {}, kinds = {}, names = {}, edges = [-3, 1.5, 2.5, 3.2, 3.7, 4.05, 4.3, 4.5, 4.7, 4.85, 5, 5.15, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 6, 6.08, 6.16, 6.24, 6.32, 6.4, FAINT], ids = new Set();
  const jobs = edges.slice(1).map((b, i) => async () => { for (const x of await ask(`SELECT DISTINCT ?s WHERE { ?m ps:P1215 ?v . hint:Prior hint:rangeSafe true . FILTER(?v >= ${edges[i].toFixed(2)} && ?v < ${b.toFixed(2)}) ?m pq:P1227 ${V_BAND} . ?s p:P1215 ?m }`)) ids.add(idOf(x.s)); });
  jobs.unshift(async () => { for (const x of await ask('SELECT DISTINCT ?s WHERE { ?a pq:P972 wd:Q499138 . ?s p:P528 ?a }')) ids.add(idOf(x.s)); });
  await threeAtATime(jobs); console.log(`Wikidata: ${ids.size} things to look at`);
  await threeAtATime(inParts([...ids], 700).map((v) => async () => { for (const x of await ask(`SELECT ?s ?k ?v WHERE { VALUES ?s { ${v} } { ?s p:P1215 ?a . ?a ps:P1215 ?v ; pq:P1227 ${V_BAND} BIND("V" AS ?k) } UNION { ?s p:P1215 ?a . ?a ps:P1215 ?v ; pq:P1227 ${B_BAND} BIND("B" AS ?k) } UNION { ?s p:P6257 ?a . ?a ps:P6257 ?v BIND("ra" AS ?k) } UNION { ?s p:P6258 ?a . ?a ps:P6258 ?v BIND("de" AS ?k) } UNION { ?s wdt:P215 ?v BIND("sp" AS ?k) } }`)) ((found[idOf(x.s)] ??= {})[x.k.value] ??= []).push(x.v.value); }));
  await threeAtATime(inParts([...ids], 500).map((v) => async () => { for (const x of await ask(`SELECT ?s ?k WHERE { VALUES ?s { ${v} } ?s wdt:P31 ?k }`)) (kinds[idOf(x.s)] ??= []).push(idOf(x.k)); }));
  for (const v of inParts([...new Set(Object.values(kinds).flat())], 400)) for (const x of await ask(`SELECT ?k ?l WHERE { VALUES ?k { ${v} } ?k rdfs:label ?l FILTER(LANG(?l) = "en") }`)) names[idOf(x.k)] = x.l.value;
  return { found, kinds, names };
}
const middle = (a) => { const s = (a || []).map(Number).filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[(s.length - 1) >> 1] : NaN; };
const NOT_A_STAR = /cluster|galaxy|nebula|planet|supernova|\bnova|asterism|association|moving group|H II|Mira|gas giant|ice giant|kinematics|astronomical object/i;
const BY_TYPE = { O: -0.3, B: -0.15, A: 0.08, F: 0.42, G: 0.75, K: 1.2, M: 1.6, C: 2.2, S: 1.8, W: -0.2 };   // B - V where only the spectral type is known
const unit = (ra, de) => [Math.cos(de * D) * Math.cos(ra * D), Math.cos(de * D) * Math.sin(ra * D), Math.sin(de * D)], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function starList({ found, kinds, names }) {
  const all = [];
  for (const [q, r] of Object.entries(found)) { const V = middle(r.V), B = middle(r.B), ra = middle(r.ra), de = middle(r.de), sp = (r.sp || [])[0] || '';
    if (![V, ra, de].every(Number.isFinite) || V >= FAINT || Math.abs(de) > 90 || ra < 0 || ra >= 360 || /^SN/.test(sp) || (kinds[q] || []).some((k) => NOT_A_STAR.test(names[k] || k))) continue;
    all.push({ q, V, ra, de, bv: Number.isFinite(B) && Math.abs(B - V) < 4 ? B - V : BY_TYPE[sp[0]] ?? 0.6, v: unit(ra, de) }); }
  all.sort((a, b) => a.V - b.V);
  // a pair closer than the eye can part is one light: the brighter entry stands for it
  const kept = [], cells = new Map(), near = Math.cos(D / 60);
  for (const s of all) { const c = s.v.map((x) => Math.floor(x * 50)); let twin = false;
    for (let i = 0; i < 27 && !twin; i++) twin = (cells.get([c[0] + i % 3 - 1, c[1] + Math.floor(i / 3) % 3 - 1, c[2] + Math.floor(i / 9) - 1].join()) || []).some((t) => dot(t.v, s.v) > near);
    if (!twin) { kept.push(s); const k = c.join(); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(s); } }
  return kept;
}

// ---- the panorama, turned until it fits the stars ----
const GAL = [[-0.0548755604, -0.8734370902, -0.4838350155], [0.4941094279, -0.4448296300, 0.7469822445], [-0.8676661490, -0.1980763734, 0.4559837762]];   // J2000 to galactic
const W = 4096, H = 2048, WHITE = 170;
const turn = (a) => { const q = Math.hypot(...a) || 1e-12, [x, y, z] = a.map((v) => v / q), s = Math.sin(q * D), k = 1 - Math.cos(q * D); return [[1 - k * (y * y + z * z), k * x * y - s * z, k * x * z + s * y], [k * x * y + s * z, 1 - k * (x * x + z * z), k * y * z - s * x], [k * x * z - s * y, k * y * z + s * x, 1 - k * (x * x + y * y)]]; };
const by = (M, v) => M.map((r) => dot(r, v));
const spotOf = (M, v) => { const d = by(M, by(GAL, v)); return [((0.5 - Math.atan2(d[1], d[0]) / (2 * Math.PI)) * W + W) % W, (0.5 - Math.asin(Math.max(-1, Math.min(1, d[2]))) / Math.PI) * H]; };
function dotsOf(rgb) {   // how far each pixel stands over a ring round it: high on a star, nothing on a cloud
  const g = new Float32Array(W * H), o = new Float32Array(W * H); for (let i = 0; i < g.length; i++) g[i] = (rgb[3 * i] + rgb[3 * i + 1] + rgb[3 * i + 2]) / 3;
  const ring = [[7, 0], [-7, 0], [0, 7], [0, -7], [5, 5], [-5, 5], [5, -5], [-5, -5]];
  for (let y = 8; y < H - 8; y++) for (let x = 0; x < W; x++) { let m = 0; for (const [a, b] of ring) { const v = g[(y + b) * W + (x + a + W) % W]; if (v > m) m = v; } o[y * W + x] = Math.max(0, g[y * W + x] - m); }
  return o;
}
function spread(p, r) { let a = p; for (const across of [true, false]) { const o = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let m = 0; for (let k = -r; k <= r; k++) { const v = (across ? a[y * W + (x + k + W) % W] : a[Math.min(H - 1, Math.max(0, y + k)) * W + x]) * (1 - Math.abs(k) / (r + 1)); if (v > m) m = v; } o[y * W + x] = m; } a = o; } return a; }
function fit(dots, stars) {
  const use = stars.filter((s) => s.V < 2.9); let at = [0, 0, 0], span = 8, step = 0.7, share = 0;
  for (const r of [14, 8, 4, 2]) { const p = spread(dots, r); let best = -1, to = at;
    for (let a = -span; a <= span + 1e-9; a += step) for (let b = -span; b <= span + 1e-9; b += step) for (let c = -span; c <= span + 1e-9; c += step) { const t = [at[0] + a, at[1] + b, at[2] + c], M = turn(t); let s = 0;
      for (const u of use) { const [x, y] = spotOf(M, u.v); s += Math.min(120, p[Math.min(H - 1, Math.round(y)) * W + Math.round(x) % W]); } if (s > best) { best = s; to = t; } }
    at = to; span = step * 1.5; step /= 3.5; share = best / use.length / 120; }
  if (share < 0.4) throw new Error(`the panorama does not fit the stars (${share.toFixed(2)})`); return turn(at);
}

// ---- the Milky Way without its stars ----
const linear = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
function boxBlur(a, r) { let from = a; for (const across of [true, false]) { const o = new Float32Array(W * H), n = 2 * r + 1; if (across) for (let y = 0; y < H; y++) { let s = 0; for (let k = -r; k <= r; k++) s += from[y * W + (k + W) % W]; for (let x = 0; x < W; x++) { o[y * W + x] = s / n; s += from[y * W + (x + r + 1) % W] - from[y * W + (x - r + W) % W]; } }
  else for (let x = 0; x < W; x++) { const at = (y) => from[Math.min(H - 1, Math.max(0, y)) * W + x]; let s = 0; for (let k = -r; k <= r; k++) s += at(k); for (let y = 0; y < H; y++) { o[y * W + x] = s / n; s += at(y + r + 1) - at(y - r); } } from = o; } return from; }
// what is missing (have < 0) takes the light round it, however wide it is: the picture is halved until every part of it has some, and on the way back each step
// gives only what the finer one lacks. So a filled place has no edge, and none is left empty (black, it stood in the sky as a dark oval). trust: how much a part counts
function fill(have, trust) {
  const steps = [{ w: W, h: H, v: have, g: Float32Array.from(have, (x) => (x < 0 ? 0 : 1)), t: trust }];
  for (let s = steps[0]; s.h > 1; s = steps[steps.length - 1]) { const w = s.w / 2, h = s.h / 2, [v, g, t] = [0, 1, 2].map(() => new Float32Array(w * h));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let a = 0, n = 0, q = 0; for (let k = 0; k < 4; k++) { const i = (2 * y + (k >> 1)) * s.w + 2 * x + (k & 1), c = s.g[i] * s.t[i]; a += s.v[i] * c; q += c; n += s.g[i]; } if (n) { v[y * w + x] = a / q; t[y * w + x] = q / n; g[y * w + x] = Math.min(1, n); } } steps.push({ w, h, v, g, t }); }
  for (let k = steps.length - 2; k >= 0; k--) { const s = steps[k], c = steps[k + 1];
    for (let y = 0; y < s.h; y++) { const b = (y - 0.5) / 2, j = Math.floor(b), q = b - j, y0 = Math.max(0, j) * c.w, y1 = Math.min(c.h - 1, j + 1) * c.w;
      for (let x = 0; x < s.w; x++) { const i = y * s.w + x, g = s.g[i]; if (g === 1) continue; const a = (x - 0.5) / 2, m = Math.floor(a), p = a - m, x0 = (m + c.w) % c.w, x1 = (m + 1) % c.w;
        s.v[i] = (g ? s.v[i] * g : 0) + (1 - g) * ((c.v[y0 + x0] * (1 - p) + c.v[y0 + x1] * p) * (1 - q) + (c.v[y1 + x0] * (1 - p) + c.v[y1 + x1] * p) * q); } } }
  return steps[0].v;
}
function starless(rgb, dots, M, stars) {
  const ch = [0, 1, 2].map((c) => { const o = new Float32Array(W * H); for (let i = 0; i < o.length; i++) o[i] = linear[rgb[3 * i + c]]; return o; }), lum = new Float32Array(W * H); for (let i = 0; i < lum.length; i++) lum[i] = (ch[0][i] + ch[1][i] + ch[2][i]) / 3;
  const good = new Float32Array(W * H).fill(1), hole = (x, y, r) => { const wide = Math.min(W / 2, Math.ceil(r / Math.max(0.02, Math.sin(Math.PI * y / H)))); for (let j = -r; j <= r; j++) { const Y = Math.round(y) + j; if (Y < 0 || Y >= H) continue; const w = Math.round(wide * Math.sqrt(1 - (j / (r + 0.5)) ** 2)); for (let i = -w; i <= w; i++) good[Y * W + (Math.round(x) + i + 2 * W) % W] = 0; } };
  const known = new Uint8Array(W * H); for (const s of stars) if (s.V < 5.5) { const [x, y] = spotOf(M, s.v); if (s.V < 3.5) hole(x, y, Math.round(17 - 3 * Math.max(0, s.V))); for (let j = -8; j <= 8; j++) for (let i = -12; i <= 12; i++) known[Math.min(H - 1, Math.max(0, Math.round(y) + j)) * W + (Math.round(x) + i + W) % W] = 1; }
  // a bright dot that is not in the list (a planet of that night, a star too faint for it); one that is burnt out has a wide glow round it, so its hole is wider
  let planets = 0; for (let y = 12; y < H - 12; y++) for (let x = 0; x < W; x++) { const i = y * W + x, burnt = Math.min(rgb[3 * i], rgb[3 * i + 1], rgb[3 * i + 2]) > 235; if ((burnt || dots[i] > 90) && !known[i] && good[i] && Math.abs(y - H / 2) > 130) { hole(x, y, burnt ? 30 : 18); planets++; } }
  // the small ones: what stands over its surroundings, with a rim round it
  const mean = boxBlur(lum, 7), small = new Float32Array(W * H); for (let i = 0; i < lum.length; i++) small[i] = lum[i] > mean[i] * 1.12 + 0.0008 ? 1 : 0; const rim = boxBlur(small, 1); for (let i = 0; i < rim.length; i++) if (rim[i] > 0.2) good[i] = 0;
  const share = boxBlur(boxBlur(good, 2), 2), seen = ch.map((a) => boxBlur(boxBlur(a.map((v, i) => v * good[i]), 2), 2).map((v, i) => (share[i] > 0.18 ? v / share[i] : -1)));
  // the darker counts for more: what is left of a star or its glow at a hole's rim would else fill all of it
  const light = share.map((g, i) => (g > 0.18 ? (seen[0][i] + seen[1][i] + seen[2][i]) / 3 : 0)), trust = share.map((g, i) => (g > 0.18 ? 1 / (0.001 + light[i]) ** 2 : 0));
  // off the Milky Way, a lone speck unlike the sky round it is what is left of a star: it is missing too
  const near = boxBlur(boxBlur(good, 5), 5), sum = boxBlur(boxBlur(trust, 80), 80), sky = boxBlur(boxBlur(light.map((v, i) => v * trust[i]), 80), 80); let specks = 0;
  for (let i = 0; i < light.length; i++) if (trust[i] && near[i] < 0.25 && Math.abs(Math.floor(i / W) - H / 2) > 130 && (light[i] * sum[i] > 1.8 * sky[i] || 1.8 * light[i] * sum[i] < sky[i])) { trust[i] = 0; specks++; for (const a of seen) a[i] = -1; }
  const out = seen.map((a) => boxBlur(fill(a, trust), 1));
  // the empty sky's own faint grey (film, air) stays in: the hub's night (outside/sky.js) is set with it there
  console.log(`the panorama: ${planets} bright dots that are not in the list taken out, and ${(100 * specks / light.length).toFixed(2)} % of it as specks`); return out;
}
// the picture laid out by right ascension and declination (J2000): u = ra / 360, v = (90 - dec) / 180
function onSky(ch, M, w, h) {
  const o = [0, 1, 2].map(() => new Float32Array(w * h)), n = 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < n * n; k++) { const [X, Y] = spotOf(M, unit((x + (k % n + 0.5) / n) / w * 360, 90 - (y + (Math.floor(k / n) + 0.5) / n) / h * 180)), a = X - 0.5, b = Math.min(H - 1.001, Math.max(0, Y - 0.5)), i = Math.floor(a), j = Math.floor(b), f = a - i, g = b - j, x0 = (i + W) % W, x1 = (i + 1) % W;
    for (let c = 0; c < 3; c++) { const s = ch[c]; o[c][y * w + x] += ((s[j * W + x0] * (1 - f) + s[j * W + x1] * f) * (1 - g) + (s[(j + 1) * W + x0] * (1 - f) + s[(j + 1) * W + x1] * f) * g) / (n * n); } }
  return o;
}
// a blur that is as wide on the sky at every declination, in degrees
function soften(ch, w, h, deg) {
  const r = deg / 180 * h, R = Math.ceil(r * 2.5), kr = Array.from({ length: 2 * R + 1 }, (_, i) => Math.exp(-(((i - R) / r) ** 2) / 2));
  return ch.map((a) => { const t = new Float32Array(w * h), o = new Float32Array(w * h);
    for (let y = 0; y < h; y++) { const s = r / Math.max(0.03, Math.sin(Math.PI * (y + 0.5) / h)), S = Math.min(w / 2 - 1, Math.ceil(s * 2.5)); for (let x = 0; x < w; x++) { let q = 0, n = 0; for (let k = -S; k <= S; k++) { const g = Math.exp(-((k / s) ** 2) / 2); q += g * a[y * w + (x + k + w) % w]; n += g; } t[y * w + x] = q / n; } }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let q = 0, n = 0; for (let k = -R; k <= R; k++) { const Y = y + k; if (Y < 0 || Y >= h) continue; q += kr[k + R] * t[Y * w + x]; n += kr[k + R]; } o[y * w + x] = q / n; } return o; });
}
function addStars(ch, w, h, stars, deg, tintOf, gain) {
  for (const s of stars) { if (s.V > 4.6) break; const c = tintOf(s.bv), a = gain * 10 ** (-0.4 * 0.62 * s.V), X = s.ra / 360 * w - 0.5, Y = (90 - s.de) / 180 * h - 0.5, r = deg / 180 * h, wide = r / Math.max(0.03, Math.cos(s.de * D)), R = Math.ceil(r * 3), S = Math.min(w / 2, Math.ceil(wide * 3));
    for (let j = -R; j <= R; j++) { const y = Math.round(Y) + j; if (y < 0 || y >= h) continue; for (let i = -S; i <= S; i++) { const x = Math.round(X) + i, g = a * Math.exp(-(((x - X) / wide) ** 2 + ((y - Y) / r) ** 2) / 2); for (let k = 0; k < 3; k++) ch[k][y * w + (x + 2 * w) % w] += g * c[k]; } } }
}

// ---- BC7, its mode 6 alone (one line of 16 steps through each 4 by 4 block), which is all a soft picture needs ----
const STEPS = [0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64];
function block(px, out, at) {   // px: 16 colours of 3, 0..255; alpha is always whole
  const mean = [0, 1, 2].map((c) => { let s = 0; for (let i = 0; i < 16; i++) s += px[3 * i + c]; return s / 16; }), cov = [0, 0, 0, 0, 0, 0]; for (let i = 0; i < 16; i++) { const [r, g, b] = [0, 1, 2].map((c) => px[3 * i + c] - mean[c]); cov[0] += r * r; cov[1] += r * g; cov[2] += r * b; cov[3] += g * g; cov[4] += g * b; cov[5] += b * b; }
  let ax = [1, 1, 1]; for (let k = 0; k < 8; k++) { const n = [cov[0] * ax[0] + cov[1] * ax[1] + cov[2] * ax[2], cov[1] * ax[0] + cov[3] * ax[1] + cov[4] * ax[2], cov[2] * ax[0] + cov[4] * ax[1] + cov[5] * ax[2]], l = Math.hypot(...n); if (l < 1e-6) break; ax = n.map((v) => v / l); }
  const l = Math.hypot(...ax); ax = ax.map((v) => v / l); let lo = 1e9, hi = -1e9; for (let i = 0; i < 16; i++) { const t = [0, 1, 2].reduce((s, c) => s + (px[3 * i + c] - mean[c]) * ax[c], 0); lo = Math.min(lo, t); hi = Math.max(hi, t); }
  // the low bit is shared by a corner's four parts: 1, so that alpha is whole
  const end = (t) => mean.map((m, c) => Math.max(0, Math.min(127, Math.round((m + ax[c] * t - 1) / 2)))); let e0 = end(lo), e1 = end(hi); const full = (e) => e.map((v) => v * 2 + 1);
  let a = full(e0), b = full(e1); const pick = () => { const d = b.map((v, c) => v - a[c]), n = dot(d, d) || 1; return Array.from({ length: 16 }, (_, i) => { const t = 64 * [0, 1, 2].reduce((s, c) => s + (px[3 * i + c] - a[c]) * d[c], 0) / n; let k = 0; for (let j = 1; j < 16; j++) if (Math.abs(STEPS[j] - t) < Math.abs(STEPS[k] - t)) k = j; return k; }); };
  let ix = pick(); if (ix[0] > 7) { [e0, e1] = [e1, e0]; [a, b] = [b, a]; ix = ix.map((v) => 15 - v); }
  let bits = 0n, n = 0n; const put = (v, c) => { bits |= BigInt(v) << n; n += BigInt(c); }; put(64, 7); for (let c = 0; c < 3; c++) { put(e0[c], 7); put(e1[c], 7); } put(127, 7); put(127, 7); put(1, 1); put(1, 1); ix.forEach((v, i) => put(v, i ? 4 : 3));
  out.writeBigUInt64LE(bits & 0xffffffffffffffffn, at); out.writeBigUInt64LE(bits >> 64n, at + 8);
}
function dds(ch, w, h, top) {   // linear light, top the light that is stored as white -> a BC7 picture (sRGB), whole size only
  const eight = ch.map((a) => Float32Array.from(a, (v) => { const x = Math.min(1, v / top); return 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055); })), body = Buffer.alloc(w * h), px = new Float32Array(48);
  for (let y = 0, at = 0; y < h; y += 4) for (let x = 0; x < w; x += 4, at += 16) { for (let i = 0; i < 16; i++) for (let c = 0; c < 3; c++) px[3 * i + c] = eight[c][(y + (i >> 2)) * w + x + (i & 3)]; block(px, body, at); }
  const head = Buffer.alloc(148); [0x20534444, 124, 0x81007, h, w, w * h, 0, 1].forEach((v, i) => head.writeUInt32LE(v, 4 * i)); head.writeUInt32LE(32, 76); head.writeUInt32LE(4, 80); head.write('DX10', 84, 'latin1'); head.writeUInt32LE(0x1000, 108); [99, 3, 0, 1, 0].forEach((v, i) => head.writeUInt32LE(v, 128 + 4 * i));
  return Buffer.concat([head, body]);
}

async function main(argv) {
  const cache = path.join(argv[0] || process.env.HUB_DOWNLOADS || path.join(os.tmpdir(), 't180-hub-downloads'), 'sky'); fs.mkdirSync(cache, { recursive: true }); fs.mkdirSync(OUT, { recursive: true });
  const listAt = path.join(cache, 'stars.json'), picAt = path.join(cache, 'eso0932a.jpg');
  const getPic = async () => { if (fs.existsSync(picAt)) return; const r = await fetch(PANORAMA); if (!r.ok) throw new Error(`the panorama answered ${r.status}`); fs.writeFileSync(picAt, Buffer.from(await r.arrayBuffer())); };
  await Promise.all([getPic(), fs.existsSync(listAt) ? null : fetchStars().then((d) => fs.writeFileSync(listAt, JSON.stringify(d)))]);
  const { tintOf } = await import('../app/home/world/outside/stars.js'), raw = execFileSync('ffmpeg', ['-v', 'error', '-i', picAt, '-vf', `scale=${W}:${H}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1e8 }), dots = dotsOf(raw);
  let stars = starList(JSON.parse(fs.readFileSync(listAt, 'utf8'))); const M = fit(dots, stars);
  const gone = [], white = (s) => { const [x, y] = spotOf(M, s.v), wide = Math.ceil(4 / Math.sin(Math.PI * y / H)); let m = 0; for (let j = -4; j <= 4; j++) for (let i = -wide; i <= wide; i++) { const k = 3 * (Math.min(H - 1, Math.max(0, Math.round(y) + j)) * W + (Math.round(x) + i + 2 * W) % W); m = Math.max(m, Math.min(raw[k], raw[k + 1], raw[k + 2])); } return m; };
  stars = stars.filter((s) => { if (s.V >= 2) return true; const m = white(s); if (process.env.SHOW) console.log(s.q, s.V, s.ra.toFixed(1), s.de.toFixed(1), m); if (m < WHITE) gone.push(`${s.q} (${s.V}, ${s.ra.toFixed(1)}, ${s.de.toFixed(1)}: ${m})`); return m >= WHITE; });
  console.log(`${stars.length} stars; to magnitude ${[2, 3, 4, 5, 6].map((m) => `${m}: ${stars.filter((s) => s.V < m).length}`).join(', ')}. Not white in the photograph, so left out: ${gone.join(', ') || 'none'}`);
  const bin = Buffer.alloc(8 + 6 * stars.length); bin.write('STR1', 0, 'latin1'); bin.writeUInt32LE(stars.length, 4);
  stars.forEach((s, i) => { const at = 8 + 6 * i, u8 = (v) => Math.max(0, Math.min(255, Math.round(v))); bin.writeUInt16LE(Math.round(s.ra / 360 * 65536) % 65536, at); bin.writeInt16LE(Math.round(s.de / 90 * 32767), at + 2); bin[at + 4] = u8((s.V + 1.5) / 8 * 255); bin[at + 5] = u8((s.bv + 0.4) / 2.6 * 255); });
  const milky = starless(raw, dots, M, stars), sky = onSky(milky, M, 2048, 1024); let top = 0; for (const a of sky) for (const v of a) if (v > top) top = v;
  const soft = soften(onSky(milky, M, 1024, 512).map((a) => a.map((v) => v / top)), 1024, 512, 0.6); addStars(soft, 1024, 512, stars, 0.42, tintOf, 1.1);
  const files = { 'stars.bin': bin, 'milkyway.dds': dds(sky, 2048, 1024, top), 'soft.dds': dds(soft, 1024, 512, 1.5) };
  for (const [f, b] of Object.entries(files)) { fs.writeFileSync(path.join(OUT, f), b); console.log(`  ${f.padEnd(14)} ${b.length} bytes`); }
  const eso = { source: 'https://www.eso.org/public/images/eso0932a/', licence: 'CC-BY-4.0', author: 'ESO/S. Brunier', credit: 'ESO/S. Brunier' };
  const rows = [{ file: 'stars.bin', source: 'https://www.wikidata.org/wiki/Wikidata:Licensing', licence: 'CC0-1.0', author: 'the contributors of Wikidata' }, { file: 'milkyway.dds', ...eso, changes: 'its stars and planets taken out, turned to right ascension and declination, made smaller' }, { file: 'soft.dds', ...eso, changes: 'the same, softened, with soft stars from stars.bin added' }];
  fs.writeFileSync(path.join(OUT, 'manifest.json'), `{\n  "area": "sky",\n  "caps": {"fileBytes":5000000,"videoBytes":5000000},\n  "files": [\n${rows.map((r) => `    ${JSON.stringify(r)}`).join(',\n')}\n  ]\n}\n`);
}
if (require.main === module) main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exitCode = 1; });
