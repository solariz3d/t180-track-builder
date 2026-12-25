// environments.js: WHERE A NEW TRACK IS BUILT. The list the builder opens on, and the one File, New asks again: its rows at the left, and the one that is pointed at filling the view behind them.
//
// ONE THAT IS `marked` IS OFF, and stands in the list only where this machine's own file turns it on (src-tauri/src/lib.rs environments_here). With one row left there is nothing to choose and no
// list. A track drawn in one that is not here stands on plain ground, a line says so, and it keeps the word when it is saved.
//
// ONE'S OWN come after ours, and the last row brings one in: a .glb is picked, copied in, looked at (environmentfile.js) and photographed (app/preview/ownworld.js), and only then kept
// (src-tauri/src/environments.rs). Whatever goes wrong before that leaves the builder as it was, with a line that says why. The track remembers it by name and by the file's sha.
//
// A SAVED TRACK IS NEVER ASKED: it says itself where it lies. So a track that is opened, restored, pasted or begun in any other way while the list stands takes the list away, untouched.
//
//   ENVIRONMENTS                        [{ world, name, says, picture, marked? }]     picture: an address from app/index.html. The first is the one that stands behind the list at first. One of ours more is
//                                       one row here and one picture beside this file. `world` is the name a track keeps of it (src/core doc `world`), null for plain ground
//   rowsHere(here)                      ours, on a machine whose file names these: here, a list of worlds
//   ownRow(text)                        -> Promise of a row out of an environment's own words (environment.json)
//   mount(stage, win, shell, { here, store })  -> Promise of { choice, ask({ back }), close(), open }     choice: is there more than one row?
//       here    the worlds that are shown on this PC. It is the shell's own list (coreshell.js `worlds`), and grows and shrinks with one's own
//       store   what the app does with files: list(), pick(), read(world | null, file), keep(world, words), add(world, file), write(world, words), rename(world, name), remove(world), drop(), tracksIn(world); null outside the app: none can be added
//       ask     puts the list over the stage. back: there is a track to go back to, so Esc and a button leave it as it was; without it one of the rows has to be picked
//       a pick  shell.newDoc('untitled', world, environment), and the list is gone. Nothing of the open track changes before that
//   What stands in the open track's environment is set down and moved by objects.js, mounted here where files can be kept
//   It answers 't180:environment-request' { world, reply(promise) } with { pieces, plain } of one's own, for app/preview/index.js, and raises 't180:environments-changed' when one came or went
'use strict';
const F = require('./environmentfile.js'), O = require('./objects.js');

const ENVIRONMENTS = Object.freeze([
  { world: 'desert', name: 'Desert Hub', says: 'The canyon round the hub, with all its roads and places.', picture: 'core/environments/desert.jpg', marked: true },
  { world: null, name: 'Empty', says: 'Plain ground.', picture: 'core/environments/empty.jpg' },
].map(Object.freeze));
const EMPTY = ENVIRONMENTS.find((e) => e.world === null);
const rowsHere = (here) => ENVIRONMENTS.filter((e) => !e.marked || (Array.isArray(here) && here.includes(e.world)));

