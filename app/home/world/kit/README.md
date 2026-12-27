# The kit: how a piece of the map is made

Shapes come from Blender (or code), surfaces from ten scanned materials, light from the desert's own sky. You name a surface; the kit gives it true size, wear, haze and shadow.

## The shortest whole area

```js
// app/home/world/areas/pump/index.js
export async function build({ kit, scene, heightAt }) {
  const x = 900, z = -300, y = heightAt(x, z);
  const S = kit.shadow({ center: [x, y, z], radius: 60, lamps: [{ at: [x + 6, y + 5, z], power: 3, reach: 14 }] });
  const shapes = await kit.load('pump/house.glb');
  scene.add(kit.one(shapes.house, { at: [x, y, z], yaw: 0.4, far: shapes.house_far, farAt: 180, shadow: S, wear: { painted: { tint: [0.4, 0.55, 0.6], rust: 0.6 } } }));
  scene.add(kit.apron('sand', { x, z, r: 45, heightAt }), kit.apron('gravel', { x, z, r: 14, heightAt }));
  scene.add(S.ground(heightAt, kit.light, { feet: [{ x, z, w: 9, d: 6, yaw: 0.4 }] }), S.pools(heightAt, kit.light));
}
```

Whoever opens the world opens one kit, `await openKit({ renderer, toSun, uniforms, shadeOf })` (the last two are the desert's own light and the canyon walls' shade; without them a piece stays lit when the wall behind it has taken the sun), builds the areas, calls `await kit.ready()` once, and `kit.setSun(v)` whenever the clock moves the sun.

## Calls

| call | what it does |
|---|---|
| `kit.load('dam/gate.glb')` | the shapes in a file under `assets/`, by node name: `{ gate, gate_far }`. Loaded once |
| `kit.one(part, { at, yaw, scale, far, farAt, shadow, wear, cast })` | one piece; `far` is drawn past `farAt` metres; `cast: false` throws no shadow |
| `kit.many(part, places, { far, farAt, tile, shadow, wear })` | the same piece many times (`places`: `{ x, y, z, yaw, scale }`). Split into `tile` m squares, each culled and switched to `far` on its own. Use it from three copies up |
| `kit.many(part, places, { thin: true })` | a plant. No `far`: every triangle of it is a leaf, and with the distance fewer are drawn and those left grow (`green.js`, by the one rule of `thin.js`). `thin: ['leaf', 'frond']` names the leaves' surfaces when the part has wood too; that wood is drawn whole, and swaps to a `far` only if you give one. A shape made in code can say `geometry.userData.wood = n`: its first n triangles (the trunk) stay whole and the rest (limbs) thin with the leaves |
| `listOf({ post: places, tree: { places, tile } })` | (exported) where many things stand, as plain rows: which master, spot, turn, size, tone (`list.js`). It can be saved, and read by anything |
| `kit.list(list, { tree: { part, thin, lists } }, { shadow, wear })` | the rows of each master drawn as one list: one draw, or `lists` of them by place. For plants, and for small things near to |
| `kit.join(list, { post: { part, far, at, tile } }, { shadow, wear })` | every far copy of everything in the list joined into one piece a surface. Nearer than `at` metres each square of `tile` m is drawn as `part` close to |
| `kit.surface(name, options)` | the material alone, for your own mesh |
| `geo(geometry, { box })`, `partOf(name, [{ geometry, surface }])` | (exported) a shape made in code, made ready: uv in metres, wear masks. `box: true` lays the uv on from six sides |
| `kit.shadow({ center, radius, size, lamps })` | one place's own sun shadow, taken again only when the sun moves. Up to 12 lamps, lit after dusk |
| `S.ground(heightAt, kit.light, { feet })` | that shadow on the land, darker round the `feet` (`{x,z,r}` or `{x,z,w,d,yaw}`): without it a piece floats |
| `S.pools(heightAt, kit.light)` | the lamps' light on the land |
| `kit.apron(name, { x, z, r, heightAt })` | the land in a scanned surface round a piece, its rim broken up. `sand` takes the land's own colour. `S.ground()` and `S.pools()` lie over it and light it as they do the land |
| `kit.glow([r, g, b], { power, night })` | a lamp's glass, a sign, a mast light |

## Many things, few draws

```js
const L = listOf({ post: { places: posts, tile: 200 }, rack: { places: racks, tile: 200 }, palm: { places: palms, tile: 150 } });
const only = (of) => ({ masters: L.masters, rows: L.rows.filter((r) => r.of === of) });
scene.add(kit.join({ masters: L.masters, rows: L.rows.filter((r) => r.of !== 'palm') }, { post: { part: Y.post, far: Y.post_far, at: 130, tile: 200 }, rack: { part: C.rack, far: C.rack_far, at: 170, tile: 200 } }, { shadow: S, wear }));
scene.add(kit.list(only('palm'), { palm: { part: G.palm, lists: 3, thin: ['leaf', 'straw'] } }, { shadow: S, wear: GREEN_WEAR }));
```

- What is said for one master (`wear`, `shadow`, `cast`, `at`) goes before what is said for all of them. Pieces that end up in the same material are one draw, whichever master they came from: the fewer kinds of `wear`, the fewer draws.
- **The tone is in the row.** Give the list the `tile` that `kit.many()` had, and every copy keeps the shade it had. A copy left out changes no other.
- **Mirrored copies** need a mirrored master, a model of its own with `mirrored: true`; any other is refused, since it would show its faces inside out.
- `dress(surface, isFar)` gives a part a material of your own (a window, a chain-link), `null` leaves it out: a mesh nobody can see from `at` metres should not be joined. Your material reads its copy's tone from `toneOf()`, and one that is joined past a distance must have `positionNode = handedOver()`.
- A joined piece is always drawn whole, and holds every point of every copy (72 bytes each): join far shapes, not near ones. `lists` cuts it by place.
- `rise` in a place: metres up for a metre along, for a length of wall on a slope.

