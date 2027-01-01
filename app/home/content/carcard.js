// app/home/content/carcard.js: a car's own card on the Content page: a composed sheet, 870 by 620, that looks the same whichever theme is on.
//   createCards({ read }) -> { of(id, then) }    the car's card, null where it has none, undefined while that is being read (then() is called when it is known)
//   show(host, card, values)                     the card in `host`, in a shadow root, so no rule of a page or a theme reaches it and none of its own gets out
//   valuesOf({ stats, track, figures })          what the hub fills in: { best, on, driven, figures }, each as it is read on the card
//
// THE CARDS ARE ONE FOLDER, content/cards: cards.json { <car folder>: <file> }, and for each card { name, css, html } with its pictures. Without that folder no car has a
// card and every car keeps the plain page. The lines of a card are broken beforehand and stored, so they end where they were set. "~/" in a card is its folder. What changes
// stands in slots, <span data-live>: best, on (the track of that best), driven, and Power, Torque, Weight and Top speed out of the car's own file.
// The cards' letters are content/fonts/fonts.css.
(function () {
'use strict';

const FOLDER = 'content/cards', WIDE = 870, HIGH = 620, NONE = '–';

/** One file of the folder. Not there is null: the app answers a missing file with its own page, a plain server with 404. */
async function fromFolder(file) {
  const r = await fetch(`${FOLDER}/${file}`); if (r.status === 404 || /text\/html/.test(r.headers.get('content-type') || '')) return null;
  if (!r.ok) throw new Error(`${file} could not be read (${r.status})`); return r.json();
}

function createCards({ read = fromFolder, warn = console.warn } = {}) {
  const kept = new Map(); let index = null;
  const asIndex = (x) => { if (x === null) return {}; if (typeof x !== 'object' || Array.isArray(x)) throw new Error('cards.json is not a list of cards'); return x; };
  async function load(id) {
    if (!index) index = read('cards.json').then(asIndex);
    const all = await index, file = Object.hasOwn(all, id) ? all[id] : null; if (!file) return null;
    const card = await read(file); if (!card || typeof card.html !== 'string' || typeof card.css !== 'string') throw new Error(`${file} is not a card`);
    return card;
  }
  return {
    of(id, then) {
      if (!kept.has(id)) { kept.set(id, undefined); load(id).catch((e) => { warn(`the card of ${id} is not shown: ${e && e.message ? e.message : e}`); return null; }).then((card) => { kept.set(id, card); then(); }); }
      return kept.get(id);
    },
  };
}

const km = (m) => `${(m / 1000).toLocaleString('en', { maximumFractionDigits: m < 100000 ? 1 : 0 })} km`;   // as Drive writes it
/** stats: home_stats's answer, or null where there is none. Nothing is made up: a lap or a distance that is not there is the dash, and then no track is named either. */
function valuesOf({ stats = null, track = null, figures = [], lapText }) {
  const ms = stats && stats.best ? stats.best.ms : null, m = stats ? stats.driven_car_m : null, lap = Number.isFinite(ms) && ms > 0 ? lapText(ms) : null;
  return { best: lap || NONE, on: lap && track ? track : '', driven: Number.isFinite(m) && m >= 0 ? km(m) : NONE, figures: Object.fromEntries(figures.filter(([, v]) => /^\S*\d\S*\s+\S/.test(v))) };
}

function fill(root, values) {
  for (const e of root.querySelectorAll('[data-live]')) {
    const what = e.dataset.live; if (what === 'best' || what === 'on' || what === 'driven') { e.textContent = values[what]; continue; }
    const v = values.figures[what]; if (v) e.textContent = /\s/.test(e.textContent) ? v : v.split(/\s+/)[0];   // a figure stands there with its unit, or alone
  }
}
function show(host, card, values) {
  const root = host.shadowRoot || host.attachShadow({ mode: 'open' }), here = (t) => t.replaceAll('~/', `${FOLDER}/`);
  if (root.card !== card) { root.innerHTML = `<style>:host { all: initial; visibility: inherit; pointer-events: inherit; display: block; width: ${WIDE}px; height: ${HIGH}px; } .k { isolation: isolate; margin: 0 !important; }\n${here(card.css)}</style>${here(card.html)}`; root.card = card; }   // the app's own file, never a car's
  fill(root, values);
}

const api = { createCards, show, valuesOf, WIDE, HIGH };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.T180HubCard = api;
})();
