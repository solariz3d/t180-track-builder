// app/home/world/hub/bays_dark.js: THE BAYS WHOSE LIGHTS ARE OFF, as one draw. Every bay has six lamps of its own (two bars, two blades, the groove, the disc's rim), each a mesh with its
// slot's material, because a lit one glows. Off they all look alike, and all but one bay are off: so the dark ones are copies of one shape here, and only a bay with any
// light in it shows its own.
//
// In a polished turntable's top the light bars are seen, dark ones too, and the blades are not: so the dark bars are there once more, for the mirror alone.
//
//   darkBays({ slots, group, mirrored }) -> { tick(), dark(), dispose() }
//     slots   the core's records: sg the bay's group, mats { bar, blade, ring, rim } its lamps' materials
//     group   takes the one mesh, and the mirror's bars
//     mirrored  optional, the list of what the turntables' mirror shows besides the cars (bays.js mirror.bars): the dark bars are added to it, and are drawn nowhere else
//     tick()  once a frame, after the lights have moved: a bay goes dark or comes back in the very frame its glow does
//     dark()  how many bays are drawn here
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import { mergeGeometries } from '../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { strip } from './materials.js';

const KINDS = ['bar', 'blade', 'ring', 'rim'];
// a bay's own lamps that are shown: og's first fixtures stay in the slot, hidden, in the same materials
function lampsOf(sl) {
  const own = new Set(KINDS.map((k) => sl.mats[k])), out = [], go = (o) => { if (!o.visible) return; if (o.isMesh && own.has(o.material)) out.push(o); for (const c of o.children) go(c); };
  go(sl.sg); return out;
}

export function darkBays({ slots, group, mirrored = null }) {
  if (!slots.length) return { tick() {}, dark: () => 0, dispose() {} };
  const rows = slots.map((sl) => { sl.sg.updateMatrixWorld(true); return { sl, lamps: lampsOf(sl), dark: false }; }), n = rows[0].lamps.length;
  if (!n || rows.some((r) => r.lamps.length !== n)) throw new Error(`the dark bays: every bay must have the same lamps (${rows.map((r) => r.lamps.length)})`);
  const { sl: { sg, mats }, lamps } = rows[0], back = sg.matrixWorld.clone().invert(), shape = (list) => mergeGeometries(list.map((o) => strip(o.geometry.clone()).applyMatrix4(back.clone().multiply(o.matrixWorld))), false), geo = shape(lamps);
  const mat = mats.bar.clone(); mat.emissive.set(0); mat.emissiveIntensity = 0; mat.lightsNode = mats.bar.lightsNode; mat.name = 'bays-dark';
  const all = new THREE.InstancedMesh(geo, mat, rows.length), none = new THREE.Matrix4().makeScale(0, 0, 0); all.name = 'bays-dark'; all.frustumCulled = false; all.userData.noShadow = true; all.raycast = () => {};
  rows.forEach((_, i) => all.setMatrixAt(i, none)); group.add(all);
  let bars = null; if (mirrored) { bars = new THREE.InstancedMesh(shape(lamps.filter((o) => o.material === mats.bar)), mat, 0); bars.instanceMatrix = all.instanceMatrix; bars.count = rows.length; bars.name = 'bays-dark-bars'; bars.frustumCulled = false; bars.userData.noShadow = true; bars.raycast = () => {};
    bars.layers.mask = 0; group.add(bars); mirrored.push(bars); }   // in no layer: the mirror takes it into its own while its look has the bars (themes/og.js also)
  return {
    tick() { for (const [i, r] of rows.entries()) { const dark = KINDS.every((k) => r.sl.mats[k].emissiveIntensity === 0); if (dark === r.dark) continue;
      r.dark = dark; for (const o of r.lamps) o.visible = !dark; all.setMatrixAt(i, dark ? r.sl.sg.matrixWorld : none); all.instanceMatrix.needsUpdate = true; } },
    dark: () => rows.filter((r) => r.dark).length,
    dispose() { all.removeFromParent(); all.dispose(); geo.dispose(); mat.dispose(); if (bars) { bars.removeFromParent(); bars.geometry.dispose(); mirrored.splice(mirrored.indexOf(bars), 1); } },
  };
}
