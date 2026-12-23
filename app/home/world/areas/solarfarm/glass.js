// app/home/world/areas/solarfarm/glass.js: WHAT THE TRACKERS ARE MADE OF: the glass with its cells, the metal under it, the shade they throw, and one sheet that stands
// for many rows seen from far up. All of them turn by one number, so the clock moves four thousand trackers without touching one of them.
//
//   await makeStuff({ ctx, kit }) -> { tilt (a uniform, radians), glass(o), metal(o), shade(o), sheet(o), noise, dispose }
//     o   { chord, pitch: metres; axis: m from the ground to the turning axis; long: a table's length; full: the share of that length that is glass }
//
// EVERY SHAPE carries aPart (x: 1 it turns with the table, 0 it stands; y: on metal what it is made of, KIND; on glass a number of its own) and every table aTab
// (x, z: its middle in own metres, y: the axis' height, w: its number + STATE * its state (layout.js), and after
// the point how much dust lies on it). A shape is written with x along the
// row (south), y up from the axis, z west. The row frame is the world's own compass: south is world -z, west is world +x.
//
// NOTHING HERE SHIMMERS because no line is drawn thinner than a pixel: a line is given the share of the pixel it covers, and a pattern finer than two pixels its mean.
import { pace } from '../aqueduct/mesh.js';
import { A, B, MODULE, HELD, LAG, STOW } from './layout.js';

export const KIND = { galvanised: 0, aluminium: 1, back: 2, black: 3, edge: 4, painted: 5 };
export const STATE = 16384;  // the state's place in aTab.w: a 32-bit number keeps the dust to a hundredth up to state 3
export const LIFT = 0.15;   // m: the glass over the turning axis

// four seamless noises in one small picture, with its mips: far off it runs to its mean, so it cannot flicker either. Painted a few milliseconds at a time (rest)
async function noisePicture(THREE, rest) {
  const S = 256, d = new Uint8Array(S * S * 4), h = (i, j, s) => { let t = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 982451653); t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; }, f = (t) => t * t * (3 - 2 * t);
  for (const [c, [per, seed]] of [[4, 3], [8, 5], [32, 7], [16, 9]].entries()) { const v = new Float32Array(S * S); let lo = 9, hi = -9;
    for (let o = 0, n = per, amp = 1; o < 3 && n <= 128; o++, n *= 2, amp *= 0.5) for (let y = 0; y < S; y++) { if (!(y & 7)) await rest(); const gy = y / S * n, j = Math.floor(gy), b = f(gy - j), j1 = (j + 1) % n;
      for (let x = 0; x < S; x++) { const gx = x / S * n, i = Math.floor(gx), a = f(gx - i), i1 = (i + 1) % n; v[y * S + x] += amp * ((h(i, j, seed + o) * (1 - a) + h(i1, j, seed + o) * a) * (1 - b) + (h(i, j1, seed + o) * (1 - a) + h(i1, j1, seed + o) * a) * b); } }
    for (const q of v) { lo = Math.min(lo, q); hi = Math.max(hi, q); } for (let i = 0; i < v.length; i++) d[i * 4 + c] = Math.round((v[i] - lo) / (hi - lo) * 255); }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

