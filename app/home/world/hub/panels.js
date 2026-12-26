// app/home/world/hub/panels.js: THE BAY'S LIGHT PANELS ON THE PAINT. Four panels of light hang and stand round the lit bay, and the car, its turntable and the floor under it take the light
// of each. Three works that out panel by panel (its RectAreaLight: linearly transformed cosines, Heitz, Hill and McGuire), every time from the start. Here is the same sum with nothing done
// twice; panelLight() puts it in three's place, for every material that is built after it.
//
//   panelLight()     once is enough; a second call changes nothing
//
// WHAT IS LEFT OUT, and the picture stays:
//   the two tables are read once a pixel and not once a panel: what they are asked is the surface and the eye, not the light
//   what the body colour takes of a panel needs no frame of its own: turned any way, a panel's share is as large
//   a panel wholly under the surface's own horizon gives it nothing, and is not worked out further
//   A CLEAR COAT IS NEARLY A MIRROR, so at most pixels most panels cannot show in it. One that lies further from the mirrored line of sight than REACH times the coat's roughness (rad) is
//   not worked out: what a lobe so narrow still has there is under a third of a step of the screen
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
const { vec2, vec3, dot, reflect, normalView, positionView, positionViewDirection, clearcoatNormalView, roughness, clearcoatRoughness, specularColorBlended, specularF90, diffuseContribution, wgslFn } = TSL;

export const REACH = 7.6;
const edge = wgslFn(`fn hubPanelEdge( a : vec3<f32>, b : vec3<f32> ) -> vec3<f32> {
  let x = dot( a, b ); let y = abs( x );
  let v = ( ( y * 0.0145206 + 0.4965155 ) * y + 0.8543985 ) / ( ( y + 4.1616724 ) * y + 3.4175940 );
  return cross( a, b ) * select( inverseSqrt( max( 1.0 - x * x, 1e-7 ) ) * 0.5 - v, v, x > 0.0 );
}`);
const round = wgslFn(`fn hubPanelRound( a : vec3<f32>, b : vec3<f32>, c : vec3<f32>, d : vec3<f32> ) -> vec3<f32> {
  return hubPanelEdge( a, b ) + hubPanelEdge( b, c ) + hubPanelEdge( c, d ) + hubPanelEdge( d, a );
}`, [edge]);
// a panel's share of the light a plain matt surface takes. (three's own frame is a mirrored one, so there the sum round the panel comes out with the other sign)
const matt = wgslFn(`fn hubPanelMatt( N : vec3<f32>, far : vec3<f32>, by : vec3<f32>, off : vec3<f32>, on : vec3<f32> ) -> f32 {
  let a = normalize( far ); let b = normalize( by ); let c = normalize( off ); let d = normalize( on );
  if ( max( max( dot( N, a ), dot( N, b ) ), max( dot( N, c ), dot( N, d ) ) ) < -0.02 ) { return 0.0; }
  let f = hubPanelRound( a, b, c, d ); let l = length( f );
  return max( ( l * l - dot( f, N ) ) / ( l + 1.0 ), 0.0 );
}`, [round]);
const bent = wgslFn(`fn hubPanelBent( T : vec3<f32>, S : vec3<f32>, N : vec3<f32>, t : vec4<f32>, p : vec3<f32> ) -> vec3<f32> {
  let x = dot( T, p ); let z = dot( N, p ); return normalize( vec3<f32>( t.x * x + t.z * z, dot( S, p ), t.y * x + t.w * z ) );
}`);
const gloss = wgslFn(`fn hubPanelGloss( N : vec3<f32>, T : vec3<f32>, t : vec4<f32>, a : vec3<f32>, b : vec3<f32>, c : vec3<f32>, d : vec3<f32> ) -> f32 {
  let S = cross( T, N );
  let e = hubPanelBent( T, S, N, t, a ); let g = hubPanelBent( T, S, N, t, b ); let h = hubPanelBent( T, S, N, t, c ); let i = hubPanelBent( T, S, N, t, d );
  if ( max( max( e.z, g.z ), max( h.z, i.z ) ) < -0.02 ) { return 0.0; }
  let f = hubPanelRound( e, g, h, i ); let l = length( f );
  return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}`, [round, bent]);
