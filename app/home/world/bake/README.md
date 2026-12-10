# The world's baked light (L319 A): the hub's own pictures, with no car in any of them

Per look (the hub's `data-theme`; `sigil` when it has none):

- `<look>_sky.png`: the look's sky, 2048×1024 equirectangular, drawn by the builder's own sky shader for that look (from its CSS tokens). It is the world's
  background and its reflections.
- `<look>_slotsky.png`: the floor light from the sky alone. One ring slot by itself (turntable, fixtures dark, no car), traced straight down over the slot's
  own frame, ±16 m, 1024². A pixel is the floor's irradiance ÷ 4π (world.js multiplies by 4 and then by the floor's albedo).
- `<look>_pool.png`: the floor light from the slot's own fixtures alone (lit, the sky off), in the same frame and units.

Every floor point takes the slotsky tile of its nearest slot, plus the pool of the lit slot, so one set serves a ring of any size.

Made with the D707 ring prototype (scratch, not in this repo): `node drive.cjs skybake <look>`, then
`N=1 BAKES=pool,slotsky node drive.cjs ringbake <looks> 1024`, a path-traced 1,016–1,043 samples a pixel. The looks' colours in `../looks.json`
come from the same prototype's `themes.cjs` over `app/themes/*.css` (and `sigil` from `app/index.html`).

| file | bytes | digest |
|---|---|---|
| hub_sky.png | 886351 | sha256 71d82c0f26191f6a88cff4675e0f7dfa25a0fcbf60bf83644efc657614d36aee |
| hub_slotsky.png | 276373 | sha256 5695e8202f12bc85f6fe715979b998a23bb9679f0dcb22d4b0663e5d56e62478 |
| hub_pool.png | 310901 | sha256 5ade63afe401deb948e98c73183008d4fed980841370fbb3950fafd021c883fc |
| sigil_sky.png | 166234 | sha256 8712a1e6220db2669ce0e5c2a8a6db50808b361000186111ddc6d6074d01ba3d |
| sigil_slotsky.png | 9181 | sha256 d6171de686ef6e277bd663d8c62b6c3ffdc0ca41ec0ce44875b928ff3a20c86d |
| sigil_pool.png | 308500 | sha256 f8dfe65ad7cc04f5459703ecb9ffb4a5bc1569c0eed634cdfc9f0265168b2d7c |
| skyline_sky.png | 795242 | sha256 0cce08012b5f40f1b8e835d0390ba9e8b8d8fb09e75ef14f5fe49a4bcdd06243 |
| skyline_slotsky.png | 470684 | sha256 387b8324eeeff40192dc0a73ae12ae1a7fb6cfa0288a5123febc55db9b022aa8 |
| skyline_pool.png | 290566 | sha256 4dadab361f9ecaf835265e2ee9de18e201d2a066d6f31c1f95c34e8e789f6b81 |
| skyline-night_sky.png | 277754 | sha256 793dc56ace95d26c9815ca05fc6d90ff9ba734a28e115f2f961dd2d904e2fc2e |
| skyline-night_slotsky.png | 204409 | sha256 86b4837ec479a10c4a0f3693db740483f73780bc0dbed054eac543450cfac9cf |
| skyline-night_pool.png | 315208 | sha256 ecd23af0a3808eeb0341c8325e30b23ff94f21b4a5ce082db49112209a09feff |
| aqua_sky.png | 2180876 | sha256 75ca32f38b7e4e8445c32c4564b61a0736ec60ef5fbd3428f762065c9fc2d105 |
| aqua_slotsky.png | 514217 | sha256 bc66d0023fd1b83b1f3439d8f584289af007f84cf96a35b2b94492f72434da27 |
| aqua_pool.png | 315428 | sha256 9caf3512d6bb6d43e3b5d763f45d159aae2ea9c25e25a10738a1473780a6ee79 |
| aurora_sky.png | 1481058 | sha256 7c657fa6803615b2b81a0aa7702c30be447c85553c0c3fbdb1ee3c9a203388d2 |
| aurora_slotsky.png | 127767 | sha256 dc327064dfb3ef03fc8cba47d2d96616de5eb4907cde254f728e0d528c72ab21 |
| aurora_pool.png | 312368 | sha256 259572d57c89eca41129f6da74ae3c61fb427e6dc1acae6cd345b946e8c0fe56 |
| glass_sky.png | 1239610 | sha256 f9129af9c35ac1052f984cf947c01ba5e73adf456e354921b55f90200ae65275 |
| glass_slotsky.png | 274155 | sha256 3360e4655b95168e849420e16ea7052a830752c7f9fc0d3e3ae97b9006272cda |
| glass_pool.png | 318262 | sha256 f6d58edadcf38131988ade765678405188a5c3f460e3cdd1daa36e8872b82c9f |
