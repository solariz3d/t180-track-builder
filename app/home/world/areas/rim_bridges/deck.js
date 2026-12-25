// app/home/world/areas/rim_bridges/deck.js: WHAT LIES ON THE DECKS: the rim road's own surface run over a bridge.
//
//   layTar({ THREE, light, look, S, made, step })     a mesh in the world's metres: the tar, the lines and the sand every road here has (hub/roads_surface.js). The road is see-through where sand lies on it, for the land to show; a deck has no land under it, so here the sand is drawn. made: { way, from, to }, way.js's line and the deck's two ends on it
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { linesOn, GIVE } from '../../roadside/ring/ranks.js';
import { on } from './way.js';
const { Fn, float, vec3, attribute, positionWorld, normalize, mix } = TSL;

const KEPT = 0.32, SAND = { road: 0.6, deck: 0.24, over: 26 };   // how well the rim road's tar is kept (roadside/ring/ranks.js, 2.4); how much sand comes on to it on the ground and on a deck, where the wind takes it off again; m from the one to the other
const BLOWN = vec3(0.47, 0.295, 0.19);     // the sand's colour
const ease = (t) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };

export function layTar({ THREE, light, look, S = null, made, step = 2.5 }) {
  const { way, from, to } = made, W = way.w / 2, F = way.frames(from, to, step), cols = [-W, -W * 0.6, 0, W * 0.6, W], n = cols.length, pos = [], nor = [], road = [], rank = [], side = [], ix = [];
  F.forEach((f, i) => { const a = F[Math.max(0, i - 1)], b = F[Math.min(F.length - 1, i + 1)], up = (b.y - a.y) / (b.s - a.s), l = Math.hypot(up, 1), sand = SAND.deck + (SAND.road - SAND.deck) * (1 - ease(Math.min(f.s - from, to - f.s) / SAND.over));
    // the road counts across it the other way about than a bridge does (v, side)
    for (const v of cols) { pos.push(...on(f, -v, 0)); nor.push(-up * f.t[0] / l, 1 / l, -up * f.t[1] / l); road.push(v, f.s, W, 1000); rank.push(KEPT, Math.min(1, sand * (0.45 + 1.05 * (v / W) ** 2)), GIVE, 1); side.push(0, 0); }
    if (i) for (let q = 0; q + 1 < n; q++) { const c = i * n + q, d = c - n; ix.push(d, d + 1, c, d + 1, c + 1, c); } });
  const g = new THREE.BufferGeometry(); for (const [name, a, k] of [['position', pos, 3], ['normal', nor, 3], ['aRoad', road, 4], ['aRank', rank, 4], ['aSide', side, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, k)); g.setIndex(ix);
  const m = new THREE.MeshBasicNodeMaterial(); m.name = 'rim-bridge-tar'; m.side = THREE.DoubleSide; m.setupEnvironment = () => null;
  m.colorNode = Fn(() => { const P = positionWorld, N = normalize(attribute('normal', 'vec3')), R = attribute('aRoad', 'vec4'), K = attribute('aRank', 'vec4');
    const k = look({ P, N, v: R.x, s: R.y, half: R.z, paved: true, end: float(0), kept: K.x, sand: K.y, gravel: attribute('aSide', 'vec2').y, paint: linesOn(R, float(1), K) });
    const alb = mix(BLOWN, k.alb, k.alpha), c = light.lit({ P, N: k.N, alb, rough: float(0.95), shadow: S ? S.at(P, N) : float(1) }); return light.fog(c, P); })();
  const o = new THREE.Mesh(g, m); o.name = 'rim-bridge-tar'; o.userData.noShadow = true; o.userData.owned = [g, m]; return o;
}
