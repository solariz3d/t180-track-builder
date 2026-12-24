// app/home/world/sound/recipe.js: reads out of a car's own sound bank HOW its samples are played (which sound together at which revs, how loud, pitched from
// where), and sorts them into the parts the hub's engine needs. For engine.js and tools/hub-sound-banks.cjs. No DOM and no dependency.
//
//   recipeOf(arrayBuffer [, names]) -> { events: { <name>: { layers: [Layer], empty } }, notes: [string] }
//     names   THE BANK HOLDS NO NAMES FOR ITS EVENTS, only ids; they stand in the text file the game keeps beside it ("{id} event:/..." lines). Give that
//             text and events are called by its short names; without it an event is called '{id}'. partsOf needs no names
//   Layer     { sample, over, from, to, gainDb, curves: [{ over, points: [[x, factor]] }], root, loop }      from and to: the box on `over` outside which it is
//             silent. Played at gainDb and every curve multiplied, held at its ends; over 'time' everything is in seconds from the event's start
//             and four more, for what those cannot say:
//             semitones   a fixed shift of pitch, on top of root (0 for most)
//             pitch       [{ over, points: [[x, semitones]] }]  a shift that moves
//             bus         [{ over, points: [[x, factor]] }]  gain of the group it feeds, shared with that group's other layers; multiply it in as well
//             pick        null, or [{ sample, weight }] where the bank plays ONE of several (a backfire). Then `sample` is null
//   partsOf(bank, recipe) -> { engine: <event name> | null, starter: [index], idle: [Layer], revs: [Layer], off: [index], why: [string], overrun: [Layer] }
//     off       the sound of the engine being switched off. overrun: those of revs that are louder with the foot off the throttle than with it down
//     starter, off   told by the samples' NAMES alone; `why` says what plays them. In the banks read so far it is never the engine's event
//     why       how each was told, and what is a guess
//   levelAt(layer, at) -> its factor at { rpms, throttle, ... } (a parameter not given is left out of the sum; outside the box 0)
//
// The numbers below are where each field stands in a bank of format 0x50, worked out from the files themselves. What bites:
//   root is the bank's own number, NOT the one in the sample's name; a second number in a box is a LENGTH, not an end; a curve over time counts
//   milliseconds as whole numbers and one over a parameter is a float; a curve is dB on a group and a plain factor on a sample.
import { checkWhole, findSamples } from './bank.js';

const LOOP = 0xffffffff, NOBODY = '00000000-0000-0000-0000-000000000000', KNOWN = 80;
const factor = (db) => (db <= -80 ? 0 : 10 ** (db / 20));   // the bank's own bottom is -80, and means silence
// a dB curve as plain factors: cut into steps of 2 dB, so that a straight line between two points is never 0.1 dB out
function fromDb(pts) {
  const out = [];
  pts.forEach(([x, db], i) => {
    if (i) { const [x0, d0] = pts[i - 1], n = x > x0 ? Math.ceil(Math.abs(db - d0) / 2) : 1; for (let k = 1; k < n; k++) out.push([x0 + (x - x0) * k / n, factor(d0 + (db - d0) * k / n)]); }
    out.push([x, factor(db)]);
  });
  return out;
}
const along = (pts, x) => {
  if (!pts.length) return 1;
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, p] = pts[i - 1], [b, q] = pts[i]; return b === a ? q : p + (q - p) * (x - a) / (b - a); }
  return pts[pts.length - 1][1];
};
export function levelAt(layer, at) {
  if (at[layer.over] !== undefined && (at[layer.over] < layer.from || at[layer.over] > layer.to)) return 0;
  let g = 10 ** (layer.gainDb / 20);
  for (const c of [...layer.curves, ...(layer.bus || [])]) if (at[c.over] !== undefined) g *= along(c.points, at[c.over]);
  return g;
}

