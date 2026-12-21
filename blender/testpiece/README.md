# The drivable test piece

One flat pad with two things to drive, each ending on a walled deck with room to turn round:

- **the ramp**: a straight 6.9 m lane, a 4 m transition at 6%, 21 m at 12%, a 4 m transition at 6%, to a deck 3 m up;
- **the helix**: a quarter turn of the centre helix at 12% on its centre line, a 6.9 m lane with a 5.5 m inside radius,
  with a straight 4 m transition at 6% at each end, to a deck about 2.2 m up.

It is the parking-ramp rule the hub building is designed to, at the lane the helix is planned with, small enough to drive
in the game before the building is drawn to it: does the car scrape on a seam, and does it fit the turn.

## The files

| file | what it is |
|---|---|
| `build_testpiece.py` | the piece, as Blender Python. It writes one `.glb`. |
| `glbscene.js` | `sceneFromGlb(buffer)`: a `.glb` read into the export's scene shape (`src/export/scene.js`), so it can go through `flattenForAc`, `ensureDiffuse` and `writeKn5`. |
| `measure.js` | the rule read off the exported mesh (`checkTestpiece`), and the room under the car at each seam (`clearance`). |
| `clearance.js` | prints the piece as measured (grades, radius, lanes, seams) and the room under the car at each seam. |
| `../../test/fixtures/blender_testpiece/testpiece.glb` | the committed export the test reads. |
| `../../test/blender_testpiece_geometry.test.js` | the test. It needs no Blender. |

## The frame and the names

Metres, Y up, the origin on the ground on the helix's axis (the building's centre). Blender is Z up and the exporter turns
it: Blender `(x, y, z)` is the file's `(x, z, -y)`.

Every mesh is one of the game's two physics classes, by its name's prefix:

- `1ROAD_<part>`: a surface the car drives on (`pad`, `ramp`, `ramp_deck`, `helix_entry`, `helix`, `helix_exit`, `helix_deck`);
- `1WALL_<part>`: a wall, standing on every open edge of a road surface, from the ground to 1 m above the road.

Nothing in the piece is drawn only.

## Rebuild the fixture

Needs Blender (made with 5.3.1). From the repository's root:

```
blender -b --factory-startup --python blender/testpiece/build_testpiece.py -- --out test/fixtures/blender_testpiece/testpiece.glb
node --test test/blender_testpiece_geometry.test.js
node blender/testpiece/clearance.js
```

A rebuild with the same Blender gives the same bytes. `--grade 0.13` builds the piece too steep, which the test must
fail: that is how the test was first seen red.

## What the mesh says (from `clearance.js`)

- The ramp rises 3.000 m; the helix route 2.167 m. Both centre lines reach 12% and no more, and no grade changes by
  more than 6% within the car's 3.43 m wheelbase.
- The helix's 12% is its centre line's. The same rise over the shorter inside edge is 19.5%, and over the outside 8.7%.
- Passing a seam, the surface comes up at most 63 mm toward the underbody box (the crest where the helix ends, at a
  30° drift) and 51 mm on the ramp's crests. The car's ride height is not stated anywhere, so the room that leaves
  (about 220 to 290 mm) is an inference (`clearance.js` says how), and the drive is the test of it.
- The cars' drawn bodies are much lower than that box: 60 to 198 mm off the ground at rest. On a crest the drawn belly
  of the lowest cars can be seen to meet the surface with no collider touching.

## What is not here

- The game's track folder. The piece stops at the `.glb`. `glbscene.js` is the step that was missing between a Blender
  export and `writeKn5`; the folder's other files (`src/export/trackfiles.js`) and the spawn and timing markers (`AC_…`)
  are not made here.
- Materials. Both are plain grey.
