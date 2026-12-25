// app/home/world/outside/stars_draw.js: THE STARS AND THE MILKY WAY, drawn for desert.js. Where they stand is stars.js; the files are assets/sky/ (made by
// tools/hub-stars.cjs, which names their sources).
//
//   openStars({ clearOf, bodyAt })   bodyAt: the direction of the light in the sky (a node), whose glow drowns the stars nearest it; clearOf(d): 0..1, how much of
//                                    a direction is clear night sky, 0 by day (a node function: clouds and the hour are the sky's own)
//     -> { mesh       every star in one draw: a soft-edged dot a pixel or two wide, set by the picture's own pixels, so it is as sharp in any window. It stands
//                     behind everything; off by day (after the first frames, which build its shader while the hub opens)
//          milky(d)   the Milky Way's light in a direction, for the sky itself
//          soft(d)    the Milky Way and the bright stars as soft glows, for whatever mirrors the sky: a mirror on rough water would break sharp dots into rows
//          turnTo(date), show(night), dispose() }
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { fetchDds } from '../kit/surface.js';
import { either } from '../depth.js';
import { readStars, skyTurn, tintOf, lightOf } from './stars.js';
const { Fn, float, vec2, vec3, vec4, uniform, attribute, varying, texture, positionGeometry, cameraProjectionMatrix, cameraViewMatrix, screenSize, dot, exp, acos, atan, smoothstep, step } = TSL;

const ASSETS = new URL('../assets/sky/', import.meta.url), MILKY = 0.19, SOFT_TOP = 1.5;   // the light of the Milky Way's brightest part; and what white stands for in soft.dds (hub-stars.cjs)

export async function openStars({ clearOf, bodyAt }) {
  const pic = async (f) => { const d = await fetchDds(new URL(f, ASSETS), true), t = new THREE.CompressedTexture(d.mips, d.w, d.h, d.format); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
    t.flipY = false; t.generateMipmaps = false; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  const list = fetch(new URL('stars.bin', ASSETS)).then((r) => { if (!r.ok) throw new Error(`stars: stars.bin answered ${r.status}`); return r.arrayBuffer(); }).then((b) => readStars(new Uint8Array(b)));
  const [S, milkyT, softT] = await Promise.all([list, pic('milkyway.dds'), pic('soft.dds')]);

  const turn = uniform(new THREE.Matrix3()), back = uniform(new THREE.Matrix3());   // the sky's frame to the world, and the world to the sky's frame
  const spot = (d) => { const q = back.mul(d); return vec2(atan(q.y, q.x).div(2 * Math.PI), acos(q.z.clamp(-1, 1)).div(Math.PI)); };
  const milky = (d) => texture(milkyT, spot(d)).rgb.mul(MILKY), soft = (d) => texture(softT, spot(d)).rgb.mul(MILKY * SOFT_TOP);

  const look = new Float32Array(4 * S.n); for (let i = 0; i < S.n; i++) { const { peak, wide } = lightOf(S.mag[i]); look.set([...tintOf(S.bv[i]).map((c) => c * peak), wide], 4 * i); }
  const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.instanceCount = S.n;
  geo.setAttribute('aDir', new THREE.InstancedBufferAttribute(S.dir, 3)); geo.setAttribute('aLook', new THREE.InstancedBufferAttribute(look, 4));
  const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); mat.name = 'stars'; mat.setupEnvironment = () => null;
  const d = turn.mul(attribute('aDir', 'vec3')), wide = attribute('aLook', 'vec4').w.mul(screenSize.y.div(1440).max(1));
  const seen = clearOf(d).mul(smoothstep(0.03, 0.25, d.y)).mul(smoothstep(0.99988, 0.9984, dot(d, bodyAt))).toVar(), reach = wide.mul(3).add(0.5).mul(step(0.002, seen));   // pixels from its middle to its quad's edge; none for one that is not seen
  const vSeen = varying(seen), vAt = varying(positionGeometry.xy.mul(reach)), vWide = varying(wide), vTint = varying(attribute('aLook', 'vec4').xyz);
  mat.vertexNode = Fn(() => { const c = cameraProjectionMatrix.mul(vec4(cameraViewMatrix.mul(vec4(d, 0)).xyz, 0)); return vec4(c.xy.add(positionGeometry.xy.mul(reach).mul(2).div(screenSize).mul(c.w)), either(c.w.mul(0.99999), TSL.float(0)), c.w); })();
  mat.colorNode = Fn(() => vec4(vec3(vTint).mul(vSeen).mul(exp(dot(vAt, vAt).div(vWide.mul(vWide).mul(-2)))), float(1)))();
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'desert-stars'; mesh.frustumCulled = false; mesh.renderOrder = -5; mesh.userData.noShadow = true;

  let shown = 0;
  return { mesh, milky, soft,
    turnTo: (date) => { turn.value.set(...skyTurn(date)); back.value.copy(turn.value).transpose(); },
    show: (night) => { mesh.visible = night || ++shown < 4; },
    dispose: () => { geo.dispose(); mat.dispose(); milkyT.dispose(); softT.dispose(); } };
}
