// app/home/content/page.js: the Content page after Content Manager's: a list, a divider, the page of the one that is chosen; the screenshots as tiles.
// Its state is state.js. It reads only. Every word out of a file goes in by textContent.
//   T180HubContent.mount(el, { invoke, home, store, drive, paint, build }) -> { show(), controller }
//     drive(what)   what: { car, skin } or { track, layout }; -> a promise of null, or of the words why it did not start
//     paint({ car, skin })      build(name)   the builder opened on this saved track
//
// PICTURES come as bytes (content_picture) and are drawn on canvases at the size they are shown, decoded off the page's thread: the page's policy lets no file in as an
// <img>, and a car's list of pictures or a folder of screenshots would hold gigabytes at full size. Only what is near the view is read; what goes far out lets go again.
(function () {
'use strict';

const ROW = 28;                    // a list row's height, px (content.css .ct-row)
const KEEP_BYTES = 96 * 1048576, AT_ONCE = 4;     // the pictures kept made, all together; pictures read at a time
const WIDTH = Object.freeze({ key: 't180.hub.content.width', def: 300, min: 200, max: 560 });

function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) e.append(k.nodeType ? k : String(k));
  return e;
}
const wordsOf = (e) => (e && e.message ? e.message : String(e));
/** An author's text as plain lines: their files carry line breaks as tags and letters as codes. It is read in a page of its own that runs and loads nothing, and only its words come back. */
const plain = (t) => new DOMParser().parseFromString(String(t).replace(/<br\s*\/?>/gi, '\n'), 'text/html').body.textContent.trim();

/** draw(canvas, path, how): the picture at `path` on the canvas once it is near the view. how: 'cover' fills it, 'fit' shows it whole. The canvas is as large as its box. */
function createPictures(invoke) {
  const kept = new Map(), waiting = [], jobs = new WeakMap(); let running = 0;
  async function make(path, width) {
    const bytes = await invoke('content_picture', { path });
    return createImageBitmap(new Blob([bytes]), { resizeWidth: width, resizeQuality: 'medium' });
  }
  function picture(path, width) {
    const k = `${width}|${path}`, had = kept.get(k);
    if (had) { kept.delete(k); kept.set(k, had); return had; }
    const p = new Promise((ok, no) => { waiting.push({ go: () => make(path, width).then(ok, no) }); });
    kept.set(k, p); p.then((pic) => { p.bytes = pic.width * pic.height * 4; trim(); }, () => kept.delete(k));
    pump();
    return p;
  }
  // the longest unused go first, until what is left fits; the newest always stays
  function trim() { let sum = 0; const all = [...kept].reverse(); all.forEach(([k, p], i) => { sum += p.bytes || 0; if (i && sum > KEEP_BYTES) kept.delete(k); }); }
  // the newest asked for first: it is what is looked at now
  function pump() { while (running < AT_ONCE && waiting.length) { running++; const w = waiting.pop(); w.go().finally(() => { running--; pump(); }); } }
  async function paint(c) {
    const job = jobs.get(c), box = c.getBoundingClientRect(), dpr = window.devicePixelRatio || 1, w = Math.round(box.width * dpr), hh = Math.round(box.height * dpr);
    if (!job || !w || !hh) return;
    let pic; try { pic = await picture(job.path, Math.max(64, Math.ceil(w / 64) * 64)); } catch (e) { if (jobs.get(c) === job) { c.dataset.state = 'none'; c.title = job.title ? `${job.title} (its picture could not be shown)` : 'its picture could not be shown'; console.warn(`a picture was not shown: ${wordsOf(e)}`); } return; }
    if (jobs.get(c) !== job || !job.near) return;
    c.width = w; c.height = hh;
    const k = (job.how === 'fit' ? Math.min : Math.max)(w / pic.width, hh / pic.height), pw = pic.width * k, ph = pic.height * k;
    c.getContext('2d').drawImage(pic, (w - pw) / 2, (hh - ph) / 2, pw, ph);
    c.dataset.state = 'shown';
  }
  const near = new IntersectionObserver((all) => { for (const e of all) { const job = jobs.get(e.target); if (!job) continue; job.near = e.isIntersecting; if (job.near) paint(e.target); else if (e.target.dataset.state === 'shown') { e.target.width = e.target.height = 0; e.target.dataset.state = ''; } } }, { rootMargin: '200px' });
  return {
    draw(c, path, how = 'cover', title = '') { const was = jobs.get(c); jobs.set(c, { path, how, title, near: !!(was && was.near) }); c.dataset.state = c.dataset.state || ''; if (was) paint(c); else near.observe(c); },
    drop(c) { near.unobserve(c); jobs.delete(c); },
  };
}