export function recipeOf(buf, names = '') {
  checkWhole(buf);
  const dv = new DataView(buf), u8 = new Uint8Array(buf), notes = [];
  const u16 = (o) => dv.getUint16(o, true), u32 = (o) => dv.getUint32(o, true), f32 = (o) => dv.getFloat32(o, true);
  const text = (o, n) => { let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(u8[o + i]); return s; };
  const hex = (o, n) => { let s = ''; for (let i = 0; i < n; i++) s += u8[o + i].toString(16).padStart(2, '0'); return s; };
  const id = (o) => [u32(o).toString(16).padStart(8, '0'), u16(o + 4).toString(16).padStart(4, '0'), u16(o + 6).toString(16).padStart(4, '0'), hex(o + 8, 2), hex(o + 10, 6)].join('-');
  if (text(0, 4) !== 'RIFF') throw new Error('not a bank with a recipe: it does not begin with RIFF');
  const last = findSamples(buf);   // the recipe stands before the samples: nothing is read past here

  const chunks = {}, waves = [], multis = [];
  (function walk(o, end) {
    while (o + 8 <= end && o < last) {
      const kind = text(o, 4), size = u32(o + 4), next = o + 8 + size;
      if (next > end + 8) throw new Error(`the recipe is broken at byte ${o}: a piece runs past the one it stands in`);
      if (kind === 'LIST') {
        const form = text(o + 8, 4);
        if (form === 'WAIT' || form === 'MUIT') { const g = {}; for (let q = o + 12; q + 8 <= next; q += 8 + u32(q + 4) + (u32(q + 4) & 1)) g[text(q, 4)] ??= { o: q + 8, size: u32(q + 4) }; (form === 'WAIT' ? waves : multis).push(g); }
        walk(o + 12, next);
      } else (chunks[kind] ??= []).push({ o: o + 8, size });
      o = next + (size & 1);
    }
  })(12, 8 + u32(4));
  const all = (kind) => chunks[kind] || [];
  const format = all('FMT ').length ? u32(all('FMT ')[0].o) : 0;
  if (format !== KNOWN) notes.push(`the bank is of format ${format}; this reading was proved on ${KNOWN} only`);

  // ---- what the pieces are called by: samples, parameters, curves, and who steers whom ----
  const sampleOf = new Map(all('WAV ').map((c) => [id(c.o), u16(c.o + 22)]));
  const params = new Map(all('PRMB').map((c) => [id(c.o), text(c.o + 23, u16(c.o + 21))]));
  const curves = new Map(); let bent = 0;
  for (const c of all('CURV')) { const step = u16(c.o + 34), pts = []; for (let i = 0, o = c.o + 36; step && i < Math.floor((c.size - 36) / step); i++, o += step) { pts.push(o); if (f32(o + 8)) bent++; } curves.set(id(c.o), pts); }
  if (bent) notes.push(`${bent} curve points are bent between their ends; how is not known, and they are drawn straight`);
  const steers = new Map();
  for (const c of all('CTRL')) { const to = id(c.o + 16); if (!steers.has(to)) steers.set(to, []); steers.get(to).push({ curve: id(c.o), over: id(c.o + 32), what: u32(c.o + 64) }); }

  // ---- what stands on an event's own time: five lists back to back, each `u16 2n+1, u16 step, n pieces` (0 none; an even number: a blob of bytes) ----
  const onTime = new Map(), timelines = new Set();
  for (const c of all('TLNB')) {
    timelines.add(id(c.o));
    const end = c.o + c.size, found = []; let o = c.o + 32, ok = true;
    for (let i = 0; i < 5 && ok; i++) {
      if (o + 2 > end) { ok = false; break; }
      const tag = u16(o); if (tag < 2) { o += 2; continue; }
      if (o + 4 > end) { ok = false; break; }
      const n = tag & 1 ? (tag - 1) / 2 : 0, step = u16(o + 2);
      if (step === 24) for (let k = 0; k < n && o + 28 + k * 24 <= end; k++) { const at = o + 4 + k * 24; found.push({ what: id(at), from: u32(at + 16) / 1000, long: u32(at + 20) / 1000 }); }
      o += 4 + (n ? n * step : step);
    }
    if (!ok || o !== end) { notes.push('one event\'s time line does not read, and what stands on it is left out'); continue; }
    const owner = id(c.o + 16); onTime.set(owner, [...(onTime.get(owner) || []), ...found]);
  }

  // ---- the things that sound ----
  const things = new Map();
  const common = (I) => ({ gainDb: f32(I.o + 16), semitones: f32(I.o + 20), loop: u32(I.o + 24) === LOOP, bus: id(I.o + 83), root: f32(I.o + 69) > 1 ? f32(I.o + 69) : null });
  for (const g of waves) if (g['INST'] && g.WAIB) things.set(id(g.WAIB.o), { sample: sampleOf.get(id(g.WAIB.o + 16)) ?? null, pick: null, ...common(g.INST) });
  for (const g of multis) if (g['INST'] && g.MUIB && g.PLST) {
    const pick = []; for (let o = g.PLST.o + 12; o + 20 <= g.PLST.o + g.PLST.size; o += 20) { const w = things.get(id(o)); if (w && w.sample !== null) pick.push({ sample: w.sample, weight: f32(o + 16) }); }
    things.set(id(g.MUIB.o), { sample: null, pick, ...common(g.INST) });
  }

  const lost = { steers: 0, what: new Set(), things: 0 };
  const read = (who, what) => (steers.get(who) || []).filter((s) => s.what === what).flatMap((s) => {
    const time = timelines.has(s.over), over = time ? 'time' : params.get(s.over), pts = curves.get(s.curve);
    if (!over || !pts) { lost.steers++; return []; }
    const p = pts.map((o) => [time ? u32(o) / 1000 : f32(o), f32(o + 4)]);
    return [{ over, points: what === 0 ? fromDb(p) : p }];
  });
  const layerOf = (what, over, from, to) => {
    const t = things.get(what); if (!t || (t.sample === null && !(t.pick && t.pick.length))) { lost.things++; return []; }
    for (const s of steers.get(what) || []) if (![0, 1, 4].includes(s.what)) lost.what.add(s.what);
    return [{ sample: t.sample, over, from, to, gainDb: t.gainDb, curves: [...read(what, 4), ...read(what, 0)], root: t.root, loop: t.loop, semitones: t.semitones, pitch: read(what, 1), bus: t.bus === NOBODY ? [] : read(t.bus, 0), pick: t.pick }];
  };

  const called = new Map(); for (const line of names.split(/\r?\n/)) { const m = line.match(/\{([^}]+)\}\s+event:\S*?([^/\s]+)\s*$/); if (m) called.set(m[1].toLowerCase(), m[2]); }
  const events = {};
  for (const e of all('EVTB')) {
    const who = id(e.o), layers = [];
    for (const s of all('PMLB')) {
      if (id(s.o + 32) !== who) continue;
      const over = params.get(id(s.o)) || 'a parameter with no name';
      for (let o = s.o + 52; o + 24 <= s.o + s.size; o += 24) layers.push(...layerOf(id(o), over, f32(o + 16), f32(o + 16) + f32(o + 20)));
    }
    for (const t of onTime.get(who) || []) layers.push(...layerOf(t.what, 'time', t.from, t.from + t.long));
    let name = called.get(who) || `{${who}}`; if (events[name]) name += ` {${who}}`;   // two events of one short name are both kept
    events[name] = { layers, empty: !layers.length };
  }
  if (lost.things) notes.push(`${lost.things} things placed in events have no sample in this bank and are left out`);
  if (lost.steers) notes.push(`${lost.steers} curves ride on something that was not found and are left out`);
  if (lost.what.size) notes.push(`curves that steer something other than gain or pitch are left out (kinds ${[...lost.what].sort((a, b) => a - b).join(', ')})`);
  return { events, notes };
}

