// app/home/world/show/lamps.js: A CAR'S LAMPS ALIGHT: the lit faces themselves, and the glare round each as an eye has it. Old cars, so filaments: they come up through orange in a
// third of a second or so and go out through red.
//
//   makeFilament()                      -> { step(dt, want) -> 0..1, level }                       (pure) how hot the wire is
//   lampUniforms({ THREE, TSL })        -> { head, tail, more, day, at, kind, set(lamps) }          at: [p, r] a lamp; kind: [which end, its share, the way it faces]; more: the tail's, as he lifts
//   facesMaterial, glareMaterial({ THREE, TSL, u, attachments })                                   attachments: true for the scene pass, false for a target of colour alone

export const MANY = 24;
const UP = 0.16, DOWN = 0.11;   // s: a bulb's filament is there in 0.1 to 0.3 s, and cools a little faster than it heats
export function makeFilament() { let level = 0; return { get level() { return level; }, step(dt, want) { if (dt > 0) { level += (want - level) * (1 - Math.exp(-dt / (want > level ? UP : DOWN))); if (Math.abs(want - level) < 0.003) level = want; } return level; } }; }

export function lampUniforms({ THREE, TSL }) {
  const { uniform, uniformArray } = TSL, many = () => Array.from({ length: MANY }, () => new THREE.Vector4()), at = many(), kind = many();
  return { head: uniform(0), tail: uniform(0), more: uniform(0), day: uniform(0), at: uniformArray(at, 'vec4'), kind: uniformArray(kind, 'vec4'),
    // list: [{ p, r, share, tail, out }]; -> how many are drawn
    set(list) { const n = Math.min(MANY, list.length); for (let i = 0; i < n; i++) { const l = list[i]; at[i].set(...l.p, l.r); kind[i].set(l.tail ? 1 : 0, l.share, l.out, 0); } return n; } };
}

const kit = (THREE, TSL, attachments) => ({ transparent: { transparent: true, depthWrite: false, depthTest: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor },
  // the scene pass's other pictures are written over, never mixed: so no reflection is asked for here, and the colour under it is left whole
  rest: (m) => { if (attachments) m.mrtNode = TSL.mrt({ metalrough: TSL.vec2(0, 1), refl: TSL.vec2(0, 1) }); return m; } });
const colours = (TSL, u, isTail) => { const { vec3, mix, select } = TSL, warm = mix(vec3(1, 0.3, 0.05), vec3(1, 0.83, 0.58), u.head.mul(u.head)), red = vec3(1, 0.012, 0.006); return select(isTail, red, warm); };

export function facesMaterial({ THREE, TSL, u, attachments }) {
  const { float, vec4, select, attribute, mix } = TSL, k = kit(THREE, TSL, attachments), m = new THREE.MeshBasicNodeMaterial({ ...k.transparent, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const isTail = attribute('aTail', 'float').greaterThan(0.5), level = select(isTail, u.tail, u.head), power = select(isTail, u.more.mul(1.6).add(1.2), float(7));
  m.colorNode = vec4(colours(TSL, u, isTail).mul(level.mul(level)).mul(power).mul(mix(1, 0.7, u.day)), level.mul(0.75)); return k.rest(m);
}

export function glareMaterial({ THREE, TSL, u, attachments }) {
  const { Fn, float, vec3, vec4, select, mix, smoothstep, pow, min, max, dot, normalize, length, uv, varying, instanceIndex, cameraPosition, modelWorldMatrixInverse, Discard } = TSL;
  const k = kit(THREE, TSL, attachments), m = new THREE.SpriteNodeMaterial(k.transparent), L = u.at.element(instanceIndex), K = u.kind.element(instanceIndex), isTail = K.x.greaterThan(0.5);
  const eye = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz.sub(L.xyz), way = normalize(eye), facing = way.z.mul(K.z), into = max(facing, 0);   // how far one looks into it
  const level = select(isTail, u.tail, u.head), seen = smoothstep(-0.05, 0.2, facing);
  const small = min(L.w, 0.08);   // a long strip is many lamps, and each has the glow of a small one
  m.positionNode = L.xyz.add(way.mul(small.mul(0.6).add(0.08)));   // stood off toward the eye, clear of its own glass
  const glare = pow(into, 5), wide = select(isTail, small.mul(1.6).add(0.14), small.mul(1.2).add(0.12).add(glare.mul(0.12)));
  m.scaleNode = wide.mul(level.mul(0.5).add(0.5)).mul(2);
  const vB = varying(level.mul(level).mul(seen).mul(K.y).mul(select(isTail, u.more.mul(0.9).add(0.55), glare.mul(0.8).add(0.3))).mul(mix(1, 0.5, u.day))), vC = varying(colours(TSL, u, isTail));
  m.colorNode = Fn(() => { const r = length(uv().sub(0.5)).mul(2).toVar(), soft = max(float(1).sub(r), 0), a = max(pow(soft, 5).mul(1.6).add(pow(soft, 3).mul(0.16)).mul(vB).sub(0.002), 0).toVar();   // it goes down to nothing: cut off while there is light left, its rim is a ring in the dark
    Discard(a.lessThanEqual(0)); return vec4(mix(vC, vec3(1), pow(soft, 8).mul(vB).clamp(0, 0.6)).mul(a).mul(2.2), a.mul(0.2).clamp(0, 0.6)); })();
  return k.rest(m);
}
