// layers.js: the right-hand panel: the layers with the top one on top, how the chosen one is mixed in, its controls, and the history.
//
//   const panel = createLayersPanel(app)     panel.root   panel.draw()
//   app: { doc, ed(), state, say(text), pick(id, on), edit(key, fn, name), end(), redraw(), acts }      acts: the page's named actions (index.js), so a button and a key do the same
'use strict';

const L = require('../../src/layers/index.js');
const TM = require('../../src/texmaker/index.js');
const { single, NAMES } = require('../../src/texmaker/split.js');
const { el, sign, thumbOf, maskThumb, smallCanvas } = require('./look.js');
const { createProps } = require('./props.js');

const BLEND_SAYS = { through: 'through', normal: 'normal', color: 'colour', 'color-dodge': 'colour dodge', 'color-burn': 'colour burn', 'hard-light': 'hard light', 'soft-light': 'soft light' };
const ADJUST_SAYS = { levels: 'Levels', hue: 'Hue', blur: 'Blur' };

function createLayersPanel(app) {
  const d = app.doc, h = (tag, a, k) => el(d, tag, a, k), st = app.state, props = createProps(app), folded = new Set();
  const list = h('ol', { class: 'lys', role: 'listbox', 'aria-label': 'layers, the top one is on top' }), mix = h('div', { class: 'mix' }), own = h('div', { class: 'own' }), steps = h('ol', { class: 'steps', 'aria-label': 'history' });
  const tabs = [['layers', 'Layers'], ['history', 'History']].map(([id, text]) => h('button', { type: 'button', role: 'tab', class: 'ptab', 'data-id': id, text, onclick: () => { st.tab = id; draw(); } }));
  const icon = (name, title, fn) => h('button', { type: 'button', class: 'ic', title, 'aria-label': title, onclick: fn }, [sign(d, name, 18)]);
  /** A button that opens a short list; choosing closes it. */
  function menu(name, title, rows) {
    const box = h('details', { class: 'up' }, [h('summary', { title, 'aria-label': title }, [sign(d, name, 18)]), h('div', { class: 'up-list' }, rows.map(([text, fn]) => h('button', { type: 'button', text, onclick: () => { box.open = false; fn(); } })))]);
    box.addEventListener('toggle', () => { if (box.open) for (const o of root.querySelectorAll('details.up')) if (o !== box) o.open = false; }); return box;
  }
  const above = () => (st.layer ? { above: st.layer } : {}), put = (spec) => { const id = `L${app.ed().doc.next}`; app.ed().add(spec, above()); app.pick(id); };
  const foot = h('div', { class: 'foot' }, [
    icon('plus', 'New layer to paint on (Ctrl+Shift+N)', () => app.acts.newLayer()),
    menu('made', 'New made layer: grain, stripes, lines…', Object.keys(TM.LAYERS).map((k) => [NAMES[k], () => put(single(k))]).concat([['One colour', () => put({ type: 'fill', colour: `${st.fg}ff` })]])),
    menu('adjust', 'New adjustment of what lies under it', L.ADJUST.map((k) => [ADJUST_SAYS[k], () => put({ type: 'adjust', adjust: k, name: ADJUST_SAYS[k] })])),
    icon('mask', 'Give the layer a mask, from the selection if there is one', () => app.acts.mask()), icon('folder', 'Put the layer in a group (Ctrl+G)', () => app.acts.group()), icon('bin', 'Delete the layer (Delete)', () => app.acts.remove())]);
  const root = h('aside', { class: 'tx-panel', 'aria-label': 'layers and history' }, [h('div', { class: 'ptabs', role: 'tablist' }, tabs), list, steps, mix, foot, own]);

  let drag = null;   // { id } while a row is carried
  function rowOf(l, deep) {
    const doc = app.ed().doc, on = l.id === st.layer, t = thumbOf(l, doc), group = l.type === 'group';
    const eye = h('button', { type: 'button', class: `eye${l.visible ? '' : ' off'}`, 'aria-label': `${l.visible ? 'hide' : 'show'} ${l.name}`, 'aria-pressed': String(l.visible), onclick: (e) => { e.stopPropagation(); app.ed().change(l.id, { visible: !l.visible }); } }, [sign(d, 'eye', 16)]);
    const pic = t ? smallCanvas(d, t) : h('span', { class: 'th' }, [sign(d, group ? 'folder' : 'adjust', 20)]);
    if (t) pic.addEventListener('click', () => app.pick(l.id, 'pixels')); if (on && st.on !== 'mask') pic.classList.add('sel');
    if (group) pic.addEventListener('click', (e) => { e.stopPropagation(); if (folded.has(l.id)) folded.delete(l.id); else folded.add(l.id); draw(); });
    const m = l.mask ? smallCanvas(d, maskThumb(l, doc), 40, `th mk${l.mask.on ? '' : ' off'}${on && st.on === 'mask' ? ' sel' : ''}`) : null; if (m) { m.setAttribute('title', 'the mask: black hides, white shows'); m.addEventListener('click', (e) => { e.stopPropagation(); app.pick(l.id, 'mask'); }); }
    const name = h('span', { class: 'nm', text: group ? `${folded.has(l.id) ? '▸' : '▾'} ${l.name}` : l.name, title: l.name });
    const li = h('li', { class: `ly${on ? ' on' : ''}${l.visible ? '' : ' hid'}`, role: 'option', 'aria-selected': String(on), tabindex: '0', draggable: 'true', style: `padding-left:${4 + deep * 14}px`, 'data-id': l.id, onclick: () => app.pick(l.id), onkeydown: (e) => { if (e.key === 'Enter' && e.target === li) app.pick(l.id); } }, [eye, pic, m, name]);
    li.addEventListener('dblclick', (e) => {
      if (e.target !== name) return; const i = h('input', { type: 'text', class: 'nm', value: l.name, 'aria-label': 'the layer\'s name' }); let done = false;
      const end = (keep) => { if (done) return; done = true; if (keep && i.value.trim() && i.value !== l.name) app.ed().change(l.id, { name: i.value.trim().slice(0, 200) }); else draw(); };
      i.addEventListener('keydown', (k) => { k.stopPropagation(); if (k.key === 'Enter') end(true); if (k.key === 'Escape') end(false); }); i.addEventListener('blur', () => end(true)); name.replaceWith(i); i.focus(); i.select();
    });
    li.addEventListener('dragstart', (e) => { drag = { id: l.id }; e.dataTransfer.setData('text/plain', l.name); e.dataTransfer.effectAllowed = 'move'; }); li.addEventListener('dragend', () => { drag = null; clear(); });
    const where = (e) => { const r = li.getBoundingClientRect(), f = (e.clientY - r.top) / r.height; return group && f > 0.3 && f < 0.7 ? 'in' : f < 0.5 ? 'over' : 'under'; };
    li.addEventListener('dragover', (e) => { if (!drag) return; e.preventDefault(); clear(); li.classList.add(`d-${where(e)}`); });
    li.addEventListener('drop', (e) => { if (!drag) return; e.preventDefault(); const id = drag.id, w = where(e); drag = null; clear(); if (id === l.id) return; try { app.ed().edit('Move layer', (dc) => { if (w === 'in') return L.moveTo(dc, id, { into: l.id }); if (w === 'over') return L.moveTo(dc, id, { above: l.id }); const f = L.find(L.remove(dc, id), l.id); return L.moveTo(dc, id, { ...(f.group ? { into: f.group.id } : {}), index: f.index }); }); } catch (x) { if (x.name !== 'LayerError') throw x; app.say(x.message); } });
    return li;
  }
  const clear = () => { for (const c of list.children) c.classList.remove('d-in', 'd-over', 'd-under'); };
  function rows(layers, deep, out) { for (let i = layers.length - 1; i >= 0; i--) { out.push(rowOf(layers[i], deep)); if (layers[i].layers && !folded.has(layers[i].id)) rows(layers[i].layers, deep + 1, out); } return out; }

  function draw() {
    const ed = app.ed(); if (!ed) return; const doc = ed.doc, hist = st.tab === 'history'; let l = null; try { l = st.layer ? L.layerOf(doc, st.layer) : null; } catch (e) { if (e.code !== 'NO_LAYER') throw e; }
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t.getAttribute('data-id') === st.tab))); list.hidden = hist; steps.hidden = !hist; mix.hidden = own.hidden = foot.hidden = hist;
    if (hist) { steps.replaceChildren(...ed.steps.map((s, i) => h('li', {}, [h('button', { type: 'button', text: s.name, class: i > ed.at ? 'undone' : '', 'aria-current': i === ed.at ? 'step' : null, onclick: () => ed.goTo(i) })])).reverse()); return; }
    const top = list.scrollTop; list.replaceChildren(...rows(doc.layers, 0, [])); list.scrollTop = top;
    if (!doc.layers.length) list.replaceChildren(h('li', { class: 'dim none', text: 'No layers. The + below makes one.' }));
    if (!l) { mix.replaceChildren(); own.replaceChildren(); return; }
    const blends = l.type === 'group' ? ['through', ...L.BLENDS] : l.type === 'adjust' ? ['normal'] : L.BLENDS, pick = h('select', { 'aria-label': 'how it mixes with what is under it', disabled: blends.length < 2 }, blends.map((b) => h('option', { value: b, text: BLEND_SAYS[b] || b, selected: b === l.blend })));
    pick.addEventListener('change', () => app.ed().change(l.id, { blend: pick.value }));
    mix.replaceChildren(pick, props.slide('Opacity', Math.round(l.opacity * 100), { min: 0, max: 100, step: 1, unit: 'per cent' }, (v) => app.edit(`${l.id} opacity`, (dc) => L.change(dc, l.id, { opacity: v / 100 }))));
    props.draw(own, l);
  }
  return { root, draw };
}

module.exports = { createLayersPanel };
