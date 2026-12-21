// clearance.js: node blender/testpiece/clearance.js [file.glb]
// The room under the car at every seam of the test piece, read from the exported mesh (default: the committed fixture) after the game's own
// flattening (src/export/acready.js). One row a seam and a drift angle: how far the surface rises toward the car's underside as the car passes over.
//
// THE CAR (the installed T-180's own data, as measure.js CAR carries it): wheelbase 3.43 m, track 1.8 m; the underbody collider is a box 2.0 m wide,
// 0.5 m high and 3.0 m long, centred 0.2 m above the car's origin; the body as drawn is 5.60 × 2.36 m (app/home/world/outside/sizes.js).
// THE MODEL: the four wheels are points standing on the surface, the car's underside is parallel to the plane through them, and a row's RISE is the
// most the surface comes up above that plane under the footprint (+ toward the car, - away), over every place the car's middle takes within half a
// car of the seam. Tyre radius, springs and speed are not in it: it is the shape's own demand, the same for any ride height.
// THE ROOM ON THE LEVEL IS INFERRED: the car states no ride height. The box is measured from the car's centre of gravity (the car's colliders.ini
// says so in a comment), and its underside is 0.05 m below that (centre 0.2, half its height 0.25). Two readings of where the centre of gravity
// stands (ROOM_M):
//   0.285 m of room   the suspension's BASEY (-0.06) read literally: tyre radius 0.395 + BASEY = 0.335 m up;
//   0.350 m of room   the car's own model placement: its GRAPHICS_OFFSET (0, -0.4, 0) puts the centre of gravity 0.400 m over the model's ground,
//                     where the model's wheel centres stand one tyre radius up.
// Neither has the springs' sag in it. The drive is what tests it: a car that touches at a seam whose row leaves room has less than these assume.
// THE BODY AS DRAWN IS NOT A COLLIDER, AND IT IS LOW. Measured on the 14 installed cars' models, the drawn underside at rest is 0.060 to 0.198 m off
// the ground (nine of them under 0.080 m), and lowest under the middle. So a BODY RISE of 50 mm or more can show the drawn belly meeting the surface
// with nothing touching: the car's second collider, its collision mesh, starts 0.485 m up in its own frame.
'use strict';
const fs = require('fs'), path = require('path');
const { sceneFromGlb } = require('./glbscene.js');
const { flattenForAc } = require('../../src/export/acready.js');
const { checkTestpiece, clearance, CAR } = require('./measure.js');

const ROOM_M = [0.395 - 0.06 + 0.2 - 0.25, 0.400 + 0.2 - 0.25];
const file = process.argv[2] || path.join(__dirname, '..', '..', 'test', 'fixtures', 'blender_testpiece', 'testpiece.glb');
const bytes = fs.readFileSync(file), scene = flattenForAc(sceneFromGlb(bytes));
const { findings, figures } = checkTestpiece(scene), rows = clearance(scene);
const mm = (x) => (Number.isFinite(x) ? `${x > 0 ? '+' : ''}${(x * 1000).toFixed(0)}` : 'n/a').padStart(5), pct = (g) => `${(g * 100).toFixed(1)}%`.padStart(6);
console.log(`${file} (${bytes.length} bytes)`);
// the piece as measured: every figure here is read from the mesh
console.log(`meshes: ${figures.meshes.road.length} road (${figures.meshes.road.join(', ')}), ${figures.meshes.wall.length} wall (${figures.meshes.wall.join(', ')}); lowest point ${figures.lowestM.toFixed(4)} m`);
for (const [name, l] of Object.entries(figures.lanes)) {
  console.log(l.kind === 'arc'
    ? `${name}: a ${l.turnDeg.toFixed(2)}° turn, inside radius ${l.insideM.toFixed(4)} m, lane ${l.laneM.toFixed(4)} m, centre line at ${l.centreM.toFixed(4)} m; the grade along the inside edge ${(l.insideGrade * 100).toFixed(2)}%, along the outside ${(l.outsideGrade * 100).toFixed(2)}%`
    : `${name}: ${l.lengthM.toFixed(3)} m long, lane ${l.laneM.toFixed(4)} m`);
}
for (const [name, r] of Object.entries(figures.routes)) console.log(`${name}: rises ${r.riseM.toFixed(4)} m; centre-line grade at most ${(r.maxGrade * 100).toFixed(4)}%; the most the grade changes within one wheelbase ${(r.kink.change * 100).toFixed(4)}%; seams at ${r.seams.map((s) => `${s.s.toFixed(2)} m (${(s.before * 100).toFixed(1)}% > ${(s.after * 100).toFixed(1)}%)`).join(', ')}`);
console.log(`open road edges ${figures.edges.openEdgeM.toFixed(1)} m, of which with no road and no wall on them ${figures.edges.unguardedM.toFixed(2)} m`);
console.log(findings.length ? `FINDINGS: ${findings.map((f) => `[${f.rule}] ${f.message}`).join('; ')}` : 'findings: none');
console.log('');
console.log(`car: wheelbase ${CAR.wheelbaseM} m, track ${CAR.trackM} m; box ${CAR.box.widthM} × ${CAR.box.lengthM} m; body ${CAR.body.widthM} × ${CAR.body.lengthM} m; room under the box on the level ${ROOM_M.map((r) => (r * 1000).toFixed(0)).join(' or ')} mm (inferred, two readings)`);
console.log('route  seam at   grade          kind   drift  box rise  box room left  body rise   (mm; rise + is toward the car)');
for (const r of rows) console.log(`${r.route.padEnd(6)} ${r.s.toFixed(1).padStart(5)} m  ${pct(r.before)} >${pct(r.after)}  ${r.kind.padEnd(5)}  ${String(r.yawDeg).padStart(3)}°    ${mm(r.box)}    ${ROOM_M.map((room) => mm(room - r.box).trim()).join(' or ').padStart(10)}      ${mm(r.body)}`);
const worst = rows.reduce((a, r) => (r.box > a.box ? r : a), rows[0]);
if (worst) console.log(`most rise under the box: ${(worst.box * 1000).toFixed(0)} mm, on the ${worst.route} at ${worst.s.toFixed(1)} m (${worst.kind}, ${worst.yawDeg}° drift); room left ${ROOM_M.map((room) => ((room - worst.box) * 1000).toFixed(0)).join(' or ')} mm`);