// ---- which of it is the engine, and which part of the engine ----
const HEARD = 0.01;   // -40 dB: under this a layer is not sounding
export function partsOf(bank, recipe) {
  const why = [], nameOf = (i) => (bank.samples[i] ? bank.samples[i].name.toLowerCase() : ''), called = (re) => bank.samples.filter((s) => re.test(s.name.toLowerCase())).map((s) => s.index);
  const has = (l, i) => l.sample === i || (l.pick || []).some((p) => p.sample === i);
  const played = (i) => Object.entries(recipe.events).flatMap(([name, e]) => e.layers.filter((l) => has(l, i)).map((l) => `${name === engine ? 'by the engine' : 'not by the engine'}, ${l.loop ? 'looped' : 'once'} over ${l.over}`)).join(' and ') || 'by nothing';
  const loops = (e) => e.layers.filter((l) => l.over === 'rpms' && l.loop && l.sample !== null);
  // The engine is the event with the most looping samples over the revs, three of them pitched by the revs at least. A bank has it up to three times: as
  // heard outside now, outside in older games, and inside. Outside ones turn with the car (a cone), so they go first.
  const outside = (e) => e.layers.some((l) => [...l.curves, ...l.bus].some((c) => c.over === 'Event Cone Angle'));
  const able = Object.entries(recipe.events).map(([name, e]) => ({ name, all: loops(e), out: outside(e) })).filter((e) => e.all.filter((l) => l.root).length >= 3).sort((a, b) => b.out - a.out || b.all.length - a.all.length);
  const engine = able.length ? able[0].name : null, layers = able.length ? able[0].all : [];
  if (engine) why.push(`engine: ${able.length} events have three or more loops pitched by the revs; taken: ${able[0].out ? 'one heard from outside (it has a cone)' : 'none has a cone, so it may be the inside one'}, the one with the most loops, ${layers.length}`);
  else why.push('engine: no event has three loops pitched by the revs');

  const roots = layers.filter((l) => l.root).map((l) => l.root), low = Math.min(...roots), idle = [], revs = [], overrun = [];
  for (const l of layers) {
    const own = levelAt({ ...l, bus: [] }, { rpms: low });
    const slow = l.root && own > HEARD && (l.root <= 1.25 * low || (l.root <= 2 * low && /idle/.test(nameOf(l.sample))));
    (slow ? idle : revs).push(l);
    // The throttle stands on the group. A layer for the foot off falls as it opens (by 4 dB in the mildest bank read), one for the foot down climbs
    const most = (throttle) => Math.max(...[0.1, 0.25, 0.5, 0.75, 1].map((k) => levelAt(l, { rpms: l.from + (l.to - l.from) * k, throttle })));
    if (!slow && most(0) > HEARD && most(1) < most(0) / 1.25) overrun.push(l);
  }
  if (engine) why.push(`idle: ${idle.length} loops sound at ${Math.round(low)} revs (the lowest any is pitched from) and are pitched from near there; the other ${revs.length} are the revs, ${overrun.length} of them for the foot off the throttle`);

  const by = (what, re, not) => {
    const hit = called(re).filter((i) => !not.test(nameOf(i)));
    why.push(hit.length ? `${what}: ${hit.length} told by the sample's name alone, a guess. Played ${hit.map(played).join('; ')}` : `${what}: no sample is named for it`);
    return hit;
  };
  const other = /door|gear|tyre|tire|wiper|horn|jack/;
  return { engine, starter: by('starter', /starter|ignition|crank|engine_?start/, other), idle, revs, off: by('off', /shut|switch_?off|engine_?(off|stop)/, other), why, overrun };
}
