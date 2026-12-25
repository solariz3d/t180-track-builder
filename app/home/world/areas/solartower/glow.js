// app/home/world/areas/solartower/glow.js: THE RECEIVER AND WHAT IT DOES TO THE AIR. Sixteen panels of tubes that take the light of the whole field: too bright to
// look at by day, a dull red for a while after the sun is gone, grey at night; round it the dust in the air catches the light that comes in from the mirrors.
//
//   makeGlow({ ctx }) -> { group, setSun(el), dispose }
import { TOWER } from './layout.js';
import { pixelOf } from './pixel.js';

export function makeGlow({ ctx }) {
  const { THREE, TSL, light } = ctx, { Fn, float, vec3, uniform, uv, positionWorld, positionGeometry, normalWorld, normalize, smoothstep, mix, abs, fract, fwidth, floor, hash, length, pow, exp, max, mx_noise_float } = TSL;
  const group = new THREE.Group(), hot = uniform(0), ember = uniform(0), own = [], H = TOWER.top - TOWER.bottom, PANELS = 16, { every, gone } = pixelOf(TSL); group.name = 'receiver';
  const keep = (x) => { own.push(x); return x; };

  const tubes = keep(new THREE.MeshBasicNodeMaterial()); tubes.name = 'receiver-tubes'; tubes.setupEnvironment = () => null;
  tubes.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), u = uv().x.mul(PANELS), v = uv().y, id = floor(u), q = fract(u), px = fwidth(u);   // px: a pixel, in panels
    const gap = float(1).sub(every(q.min(float(1).sub(q)), 0.012, 0.03, px, 1)), run = abs(fract(q.mul(22)).sub(0.5)).mul(2), round = mix(float(1).sub(run.mul(run)), float(2 / 3), gone(px, 1 / 22)).mul(0.35).add(0.65);
    const head = smoothstep(0.0, 0.05, v).mul(smoothstep(1.0, 0.95, v)), mid = smoothstep(0, 0.22, v).mul(smoothstep(1, 0.78, v));
    const k = mid.mul(0.75).add(0.25).mul(head).mul(hash(id.add(3)).mul(0.25).add(0.85)).mul(mx_noise_float(vec3(u.mul(0.7), v.mul(4), 2)).mul(0.12).add(1));
    const day = mix(vec3(1.0, 0.62, 0.3), vec3(1.0, 0.93, 0.8), k).mul(k).mul(9), night = vec3(1.0, 0.16, 0.03).mul(k).mul(0.5);
    const cold = light.lit(mix(vec3(0.30, 0.29, 0.28), vec3(0.085, 0.08, 0.078), head).mul(round), N, P);
    return light.fog(cold.add(day.mul(hot)).add(night.mul(ember)).mul(gap.mul(0.85).add(0.15)), P); })();
  const drum = new THREE.Mesh(keep(new THREE.CylinderGeometry(TOWER.r, TOWER.r, H, 96, 1, true).translate(0, (TOWER.top + TOWER.bottom) / 2, 0)), tubes); drum.name = 'receiver-drum'; group.add(drum);

  // the air: a card that always faces the eye; the light is thick near the panels and spreads downward, toward the mirrors it comes from
  const air = keep(new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); air.name = 'receiver-air';
  air.colorNode = Fn(() => { const p = uv().sub(0.5).mul(2), y = p.y, x = p.x, down = smoothstep(0.1, -0.9, y), wide = down.mul(1.5).add(1), d = length(TSL.vec2(x.div(wide), y.mul(mix(float(1), float(0.8), down)))), core = abs(y).sub(0.09).max(0), near = length(TSL.vec2(x, core));
    const g = exp(near.mul(-14)).mul(0.8).add(exp(d.mul(-4.6)).mul(0.24)), edge = smoothstep(1, 0.55, length(p)); return vec3(1.0, 0.86, 0.66).mul(g).mul(edge).mul(hot).mul(float(1).sub(light.haze(positionWorld)).mul(0.55).add(0.45)).mul(smoothstep(60, 330, length(positionWorld.sub(TSL.cameraPosition)))); })();
  const card = new THREE.Sprite(air); card.scale.set(380, 380, 1); card.position.y = (TOWER.top + TOWER.bottom) / 2; card.renderOrder = 6; card.name = 'receiver-air'; group.add(card);

  // the red lights a tall thing must carry, slow, after dusk
  const lamp = keep(new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); lamp.name = 'tower-beacon';
  lamp.colorNode = Fn(() => { const d = length(uv().sub(0.5).mul(2)), t = TSL.time.mul(1.9).sin().mul(0.5).add(0.5); return vec3(1, 0.07, 0.03).mul(exp(d.mul(-7)).mul(5).add(smoothstep(0.12, 0.05, d).mul(14))).mul(smoothstep(1, 0.6, d)).mul(smoothstep(0.35, 0.8, light.U.night)).mul(pow(t, float(2)).mul(0.85).add(0.15)); })();
  for (const [x, y, z] of [[3.4, TOWER.h + 0.3, -3.6], [-3.2, TOWER.h + 0.3, 2.6], [8.2, 98.6, 0], [-8.2, 98.6, 0], [0, 98.6, -8.2]]) { const s = new THREE.Sprite(lamp); s.scale.setScalar(9); s.position.set(x, y, z); s.renderOrder = 6; group.add(s); }

  const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const setSun = (el) => { hot.value = step(1.2, 5, el); ember.value = step(-9, -1, el) * (1 - hot.value); };
  return { group, setSun, dispose: () => own.forEach((x) => x.dispose()) };
}
