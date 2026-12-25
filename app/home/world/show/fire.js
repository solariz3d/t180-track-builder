// app/home/world/show/fire.js: A BANG OUT OF THE PIPES: unburnt fuel that lights as it meets the air. After photographs of real ones: at the pipe a smooth, dense tongue no wider than the
// pipe, blue-white, gone in a twentieth of a second; then it tears, and what is left rolls on as ragged billows, white-yellow, then orange, then dark red. The first of it goes some
// 20 m a second (0.75 m in 0.04 s, measured off film), and is stopped by the air. No two are alike: each has a seed, and each pipe its own share.
//
//   makeBang(random)               -> { hit(loud, pipes), step(dt) -> burning, age, loud, seed, glow, share: [a pipe's share] }   (pure)
//   fireUniforms({ THREE, TSL })   -> { age, loud, seed, at, way, set(pipes) -> how many, take(bang) }
//   fireMaterial({ THREE, TSL, u, attachments })                                                  one sprite, EACH a pipe

export const PIPES = 8, EACH = 26, LASTS = 0.3;   // s: the whole of it
const TONGUE = 8;
export function makeBang(random = Math.random) {
  const B = { age: LASTS, loud: 0, seed: 0, glow: 0, share: [],
    hit(loud, pipes) { B.age = 0; B.loud = Math.min(1, Math.max(0, loud)); B.seed = random() * 97; const first = Math.floor(random() * pipes);
      B.share = Array.from({ length: pipes }, (_, i) => (i === first ? 1 : random() < 0.3 + 0.55 * B.loud ? 0.45 + 0.55 * random() : 0)); },   // a small one leaves some pipes dark
    step(dt) { if (B.age < LASTS) B.age = Math.min(LASTS, B.age + Math.max(0, dt)); const q = B.age / LASTS;
      B.glow = q >= 1 ? 0 : B.loud * (0.35 * Math.exp(-B.age / 0.018) + Math.pow(1 - q, 2.2)); return q < 1; } };
  return B;
}

export function fireUniforms({ THREE, TSL }) {
  const { uniform, uniformArray } = TSL, many = () => Array.from({ length: PIPES }, () => new THREE.Vector4()), at = many(), way = many();
  return { age: uniform(LASTS), loud: uniform(0), seed: uniform(0), at: uniformArray(at, 'vec4'), way: uniformArray(way, 'vec4'),
    set(pipes) { const n = Math.min(PIPES, pipes.length); for (let i = 0; i < n; i++) { at[i].set(...pipes[i].p, pipes[i].r); way[i].set(...pipes[i].d, 0); } return n; },
    take(b) { this.age.value = b.age; this.loud.value = b.loud; this.seed.value = b.seed; for (let i = 0; i < PIPES; i++) way[i].w = b.share[i] || 0; } };
}

export function fireMaterial({ THREE, TSL, u, attachments }) {
  const { Fn, float, uint, vec2, vec3, vec4, mrt, select, sin, cos, fract, pow, max, mix, smoothstep, length, cross, normalize, uv, varying, instanceIndex, mx_fractal_noise_float, Discard } = TSL;
  const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, depthTest: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
  const pipe = instanceIndex.div(uint(EACH)), k = float(instanceIndex.mod(uint(EACH))), P = u.at.element(pipe), W = u.way.element(pipe), tongue = k.lessThan(TONGUE), a = u.age;
  const s = float(pipe).mul(31.7).add(k.mul(7.3)).add(u.seed), h = (n) => fract(sin(s.mul(12.9898).add(n * 78.233)).mul(43758.5453)), h1 = h(1), h2 = h(2), h3 = h(3), h4 = h(4), size = mix(0.6, 1.15, u.loud).mul(W.w.mul(0.4).add(0.6));
  // the tongue: a bead every bit of its length, out in 0.02 s
  const t = k.div(TONGUE - 1), out = float(1).sub(pow(max(float(1).sub(a.div(0.022)), 0), 2)), zT = t.mul(mix(0.16, 0.42, u.loud)).mul(out), rT = P.w.mul(float(1.25).add(t.mul(0.7))), bT = max(float(1).sub(a.div(0.075)), 0).mul(float(1).sub(t.mul(0.55)));
  // the billows: each with its own birth, life, reach and drift
  const born = h4.mul(0.035), life = h1.mul(0.13).add(0.09).mul(mix(0.75, 1.25, u.loud)), q = a.sub(born).div(life).clamp(0, 1), run = float(1).sub(pow(float(1).sub(q), 2.6)), zB = h2.mul(0.8).add(0.25).mul(size).mul(run);
  const turn = h3.mul(6.283), off = zB.mul(0.24).mul(h(5).add(0.15)), rB = P.w.mul(0.9).add(h(6).mul(0.6).add(0.5).mul(0.2).mul(size).mul(pow(q, 0.55))), bB = select(a.greaterThan(born), pow(float(1).sub(q), 1.2), float(0));
  const side = normalize(cross(W.xyz, vec3(0.0, 0.98, 0.17))), lift = cross(side, W.xyz);
  m.positionNode = P.xyz.add(W.xyz.mul(select(tongue, zT, zB))).add(select(tongue, vec3(0), side.mul(cos(turn).mul(off)).add(lift.mul(sin(turn).mul(off))).add(vec3(0, 1, 0).mul(q.mul(q).mul(0.07)))));
  m.scaleNode = select(tongue, rT, rB).mul(select(W.w.greaterThan(0), float(1), float(0))).mul(2); m.rotationNode = h3.mul(6.283);
  const vB = varying(select(tongue, bT, bB).mul(W.w.mul(0.5).add(0.5))), vT = varying(select(tongue, float(1), float(0))), vQ = varying(select(tongue, float(0), q)), vS = varying(s), young = float(1).sub(smoothstep(0.0, 0.06, a));
  m.colorNode = Fn(() => {
    const c = uv().sub(0.5).mul(2), torn = mx_fractal_noise_float(vec3(c.mul(1.9), vS.mul(1.7).add(a.mul(9))), 3), r = length(c).add(torn.mul(mix(0.62, 0.16, vT)));   // ragged, but for the tongue
    const body = smoothstep(1, 0.2, r).mul(vB).toVar(); Discard(body.lessThan(0.012));
    const heat = body.mul(float(1).sub(vQ.mul(0.75))), roll = mix(mix(vec3(0.42, 0.03, 0.008), vec3(2.7, 0.72, 0.09), smoothstep(0.02, 0.42, heat)), vec3(6.2, 4.3, 2.1), smoothstep(0.45, 0.95, heat)).add(vec3(0.12, 0.3, 1.5).mul(float(1).sub(heat)).mul(young));
    const jet = mix(vec3(0.16, 0.42, 2.3), vec3(4.6, 5.2, 6.2), smoothstep(0.15, 0.8, body));
    return vec4(mix(roll, jet, vT).mul(body), body.mul(0.55).clamp(0, 0.8)); })();
  if (attachments) m.mrtNode = mrt({ metalrough: vec2(0, 1), refl: vec2(0, 1) });   // (written over, never mixed: no reflection, and the colour left whole)
  return m;
}
