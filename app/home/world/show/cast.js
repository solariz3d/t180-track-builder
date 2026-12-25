// app/home/world/show/cast.js: THE LIGHT A CAR'S LAMPS AND FIRE THROW ON THE DISC under it. The disc's own material adds it (themes/og.js, the mirror's out): a sheet of glow laid
// over the disc would have wiped the car's shadow out of it, for what lies over a surface in the scene pass writes over that surface's other pictures too.
//
//   makeCast({ THREE, TSL }) -> { on, fire, jet, tail, head, thrown }   fire, jet, tail, head: { at, rgb } uniforms, in the world; head.dir: the way the beam goes; on: 0 costs one test a point
//   thrown: the light a point of the disc sends on, a node

const STEEL = 0.24;   // what the turned steel gives back of it
export function makeCast({ THREE, TSL }) {
  const { Fn, If, uniform, vec3, dot, max, normalize, smoothstep, positionWorld, normalWorld } = TSL, v = () => uniform(new THREE.Vector3()), c = () => uniform(new THREE.Color(0, 0, 0));
  const on = uniform(0), fire = { at: v(), rgb: c() }, jet = { at: v(), rgb: c() }, tail = { at: v(), rgb: c() }, head = { at: v(), rgb: c(), dir: v() };
  const from = (l) => { const to = l.at.sub(positionWorld), d2 = max(dot(to, to), 0.02); return l.rgb.mul(max(to.y, 0)).div(d2.mul(d2.sqrt())); };   // a small light over a flat floor
  const thrown = Fn(() => { const sum = vec3(0).toVar();
    If(on.greaterThan(0).and(normalWorld.y.greaterThan(0.5)), () => { const way = normalize(positionWorld.sub(head.at));
      sum.assign(from(fire).add(from(jet)).add(from(tail)).add(from(head).mul(smoothstep(0.5, 0.97, dot(way, head.dir)))).mul(STEEL)); });
    return sum; })();
  return { on, fire, jet, tail, head, thrown };
}
