# three.js 0.187.0, vendored

three.js (MIT, the licence is `LICENSE` here) for the hub's world (`app/home/world/`). Written by `tools/vendor-three.cjs`
from the npm package three@0.187.0: the three ES-module builds and the addons the world imports, with the bare specifiers
('three', 'three/webgpu', 'three/tsl') rewritten to relative paths (the window's CSP refuses an inline import map). Nothing else is changed, except T-180's own
patches since L361 (2026-12-13): `PATCHES.md` lists each one and the patched files' digests; the digests below are the unpatched copy's.

| file | digest (after the rewrite) |
|---|---|
| `LICENSE` | sha256 `8b378ebe60e2fe500158cb0ac71cb5e8b7d92953c2abcc63a0eb90499653b5bc` |
| `addons/lights/RectAreaLightTexturesLib.js` | sha256 `bc8da2c4b3a50fb159033421a42cbfb478c2f318bccc7ca0beca536924515680` |
| `addons/loaders/GLTFLoader.js` | sha256 `9a731d52bd50dc67603dcd553e828c2eaccae08012d60f589e1ea6d00560aeef` |
| `addons/tsl/display/ImportanceSampledEnvironment.js` | sha256 `6b6551c9dcd990e0fff393bea2083eb0a9408b562ce919ffb0125845af733799` |
| `addons/tsl/display/SSRNode.js` | sha256 `2ac3509dae6cad08959cf1c0db082eb3e09e1c43a3baf22e233370fca88ec191` |
| `addons/tsl/display/boxBlur.js` | sha256 `560e76bdbf87396c9ffdd96ceb356a0e7f29368ff88d21b54aa8edf2ee0800b3` |
| `addons/tsl/utils/RNoise.js` | sha256 `8fb122c182bac94419e9412ab2323fd0bfda6f5a49d4657b00bc703742a5c844` |
| `addons/tsl/utils/SpecularHelpers.js` | sha256 `0b501e3928f9d3a0bd38e2b38520761111f7d542157b7df9a1d5e35315473c74` |
| `addons/utils/BufferGeometryUtils.js` | sha256 `adc3869358da448d35aaa1c100df6b7bb22996a5054fd508de61fcd2e74c7d85` |
| `addons/utils/SkeletonUtils.js` | sha256 `a93d5ebfb3978f11d48749a407e65ed185d012956873ad1bdb18b0feda3fb2a0` |
| `build/three.core.js` | sha256 `613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578` |
| `build/three.tsl.js` | sha256 `d8f3cdb8b85b799a5631bd9a8d77e185d88ce1eb1bb051f48b332728a5423e3f` |
| `build/three.webgpu.js` | sha256 `eafead3154ec06093f3108bddceab360f048a6fcebd7c085d5aae0ab5404bd25` |
