// app/home/world/areas/solartower/index.js: empty until it is built. What build() is given and what it returns: ../index.js. Where it stands and why: ../plan.js.
export async function build(ctx, place, kit) {
  const group = new ctx.THREE.Group();
  return { group, footprints: [], tick: null, dispose() {}, stats: { tris: 0, draws: 0, bytes: 0 } };
}