## Surfaces

`sandstone sand gravel clay concrete steel painted asphalt adobe timber`. Each has its usual wear; say only what differs.

| option | meaning |
|---|---|
| `tint: [r, g, b]` | multiplies the colour (linear). `painted` is a neutral grey made to be tinted |
| `low: [metres, 0..1]` | dirt from the ground up: how high, how much |
| `dust`, `streak`, `wear`, `rust` | 0..1: on tops, down walls, at edges, in patches |
| `stain: 'water' or 'rust'` | what the shape's blue mask draws (under a spout, a bracket) |
| `metal`, `rough`, `relief`, `scale` | 0..1; plus or minus; bump strength; size of the scan (1 is true size) |
| `as: 'painted'` | in `wear` only: dress this part in another surface |

Old pipework reads best as `steel: { as: 'painted', rust: 0.6, tint: [0.72, 0.66, 0.56] }`; galvanised rails as `painted: { metal: 0.5, rust: 0.12 }`.
`low` counts from the shape's own zero: put a piece's origin on the ground. Heights in a wall that starts elsewhere: `base`.

## From Blender

- A script is `tools/blender/<area>/<name>.py`, run by `node tools/hub-assets.cjs <area> [name]`; it gets the output folder as its first argument, the downloads folder as its second. Start from `kit/tank.py` and `tools/blender/hubkit.py`, whose header has a whole example.
- **Material name = surface name.** Nothing else in a material is read.
- UV in metres, v up. Vertex colour: red open sky (occlusion), green worn edge, blue stain. `hk.bake_masks()` makes all three; a flat grey piece usually lacks them.
- A cheap version is a second node called `<name>_far`. `hk.far_copy()` makes one; a hand-made one of a few big shapes reads better.
- `<name>_still.py` is a picture for the eye and is never run by the command.
- Give a wall enough rows (about every 0.35 m) for the masks to show.

## With pictures of its own

For a thing one walks up to, whose detail (seams, dents, grain, rust along an edge) would cost too many triangles: one sheet of two pictures for a whole family, and each copy in its own paint.

- `kit.baked(part, copies, { sheet, far, shadow })`, `copies: [{ m: Matrix4, paint: [r, g, b, k] }]` (`baked.js`). One draw a shape; from twelve copies on they stand in squares, light past 14 m. All sheets and places share one shader text.
- `kit.sheet(sheet, { shadow })` is that material alone, for a shape a place joins itself out of many: every point carries `aPaint` (as a copy's `paint`) and `aFoot`. The town's houses do so, four lots a draw (`../areas/town_streets/cloth.js`).
- The props go by a shorter way: a thing's `make()` says `stand(w, SET, 'node', { x, y, z, turn, paint })` (`../props/made.js`), and every place that puts it down has it.
- The sheet is baked by `hk.Sheet` and `hk.Look` in `tools/blender/hubkit.py`; `props_small/small.py` is the example. Shapes a hand's breadth and larger are modelled, the rest is in the pictures; edges are rounded there too.
- In the file: `<name>` and `<name>_far`, nose to +z, foot at 0, uv on the sheet. The paint is never in the picture: where the sheet says paint, its colour is a grey of about 0.5 with the wear in it.

## Files, licences, caps

- One folder and one `manifest.json` per area, written by the command: 5 MB of files and of video memory each (25 at most, for a family with sheets of pictures of its own; say why); the kit 30; the whole 256 (`tools/hub-assets.cjs` says from what reading). `node tools/hub-assets.cjs <area> --check` says where you stand.
- Anything you did not make needs its row by hand: source page, `CC0-1.0`, author. Poly Haven and ambientCG only.
- A picture of your own ships as `.dds` with mips, never inside the `.glb` (the app's content policy refuses those). Ask first whether a kit surface with a tint does it.
- A shadow picture is 20 MB of video memory at `size: 2048` and 5 at 1024; it is not in the caps. One per place, 1024 for a small one.

## What to know

- Everything is drawn in `outside/sky.js`'s light. Do not brighten a surface to suit one hour; look at noon, low sun and night.
- A shadow reaches only as far as its `radius`. At low sun a tall piece throws one several times its height: take the radius for that, or accept that it fades out.
- For its first four frames a piece shows both versions, so both are compiled behind the intro and the switch does not stutter.
- Do not make a new material per piece: the same name and options give the same material.
- In a material of your own, a number that is not the same in all of its kind goes in by `TSL.uniform()` (or an attribute, or a list on the card, as `surface.js` and the lamps in `shadow.js` do), never as a plain number: one written into the text makes one more shader to build, 0.1 to 1 s each while the places come in. Read a picture behind a branch only where the branch goes the same way for the whole draw. `test/hub-shader-kinds.test.js`.
- A plant never has a far shape that takes over in one frame. Give it `thin`; a plant drawn by your own code takes `leafed()` and `thinLeaves()` from `green.js` (the desert's bushes and the tower's field grass do).
- A crown that thins shows its wood at every distance. A far trunk made to stand under a far crown (no limbs) must not take over beneath it: give the wood no `far`, or let its limbs thin (`userData.wood`).
- A pipeline takes eight vertex buffers. A leafed shape keeps a vertex's every number in one, and its places are one more; count yours before adding an attribute.
