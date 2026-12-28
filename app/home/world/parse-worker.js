// app/home/world/parse-worker.js: the world's parsing, off the page's thread (L319 A). A large car's textures are stored uncompressed (32-bit) and its
// kn5 is up to 109 MB: parsed on the page they held a frame for 150-270 ms (measured on D, the stream while the ring filled in). Here the kn5 is read
// (kn5car.js), its shown meshes merged by material, and each DDS planned for the GPU (ddstex.js); everything goes back as transferred arrays, so the
// page only wraps them and uploads.
//   { id, kind: 'car', bytes, bc }  ->  { id, ok, car: { materials, groups, bounds, assembly, textures: [{ name, plan } | { name, bytes }] } }
//   (L361: each group's wheel, one number a vertex, and assembly, the corners, from the car's own node tree: kn5car.js assemblyOf)
//   (keep: the car's id, where the intro has no light copy of it yet: one is laid by here, after the answer has gone: intro/keep.js)
//   (spare: names of pictures the car's skins all bring themselves: the light copy has them, the answer leaves them out and says which: car.spared. only: names, and the answer is those pictures alone)
//   { id, kind: 'tex', bytes, bc, light }  ->  { id, ok, plan, light }   (a skin's DDS. light: yes, and its small picture for the intro comes with it: intro/keep.js pictureOf)
//   { id, kind: 'image', bytes }  ->  { id, ok, light }   (the same of a png or jpg)
//   { id, kind: 'skin', car, skin, pics }  ->  { id, ok }   those small pictures laid by for the intro (keep.js putSkin)
// A failure answers { id, ok: false, message } and the worker goes on.
importScripts('kn5car.js', 'ddstex.js', '../intro/keep.js');
const { readCar, mergeByMaterial, assemblyOf, shownPictures } = self.T180WorldKn5, { readDds, plan } = self.T180WorldDds;
const isDds = (b) => b.length >= 4 && b[0] === 0x44 && b[1] === 0x44 && b[2] === 0x53 && b[3] === 0x20;
const buffers = (x, out) => {   // every ArrayBuffer under x, once each, to transfer
  if (ArrayBuffer.isView(x)) out.add(x.buffer);
  else if (Array.isArray(x)) for (const v of x) buffers(v, out);
  else if (x && typeof x === 'object') for (const v of Object.values(x)) buffers(v, out);
  return out;
};
const low = (l) => new Set((l || []).map((n) => n.toLowerCase()));
const later = { image: async ({ id, bytes }) => ({ id, ok: true, light: await self.T180IntroKeep.pack({ bytes: new Uint8Array(bytes) }) }), skin: async ({ id, car, skin, pics }) => { await self.T180IntroKeep.putSkin(car, skin, pics); return { id, ok: true }; } };
self.onmessage = (e) => {
  const { id, kind, bytes, bc, keep } = e.data; let light = null;
  const failed = (err) => self.postMessage({ id, ok: false, message: (err && err.message) || String(err) });
  if (Object.hasOwn(later, kind)) { later[kind](e.data).then((res) => self.postMessage(res, [...buffers(res, new Set())])).catch(failed); return; }
  try {
    const b = new Uint8Array(bytes);
    let res;
    if (kind === 'car') {
      const car = readCar(b), only = e.data.only ? low(e.data.only) : null, as = only ? null : assemblyOf(car), m = only ? null : mergeByMaterial(car.meshes, as.tagOf);
      // only the pictures a material shows (kn5car.js shownPictures, as world.js pbrFor asks for them), each with bytes of its own: a picture that is a view into the
      // file keeps the whole file in memory for as long as any one of them is held
      const shown = new Set(car.materials.flatMap((x) => shownPictures(x).map((s) => s.texture.toLowerCase())));
      const own = (p) => { for (const x of p.mips) if (x.data.buffer === b.buffer) x.data = x.data.slice(); return p; };
      const spare = low(e.data.spare), left = (t) => !only && spare.has(t.name.toLowerCase());
      let textures = car.textures.filter((t) => shown.has(t.name.toLowerCase()) && (only ? only.has(t.name.toLowerCase()) : keep || !left(t))).map((t) => (isDds(t.bytes) ? { name: t.name, plan: own(plan(readDds(t.bytes), { bc })) } : { name: t.name, bytes: t.bytes.slice() }));
      if (keep) try { light = self.T180IntroKeep.shapeOf({ materials: car.materials, groups: m.groups, bounds: m.bounds, assembly: as.corners, textures }, { id: keep, size: b.length }); } catch (err) { console.warn(`no light copy of ${keep}: ${err && err.message}`); }
      textures = textures.filter((t) => !left(t));   // (shapeOf has copied what it keeps)
      res = { id, ok: true, car: only ? { textures } : { materials: car.materials, groups: m.groups, bounds: m.bounds, assembly: as.corners, textures, spared: car.textures.filter((t) => shown.has(t.name.toLowerCase()) && left(t)).map((t) => t.name.toLowerCase()) } };
    } else if (kind === 'tex') {
      res = { id, ok: true, plan: plan(readDds(b), { bc }) }; if (e.data.light) res.light = self.T180IntroKeep.pictureOf(res.plan);
    } else throw new Error(`the world's worker has no job ${JSON.stringify(kind)}`);
    self.postMessage(res, [...buffers(res, new Set())]);
    if (light) self.T180IntroKeep.putShape(light).catch((err) => console.warn(`the light copy of ${keep} was not kept: ${err && err.message}`));
  } catch (err) { failed(err); }
};
