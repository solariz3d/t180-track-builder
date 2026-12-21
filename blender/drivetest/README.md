# The drivable test piece, laid by the builder's geometry

The same piece as `blender/testpiece` (a flat pad, a 12% ramp and a quarter of the centre helix, each over a half-grade
transition to a level landing), made a second way: as `src/geom` segments through `buildPath` and `buildMesh`, in node, with
no Blender. It is read by the hand-made piece's own checker (`blender/testpiece/measure.js`), with the same limits, so the
two can be set side by side.

## The files

| file | what it is |
|---|---|
| `drivepiece.js` | `buildDrivepiece()`: the two routes and the pad as segments, meshed, named for the game's physics, with walls raised on the road's open edges. `toGlbBytes(scene)`: the `.glb`. |
| `build_drivetest.js` | the command: writes the `.glb`, and with `--ac` the game's track folder. |
| `reads.js` | three reads of the exported mesh the old checker does not make: the grade over a chord, a turn's rows against its centre line, the stretches that hold a grade. |
| `report.js` | prints the piece as measured, and two other layings of it for comparison. |
| `../../test/fixtures/blender_drivetest/drivetest.glb` | the committed export the test reads. |
| `../../test/blender_drivetest_geometry.test.js` | the test: the hand-made piece's 36 rows on this fixture, then the rows only a piece laid in node can be asked. |

## Rebuild the fixture

From the repository's root, with node alone:

```
node blender/drivetest/build_drivetest.js --out test/fixtures/blender_drivetest/drivetest.glb
node --test test/blender_drivetest_geometry.test.js
node blender/drivetest/report.js
```

A rebuild gives the same bytes, and the test holds the committed file to that. `--grade 0.13` builds the piece too steep,
which the test must fail: that is how it was first seen red.

## What differs from the hand-made piece, and why

- **No crease.** The geometry's pitch is continuous, so each of a route's four grade changes is a 1 m curve
  (`--round` sets the length). Going up, a curve starts where the hand-made piece folds; coming down, it ends there. A
  route therefore rises a little less: each curve gives up 3 cm against a fold.
- **The helix's straights are one curve longer** (5 m, not 4 m), so the turn itself is at the full grade for its whole
  quarter and stays an exact helix.
- **A landing is the lane carried on level**, 6.9 m wide and 12 m long, not a 12 m square: it starts on the ramp's own
  last row.
- **The walls are raised in node from the road's open edges.** The builder's cross-section is one drivable surface; a
  wall here has to be a wall to the game.

## The mesh settings

`buildMesh`'s defaults are sized from race tracks. On this turn they put rows 6.4° apart and cut the lane 7 quads across,
so the centre line lies inside a quad: the inside radius then reads 5.49 m, the lane 6.89 m, and the grade read over
short steps 12.7% (12.06% over 1 m chords), on a helix laid at exactly 12%. The lanes are meshed with a 1 mm chord error
and a vertex every 0.9 m across instead (`LANE_MESH`): rows 1.6° apart, 8 quads across, the centre line a vertex row.
`report.js` prints both.

## What is not here

- No spawn, pit or timing marker: the track folder `--ac` writes cannot start a session as it is.
- No material and no texture beyond the plain grey the export binds.
- No car: the room under one is `report.js`'s table, from the same model as `blender/testpiece/clearance.js`.
