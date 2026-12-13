# T-180's patches to the vendored three.js 0.187.0

The copy here is three@0.187.0 as `tools/vendor-three.cjs` wrote it (`README.md`; its digests are the unpatched copy's), with the patches below. Each
change in the code is marked with a comment that begins `T-180 patch, L361, his yes 2026-12-13 01:49`; `grep -n "T-180 patch" build/*.js` finds every one.
**A three upgrade (`tools/vendor-three.cjs` again) overwrites them: carry each patch below into the new copy by hand, or drop it where the new three does
the same thing itself, then update this file.**

His word for them: "yes patch it lol" (2026-12-13 01:49), on the load's stalls under the intro that the unpatched three could not avoid
(`exo_memory/handback/p-l361-whole-E_2026-12-12.md`, "The stalls under the intro, named").

| file | digest with the patches |
|---|---|
| `build/three.tsl.js` | sha256 `1c4cefbf0b3f597dcafa20c7c65dee69292cc3396518fce45e9c7a2cf59df850` |
| `build/three.webgpu.js` | sha256 `0397ce7ed89f8abd21a31282f4b249277589181abb58fa24a406b7ba6b34eff9` |

## Patch 1: `Renderer.rehearseAsync( fn )`, a frame's pipelines built async with its own descriptors (`build/three.webgpu.js`)

The problem: a pipeline a render needs for the first time is built in that frame, synchronously (`Pipelines.updateForRender` → `getForRender` with no
promise list → `device.createRenderPipeline`). `Renderer.compileAsync` builds pipelines async, but for a post-processing quad it builds a different
descriptor from the one the frame asks for (vertex buffers 2 vs 1, depth24plus vs none, other shader hashes: E's L361 whole lap), so the frame built its
own anyway.

The patch, in three places:
- `Renderer.rehearseAsync( fn )` (new, after `compileAsync`): runs `fn`'s renders once as a rehearsal. While it runs, `this._rehearsalPromises` is a
  list; the rehearsal runs under a frame id of its own (a negative count), so the real render's once-per-frame updates (a pass's scene render) still
  run. It resolves when every pipeline in the list is ready. Nested calls join the outer rehearsal.
- `Pipelines.updateForRender`: passes `renderer._rehearsalPromises` to `getForRender`, so inside a rehearsal the pipeline is created with
  `createRenderPipelineAsync` from the descriptor this very render asks for. Three's draw already waits for a pipeline that is not ready (`isReady`),
  so the rehearsal's draws are skipped until then. Outside a rehearsal nothing changes.
- `WebGPUBackend._canvasTexture()` (new), used by `_getDefaultRenderPassDescriptor` and `copyFramebufferToTexture` in place of
  `context.getCurrentTexture()`: inside a rehearsal, a scratch texture of the canvas's own format and size, freed when the rehearsal resolves. Taking
  the canvas's texture presents a frame, and a rehearsal draws nothing to be seen. A pipeline's descriptor reads its formats from the render context,
  not from this texture, so the pipelines are the same.

Use: `await renderer.rehearseAsync(() => draw()); draw();` What the rehearsal drew is not meant to be seen; draw for real after it.

Not covered: compute pipelines, and the mipmap pipelines the backend builds for a texture with `generateMipmaps` (`WebGPUTexturePassUtils`): those are
still built where they are first used.

## Patch 2: `PMREMGenerator.fromEquirectangularAsync` / `fromCubemapAsync`, made async for real (`build/three.tsl.js`)

The problem: in 0.187.0 both are deprecated wrappers (`await renderer.init()`, then the synchronous `_fromTexture`), so a PMREM's pipelines (the
equirect or cubemap pass, ggx and integration) were built in the frame that made it: about 230 ms for the Showroom's sky, cold.

The patch: both call the new `_fromTextureAsync`, which runs `_fromTexture` once inside `renderer.rehearseAsync` (patch 1), then once for real into the
same target with every pipeline ready. The deprecation warnings of these two are gone; `fromSceneAsync` is unchanged.

## Where the app uses them

- `app/home/world/world.js`, the step "first frame": `await renderer.rehearseAsync(render)` before the first `render()` (the post chain: SSR, copy,
  blur, the output pass).
- `app/home/world/themes/og.js`: the first look's sky PMREM through `fromEquirectangularAsync`; later looks (`envOf`) reuse the pipelines it built.
- `app/home/world/themes/reflection.js`, the step "env": the first `captureEnv` rehearsed whole (the cube capture's scene and the PMREM), then taken again.

## Known in the vendored three, not patched

- `Renderer.compileAsync` sets `renderContext.depth = this.depth` whatever the target, where a render into a target uses `renderTarget.depthBuffer`;
  so a compile into a target with no depth buffer builds a depth24plus pipeline the render never uses. The rehearsal (patch 1) does not go through
  `compileAsync`, so nothing here needs it fixed.
