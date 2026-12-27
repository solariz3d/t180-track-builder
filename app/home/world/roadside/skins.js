// app/home/world/roadside/skins.js: WHAT EVERYTHING BESIDE THE ROADS IS MADE OF: one material for each `mat` the pieces name, worn by the same sun, dust and years as the road.
//
//   openSkins({ basic, light: { U, lit, fog, shadeOf }, place, pics }) -> { mats: { concrete, steel, stone, net, sheet, lens }, ready, pics, dispose }      pics: what only these wear, to be sent to the card before their shaders are made
//     basic    () -> the desert's own bare material, which it disposes of itself
//     place    the node for positionNode: the lift toward the eye
//     pics     landskin.js openPictures(): the walls are cut from the rock's own scan, and the sand in the gutter is the land's
//     A geometry carries position, normal, uv, what `lamp` reads, and aMark, vec4: tint 0 to 1, how much darker; the metres it is lifted by, 0 or 1 times roadLift's;
//     and the two numbers markOf gives. uv: metres along, metres round (a wall's: metres up from its top edge); for sheet the picture's own
//   markOf(piece, model, lamps) -> Float32Array, two a point. Pure. piece: an entry of strips or copies; model: its arrays where they stand in the world; lamps: lamps.js copies
//     kind      which of a material's looks (KIND), and in its fraction a wall's height over its foot, a tenth a metre
//     facing    what the lamps' light on the flat road is to be multiplied by for this face: nothing on one that looks away, more on a pole's own top
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { mx_noise_float } from '../noise_short.js';
import { scan, noisePicture } from '../hub/scans.js';
import { airNodes } from '../outside/sky.js';
import { sheet as signSheet, SHINE } from './signs.js';
import { COLOUR } from './glow.js';
import { LAMP } from './place.js';
import { keptAt, lampIn, washOn, GLOW } from './ring/kept.js';
import { FAIR, turned } from './ring/marble.js';
import { whole } from './lay.js';
import { leanAt } from '../outside/grounds.js';
const { Fn, float, vec2, vec3, vec4, attribute, uv, texture, positionWorld, normalWorld, cameraPosition, normalize, length, dot, cross, sign, abs, floor, fract, hash, mix, min, max, pow, select, step, smoothstep, fwidth, dFdx, dFdy, inverseSqrt, reflect } = TSL;

export const KIND = { plain: 0, gutter: 1, wall: 2, below: 3, kerb: 4, beam: 5 };
const BACK = 0.1, MOST = 3;   // the light a face gets back from the lit road whichever way it looks; the most a face near the head may have
const OWN = 2.2;              // how strong a lamp of the mean power is on its own arm
const kindOf = (piece) => { const n = piece.name || piece.part || ''; return /^gutter/.test(n) ? KIND.gutter : /^kerb/.test(n) ? KIND.kerb : /^wall below/.test(n) ? KIND.below : /^wall/.test(n) ? KIND.wall : /^rail(, far)?$/.test(n) ? KIND.beam : KIND.plain; };

// the same in steps, for whoever has frames to keep (index.js): a long strip has thousands of points, and each looks for its lamp
export const markOf = Object.assign((...a) => whole(marking(...a)), { steps: marking });
function* marking(piece, { position: p, normal: n, uv: t }, lamps = []) {
  const count = p.length / 3, out = new Float32Array(2 * count), kind = kindOf(piece), H = LAMP.height, wall = kind === KIND.wall || kind === KIND.below, foot = new Map(), hx = Float64Array.from(lamps, (l) => l.head[0]), hz = Float64Array.from(lamps, (l) => l.head[2]);
  if (wall) for (let i = 0; i < count; i++) { const s = t[2 * i]; foot.set(s, Math.min(foot.get(s) ?? Infinity, p[3 * i + 1])); }
  for (let i = 0; i < count; i++) { if (i % 256 === 255) yield 'how the lamps light a piece';
    const x = p[3 * i], y = p[3 * i + 1], z = p[3 * i + 2]; let near = null, best = Infinity, at = -1; for (let k = 0; k < hx.length; k++) { const a = hx[k] - x, c = hz[k] - z, d = a * a + c * c; if (d < best) { best = d; at = k; } } if (at >= 0) near = lamps[at];
    let facing = 1; if (near) { const a = near.head[0] - x, b = near.head[1] - y, c = near.head[2] - z, d = Math.max(0.5, Math.hypot(a, b, c)), looks = Math.max(0, (n[3 * i] * a + n[3 * i + 1] * b + n[3 * i + 2] * c) / d); facing = Math.min(MOST, BACK + (1 - BACK) * looks / (d * d) * (H * H + best) ** 1.5 / H); }
    out[2 * i] = kind + (wall ? 0.01 + Math.min(0.97, (y - foot.get(t[2 * i])) / 10) : 0.01); out[2 * i + 1] = facing; }
  return out;
}