const metres = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`), count = (n) => Math.round(n).toLocaleString('en-US');
async function ownRow(text) {
  const a = JSON.parse(text), wide = Array.isArray(a.across) ? Math.max(a.across[0], a.across[2]) : 0, n = a.pieces.length, plain = Number.isFinite(a.plain) ? a.plain : null;
  return { world: a.world, name: a.name, picture: a.picture || EMPTY.picture, pieces: a.pieces, plain, about: a, own: true, stamp: await F.stampOf(a.pieces), says: [plain !== null ? (n ? `Plain ground with ${n === 1 ? 'one object' : `${n} objects`}.` : 'Plain ground.') : `${metres(wide)} across, ${n > 1 ? `${n} objects` : `${count(a.triangles || 0)} triangles`}.`, ...(a.notes || [])].join(' ') };
}
const nameFrom = (s) => { const n = String(s || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/[_\s]+/g, ' ').trim().slice(0, 60).trim(); return n || 'My environment'; };
// what stands there is as large as Blender says; a road is 31 m wide, so one can tell at once when the units are off
const oddSize = (across) => { const wide = Math.max(across[0], across[2]); return wide < 60 ? `It is only ${metres(wide)} across, and a road here is 31 m wide: in Blender, one unit is one metre.` : wide > 40000 ? `It is ${metres(wide)} across: in Blender, one unit is one metre.` : null; };

async function mount(stage, win, shell, { here = [], store = null } = {}) {
  const doc = stage.ownerDocument, el = (tag, cls, text) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const ours = rowsHere(here), own = [], list = () => [...ours, ...own], present = () => shell.getState().history.present;
  let box = null, unsub = null, before = null, was = null, busy = false, word = '';
  if (store) try { for (const t of await store.list()) { try { const r = await ownRow(t); own.push(r); here.push(r.world); } catch (e) { console.error(`an environment is left out: ${e && e.message || e}`); } } } catch (e) { word = `Your own environments could not be read: ${e && e.message || e}`; }

  // a track from an environment that is not here, or whose file is another one now: one line, for as long as it is the open one
  const away = el('p', 'env-says env-away'); away.setAttribute('role', 'status'); away.hidden = true; stage.append(away);
  const lineOf = (d) => { const w = d.world; if (!w) return '';
    if (shell.worldHere()) { const r = own.find((q) => q.world === w); return r && d.environment && d.environment.sha !== r.stamp ? `${r.name} is not the same as when this track was drawn.` : ''; }
    if (F.isOwn(w)) return `This track was drawn in ${d.environment ? d.environment.name : 'an environment'}, which is not on this PC. It stands on plain ground here.${store ? ' Bring its file in with File, New.' : ''}`;
    const e = ENVIRONMENTS.find((q) => q.world === w); return `This track was drawn in ${e ? e.name : 'another environment'}, which this builder does not have. It stands on plain ground here.`; };
  const tell = () => { const text = lineOf(present()); if (away.textContent !== text) { away.textContent = text; away.hidden = !text; } };
  shell.subscribe(tell); tell();

  const fileOf = async (r, p) => { const bytes = await store.read(r.world, p.file); if (await F.shaOf(bytes) !== p.sha) throw new Error('its file is damaged'); return F.inspect(bytes).glb; };
  const piecesOf = async (r) => { const read = new Map(); for (const p of r.pieces) if (!read.has(p.sha)) read.set(p.sha, fileOf(r, p)); return { plain: r.plain, pieces: await Promise.all(r.pieces.map(async (p) => ({ sha: p.sha, glb: await read.get(p.sha), at: p.at, turn: p.turn, size: p.size }))) }; };
  doc.addEventListener('t180:environment-request', (e) => { const r = e.detail && own.find((q) => q.world === e.detail.world); if (r) e.detail.reply(piecesOf(r)); });

  // what stands in the open track's environment (objects.js): `own` its row; null on plain ground, where the first object begins an environment
  const changed = () => doc.dispatchEvent(new win.CustomEvent('t180:environments-changed')), markOf = (r) => ({ name: r.name, sha: r.stamp });
  const objects = store && O.mount(stage, win, shell, { store, busy: () => !!box,
    row: () => own.find((r) => r.world === present().world) || null,
    /** The open track goes over to a new environment: plain ground a little under where it begins, and nothing on it yet. */
    begin: async () => { let name = 'My environment'; for (let i = 2; own.some((r) => r.name === name); i++) name = `My environment ${i}`;
      const world = F.idOf([...win.crypto.getRandomValues(new Uint8Array(32))].map((v) => v.toString(16).padStart(2, '0')).join('')), about = JSON.stringify({ world, name, picture: '', plain: Math.min(0, present().start.pos[1]) - 0.3, pieces: [] });
      await store.keep(world, about); const r = await ownRow(about); own.push(r); here.push(world); shell.setEnvironment(world, markOf(r)); return r; },
    /** ...and back, when nothing was set down after all. */
    leave: async (r) => { shell.setEnvironment(null, null); own.splice(own.indexOf(r), 1); here.splice(here.indexOf(r.world), 1); await store.remove(r.world); },
    /** The pieces as they stand now, and the picture of it when there is a new one. */
    write: async (r, pieces, more = {}) => { const about = JSON.stringify({ ...r.about, name: r.name, pieces, ...more }), to = await ownRow(about); await store.write(r.world, about); Object.assign(r, to); const d = present(); if (d.world === r.world && (!d.environment || d.environment.sha !== r.stamp)) shell.setEnvironment(r.world, markOf(r)); tell(); } });

  function close() {
    if (!box) return; box.remove(); box = null; unsub(); unsub = null; win.removeEventListener('keydown', onKey, true); before = null;
    if (was && was.isConnected && was.focus) was.focus(); was = null;
  }
  function pick(e) { close(); shell.newDoc('untitled', e.world, e.own ? { name: e.name, sha: e.stamp } : null); }
  async function add() {
    if (busy) return; busy = true; word = ''; let fresh = null;
    try {
      const got = await store.pick(); if (!got) return;
      say('Reading the file.'); const bytes = await store.read(null, null), sha = await F.shaOf(bytes), world = F.idOf(sha), known = own.find((r) => r.world === world);
      if (known) { await store.drop(); word = `${known.name} is this same file, and it is here already.`; fresh = known; return; }
      const seen = F.inspect(bytes), piece = F.pieceOf(sha); say('Building it once, for its picture.');
      const { photograph } = await import(new URL('preview/ownworld.js', doc.baseURI).href);
      const shot = await photograph({ pieces: [{ sha, glb: seen.glb, at: piece.at, turn: piece.turn, size: piece.size }] }).catch((e) => { throw new Error(`This file could not be shown: ${e && e.message || e}.`); });
      const odd = oddSize(shot.across), about = JSON.stringify({ world, name: nameFrom(got.name), picture: shot.picture, across: shot.across, triangles: seen.triangles, notes: [...seen.notes, ...(odd ? [odd] : [])], pieces: [{ ...piece, name: nameFrom(got.name) }] });
      await store.keep(world, about); fresh = await ownRow(about); own.push(fresh); here.push(world); tell(); changed();
    } catch (e) { word = String(e && e.message || e); store.drop().catch((x) => console.error(x)); } finally { busy = false; if (box) draw(fresh ? fresh.world : undefined); }
  }
  async function change(work) { word = ''; try { await work(); } catch (e) { word = String(e && e.message || e); } if (box) draw(); }
  function rename(r, item) {
    const inp = el('input', 'env-name-input'); inp.value = r.name; inp.maxLength = 60; inp.setAttribute('aria-label', 'Name of the environment'); let done = false;
    const end = (keep) => { if (done) return; done = true; const name = nameFrom(inp.value); if (!keep || !inp.value.trim() || name === r.name) { draw(r.world); return; } void change(async () => { await store.rename(r.world, name); r.name = name; }).then(() => { if (box) draw(r.world); }); };
    inp.onkeydown = (e) => { if (e.key === 'Enter') end(true); if (e.key === 'Escape') end(false); e.stopPropagation(); }; inp.onblur = () => end(true); item.querySelector('.env-tools').replaceChildren(inp); inp.focus(); inp.select();
  }
  async function remove(r, item) {
    let n = 0; try { n = await store.tracksIn(r.world); } catch (e) { word = `The saved tracks could not be counted: ${e && e.message || e}`; }
    if (!box || !item.isConnected) return; const yes = el('button', '', 'Remove it'), no = el('button', '', 'Keep it'); yes.type = no.type = 'button';
    yes.onclick = () => void change(async () => { await store.remove(r.world); own.splice(own.indexOf(r), 1); here.splice(here.indexOf(r.world), 1); tell(); changed(); }); no.onclick = () => draw(r.world);
    item.querySelector('.env-tools').replaceChildren(el('span', 'env-says', n ? `${n === 1 ? 'One saved track lies' : `${n} saved tracks lie`} in it.` : 'No saved track lies in it.'), yes, no); no.focus();
  }

  // the builder's own keys rest while it asks (W would fly the view behind the list); what goes with Ctrl, and what is typed in the bar above, goes on
  function onKey(e) {
    if (e.target && e.target.tagName === 'INPUT') return;
    const rows = [...box.querySelectorAll('.env-row')], at = rows.indexOf(doc.activeElement), inside = box.contains(e.target), step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (e.ctrlKey || e.metaKey || e.altKey || (!inside && e.target !== doc.body && e.target !== doc.documentElement)) return;
    if (e.key === 'Escape' && before.back) { e.preventDefault(); e.stopImmediatePropagation(); close(); return; }
    if (step) { e.preventDefault(); rows[(at + step + rows.length) % rows.length].focus(); }
    if (e.key !== 'Tab') e.stopImmediatePropagation();   // (a button's own Enter and Space are the browser's, and still press it)
  }
  const say = (text) => { const p = box && box.querySelector('.env-word'); if (p) { p.textContent = text; p.hidden = !text; } };
  function draw(world) {
    const side = el('div', 'env-side'), items = []; side.append(el('h2', '', 'Environments'));
    const show = (i) => { box.style.backgroundImage = `url("${new URL(list()[i].picture, doc.baseURI).href}")`; items.forEach((r, k) => r.classList.toggle('on', k === i)); };
    const rowOf = (picture, name, says) => { const row = el('button', 'env-row'), words = el('span', 'env-words'); row.type = 'button'; words.append(el('span', 'env-name', name), el('span', 'env-says', says)); row.append(picture, words); row.onpointerenter = () => { if (box.querySelector('.env-tools input')) return; row.focus({ preventScroll: true }); if (row.onfocus) row.onfocus(); };   // (in a window that is not the front one a focus is not told)
 return row; };
    list().forEach((e, i) => { const img = el('img'); img.src = e.picture; img.alt = ''; const row = rowOf(img, e.name, e.says), item = el('div', 'env-item'); row.onclick = () => pick(e); row.onfocus = () => show(i); item.append(row); items.push(item); side.append(item);
      if (e.own) { const t = el('div', 'env-tools'), a = el('button', '', 'Rename'), b = el('button', '', 'Remove'); a.type = b.type = 'button'; a.onclick = () => rename(e, item); b.onclick = () => void remove(e, item); t.append(a, b); item.append(t); } });
    if (store) { const row = rowOf(el('span', 'env-plus', '+'), 'Add environment', 'Your own scene from Blender: File, Export, glTF 2.0, as one .glb.'); row.classList.add('env-add'); row.onclick = () => void add(); side.append(row); }
    const line = el('p', 'env-says env-word', word); line.setAttribute('role', 'status'); line.hidden = !word; side.append(line, el('p', 'env-says', 'A saved track opens where it was drawn.'));
    if (before.back) { const b = el('button', 'env-back', 'Back to your track'); b.type = 'button'; b.onclick = close; side.append(b); }
    box.replaceChildren(side); const at = Math.max(0, list().findIndex((r) => world !== undefined && r.world === world)); show(at); items[at].querySelector('.env-row').focus({ preventScroll: true }); items[at].scrollIntoView({ block: 'nearest' });
  }
  function ask({ back = false } = {}) {
    if (box || !choice()) return; before = { back, doc: present() }; was = doc.activeElement;
    if (objects) objects.close(); box = el('section', 'env'); box.setAttribute('aria-label', 'Environments'); stage.append(box); draw(); win.addEventListener('keydown', onKey, true);
    unsub = shell.subscribe(() => { if (box && present() !== before.doc) close(); });
  }
  const choice = () => list().length + (store ? 1 : 0) > 1;
  return { get choice() { return choice(); }, ask, close, get open() { return !!box; } };
}

module.exports = { ENVIRONMENTS, rowsHere, ownRow, mount };