// one panel on one point: x what the matt body takes of it, y the gloss, z the clear coat. mid: from the point to the panel's middle; w, h: half its width and height. Nought behind it
const head = (more) => `N : vec3<f32>, T : vec3<f32>, t : vec4<f32>, mid : vec3<f32>, w : vec3<f32>, h : vec3<f32>${more} ) -> vec3<f32> {
  let a = mid + w - h; let b = mid - w - h; let c = mid - w + h; let d = mid + w + h;
  if ( dot( cross( b - a, d - a ), a ) > 0.0 ) { return vec3<f32>( 0.0 ); }
  let two = vec2<f32>( hubPanelMatt( N, a, b, c, d ), hubPanelGloss( N, T, t, a, b, c, d ) );`;
const bare = wgslFn(`fn hubPanelBare( ${head('')}
  return vec3<f32>( two, 0.0 );
}`, [matt, gloss]);
const coated = wgslFn(`fn hubPanelCoated( ${head(', C : vec3<f32>, S : vec3<f32>, u : vec4<f32>, way : vec3<f32>, reach : f32')}
  let far = length( mid ); let fills = sqrt( dot( w, w ) + dot( h, h ) ) / far;
  if ( fills < 0.95 && dot( way, mid ) < far * cos( min( asin( min( fills, 1.0 ) ) + reach, 3.14159 ) ) ) { return vec3<f32>( two, 0.0 ); }
  return vec3<f32>( two, hubPanelGloss( C, S, u, a, b, c, d ) );
}`, [matt, gloss]);
const asked = (N, V, rough) => vec2(rough, dot(N, V).saturate().oneMinus().sqrt()).mul(63 / 64).add(0.5 / 64);   // where the tables have it: 64 a side
const across = (N, V) => V.sub(N.mul(dot(V, N))).normalize();

const shared = new WeakMap();   // the lighting of one material as it is built -> what all its panels ask alike
function direct({ lightColor, lightPosition, halfWidth, halfHeight, reflectedLight, ltc_1, ltc_2 }) {
  let k = shared.get(this);
  if (!k) { const N = normalView.toVar(), V = positionViewDirection.toVar(), P = positionView.toVar(), at = asked(N, V, roughness).toVar(), two = ltc_2.sample(at).toVar();
    k = { N, V, P, T: across(N, V).toVar(), one: ltc_1.sample(at).toVar(), shine: specularColorBlended.mul(two.x).add(specularF90.sub(specularColorBlended).mul(two.y)).toVar() };
    if (this.clearcoat === true) { const C = clearcoatNormalView.toVar(), to = asked(C, V, clearcoatRoughness).toVar(), last = ltc_2.sample(to).toVar();
      Object.assign(k, { C, CT: across(C, V).toVar(), cone: ltc_1.sample(to).toVar(), coat: vec3(0.04).mul(last.x).add(vec3(1 - 0.04).mul(last.y)).toVar(), way: reflect(V.negate(), C).toVar(), reach: clearcoatRoughness.mul(REACH).min(Math.PI / 2).toVar() }); }
    shared.set(this, k); }
  const w = vec3(halfWidth), h = vec3(halfHeight), mid = lightPosition.sub(k.P), about = [k.N, k.T, k.one, mid, w, h], share = (this.clearcoat === true ? coated(...about, k.C, k.CT, k.cone, k.way, k.reach) : bare(...about)).toVar();
  reflectedLight.directSpecular.addAssign(lightColor.mul(k.shine).mul(share.y)); reflectedLight.directDiffuse.addAssign(lightColor.mul(diffuseContribution).mul(share.x));
  if (this.clearcoat === true) this.clearcoatSpecularDirect.addAssign(lightColor.mul(k.coat).mul(share.z));
}
let put = false;
export function panelLight() { if (put) return; put = true; THREE.PhysicalLightingModel.prototype.directRectArea = direct; }
