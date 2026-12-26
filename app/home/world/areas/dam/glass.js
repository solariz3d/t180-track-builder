// app/home/world/areas/dam/glass.js: WINDOWS of the power house and the intake towers: panes between steel bars, as a hot dusty yard leaves them.
//   window(m, [x, y, z], yaw, w, h, cols, rows, { bar, id, glow })   on a Mesher: the glass and its bars, looking to (sin yaw, cos yaw); one quad and a few boxes
//   panes(ctx, { shadow }) -> material for the surface called 'glass'. uv counts PANES, a whole number at each bar, so every pane has its own lean, dirt and dark;
//     the mask g is how much lamplight stands behind it after dusk. From afar, where a pane comes down to a few pixels, only what the panes do on the average is left
import { pixelOf } from '../solartower/pixel.js';
export const FRAME = { as: 'painted', rust: 0.14, wear: 0.35, dust: 0.3, tint: [0.44, 0.47, 0.43] };
export function window(m, [x, y, z], yaw, w, h, cols, rows, { bar = 0.08, id = 0, r = 0.8, glow = 0 } = {}) {
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (a, b, d) => [x + a * c + d * s, y + b, z - a * s + d * c], X = w / 2, Y = h / 2;
  m.quad('glass', P(-X, -Y, 0), P(X, -Y, 0), P(X, Y, 0), P(-X, Y, 0), { r, g: glow, uv: [[id, 0], [id + cols, 0], [id + cols, rows], [id, rows]] });
  for (let i = 0; i <= cols; i++) { const wide = i % cols ? bar : bar * 1.7; m.box('steel', P(-X + w * i / cols, 0, 0.04), [wide, h, 0.12], { yaw, r, skip: 'ktb' }); } for (let i = 0; i <= rows; i++) m.box('steel', P(0, -Y + h * i / rows, 0.05), [w, i % rows ? bar * 0.8 : bar * 1.9, 0.14], { yaw, r, skip: 'krl' }); }

export function panes({ THREE, TSL, light }, { shadow = null } = {}) {
  const { Fn, float, vec2, vec3, uv, attribute, positionWorld, normalWorld, cameraPosition, normalize, smoothstep, mix, fract, floor, hash, dot, cross, reflect, pow, fwidth, max, mx_noise_float } = TSL, { gone } = pixelOf(TSL), U = light.U, m = new THREE.MeshBasicNodeMaterial(); m.setupEnvironment = () => null; m.name = 'dam-panes';
  m.colorNode = Fn(() => { const P = positionWorld, q = uv(), Ng = normalize(normalWorld), T = normalize(cross(vec3(0, 1, 0), Ng)), V = normalize(cameraPosition.sub(P)), M = attribute('color', 'vec4'), cell = floor(q), in1 = fract(q), k = cell.x.mul(37).add(cell.y.mul(1013)).add(7), h1 = hash(k), h2 = hash(k.add(5003)), h3own = hash(k.add(9001)),
      px = fwidth(q).toVar(), far = gone(max(px.x, px.y), 1).toVar(), fine = gone(px.x, 1 / 6), h3 = mix(h3own, float(0.5), far);   // px: a pixel, in panes; far: 1 once a pane is two pixels or less
    // no two panes were set in one plane, and none is quite flat
    const wave = mx_noise_float(vec3(q.mul(1.7), 1)).mul(0.012), own = far.oneMinus(), N = normalize(Ng.add(T.mul(h1.sub(0.5).mul(0.05).add(wave).mul(own))).add(vec3(0, 1, 0).mul(h2.sub(0.5).mul(0.05).add(wave).mul(own)))), R = reflect(V.negate(), N), nv = dot(N, V).max(0.03);
    const land = light.shadeOf ? light.shadeOf(P) : vec2(1, 1), sky = vec3(U.oAmb).mul(land.y), sun = vec3(U.sunCol).mul(U.oSun), ownSun = shadow ? shadow.at(P, Ng) : float(1);
    // what it mirrors: the sky, the canyon's walls under it to a ragged line, the sand below
    const rim = mx_noise_float(vec3(R.x.mul(5), R.z.mul(5), 3)).mul(0.07).add(0.20), rock = vec3(0.40, 0.18, 0.10).mul(sky.add(sun.mul(0.26))), sand = vec3(0.56, 0.32, 0.19).mul(sky.add(sun.mul(U.toSun.y.max(0)).mul(0.8))), seen = mix(sand, mix(rock, light.skyOf(R), smoothstep(rim.sub(0.03), rim.add(0.03), R.y)), smoothstep(-0.03, 0.01, R.y));
    const F = pow(float(1).sub(nv), float(5)).mul(0.92).add(0.08);   // both faces of the pane
    // what stands behind it: a hall's far ribs and its beams four metres in, moving against the bars as one goes by
    const d = V.negate(), deep = float(4.2).div(dot(d, Ng).negate().max(0.12)), at = vec2(dot(P.add(d.mul(deep)), T), P.y.add(d.y.mul(deep))), pa = fwidth(at), blur = max(gone(pa.x, 5.9), gone(pa.y, 5.2)), rib = smoothstep(0.30, 0.36, fract(at.x.div(5.9)).sub(0.5).abs()), beam = smoothstep(0.36, 0.41, fract(at.y.div(5.2)).sub(0.5).abs()), room = vec3(0.115, 0.10, 0.085).mul(mix(rib.max(beam), float(0.49), blur).mul(0.75).add(0.13)).mul(sky.mul(0.8).add(sun.mul(0.10).mul(land.x))).mul(h3.mul(0.9).add(0.25));
    // dust: blown on, rinsed to the foot of each pane by what little rain there is, thick on a few that nobody has wiped
    const rinsed = mx_noise_float(vec3(q.x.mul(6), q.y.mul(0.7), 5)).mul(fine.oneMinus()).mul(0.5).add(0.5), film = float(0.10).add(mix(pow(h1, float(5)), float(1 / 6), far).mul(0.5)).add(mix(smoothstep(0.42, 0.02, in1.y), float(0.22), far).mul(rinsed).mul(0.38)).add(rinsed.mul(0.10)).add(mix(smoothstep(0.16, 0.0, in1.x.min(in1.x.oneMinus())), float(0.16), far).mul(0.12)).min(0.85), dust = vec3(0.43, 0.315, 0.215);
    const lamp = vec3(1, 0.60, 0.28).mul(smoothstep(0.35, 0.8, U.night)).mul(M.g).mul(smoothstep(0.25, 0.8, h3).mul(0.42).add(0.07)).mul(mix(smoothstep(0.8, 0.2, fract(at.y.div(5.2))), float(0.5), blur).mul(0.6).add(0.5));
    let out = mix(room.add(lamp), seen, F).add(sun.mul(pow(dot(R, vec3(U.toSun)).max(0), mix(float(900), float(515), far))).mul(mix(float(4), float(2.3), far)).mul(F).mul(land.x).mul(ownSun)); out = mix(out, light.lit({ P, N: Ng, alb: dust, rough: float(0.95), ao: M.r, shadow: ownSun }), film); if (shadow) out = out.add(shadow.lampsOn(P, Ng, U).mul(dust).mul(film)); return light.fog(out, P); })(); return m; }
