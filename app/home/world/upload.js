// app/home/world/upload.js: PICTURES SENT TO THE CARD A PIECE A FRAME, with no DOM. node --test app/test/world-upload.test.js
//
// three sends a picture whole at the frame that first draws it (up to 67 MB in one go: frames stop). Here it goes up in bands of rows, a budget of
// bytes a frame over every picture under way, and the ask says when all of its pictures are whole. Put them on only then.
//
//   const sender = createSender({ renderer, frame, budget })   frame(f) runs f at the next frame: (f) => requestAnimationFrame(f). budget in bytes (BUDGET)
//   const ask = sender.send(textures)     three textures, each marked needsUpdate; a list, repeats and blanks passed over. First asked, first sent
//   await ask.done                        { dropped: false } when the last piece is up, { dropped: true } when let go; rejects when a picture failed
//   ask.drop()                            nothing more is sent for it; what was made for it is freed, but for what another ask waits on or was given
//   sender.dispose()                      every ask dropped
//   piecesOf(format, levels, budget)      the cutting alone: 'bc1' 'bc2' 'bc3' 'bc7' 'rgba8', [{ width, height }] -> the writes, in order
//
// Cut in bands: a CompressedTexture (bc1 bc2 bc3 bc7), a DataTexture (RGBA, bytes, flipY off) and a picture the browser decoded (an ImageBitmap, the same). That one went whole
// for a long time, 67 MB in one call at 4096 a side. Anything else goes through three whole, in one piece counted at 4 bytes a pixel. On the WebGL 2 fallback every picture does,
// one a frame.
//
// HOW THREE IS TOLD: it holds a picture for up to date while its own record's version is texture.version (Textures.updateTexture). With source.dataReady
// false, initTexture makes the card's texture, writes nothing and notes the version; the bands then go into backend.get(texture).texture, and the first
// draw finds nothing to do. So, until done:
//   - the texture is EMPTY OR HALF FILLED on the card: draw nothing that wears it
//   - compile nothing that wears it: three's compile sends a picture this has not begun, whole
//   - needsUpdate set again has three send it whole at the next draw
// A texture its owner disposes under way drops the asks that hold it. A page that gets no frames (a hidden window) sends nothing until it does.
// The mips three makes on the card are made once, after the last band: for 4096 x 4096 one pass a level (12), in one submit, no bytes from the page.
export const BUDGET = 2 * 1024 * 1024;

const BLOCK = { bc1: [4, 8], bc2: [4, 16], bc3: [4, 16], bc7: [4, 16], rgba8: [1, 4] };   // a block's side in px, and its bytes
const BC = { 33776: 'bc1', 33777: 'bc1', 33778: 'bc2', 33779: 'bc3', 36492: 'bc7' }, RGBA = 1023, BYTES = 1009;   // three's own numbers (three.core.js; the test holds them to it)

// a level's size is rounded up to whole blocks, as the card stores it (a 2 x 2 mip is one 4 x 4 block); from: where the band starts in the level's bytes
export function piecesOf(format, levels, budget = BUDGET) {
  if (!BLOCK[format]) throw new Error(`WORLD_UPLOAD: no format '${format}'`);
  const [side, size] = BLOCK[format], out = [];
  levels.forEach(({ width, height }, level) => {
    const across = Math.ceil(width / side), rows = Math.ceil(height / side), bytesPerRow = across * size, most = Math.max(1, Math.floor(budget / bytesPerRow));
    for (let r = 0; r < rows; r += most) { const n = Math.min(most, rows - r);
      out.push({ level, y: r * side, width: across * side, height: n * side, bytesPerRow, rowsPerImage: n, from: r * bytesPerRow, bytes: n * bytesPerRow }); }
  });
  return out;
}

