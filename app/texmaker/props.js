// props.js: the controls of the chosen layer, each worked by hand while the picture follows; one pull of a slider is one step back.
//
//   const P = createProps(app)    P.draw(host, layer)     app: { doc, ed(), edit(key, fn, name), end(), say(text), pick(id) }
//
// A made layer's controls come from the maker's own list of what it takes (src/texmaker/schema.js), so a kind added there has its controls here.
'use strict';

const L = require('../../src/layers/index.js');
const TM = require('../../src/texmaker/index.js');
const { split, NAMES } = require('../../src/texmaker/split.js');
const { el } = require('./look.js');

const WORDS = { amount: 'Strength', cells: 'Fineness', octaves: 'Detail', persistence: 'Roughness', repeat: 'Repeats', count: 'How many', width: 'Width', offset: 'Shift', at: 'Place', dashes: 'Dashes', duty: 'Dash length', cols: 'Across', rows: 'Along', seam: 'Seam', tone: 'Uneven', falloff: 'Softness', intensity: 'Brightness', turn: 'Quarter turns', colour: 'Colour', dir: 'Runs', mode: 'Steps', shape: 'Shape', place: 'Set', size: 'Size', stops: 'Colours', seed: 'Pattern', blend: 'Mix' };
const SAYS = { along: 'along the road', across: 'across the road', bands: 'hard', smooth: 'soft', once: 'once', over: 'normal', multiply: 'multiply', add: 'add', rect: 'rectangle', circle: 'circle', diamond: 'diamond', chevron: 'arrow' };

