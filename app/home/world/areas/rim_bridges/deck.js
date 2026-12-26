// app/home/world/areas/rim_bridges/deck.js: WHAT LIES ON THE DECKS: the rim road's own surface run over a bridge.
//
//   layTar({ THREE, light, look, S, made, step })     a mesh in the world's metres: the tar, the lines and the sand every road here has (hub/roads_surface.js). The road is see-through where sand lies on it, for the land to show; a deck has no land under it, so here the sand is drawn. made: { way, from, to, runs }, way.js's line and the deck's two ends on it; runs (bore.js RUNS): where the same tar goes on over the ground past an end, with a shoulder of sand down to the rock, and through a bore. face: the bore's near face; left out, there is none
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { linesOn, GIVE } from '../../roadside/ring/ranks.js';
import { on } from './way.js';
import { roadLift } from '../../outside/landdraw.js';
const { Fn, float, vec3, attribute, positionWorld, normalize, mix } = TSL;

const KEPT = 0.63, SAND = 0.08, TWIN = 2;   // how well the rim road's tar is kept (roadside/ring/ranks.js, 2.4); how much sand lies on it here: the wind takes it off a deck, and the road's own thins out toward it (ranks.js SWEPT), so no line is broken by it; its middle line, the double one the road comes with
const BLOWN = vec3(0.47, 0.295, 0.19);     // the sand's colour

const LAID = 0.12, UNDER = 0.4;   // m: the shoulder where the road's own ground begins; how far the tar runs on under the road's, or there is a slit between the two
const SHOULDER = { wide: 1.4, down: 0.75 }, DUSK = 4.3;   // past a deck: m of sand beside the tar, and how far it goes down; m into a bore where half the sky is gone (outside/landdraw.js sky)
const dim = (m) => 0.05 + 0.95 / (1 + (Math.max(0, m) / DUSK) ** 2);

export function layTar({ THREE, light, look, S = null, made, step = 2.5 }) {
  const { way, from, to, runs = [] } = made, W = way.w / 2, tar = [-W, -W * 0.6, 0, W * 0.6, W], pos = [], nor = [], road = [], rank = [], side = [], light_ = [], ix = [];
  const strip = (a0, b0, cols, face = null, end = b0) => { const F = [...way.frames(Math.min(a0, b0), Math.max(a0, b0), step), ...(cols.length > tar.length ? [way.at(b0 + UNDER * Math.sign(b0 - a0))] : [])].sort((a, b) => a.s - b.s), n = cols.length, first = pos.length / 3; F.forEach((f, i) => { const a = F[Math.max(0, i - 1)], b = F[Math.min(F.length - 1, i + 1)], up = (b.y - a.y) / (b.s - a.s), l = Math.hypot(up, 1);
    // the road counts across it the other way about than a bridge does (v, side)
    const lit = face === null ? 1 : Math.min(1, dim((f.s - face) * Math.sign(b0 - a0)) + dim((end - f.s) * Math.sign(b0 - a0)));   // day comes in at both its ends
    const on_ = (f.s - end) * Math.sign(b0 - a0), past = on_ <= 1e-6 ? 0 : end === b0 ? 2 : on_ / Math.abs(b0 - end), down = SHOULDER.down + (LAID - SHOULDER.down) * Math.min(1, past);   // past a bore the road's own ground lies close under its tar
    for (const v of cols) { pos.push(...on(f, -v, (Math.abs(v) > W + 0.01 ? -down : 0) - (past > 1 ? 0.02 : 0))); nor.push(-up * f.t[0] / l, 1 / l, -up * f.t[1] / l); road.push(v, f.s, W, 1000); rank.push(KEPT, SAND, GIVE, 1); side.push(0, 0); light_.push(lit); }
    if (i) for (let q = 0; q + 1 < n; q++) { const c = first + i * n + q, d = c - n; ix.push(d, d + 1, c, d + 1, c + 1, c); } }); };
  strip(from, to, tar); for (const r of runs) strip(r.from, r.to, [-W - SHOULDER.wide, ...tar, W + SHOULDER.wide], r.face ?? null, r.end);
  const g = new THREE.BufferGeometry(); for (const [name, a, k] of [['position', pos, 3], ['normal', nor, 3], ['aRoad', road, 4], ['aRank', rank, 4], ['aSide', side, 2], ['aLit', light_, 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, k)); g.setIndex(ix);
  const m = new THREE.MeshBasicNodeMaterial(); m.name = 'rim-bridge-tar'; m.side = THREE.DoubleSide; m.setupEnvironment = () => null; m.positionNode = roadLift();   // toward the eye as the road is, or its lines step aside where the one goes over to the other
  m.colorNode = Fn(() => { const P = positionWorld, N = normalize(attribute('normal', 'vec3')), R = attribute('aRoad', 'vec4'), K = attribute('aRank', 'vec4');
    const lines = linesOn(R, float(TWIN), K), k = look({ P, N, v: R.x, s: R.y, half: R.z, paved: true, end: float(0), kept: K.x, sand: K.y, gravel: attribute('aSide', 'vec2').y, paint: lines.xy, middle: lines.z });
    const alb = mix(BLOWN, k.alb, k.alpha), c = light.lit({ P, N: k.N, alb, rough: float(0.95), shadow: S ? S.at(P, N) : float(1) }); return light.fog(c.mul(attribute('aLit', 'float')), P); })();
  const o = new THREE.Mesh(g, m); o.name = 'rim-bridge-tar'; o.userData.noShadow = true; o.userData.owned = [g, m]; return o;
}