export function openSkins({ basic, light: { U, lit, fog, shadeOf }, place, pics }) {
  const con = scan('concrete'), noise = noisePicture(), nz = (q) => texture(noise, q), air = airNodes(TSL, U), mats = {}, own = [];
  const mark = attribute('aMark', 'vec4'), kind = floor(mark.z), is = (k) => step(abs(kind.sub(k)), 0.5), flatUp = (N) => smoothstep(0.55, 0.9, N.y);
  const ease = (c, k) => mix(vec3(1), c, k), dusk = smoothstep(0.35, 0.8, U.night);
  const land = (s, q) => { const n = texture(s.n, q); return { c: texture(s.c, q).rgb.div(vec3(...s.mean)), s: vec2(n.a, n.g).mul(2).sub(1) }; };
  // the normal with a slope along and up the face, from how its metres run across the screen
  const tipped = (P, V, N, slope) => { const p1 = dFdx(P), p2 = dFdy(P), u1 = dFdx(V), u2 = dFdy(V), s = sign(dot(cross(p1, p2), N)), q2 = cross(p2, N), q1 = cross(N, p1), T = q2.mul(u1.x).add(q1.mul(u2.x)).mul(s), B = q2.mul(u1.y).add(q1.mul(u2.y)).mul(s), k = inverseSqrt(max(dot(T, T), dot(B, B)).max(1e-20)); return normalize(N.add(T.mul(k).mul(slope.x)).add(B.mul(k).mul(slope.y))); };
  // a dark line where x passes 0, w metres wide, softened over a pixel and gone when it is far thinner than one
  const line = (x, w) => { const f = fwidth(x).add(0.002); return smoothstep(f.add(w), f.mul(0.3).add(w * 0.4), abs(x)).mul(float(w).div(f).mul(1.6).min(1)); };
  // the land's sand, and where it lies: the same tongues down the wind that lie on the road (hub/roads_surface.js), so they run on into the gutter
  const sandy = (P) => { const q = P.xz, n = mx_noise_float(vec3(q.mul(0.004), 1)).mul(0.5).add(0.5), s = land(pics.sand, q.div(3)); return { c: mix(vec3(0.55, 0.255, 0.135), vec3(0.70, 0.405, 0.24), n).mul(leanAt(P)).mul(ease(s.c, 0.8)), s: s.s }; };
  const tongues = (P) => { const q = P.xz, run0 = q.x.mul(0.83).add(q.y.mul(0.56)), lie0 = q.y.mul(0.83).sub(q.x.mul(0.56)), drift = nz(q.div(211)).a.mul(60).add(nz(q.div(83).add(0.6)).r.mul(17)), lie = lie0.add(drift), run = run0.add(drift.mul(0.4));
    return nz(vec2(run.div(163), lie.div(71))).g.mul(0.5).add(nz(vec2(run.div(59), lie.div(18.7)).add(0.4)).b.mul(0.32)).add(nz(vec2(run.div(13.3), lie.div(4.1)).add(0.7)).r.mul(0.18)); };
  const make = (name, look) => { const m = basic(); m.name = `roadside-${name}`; m.positionNode = place; m.colorNode = Fn(() => look(positionWorld, normalize(normalWorld), uv()))(); mats[name] = m; return m; };
  const shown = (alb, N, P, more = vec3(0)) => { const a = alb.mul(float(1).sub(mark.x)); return fog(lit(a, N, P).add(more), P); };
  // the point where it stands, without the lift toward the eye: else what is worked out from its height would creep as one comes near
  const heightOf = (P) => P.y.sub(length(P.sub(cameraPosition)).mul(0.0006).add(0.04).mul(mark.y));

  // ---- CONCRETE: the kit's scan. A gutter is cast in lengths of 3 m, stained where the water runs and half full of the road's sand; a bridge shows its boards, its lifts and its years
  make('concrete', (P, N, V) => {
    const gutter = is(KIND.gutter), T = con.at(V, smoothstep(0.42, 0.58, nz(V.div(5.6)).a)), big = nz(V.div(19)), mid = nz(V.div(4.3).add(0.37)), fine = nz(V.div(0.9)), wall = smoothstep(0.75, 0.35, abs(N.y));
    const slab = floor(V.x.div(3)), gap = fract(V.x.div(3)).sub(0.5).abs().sub(0.5).mul(3).add(fine.r.sub(0.5).mul(0.02)), tone = hash(slab.add(700)).sub(0.5);
    let c = mix(vec3(0.38, 0.335, 0.275), vec3(0.52, 0.47, 0.395), big.r.mul(0.55).add(mid.g.mul(0.45))).mul(ease(T.rgb, 0.95)).mul(tone.mul(mix(float(0.1), float(0.3), gutter)).add(1));
    // the boards it was cast between, and the level line where one day's work stopped
    const y = heightOf(P), board = line(fract(y.div(0.21)).sub(0.5).mul(0.21), 0.006).mul(0.28), lift = line(fract(y.div(2.3)).sub(0.5).mul(2.3).add(mid.r.sub(0.5).mul(0.06)), 0.012).mul(0.5), cast = max(board, lift).mul(wall).mul(float(1).sub(gutter));
    // dark runs down its faces, some with the white that water draws out of it, and here and there the iron inside coming through
    const run = nz(vec2(V.x.mul(0.37), y.mul(0.021))).g.mul(0.6).add(nz(vec2(V.x.mul(1.1), y.mul(0.05)).add(0.6)).b.mul(0.4)), dark = smoothstep(0.52, 0.80, run).mul(wall).mul(big.a.mul(0.6).add(0.4)), white = smoothstep(0.71, 0.76, nz(vec2(V.x.mul(0.53), y.mul(0.03)).add(0.21)).g).mul(wall).mul(0.4), iron = smoothstep(0.80, 0.90, nz(vec2(V.x.mul(0.8), y.mul(0.11)).add(0.8)).b).mul(wall).mul(0.5);
    c = c.mul(float(1).sub(dark.mul(0.42))); c = mix(c, vec3(0.60, 0.56, 0.49), white.mul(float(1).sub(dark))); c = mix(c, vec3(0.27, 0.115, 0.055), iron); c = c.mul(float(1).sub(cast));
    // where the water runs down the gutter, and cracks from side to side
    const wet = smoothstep(0.10, 0.17, V.y).mul(smoothstep(0.36, 0.28, V.y)).mul(mid.b.mul(0.5).add(0.35)), crack = line(fract(V.x.div(3)).sub(hash(slab.add(90)).mul(0.6).add(0.2)).mul(3).add(fine.b.sub(0.5).mul(0.16)), 0.005).mul(step(0.55, hash(slab.add(31))));
    c = c.mul(float(1).sub(wet.mul(gutter).mul(0.55)));
    const joint = line(gap, 0.014).mul(mix(wall.mul(0.45), float(0.85), gutter)); c = c.mul(float(1).sub(max(joint, crack.mul(gutter).mul(0.7))));
    const dust = flatUp(N).mul(smoothstep(0.25, 0.8, mid.a.add(fine.g.mul(0.3)))).mul(0.5); c = mix(c, vec3(0.53, 0.315, 0.195), dust);
    const S = sandy(P), low = smoothstep(0.24, 0.03, abs(V.y.sub(0.17))), deep = tongues(P).add(low.mul(0.19)).sub(mid.r.mul(0.10)).add(fine.g.sub(0.5).mul(0.06)).sub(0.575), sand = smoothstep(-0.02, 0.02, deep).mul(gutter).mul(smoothstep(0.52, 0.42, V.y));
    c = mix(c, S.c, sand);
    const slope = mix(T.slope.mul(0.8), vec2(S.s.x, S.s.y).mul(0.4), sand).mul(smoothstep(70, 15, length(P.sub(cameraPosition))));
    return shown(c, tipped(P, V, N, slope), P); });

  // ---- STONE: the canyon's own rock, cut and laid by hand. Courses keep level whatever the road does, and the top course follows it; a kerb is the same trade in a paler stone
  make('stone', (P, N, V) => {
    const y = heightOf(P), kerb = is(KIND.kerb), K = keptAt(P), keep = K.kept.mul(kerb).toVar(), dCam = length(P.sub(cameraPosition)), wob = nz(vec2(V.x, y).div(4.1)).rg.sub(0.5).mul(vec2(0.09, 0.08)).add(nz(vec2(V.x, y).div(1.05).add(0.4)).ba.sub(0.5).mul(0.028)), q = vec2(V.x, y).add(wob), H = 0.47;
    // a course, and in some lengths of it two thin ones in its place
    const r0 = floor(q.y.div(H)), fy = q.y.div(H).sub(r0), at = q.x.div(2.35).add(hash(r0.add(4900)).mul(9)), part = floor(at), id = r0.add(4000).mul(61).add(part), two = step(hash(id.add(11)), 0.42), cut = hash(id.add(23)).mul(0.24).add(0.38), up = step(cut, fy).mul(two);
    const lowY = select(two.greaterThan(0.5), select(up.greaterThan(0.5), fy.sub(cut), fy), fy).mul(H), highY = select(two.greaterThan(0.5), select(up.greaterThan(0.5), float(1).sub(fy), cut.sub(fy)), float(1).sub(fy)).mul(H);
    const own = id.mul(2).add(up), n = floor(hash(own.add(57)).mul(2.4).add(2)).add(two), f = fract(at).mul(n), b0 = floor(f), shift = (i) => hash(own.mul(7).add(i).add(5)).sub(0.5).mul(0.5).mul(step(0.5, i)).mul(step(i, n.sub(0.5))), wide = float(2.35).div(n);
    const s0 = shift(b0), s1 = shift(b0.add(1)), g = f.sub(b0), before = step(g, s0), after = step(s1.add(1), g), block = b0.sub(before).add(after), left = select(before.greaterThan(0.5), g.add(1).sub(shift(b0.sub(1))), select(after.greaterThan(0.5), g.sub(1).sub(s1), g.sub(s0))).mul(wide), right = select(before.greaterThan(0.5), s0.sub(g), select(after.greaterThan(0.5), shift(b0.add(2)).add(2).sub(g), s1.add(1).sub(g))).mul(wide);
    const it = own.mul(7).add(block).add(301), r = hash(it), e2 = hash(it.add(77)), ex = min(left, right), ey = min(lowY, highY);
    // the top course: long slabs under the slope of the road. What lies flat has no height to be read by, only its metres round
    const cap = smoothstep(-0.185, -0.175, V.y).mul(float(1).sub(kerb)), slabX = V.x.div(1.25).add(nz(vec2(V.x.div(40), 0.3)).r), slab = floor(slabX), capE = float(0.5).sub(abs(fract(slabX).sub(0.5))).mul(1.25);
    const kerbX = V.x.div(0.92), kerbE = float(0.5).sub(abs(fract(kerbX).sub(0.5))).mul(0.92), e = mix(mix(min(ex, ey), capE, cap), kerbE, kerb);
    const pix = length(fwidth(vec2(V.x, y))), far = smoothstep(0.05, 0.3, pix), open = nz(vec2(V.x, y).div(0.6)).r.mul(0.014).add(mix(float(0.004), float(0.001), kerb)), joint = mix(smoothstep(open, open.add(0.012).add(pix), e), float(0.9), far);
    const k = smoothstep(90, 25, dCam), own2 = max(kerb, cap), T = land(pics.cliff, mix(vec2(V.x, y.negate()).add(vec2(r, e2).mul(7)), V.mul(vec2(1, -1)), own2).div(2.3)), big = nz(vec2(V.x, y).div(13)), mid = nz(vec2(V.x, y).div(2.7).add(0.2));
    let c = mix(mix(vec3(0.34, 0.165, 0.10), vec3(0.50, 0.285, 0.185), r), vec3(0.58, 0.41, 0.295), smoothstep(0.72, 0.95, e2)); c = mix(c, mix(vec3(0.46, 0.31, 0.22), vec3(0.55, 0.40, 0.30), hash(slab.add(60))), cap);
    c = mix(c, mix(vec3(0.44, 0.375, 0.30), vec3(0.57, 0.50, 0.41), hash(floor(kerbX).add(40))), kerb); c = c.mul(ease(T.c, k.mul(0.45).add(0.4).mul(mix(float(1), float(0.55), own2)))).mul(mid.g.sub(0.5).mul(0.24).add(1));
    // along the drive the kerb is cut from the fountain's own marble, and swept
    const mq = P.xz.add(nz(P.xz.div(9.1)).rg.sub(0.5).mul(3.4)), vein = (t, w) => smoothstep(w, 0, abs(t.sub(0.5))), grey = vein(nz(mq.div(6.3)).b, 0.10).mul(0.55).add(vein(nz(mq.yx.div(2.1)).g, 0.05).mul(0.4)).clamp(0, 1);
    c = mix(c, mix(vec3(0.76, 0.76, 0.755), vec3(0.42, 0.425, 0.44), grey).mul(hash(floor(kerbX).add(40)).mul(0.06).add(0.95)), keep);
    // the joints: lime and blown sand, mostly washed back; between two slabs hardly deeper than the stone. Under the slabs less light comes in
    c = mix(mix(mix(vec3(0.42, 0.28, 0.19), vec3(0.24, 0.145, 0.10), smoothstep(0.35, 0.65, big.b)).mul(0.85), c.mul(0.66), max(cap, keep)), c, joint);
    c = c.mul(mix(float(1), smoothstep(-0.34, -0.19, V.y).mul(-0.42).add(1), float(1).sub(cap).mul(float(1).sub(kerb)).mul(smoothstep(0.7, 0.3, N.y))));
    // the dark crust that water leaves below the slabs in tongues, and dust and sand on whatever is flat and against the foot
    const tongue = nz(vec2(V.x.div(5.3), V.y.div(31))).g.mul(0.6).add(nz(vec2(V.x.div(1.7), V.y.div(11)).add(0.3)).b.mul(0.4)), crust = smoothstep(0.50, 0.86, tongue).mul(smoothstep(mid.r.mul(-3.6).sub(0.7), -0.2, V.y)).mul(float(1).sub(kerb)); c = c.mul(mix(vec3(1), vec3(0.52, 0.47, 0.47), crust.mul(0.85)));
    const over = fract(mark.z).mul(10).sub(0.5), foot = smoothstep(0.16, 0.0, over.sub(mid.a.sub(0.35).mul(0.5)).add(T.c.g.sub(1).mul(0.08))).mul(is(KIND.wall)), dust = max(flatUp(N).mul(smoothstep(0.3, 0.75, mid.b.add(big.a.mul(0.3)))).mul(0.7), foot.mul(0.7)).mul(float(1).sub(keep));
    c = mix(c, vec3(0.57, 0.33, 0.20), dust.min(0.85));
    // each stone lies a little out of line and is worn round at its edges
    const round = (d) => smoothstep(0.075, 0.0, d), near = float(1).sub(far).mul(float(1).sub(cap)).mul(float(1).sub(kerb)), slope = vec2(select(left.lessThan(right), round(left).negate(), round(right)), select(lowY.lessThan(highY), round(lowY).negate(), round(highY))).mul(0.42).add(vec2(r, e2).sub(0.5).mul(0.2)).mul(near).add(T.s.mul(k.mul(0.75)).mul(float(1).sub(keep)));
    // the drive's kerb takes the light as the fountain's marble does: white by day and without the sand's pink on its shaded side, grey and not blue under the moon, and washed by the low lamps set in it
    const washed = c.mul(washOn(K, y.sub(0.03), turned(N))).mul(1.1), aside = smoothstep(0.15, 0, TSL.dot(N, vec3(U.toSun))), fair = c.mul(mix(vec3(1), mix(mix(vec3(...FAIR).mul(0.46), vec3(0.62, 0.80, 1.04), aside), vec3(1.6, 0.98, 0.60), dusk), keep));
    return shown(fair, tipped(P, V, N, slope), P, vec3(...GLOW).mul(lampIn(K, y.sub(0.03))).add(washed).mul(keep).mul(dusk)); });

  // ---- STEEL: old zinc gone dull, rust from its laps, its lower lip and its scratches, dust on what looks up. It mirrors a sky with no star or cloud in it
  make('steel', (P, N, V) => {
    const beam = is(KIND.beam), q = vec2(V.x, V.y), big = nz(q.div(7.7)), mid = nz(vec2(q.x.div(1.9), q.y.div(1.1))), fine = nz(q.div(0.43)), lap = fract(V.x.div(4)).sub(0.5).mul(4), seam = line(lap, 0.012).mul(beam);
    const rust = smoothstep(mix(float(0.74), float(0.66), beam), mix(float(0.90), float(0.78), beam), mid.g.mul(0.55).add(big.r.mul(0.3)).add(fine.b.mul(0.15)).add(smoothstep(0.22, 0.0, abs(lap)).mul(beam).mul(hash(floor(V.x.div(4)).add(12))).mul(0.12)).add(smoothstep(0.10, 0.0, V.y).mul(beam).mul(0.09))), streak = smoothstep(0.5, 0.75, nz(vec2(V.x.mul(2.1), V.y.mul(0.3))).a).mul(0.18);
    let c = mix(vec3(0.30, 0.295, 0.28), vec3(0.42, 0.415, 0.395), big.a.mul(0.5).add(fine.r.mul(0.5))).mul(float(1).sub(streak)); c = mix(c, vec3(0.235, 0.10, 0.05).mul(fine.g.mul(0.8).add(0.6)), rust.mul(0.85)); c = c.mul(float(1).sub(seam.mul(0.6)));
    const dust = smoothstep(0.1, 0.8, N.y).mul(mid.a.mul(0.5).add(0.3)).add(big.g.mul(0.16)); c = mix(c, vec3(0.53, 0.315, 0.195), dust);
    const E = normalize(P.sub(cameraPosition)), R = reflect(E, N), soft = mix(air.plain(normalize(vec3(R.x, R.y.max(0.02), R.z))), vec3(U.zen), pow(smoothstep(0, 0.55, R.y), float(0.7))), ground = vec3(0.32, 0.17, 0.10).mul(vec3(U.oAmb)), sky = mix(ground, soft, smoothstep(-0.25, 0.2, R.y));
    const clean = float(1).sub(max(rust, dust)).mul(float(1).sub(mark.x)), face = pow(float(1).sub(dot(E.negate(), N).max(0)), float(4)).mul(0.3).add(0.14), glint = vec3(U.sunCol).mul(U.oSun).mul(shadeOf(P).x).mul(pow(dot(R, vec3(U.toSun)).max(0), float(24))).mul(0.16);
    // a street lamp's own arm and the top of its post: its light falls away from them (street.js), but in the glow of the head they are never dark. The foot has the street's light already
    const post = attribute('aLamp', 'vec4'), own = vec3(...COLOUR).mul(step(post.z, -0.5).mul(post.y).mul(post.w).mul(mark.w).mul(OWN)).mul(dusk);
    return shown(c, N, P, sky.mul(face).add(glint).mul(clean).add(c.mul(float(1).sub(mark.x)).mul(own))); });

  // ---- THE NET: wire near by, ropes over it from plate to plate, and from afar only a shade on the rock
  { const m = basic(); m.name = 'roadside-net'; m.positionNode = place; m.transparent = true; m.depthWrite = false; m.side = THREE.DoubleSide; mats.net = m;
    m.colorNode = Fn(() => { const P = positionWorld, N0 = normalize(normalWorld), N = N0.mul(sign(dot(N0, cameraPosition.sub(P)))), V = uv(), d = V.div(0.27), wire = (t, w) => { const f = fwidth(t).max(1e-4), a = abs(fract(t).sub(0.5)); return smoothstep(f.add(w), float(w).mul(0.6), a).mul(float(w * 2).div(f.add(w * 2)).min(1)); };
      const mesh = max(wire(d.x.add(d.y), 0.045), wire(d.x.sub(d.y), 0.045)), rope = max(wire(V.x.div(4).add(0.5), 0.006), wire(V.y.div(2.6), 0.009)), a = max(max(mesh.mul(0.9), rope), 0.12), c = mix(vec3(0.20, 0.165, 0.135), vec3(0.30, 0.26, 0.22), rope);
      return vec4(shown(c, N, P), a); })(); }

  // ---- THE SIGNS' one picture, a little sanded and faded, and showing by night in what light there is
  const S = signSheet(), page = document.createElement('canvas'); page.width = S.w; page.height = S.h; S.paint(page.getContext('2d')); const print = new THREE.CanvasTexture(page); print.colorSpace = THREE.SRGBColorSpace; print.anisotropy = 8; own.push(print);
  make('sheet', (P, N, V) => { const q = vec2(P.x.add(P.z), P.y), worn = nz(q.div(1.7)).g.mul(0.5).add(nz(q.div(0.5)).b.mul(0.5)), c = mix(texture(print, V).rgb.mul(0.78), vec3(0.46, 0.33, 0.24), smoothstep(0.5, 0.9, worn).mul(0.35).add(0.05)); return shown(c, N, P, c.mul(vec3(...COLOUR)).mul(dusk.mul(SHINE))); });
  { const m = basic(); m.name = 'roadside-lens'; m.positionNode = place; m.colorNode = Fn(() => fog(vec3(...COLOUR).mul(dusk.mul(5).add(0.12)), positionWorld))(); mats.lens = m; }

  return { mats, ready: () => con.ready, pics: [...con.pics, print], dispose() { con.dispose(); own.splice(0).forEach((t) => t.dispose()); } };
}