export async function makeStuff({ ctx, kit }) {
  const { THREE, TSL } = ctx, { Fn, float, vec2, vec3, uniform, attribute, uv, varying, texture, positionGeometry, normalGeometry, positionWorld, cameraPosition, modelWorldMatrix, vec4, normalize, dot, reflect, floor, fract, abs, sin, cos, min, max, mix, smoothstep, select, exp, pow, fwidth, hash, length, step } = TSL;
  const U = ctx.light.U, C = (k) => vec3(U[k]), toSun = vec3(U.toSun), owned = [], pic = await noisePicture(THREE, pace(ctx.breathe)), nz = (p) => texture(pic, p), tilt = uniform(0);
  const basic = (name, o = {}) => { const m = new THREE.MeshBasicNodeMaterial(o); m.name = `solarfarm-${name}`; m.setupEnvironment = () => null; owned.push(m); return m; };
  const tab = attribute('aTab', 'vec4'), part = attribute('aPart', 'vec2');
  const own = (u, y, v) => vec3(tab.x.add(u.mul(A[0])).add(v.mul(B[0])), y, tab.z.add(u.mul(A[1])).add(v.mul(B[1])));   // row metres round a table's middle -> own metres

  // no two trackers stop at quite the same turn: half a degree either way
  const num = tab.w, state = floor(num.div(STATE)), turnOf = select(state.greaterThan(2.5), float(STOW), select(state.greaterThan(1.5), float(LAG), select(state.greaterThan(0.5), float(HELD), tilt))).add(hash(floor(num).add(11)).sub(0.5).mul(0.016)), turnV = varying(turnOf), cT = cos(turnOf), sT = sin(turnOf);
  const place = Fn(() => { const p = positionGeometry, k = part.x, y = mix(p.y, p.y.mul(cT).sub(p.z.mul(sT)), k), z = mix(p.z, p.y.mul(sT).add(p.z.mul(cT)), k); return own(p.x, tab.y.add(y), z); });
  const nOf = varying(Fn(() => { const n = normalGeometry, k = part.x, y = mix(n.y, n.y.mul(cT).sub(n.z.mul(sT)), k), z = mix(n.z, n.y.mul(sT).add(n.z.mul(cT)), k); return vec3(z, y, n.x.negate()); })());

  // ---- a line's share of a pixel. x: metres; at every whole `p`, `w` wide; f: the pixel's width in metres ----
  const every = (x, p, w, f) => { const d = abs(fract(x.div(p).add(0.5)).sub(0.5)).mul(p); return mix(float(w / 2).add(f.mul(0.5)).sub(d).div(f).clamp(0, 1).mul(float(w).div(f).min(1)), float(w / p), smoothstep(0.35 * p, 0.9 * p, f)); };

  // ---- the light a level plate of glass sends back: this sky with its clouds, the canyon's wall low down, and the sun drawn out by the glass' fine grain ----
  const mirror = (N, V, dust) => { const R = reflect(V.negate(), N), face = dot(N, V).max(0.001), F = float(0.036).add(pow(float(1).sub(face), float(5)).mul(0.9));
    const sky = min(ctx.light.skyOf(normalize(vec3(R.x, R.y.max(0.015), R.z))), vec3(1.7)), wall = vec3(0.40, 0.19, 0.115).mul(C('oAmb').mul(0.7).add(C('sunCol').mul(U.oSun).mul(dot(normalize(vec3(R.x.negate(), 0.2, R.z.negate())), toSun).max(0).mul(0.7).add(0.06))));
    const seen = mix(mix(wall, C('hor'), 0.35), sky, smoothstep(0.03, 0.085, R.y.add(nz(vec2(R.x, R.z).mul(1.1)).g.sub(0.5).mul(0.05))));
    const H = normalize(V.add(toSun)), nh = dot(N, H).max(0), vh = dot(V, H).max(0), nl = dot(N, toSun).max(0), a2 = float(0.0081), q = nh.mul(nh).mul(a2.sub(1)).add(1), D = a2.div(q.mul(q)), k = 0.05;
    const sun = D.mul(float(0.25).div(nl.mul(1 - k).add(k).mul(face.mul(1 - k).add(k)))).mul(float(0.022).add(pow(float(1).sub(vh), float(5)).mul(0.9))).mul(nl).min(9);
    return { env: seen.mul(F).mul(float(1).sub(dust.mul(0.4))), sun: C('sunCol').mul(U.oSun).mul(sun).mul(float(1).sub(dust.mul(0.7))) }; };

  // ---- THE GLASS. q: metres (along the half table, up the module); id: the table's own number. Under the glass: 6 x 24 half cells, near black and blue, no two quite
  // alike; pale gaps, the cut corners' small diamonds, ten thin wires down each cell; the frame's lip round it. On it: a film of dust, thicker along the low edge
  // where the frame holds it, rings where drops dried, runs where they went down ----
  const face = Fn(([P, N0, q, id, dirt]) => {
    const f = max(vec2(fwidth(q.x), fwidth(q.y)), vec2(1e-5)), fm = max(f.x, f.y), n = floor(q.x.div(MODULE.step)), x = fract(q.x.div(MODULE.step)).mul(MODULE.step), y = q.y, key = id.mul(53).add(n), h = hash(key), h2 = hash(key.add(977));
    const lod = smoothstep(0.55, 0.16, fm);                                   // 1 while a module is more than a few pixels
    const cx = x.sub(0.021), cy = y.sub(select(y.greaterThan(MODULE.l / 2), float(0.034), float(0.020))), W = 0.184, L = 0.0925;
    const inCells = step(0.018, x).mul(step(x, 1.128)).mul(step(0.017, y)).mul(step(y, MODULE.l - 0.017));
    const ci = floor(cx.div(W)), cj = floor(cy.div(L)), tone = hash(ci.add(cj.mul(7)).add(key.mul(13))).sub(0.5).mul(lod).mul(0.35).add(h.sub(0.5).mul(0.35)).add(1);
    const gaps = max(every(cx, W, 0.0034, f.x), every(cy, L, 0.0026, f.y)), mid = float(0.014).add(f.y).sub(abs(y.sub(MODULE.l / 2)).mul(2)).div(f.y.mul(2)).clamp(0, 1).mul(float(0.014).div(f.y).min(1));
    const ax = abs(fract(cx.div(W).add(0.5)).sub(0.5)).mul(W), ay = abs(fract(cy.div(L * 2).add(0.5)).sub(0.5)).mul(L * 2), diamond = smoothstep(0.0125, 0.0105, ax.add(ay)).mul(smoothstep(0.012, 0.004, fm));
    const wires = every(cx.add(0.0092), 0.0184, 0.0008, f.x).mul(float(1).sub(gaps));
    let cell = mix(vec3(0.0055, 0.0105, 0.034), vec3(0.0095, 0.0165, 0.043), h2).mul(tone);
    cell = mix(cell, vec3(0.44, 0.46, 0.50), max(gaps, diamond).max(mid.mul(0.6)).min(1)); cell = mix(cell, vec3(0.42, 0.43, 0.45), wires.mul(0.75)); cell = mix(vec3(0.33, 0.34, 0.35), cell, mix(float(0.965), inCells, smoothstep(0.03, 0.008, fm)));
    // the frame's lip on all four sides, and the slit between two modules
    const lipX = every(x.sub(MODULE.w / 2 - MODULE.step / 2), MODULE.step, 0.036, f.x), dy = min(y, float(MODULE.l).sub(y)), lipY = float(0.012).add(f.y.mul(0.5)).sub(dy).div(f.y).clamp(0, 1).mul(float(0.012).div(f.y).min(1)), lip = max(lipX, lipY);
    const gapDark = every(x.sub((MODULE.w + MODULE.step) / 2), MODULE.step, 0.012, f.x);
    // the dust
    const e1 = float(MODULE.l).sub(y), film = float(0.004).add(dirt.mul(0.52)).add(nz(q.mul(vec2(0.23, 0.31)).add(h.mul(0.37))).r.mul(0.034)).add(h2.mul(0.02));
    const edge = exp(e1.div(-0.045)).mul(0.62).add(exp(e1.div(-0.26)).mul(0.13)).add(exp(y.div(-0.03)).mul(0.36)).add(exp(min(x, float(MODULE.w).sub(x)).max(0).div(-0.018)).mul(0.22)).mul(nz(vec2(q.x.mul(1.7), id.mul(0.13))).b.mul(0.8).add(0.55));
    const near = smoothstep(0.03, 0.005, fm), w1 = nz(q.mul(0.83).add(vec2(id.mul(0.31), h))), w2 = nz(vec2(q.x.mul(1.9).add(h), q.y.mul(0.07).add(id.mul(0.17)))), w3 = nz(q.mul(0.37).add(id.mul(0.71)));
    const drop = nz(q.mul(0.92).add(vec2(h, id.mul(0.43)))).a, rings = smoothstep(0.11, 0.0, abs(drop.sub(0.60))).mul(0.7).add(smoothstep(0.55, 0.8, drop).mul(0.35)).mul(smoothstep(0.42, 0.72, w3.g)), runs = smoothstep(0.42, 0.85, w2.g.mul(0.55).add(w2.a.mul(0.45))).mul(smoothstep(0.05, 1.0, y.div(MODULE.l))).mul(smoothstep(0.25, 0.7, w3.r));
    const marks = mix(float(0.018), rings.mul(0.055).add(runs.mul(0.13)), near), dust = film.add(edge).add(marks).clamp(0, 0.8);
    const N = normalize(N0.add(vec3(h.sub(0.5), 0, h2.sub(0.5)).mul(0.010 ).add(vec3(w1.g.sub(0.5), 0, w1.r.sub(0.5)).mul(0.006).mul(near)))), V = normalize(cameraPosition.sub(P)), land = ctx.light.shadeOf(P), m = mirror(N, V, dust);
    const lum = C('oAmb').mul(land.y).mul(N.y.mul(0.35).add(0.65)).add(C('sunCol').mul(U.oSun).mul(land.x).mul(dot(N, toSun).max(0)));
    const alb = mix(cell, vec3(0.50, 0.42, 0.35), dust), glassy = alb.mul(lum).add(m.env).add(m.sun.mul(land.x));
    // the lip is bare metal: brighter where it takes the sun, dull with the same dust
    const metal = vec3(0.47, 0.475, 0.48).mul(lum).add(m.env.mul(1.5)); return mix(mix(glassy, metal, lip.mul(0.85)), alb.mul(0.12), gapDark.mul(0.9)); });

  // ---- how much of the ray to the sun the rows take, for a point `up` metres over a row's axis: the row beside it stands `pitch` away, so one sum serves them all ----
  // half of what a row covers of a level line, seen along a slope (metres west for each metre up)
  const halfOf = (slope, o) => abs(cos(turnV).add(sin(turnV).mul(slope))).mul(o.chord / 2), sunSlope = toSun.x.div(toSun.y.max(0.04));
  const share = (s, half, o, f) => { const w = half.mul(2).min(o.pitch), I = (t) => floor(t).mul(w).add(fract(t).mul(o.pitch).sub(float(o.pitch / 2).sub(w.mul(0.5))).clamp(0, w)), t = s.div(o.pitch).add(0.5), g = f.div(o.pitch); return I(t.add(g.mul(0.5))).sub(I(t.sub(g.mul(0.5)))).div(g.mul(o.pitch)).clamp(0, 1); };

  // the lamps' light on a thing, worked out only once the sky is dark
  const byLamps = (o, P, N) => { const v = vec3(0).toVar(); if (o.lamps) TSL.If(U.night.greaterThan(0.35), () => { v.assign(o.lamps(P, N, U)); }); return v; };
  const glass = (o) => { const m = basic('glass'); m.positionNode = place(); const id = varying(floor(num)), dirt = varying(fract(num)), k = varying(part.y);
    m.colorNode = Fn(() => { const P = positionWorld, N = normalize(nOf), l = byLamps(o, P, N), c = face(P, N, uv(), id.mul(4).add(k), dirt), lip = smoothstep(0.02, 0.012, min(uv().y, float(MODULE.l).sub(uv().y))); return ctx.light.fog(c.add(l.mul(mix(vec3(0.07, 0.07, 0.08), vec3(0.45), lip))), P); })(); return m; };

  // ---- the metal: aluminium, dulled galvanised steel, the modules' pale backs, black plastic, grey paint; the pile brown where it meets the ground ----
  const metal = (o) => { const m = basic('metal'); m.positionNode = place(); const kind = varying(part.y), low = varying(Fn(() => mix(positionGeometry.y, float(9), part.x).add(o.axis))()), rel = varying(Fn(() => { const p = positionGeometry; return vec2(mix(p.z, p.y.mul(sT).add(p.z.mul(cT)), part.x), mix(p.y, p.y.mul(cT).sub(p.z.mul(sT)), part.x)); })()), under = varying(smoothstep(0.156, 0.147, positionGeometry.y).max(float(1).sub(part.x)));
    m.colorNode = Fn(() => { const P = positionWorld, N = normalize(nOf), is = (v) => step(abs(kind.sub(v)), 0.5), q = uv(), n = nz(q.mul(0.9)), n2 = nz(q.mul(6)), ao = attribute('color', 'vec4').r.mul(0.6).add(0.4);
      let alb = mix(vec3(0.33, 0.335, 0.34), vec3(0.44, 0.445, 0.45), n2.b).mul(n.r.mul(0.3).add(0.85)); alb = mix(alb, vec3(0.56, 0.565, 0.57), is(1)); alb = mix(alb, vec3(0.37, 0.48, 0.60).mul(n.r.mul(0.12).add(0.94)), is(2)); alb = mix(alb, vec3(0.022), is(3)); alb = mix(mix(alb, vec3(0.55, 0.55, 0.52), is(5)), vec3(0.16, 0.165, 0.175), is(4));
      alb = mix(alb, vec3(0.26, 0.105, 0.05), smoothstep(0.62, 0.78, n.g.add(n2.b.mul(0.2))).mul(0.45).mul(is(0)));   // rust, where the zinc has gone
      alb = mix(alb, vec3(0.50, 0.31, 0.20), smoothstep(0.22, 0.0, low.add(n2.g.mul(0.14))).mul(0.6)); alb = mix(alb, vec3(0.5, 0.36, 0.26), smoothstep(0.6, 0.98, N.y).mul(n.b.mul(0.5).add(0.12)).mul(float(1).sub(is(1).mul(0.6))));
      // in the table's own shade, or the next one's
      const above = float(LIFT).sub(rel.y).max(0), s = rel.x.add(sunSlope.mul(above)), sh = float(1).sub(share(s, halfOf(sunSlope, o), o, float(0.012)).mul(under));
      const shut = mix(float(1), float(0.85), under);   // the glass above and the shaded ground below take half its light
      return ctx.light.fog(kit.light.lit({ P, N, alb, rough: mix(float(0.5), float(0.72), is(2).max(is(5))), ao: ao.mul(shut), metal: is(1).mul(0.35).add(is(0).mul(0.12)), shadow: sh }).add(byLamps(o, P, N).mul(alb)), P); })(); return m; };

  // ---- THE SHADE ON THE GROUND, and what grows by it. One quad a table, a row's whole width, shifted along the sun; it darkens the land that is there. Green where the
  // night's dew and the wash water drip off the two edges, thin scrub, a paler pair of wheel lines down every aisle ----
  // how far a flat thing is lifted: next to nothing close by (or it would lie over the feet of what stands on it), a hand at 140 m, more beyond
  const eyeLift = (p, most) => { const w = modelWorldMatrix.mul(vec4(p, 1)).xyz, d = length(w.sub(cameraPosition)); return min(d.mul(d).mul(5e-6), d.mul(0.0012)).min(most); };
  // covers: the sun other things leave a point (index.js), for tables that stand by them. THE SUN CAN BE TAKEN ONCE: where the canopy has it already a row takes only sky
  const shade = (o, covers = []) => { const m = basic('shade', { transparent: true, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true }), high = o.axis + LIFT;
    const sv = sunSlope, su = toSun.z.negate().div(toSun.y.max(0.04)), move = (s) => s.mul(o.axis).clamp(-24, 24);
    m.positionNode = Fn(() => { const p = positionGeometry, v = p.z.mul(o.pitch).sub(move(sv)).add(sT.mul(LIFT)), q = own(p.x.mul(o.long).sub(move(su)), float(0), v); return vec3(q.x, eyeLift(q, 1.1).add(0.015), q.z); })();
    const mid = varying(tab.xz), id = varying(tab.w), P = positionWorld;
    m.colorNode = Fn(() => { const f = max(fwidth(P.x), 1e-3), origin = float(ctx.place.x), v = P.x.sub(origin), land = ctx.light.shadeOf(P), amb = C('oAmb').mul(land.y), sunE = covers.reduce((v, f) => v.mul(f(P)), C('sunCol').mul(U.oSun).mul(land.x).mul(toSun.y.max(0)));
      const cov = share(v.add(sv.mul(o.axis)).sub(sin(turnV).mul(LIFT)), halfOf(sv, o), o, f), roof = share(v, float(o.chord * 0.62), o, max(f, 1.6)), air = float(1).sub(roof.mul(0.26)).sub(0.05);
      const lightNow = amb.mul(air).add(sunE.mul(float(1).sub(cov))).add(sunE.mul(cov).mul(vec3(0.13, 0.095, 0.075))).div(amb.add(sunE).max(1e-4));
      const n = nz(P.xz.mul(0.043)), n2 = nz(P.xz.mul(0.31)), drip = every(v.sub(o.chord / 2 + 0.05), o.pitch, 0.5, f).add(every(v.add(o.chord / 2 + 0.05), o.pitch, 0.5, f)), green = drip.mul(step(0.45, hash(floor(id.abs()).add(41)))).mul(smoothstep(0.40, 0.66, nz(P.xz.mul(0.017)).a)).mul(smoothstep(0.46, 0.68, n.g.mul(0.5).add(n2.b.mul(0.55)))).min(1).mul(0.6);
      const scrub = smoothstep(0.50, 0.72, n.r.mul(0.5).add(n2.g.mul(0.5))).mul(0.34), wheel = every(v.sub(o.pitch / 2 + 0.85), o.pitch, 0.34, f).add(every(v.sub(o.pitch / 2 - 0.85), o.pitch, 0.34, f));
      let tint = mix(vec3(1), vec3(0.62, 0.72, 0.84), smoothstep(0.03, 0.45, f)).mul(mix(vec3(1), vec3(0.76, 0.82, 0.70), green)); tint = tint.mul(mix(vec3(1), vec3(0.80, 0.88, 0.76), scrub.mul(float(1).sub(wheel)))).mul(float(1).add(wheel.mul(n2.g.mul(0.09))));
      return mix(vec3(1), lightNow.mul(tint), float(1).sub(ctx.light.haze(P))); })(); return m; };

  // the sun a row leaves a small thing that stands `up` metres over the ground beside it
  const sunBy = (o, P, up) => float(1).sub(share(P.x.sub(ctx.place.x).add(sunSlope.mul(float(o.axis).sub(up))).sub(sin(turnV).mul(LIFT)), halfOf(sunSlope, o), o, float(0.03)));

  // ---- MANY ROWS SEEN FROM HIGH UP, where a row is no wider than a pixel or two and real ones would crawl. A level sheet over the row and half the aisle either side; at
  // each point the ray is followed and the share of glass it meets is worked out, so the sheet has just the colour the rows would have, and the shaded ground shows
  // between. Seen from behind it is the modules' backs ----
  const sheet = (o) => { const m = basic('sheet', { transparent: true, depthWrite: false }), P = positionWorld, id = varying(floor(num)), dirt = varying(fract(num)), at = varying(positionGeometry.x);
    m.positionNode = Fn(() => { const p = positionGeometry, q = own(p.x.mul(o.long), float(0), p.z.mul(o.pitch).add(sT.mul(LIFT))); return vec3(q.x, tab.y.add(cT.mul(LIFT)).max(eyeLift(q, 4).add(0.3)), q.z); })();
    const sees = Fn(() => { const d = P.sub(cameraPosition), sl = d.x.div(d.y.min(-0.001)), v = P.x.sub(ctx.place.x).sub(sin(turnV).mul(LIFT)); return vec2(share(v, halfOf(sl, o), o, max(fwidth(P.x), 1e-3)), cos(turnV).add(sin(turnV).mul(sl))); })();
    m.colorNode = Fn(() => { const N = vec3(sin(turnV), cos(turnV), 0), V = normalize(cameraPosition.sub(P)), land = ctx.light.shadeOf(P), dust = float(0.045).add(dirt.mul(0.52)), r = mirror(N, V, dust);
      const lum = C('oAmb').mul(land.y).mul(N.y.mul(0.35).add(0.65)).add(C('sunCol').mul(U.oSun).mul(land.x).mul(dot(N, toSun).max(0))), alb = mix(vec3(0.031, 0.038, 0.066), vec3(0.50, 0.42, 0.35), dust), top = mix(alb.mul(lum).add(r.env).add(r.sun.mul(land.x)), vec3(0.47).mul(lum), 0.036).mul(0.99), back = vec3(0.2, 0.25, 0.3).mul(C('oAmb').mul(0.5).add(C('sunCol').mul(U.oSun).mul(toSun.y.max(0)).mul(vec3(0.2, 0.11, 0.063))));
      return ctx.light.fog(select(sees.y.greaterThan(0), top, back), P); })();
    m.opacityNode = sees.x.mul(o.full); return m; };

  return { tilt, glass, metal, shade, sheet, sunBy, basic, placeStill: () => own, nz, eyeLift, own: owned, dispose: () => { owned.forEach((m) => m.dispose()); pic.dispose(); } };
}