function mount(el, { invoke, home, store = null, drive, paint, build } = {}) {
  const c = window.T180HubContentState.createContentController({ invoke, home });
  const pics = createPictures(invoke), CARD = window.T180HubCard, cards = CARD.createCards();
  const picture = (path, cls, how, title) => { const k = h('canvas', { class: cls }); if (path) pics.draw(k, path, how, title); else k.dataset.state = 'none'; return k; };

  // ---- the head: the three parts and the search ----
  const parts = [['cars', 'Cars'], ['tracks', 'Tracks'], ['shots', 'Screenshots']].map(([id, words]) => h('button', { class: 'mode', type: 'button', 'data-part': id, onclick: () => c.setPart(id) }, words));
  const find = h('input', { type: 'text', class: 'ct-find', oninput: () => { c.setFind(find.value); box.scrollTop = 0; } });
  // ---- the list, its divider and the page of the chosen one ----
  const inner = h('div', { class: 'ct-rows' }), box = h('div', { class: 'ct-list', role: 'listbox', tabindex: 0 }, inner);
  const foot = h('span', { class: 'dim' }), all = h('button', { type: 'button', onclick: () => { c.setAll(!c.state.all); if (!c.state.all) box.scrollTop = 0; } });
  const bar = h('div', { class: 'ct-bar', role: 'separator', 'aria-orientation': 'vertical', tabindex: 0, title: 'drag to make the list wider or narrower' });
  const item = h('div', { class: 'ct-item' }), tiles = h('div', { class: 'ct-shots' });
  const side = h('div', { class: 'ct-side' }, box, h('div', { class: 'ct-foot' }, foot, all));
  const split = h('div', { class: 'ct-split' }, side, bar, item);
  el.replaceChildren(h('div', { class: 'ct' }, h('div', { class: 'ct-head' }, h('div', { class: 'ct-parts' }, parts), find), split, tiles));

  const clampW = (w) => Math.round(Math.min(WIDTH.max, Math.max(WIDTH.min, w)));
  let width = WIDTH.def; try { const w = Number(store && store.getItem(WIDTH.key)); if (w) width = clampW(w); } catch (e) { /* a store that cannot be read: the plain width */ }
  const setWidth = (w, keep) => { width = clampW(w); side.style.width = `${width}px`; if (keep) try { if (store) store.setItem(WIDTH.key, String(width)); } catch (e) { /* it lasts this session */ } };
  setWidth(width);
  bar.onpointerdown = (e) => { bar.setPointerCapture(e.pointerId); const from = e.clientX - width; bar.onpointermove = (m) => setWidth(m.clientX - from); bar.onpointerup = bar.onpointercancel = () => { bar.onpointermove = null; setWidth(width, true); }; };
  bar.onkeydown = (e) => { const d = { ArrowLeft: -20, ArrowRight: 20 }[e.key]; if (d) { e.preventDefault(); setWidth(width + d, true); } };

  // only the rows in view are on the page, however many there are
  let rows = [];
  function drawRows() {
    const from = Math.max(0, Math.floor(box.scrollTop / ROW) - 6), to = Math.min(rows.length, Math.ceil((box.scrollTop + (box.clientHeight || 900)) / ROW) + 6), on = c.at(), kids = [];
    for (let i = from; i < to; i++) {
      const r = rows[i]; let e;
      if (r.head) e = h('div', { class: 'ct-row ct-group lab' }, `${r.head} · ${r.count}`);
      else {
        const x = r.item;
        e = h('div', { class: 'ct-row', role: 'option', id: `ct-${i}`, 'data-id': x.id, 'aria-selected': String(x.id === on), title: x.trouble ? `${x.name || x.id}: ${x.trouble}` : `${x.name || x.id} (${x.id})` },
          h('span', { class: 'ct-name' }, x.name || x.id), x.trouble ? h('span', { class: 'ct-bad' }, 'fault') : x.layouts > 1 ? h('span', { class: 'dim' }, `${x.layouts} layouts`) : null);
      }
      e.style.top = `${i * ROW}px`; kids.push(e);
    }
    inner.style.height = `${rows.length * ROW}px`;
    inner.replaceChildren(...kids);
    const i = rows.findIndex((r) => r.item && r.item.id === on); if (i >= from && i < to) box.setAttribute('aria-activedescendant', `ct-${i}`); else box.removeAttribute('aria-activedescendant');
  }
  const toChosen = () => { const i = rows.findIndex((r) => r.item && r.item.id === c.at()); if (i < 0) return; const y = i * ROW; if (y < box.scrollTop + ROW) box.scrollTop = Math.max(0, y - ROW); else if (y + ROW > box.scrollTop + box.clientHeight) box.scrollTop = y + ROW - box.clientHeight; };
  box.addEventListener('scroll', drawRows, { passive: true });
  new ResizeObserver(drawRows).observe(box);
  inner.onclick = (e) => { const r = e.target.closest('[data-id]'); if (r) c.pick(r.dataset.id); };
  inner.ondblclick = (e) => { const r = e.target.closest('[data-id]'); if (r && r.dataset.id === c.at() && c.hub(r.dataset.id)) go(); };
  box.onkeydown = (e) => {
    const n = { ArrowDown: 1, ArrowUp: -1, PageDown: 12, PageUp: -12, Home: -1e9, End: 1e9 }[e.key];
    if (n) { e.preventDefault(); c.step(n); toChosen(); } else if (e.key === 'Enter' && c.at() && c.hub(c.at())) { e.preventDefault(); go(); }
  };
  find.onkeydown = (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); box.focus(); c.step(0); toChosen(); } else if (e.key === 'Escape' && find.value) { e.preventDefault(); find.value = ''; c.setFind(''); } };

  // ---- the page of the chosen one ----
  let drawn = null, drawnHub = false, onSkin = null, onLayout = null, note = null, busy = false;
  const chosenSkin = (d) => d.skins.find((k) => k.id === c.state.skin) || d.skins.find((k) => k.id === (home.driven().car === d.id ? home.driven().skin : null)) || d.skins[0] || null;
  const chosenLayout = (d) => d.layouts.find((l) => l.id === c.state.layout) || (home.state.choice.track === d.id && d.layouts.find((l) => l.id === (home.state.choice.layout || ''))) || d.layouts[0] || null;
  const say = (text) => { if (note) { note.textContent = text || ''; note.hidden = !text; } };
  async function go() {
    const p = c.page(), d = p && p.data; if (!d || busy) return;
    const car = c.state.part === 'cars', k = car ? chosenSkin(d) : chosenLayout(d);
    busy = true; say('');
    try { say(await drive(car ? { car: d.id, skin: k ? k.id : null } : { track: d.id, layout: k ? k.id : '' })); } catch (e) { say(`It did not start: ${wordsOf(e)}`); } finally { busy = false; }
  }
  const facts = (list) => (list.length ? h('dl', { class: 'ct-facts' }, list.flatMap(([what, v]) => [h('dt', { class: 'dim' }, what), h('dd', {}, v)])) : null);
  const fault = (t) => (t ? h('p', { class: 'message ct-fault' }, t) : null);
  const words = (t) => (t ? h('p', { class: 'ct-words' }, plain(t)) : null);
  const kindLine = (list) => h('p', { class: 'dim ct-line' }, list.filter(Boolean).join(' · '));
  function driveButton(d, can) {
    const here = c.hub(d.id), car = c.state.part === 'cars', choice = home.state.choice, with_ = car ? home.trackLabel(choice.track) : (home.findCar(home.driven().car) || {}).name;
    return h('button', { type: 'button', class: 'ct-drive', disabled: !can, onclick: go, title: !can ? 'The game cannot start this one.' : here ? 'Opens Drive with it chosen.' : `Starts the game at once, ${car ? `on ${with_ || 'the track'}` : `in ${with_ || 'the car'}`} chosen in Drive, with Drive's session and weather.` }, here ? 'Drive' : 'Drive now');
  }

  // ---- a car's own card (carcard.js): whole at any size, and large over the page at a press. His best is the one on the track chosen in Drive ----
  /** The card as large as its box lets it be: `large` fills a box of its own; otherwise it is no larger than it is drawn, and ends where the page's view ends, as far as its words bear it. */
  function sized(box, face, large) {
    const look = new ResizeObserver(() => {
      if (!box.isConnected) { look.disconnect(); return; }
      const wide = box.clientWidth / CARD.WIDE; if (!wide) return;
      if (large) { const k = Math.min(2, wide, box.clientHeight / CARD.HIGH); face.style.transform = `translate(${(box.clientWidth - CARD.WIDE * k) / 2}px, ${(box.clientHeight - CARD.HIGH * k) / 2}px) scale(${k})`; return; }
      const above = box.getBoundingClientRect().top - item.getBoundingClientRect().top + item.scrollTop, k = Math.min(1, wide, Math.max(0.7, (item.clientHeight - above - 20) / CARD.HIGH));
      face.style.transform = `scale(${k})`; box.style.height = `${CARD.HIGH * k}px`;
    });
    look.observe(box); if (!large) look.observe(item);
  }
  function cardOn(d, card) {
    const { track, layout } = home.state.choice, where = track ? home.trackLabel(layout ? `${track}-${layout}` : track) : null, faces = [], name = d.name || card.name || d.id;
    let stats = null, why = null;
    const put = () => { const v = CARD.valuesOf({ stats, track: where, figures: d.figures, lapText: window.T180Home.lapText }); for (const f of faces) { CARD.show(f, card, v); f.title = why ? `Your best lap was not read: ${why}` : !where ? 'Show it large' : v.on ? `Your best lap on ${where}: ${v.best}` : `No lap of yours on ${where} yet`; } };
    const face = (attrs) => { const f = h('div', { class: 'ct-card', ...attrs }); faces.push(f); put(); return f; };
    const large = () => over(`the card of ${name}`, (box) => { const f = face({ role: 'img', 'aria-label': name }); box.append(f); sized(box, f, true); return () => { faces.splice(faces.indexOf(f), 1); }; });
    const small = face({ role: 'button', tabindex: 0, 'aria-label': `the card of ${name}, show it large`, onclick: large, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); large(); } } });
    const box = h('div', { class: 'ct-stage' }, small); sized(box, small, false);
    if (track) invoke('home_stats', { car: d.id, track, layout: layout || null }).then((r) => { stats = r; put(); }, (e) => { why = wordsOf(e); put(); });
    return box;
  }
  /** Something over the whole page, until it is pressed or Escape. fill(box) -> what is done when it closes. */
  function over(name, fill) {
    const back = document.activeElement, box = h('div', { class: 'ct-large' }); let done = null;
    const close = () => { if (!viewer) return; viewer.remove(); viewer = null; if (done) done(); if (back && back.isConnected) back.focus(); };
    viewer = h('div', { class: 'ct-viewer', role: 'dialog', 'aria-label': name, tabindex: -1, onclick: close, onkeydown: (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } } }, box, h('div', { class: 'ct-viewbar' }, h('button', { type: 'button' }, 'Close')));
    el.append(viewer); done = fill(box); viewer.focus();
  }

  function carPage(d, card = null) {
    const big = h('canvas', { class: 'ct-big' }), line = h('p', { class: 'ct-line' }), swatches = d.skins.map((k) => h('button', { type: 'button', class: 'ct-swatch', 'data-skin': k.id, title: k.name || k.id, 'aria-label': `skin ${k.name || k.id}`, onclick: () => c.pickSkin(k.id) }, picture(k.livery, '', 'cover', k.name || k.id)));
    onSkin = () => {
      const k = chosenSkin(d); for (const b of swatches) b.setAttribute('aria-pressed', String(!!k && b.dataset.skin === k.id));
      if (!k) { big.hidden = true; line.textContent = ''; return; }
      if (k.preview) pics.draw(big, k.preview, 'cover', k.name || k.id); else { pics.drop(big); big.width = big.height = 0; big.dataset.state = 'none'; }
      line.replaceChildren(h('span', {}, k.name || k.id), h('span', { class: 'dim' }, [/[\p{L}\d]/u.test(k.number || '') ? `number ${k.number}` : null, k.driver, k.team].filter(Boolean).map((x) => ` · ${x}`).join('')));
    };
    const runs = d.skins.length > 0 && !/3D model|driving data|folder/.test((d.trouble || '').replace(/by its folder's name/g, ''));
    const acts = h('div', { class: 'ct-acts' }, driveButton(d, runs),
      /* the pick is the hub's from here, so the skin that Paint saves is the one shown on coming back */ c.hub(d.id) ? h('button', { type: 'button', class: 'ct-paint', onclick: () => { const k = chosenSkin(d); paint({ car: d.id, skin: k ? k.id : null }); c.pickSkin(null); }, title: 'Opens Paint with this car and this skin.' }, 'Paint') : null);
    if (card) {
      note = h('p', { class: 'message', role: 'status', hidden: true });
      return [h('div', { class: 'ct-cased' }, h('div', { class: 'ct-case' }, cardOn(d, card), h('div', { class: 'ct-dress' }, acts, big, h('div', { class: 'ct-skins' }, line, d.skins.length ? h('div', { class: 'lab' }, `Skins · ${d.skins.length}`) : null, h('div', { class: 'ct-swatches' }, swatches)), note, fault(d.trouble))))];
    }
    return [h('div', { class: 'ct-title' }, h('span', { class: 'disp ct-h' }, d.name || d.id), acts),
    kindLine([d.brand, d.class, d.year, d.country, d.id]), note = h('p', { class: 'message', role: 'status', hidden: true }), fault(d.trouble),
    h('div', { class: 'ct-two' }, h('div', { class: 'ct-pics' }, big, line),
      h('div', { class: 'ct-text' }, d.skins.length ? h('div', { class: 'lab' }, `Skins · ${d.skins.length}`) : null, h('div', { class: 'ct-swatches' }, swatches), facts(d.figures), words(d.description), kindLine([d.author && `by ${d.author}`, d.version && `version ${d.version}`])))];
  }

  function trackPage(d) {
    const big = h('canvas', { class: 'ct-big' }), over = h('canvas', { class: 'ct-over' }), text = h('div', { class: 'ct-text' }), head = h('div', { class: 'ct-acts' }), name = h('p', { class: 'ct-line' });
    const several = d.layouts.length > 1, outlines = several ? d.layouts.map((l) => h('button', { type: 'button', class: 'ct-layout', 'data-layout': l.id, title: l.trouble ? `${l.name || l.id}: ${l.trouble}` : l.name || l.id, onclick: () => c.pickLayout(l.id) }, picture(l.outline || l.preview, '', l.outline ? 'fit' : 'cover', l.name || l.id), h('span', {}, l.name || l.id), l.trouble ? h('span', { class: 'ct-bad' }, 'fault') : null)) : [];
    onLayout = () => {
      const l = chosenLayout(d); for (const b of outlines) b.setAttribute('aria-pressed', String(!!l && b.dataset.layout === l.id));
      for (const [k, path, how] of [[big, l && l.preview, 'cover'], [over, l && l.outline, 'fit']]) { if (path) { k.hidden = false; pics.draw(k, path, how); } else { pics.drop(k); k.width = k.height = 0; k.dataset.state = 'none'; k.hidden = k === over; } }
      name.textContent = several && l ? l.name || l.id : '';
      const saved = c.builderNames();
      head.replaceChildren(driveButton(d, !!l && !/folder is missing/.test(l.trouble || '') && !/3D model|empty|opened/.test(d.trouble || '')),
        ...saved.map((n) => h('button', { type: 'button', class: 'ct-build', onclick: () => build(n), title: `Opens the saved track “${n}” in the Track Builder.` }, saved.length > 1 ? `Open ${n} in Track Builder` : 'Open in Track Builder')));
      text.replaceChildren(...[fault(l && l.trouble), facts(l ? l.figures : []), words(l && l.description), kindLine([d.author && `by ${d.author}`, d.version && `version ${d.version}`]),
        d.ours && !saved.length ? h('p', { class: 'dim ct-line' }, 'Made with the Track Builder. No track of this name is saved in it here, so it cannot be opened there.') : null].filter(Boolean));
    };
    return [h('div', { class: 'ct-title' }, h('span', { class: 'disp ct-h' }, d.name || d.id), head), kindLine([d.country, d.id]), note = h('p', { class: 'message', role: 'status', hidden: true }), fault(d.trouble),
      h('div', { class: 'ct-two' }, h('div', { class: 'ct-pics' }, h('div', { class: 'ct-stack' }, big, over), name, several ? h('div', { class: 'lab' }, `Layouts · ${d.layouts.length}`) : null, h('div', { class: 'ct-layouts' }, outlines)), text)];
  }

  function drawItem(st) {
    const p = c.page();
    const card = p && p.data && st.part === 'cars' ? cards.of(p.data.id, () => draw(c.state)) : null;
    if (card === undefined || (p && p.status === 'reading' && drawn)) return;   // the last one stays until the next is there: a few milliseconds
    const sig = p && p.data ? p.data : p ? p.error : c.at();
    const inHub = !!(p && p.data && c.hub(p.data.id));   // the hub's scan may end after the page is drawn, and its buttons hang on it
    if (sig !== drawn || inHub !== drawnHub) {
      drawn = sig; drawnHub = inHub; onSkin = onLayout = note = null; item.scrollTop = 0;
      item.replaceChildren(...(!p ? [h('p', { class: 'dim' }, st.list.status === 'reading' ? 'Reading…' : 'Nothing is chosen.')] : p.error ? [fault(`It could not be read: ${p.error}`)] : p.data ? (st.part === 'cars' ? carPage(p.data, card) : trackPage(p.data)).filter(Boolean) : [h('p', { class: 'dim' }, 'Reading…')]));
    }
    if (onSkin) onSkin(); if (onLayout) onLayout();
  }

  // ---- the screenshots ----
  let shotsDrawn = null;
  function drawShots(st) {
    const s = st.shots; if (shotsDrawn === s) return; shotsDrawn = s;
    if (!s.files.length) { tiles.replaceChildren(h('p', { class: 'dim' }, s.status === 'done' ? 'No screenshots in Documents\\Assetto Corsa\\screens.' : s.status === 'error' ? `The screenshots could not be read: ${s.error}` : 'Reading…')); return; }
    if (s.status !== 'done') return;
    tiles.replaceChildren(...s.files.map((f, i) => h('button', { type: 'button', class: 'ct-tile', title: `${f.name}\n${new Date(f.mtime).toLocaleString()}\n${(f.size / 1048576).toFixed(1)} MB`, onclick: () => look(i) }, picture(f.path, '', 'cover', f.name), h('span', {}, f.name))));
  }
  let viewer = null;
  function look(i) {
    const files = c.state.shots.files, back = document.activeElement; let at = i;
    const big = h('canvas', {}), name = h('span', {}), turn = (n) => { at = (at + n + files.length) % files.length; name.textContent = `${files[at].name} · ${at + 1} of ${files.length}`; pics.draw(big, files[at].path, 'fit', files[at].name); };
    const close = () => { if (!viewer) return; pics.drop(big); viewer.remove(); viewer = null; if (back && back.isConnected) back.focus(); };
    viewer = h('div', { class: 'ct-viewer', role: 'dialog', 'aria-label': 'a screenshot', tabindex: -1, onclick: (e) => { if (!e.target.closest('button')) close(); },
      onkeydown: (e) => { const n = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (n) { e.preventDefault(); turn(n); } else if (e.key === 'Escape') { e.preventDefault(); close(); } } },
    big, h('div', { class: 'ct-viewbar' }, h('button', { type: 'button', onclick: () => turn(-1), 'aria-label': 'the one before' }, '‹'), name, h('button', { type: 'button', onclick: () => turn(1), 'aria-label': 'the next one' }, '›'), h('button', { type: 'button', onclick: close }, 'Close')));
    el.append(viewer); viewer.focus(); turn(0);
  }

  const NAMES = { cars: 'cars', tracks: 'tracks' };
  function draw(st) {
    const shots = st.part === 'shots', what = NAMES[st.part];
    for (const b of parts) b.setAttribute('aria-pressed', String(b.dataset.part === st.part));
    split.hidden = shots; tiles.hidden = !shots; find.hidden = shots;
    if (shots) { drawShots(st); return; }
    if (find.value !== st.find) find.value = st.find;
    find.placeholder = `find in all ${what}`; find.setAttribute('aria-label', find.placeholder); box.setAttribute('aria-label', what);
    rows = c.rows(); const n = c.count();
    foot.textContent = st.list.status === 'error' ? `The whole list could not be read: ${st.list.error}` : !st.list[st.part] ? `Reading all ${what}…` : st.find ? `${n.shown} of ${n.total} ${what} found` : st.all || n.shown === n.total ? `${n.total} ${what}` : `${n.shown} of ${n.total} ${what}`;
    all.hidden = !!st.find || (!st.all && n.shown === n.total); all.textContent = st.all ? 'T-180s only' : 'Show all';
    drawRows(); drawItem(st);
  }
  c.subscribe(draw);
  // the hub's scan may end while the page is open: it is the list until the whole one is there, and it says what Drive and Paint can take
  let scan = home.state.scan;
  home.subscribe((st) => { if (st.scan !== scan) { scan = st.scan; if (c.state.list.status !== 'idle') draw(c.state); } });
  draw(c.state);
  return { controller: c, show() { c.open(); requestAnimationFrame(() => { drawRows(); toChosen(); }); } };
}

window.T180HubContent = { mount };
})();