function createProps(app) {
  const d = app.doc, h = (tag, a, k) => el(d, tag, a, k);
  const row = (name, ...kids) => h('label', { class: 'pr' }, [h('span', { text: name }), ...kids]);
  /** A slider with its number. `log`: small numbers get as much room as large ones. */
  function slide(name, v, { min, max, step = 0.01, log = false, unit = '' }, set) {
    const to = (x) => (log ? Math.log(x / min) / Math.log(max / min) : x), back = (x) => { const r = log ? min * Math.pow(max / min, x) : x; return Math.min(max, Math.max(min, Number((Math.round(r / step) * step).toFixed(6)))); };
    const s = h('input', { type: 'range', min: log ? 0 : min, max: log ? 1 : max, step: log ? 0.001 : step, value: String(to(v)), 'aria-label': name }), n = h('input', { type: 'number', min, max, step, value: String(v), 'aria-label': `${name}, as a number`, title: unit });
    s.addEventListener('input', () => { const x = back(Number(s.value)); n.value = String(x); set(x); }); s.addEventListener('change', () => app.end());
    n.addEventListener('change', () => { const x = Number(n.value); if (n.value === '' || !Number.isFinite(x)) { n.value = String(v); return; } const y = Math.min(max, Math.max(min, step >= 1 ? Math.round(x) : x)); n.value = String(y); s.value = String(to(y)); set(y); app.end(); });
    return row(name, s, n);
  }
  function hue(name, v, set) {   // the page's colour field has no alpha; what there is stays
    const c = h('input', { type: 'color', value: v.slice(0, 7), 'aria-label': name }); c.addEventListener('input', () => set(c.value + (v.slice(7) || 'ff'))); c.addEventListener('change', () => app.end()); return row(name, c);
  }
  const choose = (name, v, values, set, says = {}) => { const s = h('select', { 'aria-label': name }, values.map((x) => h('option', { value: x, text: says[x] || x, selected: x === v }))); s.addEventListener('change', () => { set(s.value); app.end(); }); return row(name, s); };
  const tick = (name, v, set) => { const c = h('input', { type: 'checkbox', checked: v, 'aria-label': name }); c.addEventListener('change', () => { set(c.checked); app.end(); }); return row(name, c); };

  /** One control of the maker: its key, what it may be, what it is, and what to do with another. */
  function made(key, spec, v, set) {
    const name = WORDS[key] || key;
    if (key === 'seed') return row(name, h('button', { type: 'button', text: 'Another', title: 'the same kind of pattern, laid differently', onclick: () => { set((v * 48271 + 11) % 2147483647); app.end(); } }));
    if (key === 'turn') return slide(name, v, { min: 0, max: 3, step: 1 }, set);
    switch (spec.kind) {
      case 'frac': return slide(name, v, { min: 0, max: 1, step: 0.001 }, set);
      case 'num': return slide(name, v, { min: spec.min, max: spec.max, step: 0.01 }, set);
      case 'int': return slide(name, v, { min: spec.min, max: spec.max, step: 1, log: spec.min > 0 && spec.max > 100 }, set);
      case 'colour': return hue(name, v, set);
      case 'enum': return choose(name, v, spec.values, set, SAYS);
      case 'bool': return null;   // whether a glow is also written as light of its own: no slot of a track takes that yet
      case 'point': case 'size2': { const pair = v.slice(), put = (i) => (x) => { pair[i] = x; set(pair.slice()); }, least = spec.kind === 'size2' ? 0.001 : 0; return h('div', {}, [slide(spec.kind === 'size2' ? 'Width' : 'Across', v[0], { min: least, max: 1, step: 0.001 }, put(0)), slide(spec.kind === 'size2' ? 'Length' : 'Along', v[1], { min: least, max: 1, step: 0.001 }, put(1))]); }
      case 'stops': {
        const list = v.map((s) => ({ ...s })), put = () => set(list.slice().sort((a, b) => a.at - b.at));
        return h('div', { class: 'stops' }, [...list.map((s, i) => h('div', { class: 'pr' }, [
          (() => { const c = h('input', { type: 'color', value: s.colour.slice(0, 7), 'aria-label': `colour ${i + 1}` }); c.addEventListener('input', () => { s.colour = c.value + (s.colour.slice(7) || 'ff'); put(); }); c.addEventListener('change', () => app.end()); return c; })(),
          (() => { const lo = i ? list[i - 1].at + 0.001 : 0, hi = i === list.length - 1 ? 1 : list[i + 1].at - 0.001, r = h('input', { type: 'range', min: 0, max: 1, step: 0.001, value: String(s.at), disabled: i === 0, 'aria-label': `where colour ${i + 1} begins` }); r.addEventListener('input', () => { s.at = Math.min(hi, Math.max(lo, Number(r.value))); r.value = String(s.at); put(); }); r.addEventListener('change', () => { app.end(); }); return r; })(),
          list.length > 2 && i ? h('button', { type: 'button', text: '×', 'aria-label': `take out colour ${i + 1}`, onclick: () => { list.splice(i, 1); put(); app.end(); } }) : null])),
        list.length < 16 ? h('button', { type: 'button', text: 'Add a colour', onclick: () => { const a = list[list.length - 1]; list.push({ at: Math.round((a.at + 1) * 500) / 1000, colour: a.colour }); if (list[list.length - 1].at > a.at) { put(); app.end(); } } }) : null]);
      }
      default: throw new Error(`no control for ${spec.kind}`);
    }
  }

  let inner = 0, innerOf = null;   // which layer of a whole text is shown
  function draw(host, l) {
    const id = l.id, set = (key) => (v) => app.edit(`${id} ${key}`, (doc) => L.change(doc, id, { [key]: v })), kids = [];
    if (l.type === 'made') {
      const t = TM.parse(l.texture), i = l.cut ? 0 : innerOf === id ? Math.min(inner, t.layers.length - 1) : 0, one = t.layers[i];
      const write = (key, v) => app.edit(`${id} ${i} ${key}`, (doc) => { const now = TM.parse(L.layerOf(doc, id).texture); return L.change(doc, id, { texture: TM.serialize({ ...now, layers: now.layers.map((x, k) => (k === i ? { ...x, [key]: v } : x)) }) }); });
      if (!l.cut) {
        kids.push(h('p', { class: 'dim', text: `One texture of ${t.layers.length} layers, kept whole.` }), h('button', { type: 'button', text: 'Take it apart into layers', title: 'each becomes a layer here; it looks the same to within 2 of 255', onclick: () => { const g = `L${app.ed().doc.next}`; app.ed().edit('Take apart', (doc) => split(doc, id)); app.pick(g); } }));
        kids.push(hue('Ground', t.base, (v) => app.edit(`${id} base`, (doc) => L.change(doc, id, { texture: TM.serialize({ ...TM.parse(L.layerOf(doc, id).texture), base: v }) }))));
        if (t.layers.length > 1) kids.push(choose('Its layer', String(i), t.layers.map((x, k) => String(k)), (v) => { inner = Number(v); innerOf = id; app.redraw(); }, Object.fromEntries(t.layers.map((x, k) => [String(k), `${k + 1}. ${NAMES[x.type]}`]))));
      }
      if (one) for (const [key, spec] of TM.LAYERS[one.type]) { if (l.cut && (key === 'blend' || (key === 'tone' && one.type === 'panels'))) continue; const c = made(key, spec, one[key], (v) => write(key, v)); if (c) kids.push(c); }
    } else if (l.type === 'fill') kids.push(hue('Colour', l.colour, set('colour')));
    else if (l.type === 'shape') {
      kids.push(hue('Colour', l.colour || '#ffffffff', set('colour')), tick('Outline', !!l.stroke, (on) => { app.edit(`${id} stroke`, (doc) => L.change(doc, id, { stroke: on ? { colour: '#000000ff', width: Math.max(2, Math.round(Math.min(l.w, l.h) / 20)) } : null })); app.redraw(); }));
      if (l.stroke) kids.push(hue('Outline colour', l.stroke.colour, (c) => app.edit(`${id} sc`, (doc) => L.change(doc, id, { stroke: { colour: c } }))), slide('Outline width', l.stroke.width, { min: 1, max: 200, step: 1, log: true, unit: 'pixels' }, (w) => app.edit(`${id} sw`, (doc) => L.change(doc, id, { stroke: { width: w } }))));
      if (l.shape === 'rect') kids.push(slide('Round corners', Math.round(l.radius), { min: 0, max: Math.max(1, Math.round(Math.min(l.w, l.h) / 2)), step: 1 }, set('radius')));
      if (l.shape === 'polygon' || l.shape === 'star') kids.push(slide('Points', l.sides, { min: 3, max: 24, step: 1 }, set('sides'))); if (l.shape === 'star') kids.push(slide('Inner size', l.inner, { min: 0.05, max: 1, step: 0.01 }, set('inner')));
    } else if (l.type === 'adjust') {
      if (l.adjust === 'levels') kids.push(slide('Black', l.black, { min: 0, max: 255, step: 1 }, set('black')), slide('Middle', l.gamma, { min: 0.1, max: 10, step: 0.01, log: true }, set('gamma')), slide('White', l.white, { min: 0, max: 255, step: 1 }, set('white')), slide('Darkest', l.outBlack, { min: 0, max: 255, step: 1 }, set('outBlack')), slide('Lightest', l.outWhite, { min: 0, max: 255, step: 1 }, set('outWhite')));
      if (l.adjust === 'hue') kids.push(slide('Hue', l.hue, { min: -180, max: 180, step: 1, unit: 'degrees' }, set('hue')), slide('Saturation', l.saturation, { min: -100, max: 100, step: 1 }, set('saturation')), slide('Lightness', l.lightness, { min: -100, max: 100, step: 1 }, set('lightness')));
      if (l.adjust === 'blur') kids.push(slide('Blur', l.size, { min: 0, max: 100, step: 1, unit: 'pixels' }, set('size')));
      kids.push(h('p', { class: 'dim', text: 'It changes what lies under it.' }));
    }
    if (l.place) kids.push(slide('Turn', Math.round((((l.place.angle % 360) + 540) % 360) - 180), { min: -180, max: 180, step: 1, unit: 'degrees' }, (a) => app.edit(`${id} turn`, (doc) => L.change(doc, id, { place: { angle: a } }))));
    if (l.mask) kids.push(h('div', { class: 'pr' }, [h('span', { text: 'Mask' }), h('button', { type: 'button', text: l.mask.on ? 'Turn off' : 'Turn on', onclick: () => app.ed().setMask(id, !l.mask.on) }), h('button', { type: 'button', text: 'Delete', onclick: () => app.ed().dropMask(id) })]));
    host.replaceChildren(...kids);
  }
  return { draw, slide, hue };
}

module.exports = { createProps, WORDS, SAYS };
