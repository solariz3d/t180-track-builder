// shelf.js: all the textures as pictures, the ones to begin from, and which track wears which.
//
//   const shelf = createShelf(app)   shelf.root   shelf.show('all' | 'tracks')   shelf.hide()   shelf.open
//   app: { doc, store, session, say(text), ask(question) → a button's value, openFile(name), fresh(kind), bring(), saveFirst() → its name or null, lastTrack() }
'use strict';

const { el, PRESETS } = require('./look.js');
const TM = require('../../src/texmaker/index.js');

const BEGIN = { blank: 'Plain ground', asphalt: 'Asphalt', rainbow: 'Colour bands', lanes: 'Lanes and arrows', 'neon-night': 'Panels and glow' };

function createShelf(app) {
  const d = app.doc, h = (tag, a, k) => el(d, tag, a, k), body = h('div', { class: 'shelf-body' }), title = h('h2', {}), root = h('section', { class: 'shelf', hidden: true, 'aria-label': 'textures' }, [h('div', { class: 'shelf-top' }, [title, h('button', { type: 'button', text: 'Close', onclick: () => api.hide() })]), body]);
  let turn = 0;
  const words = (e) => (e && e.message ? e.message : String(e));
  /** The file as a small picture. Drawn, not linked: the window's policy lets no picture be linked from memory, and a large texture needs no large picture here. */
  async function small(bytes, canvas) { const p = await d.defaultView.createImageBitmap(new d.defaultView.Blob([bytes], { type: 'image/png' }), { resizeWidth: 256, resizeHeight: 256, resizeQuality: 'high' }); canvas.getContext('2d').drawImage(p, 0, 0); p.close(); }
  function begins() {
    return h('div', { class: 'cards' }, [
      ...['blank', ...Object.keys(PRESETS)].map((k) => { const c = h('canvas', { class: 'pic', width: 128, height: 128 }), g = c.getContext('2d'), t = TM.makeTexture(PRESETS[k] || { texmaker: 1, name: 'plain', base: '#3a3a3c' }, 128, 128); g.putImageData(new d.defaultView.ImageData(new Uint8ClampedArray(t.rgba.buffer), 128, 128), 0, 0); return h('button', { type: 'button', class: 'card-t', onclick: () => app.fresh(k) }, [c, h('b', { text: BEGIN[k] || k })]); }),
      h('button', { type: 'button', class: 'card-t', onclick: () => app.bring() }, [h('span', { class: 'pic bring', text: '+' }), h('b', { text: 'Bring in a picture' })])]);
  }
  async function all(mine) {
    title.textContent = 'Textures'; let files, on; try { [files, on] = await Promise.all([app.store.list(), app.store.onTracks().catch((e) => { app.say(words(e)); return {}; })]); } catch (e) { body.replaceChildren(h('p', { class: 'message', text: `Your textures could not be listed: ${words(e)}` }), begins()); return; }
    if (mine !== turn) return; files = files.slice().sort((a, b) => b.saved_at - a.saved_at);
    const cards = files.map((f) => {
      const img = h('canvas', { class: 'pic', width: 256, height: 256, 'aria-hidden': 'true' }), worn = Object.keys(on).filter((t) => on[t] === f.name), now = app.session.name === f.name;
      const card = h('div', { class: `card-t${now ? ' now' : ''}` }, [h('button', { type: 'button', class: 'main', 'aria-label': `open ${f.name}`, onclick: () => app.openFile(f.name) }, [img, h('b', { text: f.name }), h('i', { class: 'dim', text: worn.length ? `on ${worn.join(', ')}` : now ? 'open now' : '' })]),
        h('div', { class: 'acts' }, [h('button', { type: 'button', text: 'Rename', onclick: () => rename(card, f.name) }), h('button', { type: 'button', text: 'Delete', disabled: now, title: now ? 'it is open: open another first' : 'to the Recycle Bin', onclick: () => remove(f.name, worn) })])]);
      app.store.read(f.name).then((b) => (mine === turn ? small(b, img) : null)).catch((e) => { card.append(h('p', { class: 'message', text: words(e) })); });
      return card;
    });
    body.replaceChildren(h('h3', { text: 'Yours' }), files.length ? h('div', { class: 'cards' }, cards) : h('p', { class: 'dim', text: 'None saved yet.' }), h('h3', { text: 'Begin a new one' }), begins());
  }
  function rename(card, from) {
    const i = h('input', { type: 'text', value: from, 'aria-label': `a new name for ${from}` }); let done = false; const end = async (keep) => { if (done) return; done = true; const to = i.value.trim(); if (keep && to !== from) try { if (app.session.name === from) await app.session.rename(to); else { app.check(to); await app.store.rename(from, to); } } catch (e) { app.say(words(e)); } api.show('all'); };
    i.addEventListener('keydown', (k) => { k.stopPropagation(); if (k.key === 'Enter') end(true); if (k.key === 'Escape') end(false); }); i.addEventListener('blur', () => end(true)); card.querySelector('b').replaceWith(i); card.querySelector('.main').replaceWith(...card.querySelector('.main').childNodes); i.focus(); i.select();
  }
  async function remove(name, worn) {
    const a = await app.ask({ title: `Delete "${name}"?`, message: `It goes to the Recycle Bin.${worn.length ? ` ${worn.join(', ')} will be asphalt again.` : ''}`, cancelValue: 'cancel', buttons: [{ label: 'Cancel', value: 'cancel' }, { label: 'Delete', value: 'delete', kind: 'main', default: true }] });
    if (a !== 'delete') return; try { await app.store.remove(name); for (const t of worn) await app.store.putOn(t, null); } catch (e) { app.say(words(e)); } api.show('all');
  }
  async function tracks(mine) {
    const name = app.session.name || app.session.title; title.textContent = `Use "${name}" on a track`; let list, on; try { [list, on] = await Promise.all([app.store.tracks(), app.store.onTracks()]); } catch (e) { body.replaceChildren(h('p', { class: 'message', text: words(e) })); return; }
    if (mine !== turn) return; const last = app.lastTrack(), sorted = list.slice().sort((a, b) => (b === last) - (a === last) || a.localeCompare(b));
    const use = async (t, to) => { try { const n = to ? await app.saveFirst() : null; if (to && !n) return; await app.store.putOn(t, n); app.say(to ? `${t} wears "${n}". The Track Builder draws it and exports it from now on.` : `${t} is back to its own surface.`); api.show('tracks'); } catch (e) { app.say(words(e)); } };
    body.replaceChildren(sorted.length ? h('ul', { class: 'trk' }, sorted.map((t) => h('li', {}, [h('b', { text: t }), h('span', { class: 'dim', text: on[t] ? `wears "${on[t]}"` : t === last ? 'open last in the builder' : '' }),
      on[t] && on[t] === app.session.name ? h('button', { type: 'button', text: 'Take it off', onclick: () => use(t, false) }) : h('button', { type: 'button', class: 'go', text: 'Use on this track', onclick: () => use(t, true) })]))) : h('p', { class: 'dim', text: 'No saved tracks yet. Save one in the Track Builder, and it stands here.' }));
  }
  const api = {
    root, get open() { return !root.hidden; }, kind: null,
    async show(kind) { api.kind = kind; root.hidden = false; const mine = ++turn; await (kind === 'tracks' ? tracks(mine) : all(mine)); },
    hide() { turn++; root.hidden = true; api.kind = null; body.replaceChildren(); },
  };
  return api;
}

module.exports = { createShelf };
