// app/home/world/areas/cave/wear.js: WHAT THE SHAPES OF THE TWO ROCK PLACES WEAR (cave, cliffs): the kit's surfaces under the room's own light, and the few
// things the kit has no surface for: glass, leaves, cloth, a smooth hull, a mirror.
//
//   outfit({ kit, L, S, dim, table })     table: { <material name in the file>: { as: <kit surface>, ...options } or a material made below }
//     .one(part, { at, yaw, tilt, scale, far, farAt, cast }), .many(part, places, { far, farAt, tile, cast })     as the kit's own, in this table's dress
//   makers({ ctx, kit, L })               { matte, glass, mirror }: materials lit by the same light and lamps
import { makeOne, makeFar, makeMany } from '../../kit/index.js';
import { inRoom } from './rock.js';

export function outfit({ kit, L, S, dim, table, sheets = null }) {
  const dress = (far) => (name) => { const w = table[name]; if (!w) throw new Error(`rock: no dress for "${name}"`); if (w.isMaterial) return w; const { as, own = false, ...o } = w; return (own ? sheets : kit).surface(as, { ...o, ...(far ? { far: true } : {}), shadow: L }); };
  const throwOn = (o, cast) => { if (S && cast !== false) (S.later = S.later || []).push(o); return o; };
  const need = (part) => { if (!part) throw new Error('rock: a shape is missing from its file'); return inRoom(part, dim); };
  const one = (part, { at = [0, 0, 0], yaw = 0, tilt = 0, roll = 0, scale = 1, far = null, farAt = 260, cast } = {}) => { const n = makeOne(need(part), dress(false)), o = far ? makeFar(n, makeOne(need(far), dress(true)), farAt) : n;
    o.position.set(...at); o.rotation.set(tilt, yaw, roll, 'YXZ'); o.scale.setScalar(scale); return throwOn(o, cast); };
  const many = (part, places, { far = null, farAt = 130, tile = 60, cast } = {}) => throwOn(makeMany(need(part), far ? need(far) : null, places, { dress: dress(false), dressFar: dress(true), at: farAt, tile }), cast);
  return { one, many, dress };
}

export function makers({ ctx, kit, L }) {
  const { THREE, TSL } = ctx, { Fn, vec3, float, positionWorld, normalWorld, normalize, cameraPosition, dot, reflect, attribute, uv, mix, smoothstep, pow, mx_noise_float, abs, fract, positionGeometry } = TSL, K = kit.light, own = [];
  const basic = (o) => { const m = new THREE.MeshBasicNodeMaterial(o); m.setupEnvironment = () => null; own.push(m); return m; };
  const shine = ({ P, N, alb, rough, metal = float(0), ao }) => K.lit({ P, N, alb, rough, ao, metal, shadow: L.at(P, N) }).add(L.lampsOn(P, N).mul(alb));
  // one plain colour, a little uneven. thin: light that falls on the far side shows through (leaves, cloth). pattern(uv) -> a factor on the colour
  const matte = (colour, { rough = 0.8, twoSided = false, thin = 0, vary = 0.25, metal = 0, pattern = null, dust = 0 } = {}) => { const m = basic({ side: twoSided ? THREE.DoubleSide : THREE.FrontSide });
    m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), masks = attribute('color', 'vec4'); let alb = vec3(...colour).mul(mx_noise_float(P.mul(1.7)).mul(vary).add(mx_noise_float(P.mul(0.23)).mul(vary * 0.7)).add(1)); if (pattern) alb = alb.mul(pattern(uv()));
      alb = mix(alb, alb.mul(0.25), masks.z); if (dust) alb = mix(alb, vec3(0.6, 0.36, 0.22), smoothstep(0.35, 0.95, N.y).mul(mx_noise_float(P.mul(0.9)).mul(0.35).add(0.65)).mul(dust));
      let c = shine({ P, N, alb, rough: float(rough), metal: float(metal), ao: masks.x }); if (thin) c = c.add(shine({ P, N: N.negate(), alb: alb.mul(vec3(1, 1, 0.6)), rough: float(1), ao: masks.x }).mul(thin)); return K.fog(c, P); })(); return m; };
  // a window: the outside in it, more the flatter the look, and the room dimly behind
  const glass = ({ tint = [0.05, 0.06, 0.055], see = 0.5 } = {}) => { const m = basic({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const face = (N, V) => float(0.05).add(pow(float(1).sub(abs(dot(N, V))), float(5)).mul(0.95));
    m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), V = normalize(cameraPosition.sub(P)), R = reflect(V.negate(), N), ground = vec3(0.42, 0.22, 0.13).mul(vec3(K.U.oAmb).add(vec3(K.U.sunCol).mul(K.U.oSun).mul(0.3))), f = face(N, V); return K.fog(mix(vec3(...tint), mix(ground, K.skyOf(R), smoothstep(-0.04, 0.12, R.y)).mul(float(1).sub(K.U.night.mul(0.7))), f.mul(1.4).min(1)), P); })();
    m.opacityNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), V = normalize(cameraPosition.sub(P)); return face(N, V).add(1 - see).min(1); })(); return m; };
  const mirror = () => { const m = basic({}); m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), V = normalize(cameraPosition.sub(P)), R = reflect(V.negate(), N); return K.fog(mix(vec3(0.42, 0.22, 0.13).mul(vec3(K.U.oAmb).add(vec3(K.U.sunCol).mul(K.U.oSun).mul(0.35))), K.skyOf(R), smoothstep(-0.03, 0.03, R.y)).mul(0.86), P); })(); return m; };
  return { matte, glass, mirror, shine, basic, own, dispose: () => own.forEach((m) => m.dispose()) };
}