// how a texture goes up: { format, levels } in bands, or null: whole, by three
function bandsOf(t) {
  if (t.internalFormat || t.isCompressedArrayTexture || t.isCompressedCubeTexture) return null;
  if (t.isCompressedTexture) return BC[t.format] && t.mipmaps.length ? { format: BC[t.format], levels: t.mipmaps.slice() } : null;
  if (typeof ImageBitmap !== 'undefined' && t.image instanceof ImageBitmap && !t.mipmaps.length && t.format === RGBA && t.type === BYTES && !t.flipY) return { format: 'rgba8', levels: [{ width: t.image.width, height: t.image.height }], image: t.image };
  if (t.isDataTexture && t.format === RGBA && t.type === BYTES && !t.flipY) return { format: 'rgba8', levels: t.mipmaps.length ? t.mipmaps.slice() : [t.image] };
  return null;
}

export function createSender({ renderer, frame, budget = BUDGET } = {}) {
  if (!renderer || typeof renderer.initTexture !== 'function') throw new Error('WORLD_UPLOAD: needs a renderer');
  if (typeof frame !== 'function') throw new Error('WORLD_UPLOAD: needs frame()');
  if (!(budget > 0)) throw new Error('WORLD_UPLOAD: needs a budget above 0');
  const jobs = new Map(), asks = new Set(); let queue = [], asked = false;   // jobs: texture -> its one job, shared by every ask that names it

  // ---- one picture ----
  function plan(job) {
    const t = job.t, name = t.name || 'a picture'; if (!t.version) throw new Error(`WORLD_UPLOAD: ${name} was never marked needsUpdate`);
    job.version = t.version; job.empty = !!t.userData && t.userData.letGo === t.version;
    if (job.empty) { job.pieces = [{ bytes: 0 }]; return; }   // whole on the card already, and the page's bytes let go since (letgo.js): nothing to send
    const gpu = !!renderer.backend.isWebGPUBackend, b = gpu ? bandsOf(t) : null;
    if (!b) { const i = t.image || {}; job.pieces = [{ bytes: gpu ? (i.width || 1) * (i.height || 1) * (i.depth || 1) * 4 : Infinity }]; return; }   // (Infinity: a frame of its own)
    const pieces = piecesOf(b.format, b.levels, budget), ends = b.levels.map(() => 0); for (const p of pieces) ends[p.level] = p.from + p.bytes;
    if (!b.image) b.levels.forEach((l, k) => { if (!ArrayBuffer.isView(l.data) || l.data.byteLength < ends[k]) throw new Error(`WORLD_UPLOAD: ${name}, level ${k}: ${l.data ? l.data.byteLength : 'no'} bytes, needs ${ends[k]}`); });
    if (!pieces.length) throw new Error(`WORLD_UPLOAD: ${name} has no size`);
    job.levels = b.levels; job.pieces = pieces; job.image = b.image || null;
    job.mips = !t.isCompressedTexture && t.generateMipmaps === true && !t.mipmaps.length && t.mipmapsAutoUpdate === true;   // three's own rule for making them
  }
  // three's record made and the card's texture with it, empty when the bands follow. False: three had this version already, so there is nothing to send
  function open(job) {
    const t = job.t, s = t.source, was = [s.dataReady, t.mipmapsAutoUpdate, t.onUpdate]; let fresh = false;
    if (job.levels) { s.dataReady = false; t.mipmapsAutoUpdate = false; }
    t.onUpdate = () => { fresh = true; };   // (three calls it only when it did not have the picture; the owner's own is called once it is whole)
    try { renderer.initTexture(t); } finally { [s.dataReady, t.mipmapsAutoUpdate, t.onUpdate] = was; }
    if (job.levels) { const d = renderer.backend.get(t);   // a format the card refused has three's shared 1 x 1 stand-in here: never written to, never freed
      if (!d.initialized || !d.texture) throw new Error(`WORLD_UPLOAD: the card made no texture for ${t.name || 'a picture'}`);
      job.card = d.texture; }
    if (job.empty && fresh) throw new Error(`WORLD_UPLOAD: ${t.name || 'a picture'} was freed after its bytes were let go: it has to be read again`);
    return (job.mine = fresh);
  }
  function write(job, p) {
    if (job.image) { renderer.backend.device.queue.copyExternalImageToTexture({ source: job.image, origin: { x: 0, y: p.y } }, { texture: job.card, mipLevel: 0, origin: { x: 0, y: p.y, z: 0 }, premultipliedAlpha: job.t.premultiplyAlpha === true }, { width: p.width, height: p.height, depthOrArrayLayers: 1 }); return; }
    const d = job.levels[p.level].data;
    renderer.backend.device.queue.writeTexture({ texture: job.card, mipLevel: p.level, origin: { x: 0, y: p.y, z: 0 } }, new Uint8Array(d.buffer, d.byteOffset + p.from, p.bytes),
      { offset: 0, bytesPerRow: p.bytesPerRow, rowsPerImage: p.rowsPerImage }, { width: p.width, height: p.height, depthOrArrayLayers: 1 });
  }
  function finish(job) {
    if (job.mine) { if (job.mips) renderer.backend.generateMipmaps(job.t); if (job.t.onUpdate) job.t.onUpdate(job.t); }
    job.whole = true; job.levels = job.pieces = job.image = null;
    for (const a of [...job.asks]) if (a.jobs.every((j) => j.whole)) settle(a, 'whole');
  }

  // ---- one ask ----
  function settle(a, how, error) {
    if (!asks.delete(a)) return;
    for (const job of a.jobs) { job.asks.delete(a); if (how === 'whole') job.kept = true;
      if (job.asks.size) continue;
      job.t.removeEventListener('dispose', job.gone);
      if (jobs.get(job.t) !== job) continue;   // (asked again since, with newer data: the newer job has the texture)
      jobs.delete(job.t); if (job.mine && !job.kept) job.t.dispose(); }
    if (how === 'failed') a.rej(error); else a.res({ dropped: how === 'dropped' });
  }
  const jobFor = (t) => {
    let job = jobs.get(t); if (job && (job.version === undefined || job.version === t.version)) return job;
    job = { t, asks: new Set(), next: 0, mine: false, kept: false, whole: false, gone: () => { job.mine = false; for (const a of [...job.asks]) settle(a, 'dropped'); } };   // (gone: its owner disposed it, and three frees the card's)
    t.addEventListener('dispose', job.gone); jobs.set(t, job); queue.push(job); return job;
  };

  // ---- one frame ----
  function step() {
    asked = false; let sent = 0;
    while (queue.length) {
      const job = queue[0]; if (job.whole || !job.asks.size) { queue.shift(); continue; }
      try {
        if (!job.pieces) plan(job);
        const p = job.pieces[job.next]; if (sent && sent + p.bytes > budget) break;
        if (!job.next && !open(job)) { finish(job); continue; }
        sent += p.bytes; if (job.levels) write(job, p);
        if (++job.next === job.pieces.length) finish(job);
      } catch (e) { queue.shift(); for (const a of [...job.asks]) settle(a, 'failed', e); }
    }
    next();
  }
  const next = () => { if (queue.length && !asked) { asked = true; frame(step); } };

  return {
    send(textures) {
      const list = [...new Set(textures)].filter(Boolean); if (!list.length) return { done: Promise.resolve({ dropped: false }), drop() {} };
      const a = {}, done = new Promise((res, rej) => { a.res = res; a.rej = rej; }); asks.add(a);
      a.jobs = list.map(jobFor); for (const j of a.jobs) j.asks.add(a);
      if (a.jobs.every((j) => j.whole)) settle(a, 'whole'); else next();
      return { done, drop: () => settle(a, 'dropped') };
    },
    holds: (t) => jobs.has(t),   // some of it may still be to send
    dispose() { for (const a of [...asks]) settle(a, 'dropped'); },
  };
}
