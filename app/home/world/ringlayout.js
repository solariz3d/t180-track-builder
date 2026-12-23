// app/home/world/ringlayout.js (L319 A, from the D707 ring prototype): the showroom ring's layout, one module for the hub's live world (world.js) and the traced bakes
// made from it (its pool and slotsky pictures), so both draw the same world. His 13:45: every T-180 on its own turntable, evenly spaced on one circle, the camera outside
// looking in. His 13:48: "there will be eighteen, just only one is on at a time": every slot has its own fixtures, dark when off; only the
// chosen slot's are on.
// A SLOT's local frame is the single-car world of the lighting pass (world.js / live.js): turntable at the origin, the camera at
// (L0 1.05, 1.7, L0 1.45) looking at (0, 0.75, 0), the bars, blades and floor ring where those pages put them. The ring places that frame
// N times round a circle, each turned so its camera looks at the ring's centre: the far side of the ring stands behind the chosen car.
export const N_DEFAULT = 18;           // the prototype's count; the hub's ring has one slot per T-180 car it found
export const SPACING = 14;             // m along the circle between slot centres: the blades (8.1 m out, 5.2 m to the side) stay clear of the next slot's
export const L0 = 5.6;                 // the slot frame's car length (the 7 models are 5.29-5.68 m), so every slot's camera and fixtures are the same
export const H = 0.16, R = 3.6;        // turntable height and radius, as before
// the radius that keeps SPACING m along the circle, and never less than SPACING m in a straight line between neighbours (a ring of 2 or 3 would
// otherwise crowd: 8.9 m apart at 2); one car stands at the centre
export const ringRadius = (n) => (n <= 1 ? 0 : Math.max((SPACING * n) / (2 * Math.PI), SPACING / (2 * Math.sin(Math.PI / n))));
export const CAM_LOCAL = [L0 * 1.05, 1.7, L0 * 1.45], TARGET_LOCAL = [0, 0.75, 0];
const OUT_ANGLE = Math.atan2(CAM_LOCAL[2], CAM_LOCAL[0]);   // the slot-local direction from the turntable to its camera

// the slot frame at ring angle phi (continuous, so the camera's glide is the same frame at in-between angles): its centre on the circle
// and its turn about y. A turn about y by t moves a direction at angle a (atan2(z, x)) to a - t, so t = OUT_ANGLE - phi points the
// camera's side of the slot outward, along phi.
// rr (L365): a world may stand its ring wider than ringRadius(n) (the car park's, solar_carpark.js RING_MIN); by default the spacing rule's, as before
export function frameAt(phi, n, rr = ringRadius(n)) { return { x: rr * Math.cos(phi), z: rr * Math.sin(phi), rotY: OUT_ANGLE - phi }; }
// slot i's angle: evenly spaced, slot 0 nearest +z; or bays[i], the angles of a world that sets its own (the hub's, hub/sizes.js: og.build's `bays`)
export const slotPhi = (i, n, bays = null) => (bays ? bays[i] : (2 * Math.PI * i) / n + Math.PI / 2);
export function toWorld(f, p) {   // a slot-local point to world, for frame f
  const c = Math.cos(f.rotY), s = Math.sin(f.rotY);
  return [f.x + p[0] * c + p[2] * s, p[1], f.z - p[0] * s + p[2] * c];
}

// One slot's fixtures, in its local frame, as world.js's lighting pass built them for one car (the same sizes, heights and radiances):
// KEY two overhead bars along the slot's z (the cars' long axis at rotation 0), FILL a floor ring, RIM two standing blades behind the car.
// Each emitter is its own mesh so the page can give it the lit or the dark material. Returns the meshes and the area-light placements
// (for the raster's one active light set; the trace takes its light from the emissive meshes).
export function buildSlot(THREE, { housing, dark }) {
  const g = new THREE.Group(), emitters = { bars: [], blades: [], ring: null }, areas = [], housings = [];
  const camFwd = new THREE.Vector3(-CAM_LOCAL[0], 0, -CAM_LOCAL[2]).normalize();
  const camRight = new THREE.Vector3().crossVectors(camFwd, new THREE.Vector3(0, 1, 0)).normalize();
  { const len = 6.4, bw = 0.34, gap = 1.1, y = 3.5, I = 12.0;
    for (const s of [-1, 1]) {
      const ox = s * gap, gw = bw, gd = len;   // the cars are longer in z, so the bars run along z (world.js longX false)
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(gw, gd).rotateX(Math.PI / 2), dark); bar.position.set(ox, y, 0); g.add(bar); emitters.bars.push(bar);
      const shell = new THREE.Mesh(new THREE.BoxGeometry(gw + 0.1, 0.12, gd + 0.1), housing); shell.position.set(ox, y + 0.065, 0); g.add(shell); housings.push(shell);
      for (const t of [-0.4, 0.4]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 12, 6), housing); c.position.set(ox, y + 6.1, t * len); g.add(c); housings.push(c); }
      areas.push({ kind: 'bar', I, w: gw, h: gd, pos: [ox, y - 0.01, 0], look: [ox, 0, 0] });
    } }
  for (const side of [-1, 1]) {
    const bw = 0.3, bh = 3.2, I = 4.0;
    const at = new THREE.Vector3().addScaledVector(camFwd, 6.2).addScaledVector(camRight, side * 5.2);
    const blade = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), dark); blade.position.set(at.x, bh / 2 + 0.06, at.z); blade.lookAt(0, bh / 2, 0); g.add(blade); emitters.blades.push(blade);
    const back = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.1, bh + 0.12, 0.08), housing); back.position.copy(blade.position); back.quaternion.copy(blade.quaternion); back.translateZ(-0.05); g.add(back); housings.push(back);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.5), housing); foot.position.set(at.x, 0.03, at.z); foot.quaternion.copy(blade.quaternion); g.add(foot); housings.push(foot);
    areas.push({ kind: 'blade', I, w: bw, h: bh, pos: [blade.position.x, blade.position.y, blade.position.z], look: [0, bh / 2, 0], nudge: 0.01 });
  }
  { const r0 = R + 1.2, I = 0.9;
    const ring = new THREE.Mesh(new THREE.RingGeometry(r0, r0 + 0.045, 256).rotateX(-Math.PI / 2), dark); ring.position.y = 0.012; g.add(ring); emitters.ring = ring;
    for (let q = 0; q < 4; q++) { const a = (q + 0.5) * Math.PI / 2; areas.push({ kind: 'ring', I: I * 0.5, w: 2 * Math.PI * r0 / 4, h: 0.045, pos: [Math.cos(a) * r0, 0.02, Math.sin(a) * r0], look: [0, 1.2, 0] }); } }
  return { group: g, emitters, areas, housings };
}
// the emitters' radiances (emissive intensity), as world.js: bars 12 (warm white), blades 4 and floor ring 0.9 (the look's accent), the
// turntable's rim 3 (the accent, linear)
export const RADIANCE = { bar: 12.0, blade: 4.0, ring: 0.9, rim: 3.0 };
export const BAR_HEX = 0xfff2e2;
