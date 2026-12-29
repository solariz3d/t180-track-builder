// app/home/world/laying.js: THE PAGE'S END OF THE LAYING (stickerworker.js does it, off this thread). One for each time a car is painted.
//   createLaying({ groups }) -> { ready, sight(), lay(design, lie), newest(design, lie), sheet(lie, w, h), end() }
//     groups       the car as it is drawn: [{ positions, normals, indices, parts: [{ name, i0, ni }] }]
//     ready, sight()  where the car is, for whoever asks on this thread: { hit, on, room } (src/paint/wrap.js looking), null until it is ready
//     lay          -> a promise of what src/paint/sticker.js layOn gives; the last one asked is kept, so what was seen is what is put down
//     newest       the same for a hand that moves: a newer wish takes an older one's place while the worker is at work, and both then get the newer one
const HERE = (p) => new URL(p, import.meta.url), textOf = (p) => fetch(HERE(`../../../${p}`)).then((r) => { if (!r.ok) throw new Error(`${r.status} ${p}`); return r.text(); });
/** The bytes of a data: address. (Not by fetch: the program's page may not ask for one.) */
function bytesOf(src) { const m = /^data:[^,]*?(;base64)?,/i.exec(src || ''); if (!m) throw new Error('A graphic\'s picture is not there.'); const s = src.slice(m[0].length), t = m[1] ? atob(s) : decodeURIComponent(s), b = new Uint8Array(t.length); for (let i = 0; i < b.length; i++) b[i] = t.charCodeAt(i); return b; }

export function createLaying({ groups }) {
  const worker = new Worker(HERE('./stickerworker.js')), asks = new Map(), keys = new Map(), pictures = new Map([['sheet', Promise.resolve({ width: 1, height: 1, rgba: null })]]), slim = new WeakMap(); let n = 0, gone = false, eyes = null, last = null;
  const fail = (e) => { for (const a of asks.values()) a.rej(e); asks.clear(); };
  worker.onmessage = ({ data: m }) => { const a = asks.get(m.id); asks.delete(m.id); if (a) (m.ok ? a.res(m.out) : a.rej(new Error(m.message))); }; worker.onerror = (e) => fail(new Error(`the laying of graphics stopped: ${e.message || 'no message'}`));
  const ask = (what, more, give = []) => new Promise((res, rej) => { if (gone) return rej(new Error('Paint is closed')); const id = ++n; asks.set(id, { res, rej }); worker.postMessage({ id, do: what, ...more }, give); });
  /** A design as the worker takes it: a picture by a key, its file sent once. */
  function thin(d) { if (!d || typeof d !== 'object') return d; let t = slim.get(d); if (t) return t; const { src, layers, thumb: _t, ...rest } = d; t = rest;
    if (src === 'sheet') t.src = src; else if (src) { let k = keys.get(src); if (!k) { k = `s${keys.size}`; keys.set(src, k); const b = bytesOf(src), p = ask('picture', { key: k, bytes: b }, [b.buffer]); p.catch(() => {}); pictures.set(k, p); } t.src = k; } if (layers) t.layers = layers.map((l) => ({ ...l, design: thin(l.design) })); slim.set(d, t); return t; }
  function lay(design, lie) {
    const d = thin(design), key = JSON.stringify([d, lie]); if (last && last.key === key) return last.laid;
    const laid = ready.then(() => ask('lay', { design: d, lie })).then(async (l) => { for (const k in l.pictures) l.pictures[k] = await pictures.get(l.pictures[k]); return l; }), mine = last = { key, laid }; laid.catch(() => { if (last === mine) last = null; }); return laid;
  }
  let want = null, busy = false;
  async function run() { if (busy) return; busy = true; try { while (want) { const w = want; want = null; const settle = (how, v) => { if (want) want.who.push(...w.who); else for (const q of w.who) q[how](v); }; try { settle('res', await lay(w.design, w.lie)); } catch (e) { settle('rej', e); } } } finally { busy = false; } }
  const newest = (design, lie) => new Promise((res, rej) => { want = { design, lie, who: [...(want ? want.who : []), { res, rej }] }; run(); });
  const ready = Promise.all([ask('car', { groups }), window.loadCjs('src/paint/wrap.js', textOf)]).then(([{ sight }, W]) => { eyes = W.looking(sight); return eyes; }); ready.catch(() => {});
  return { ready, sight: () => eyes, lay, newest, sheet: (lie, w, h) => lay({ kind: 'picture', src: 'sheet', w, h }, lie), end() { gone = true; worker.terminate(); fail(new Error('Paint is closed')); } };
}
