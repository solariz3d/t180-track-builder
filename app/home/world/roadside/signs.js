// app/home/world/roadside/signs.js: TURN BOARDS, EDGE MARKERS AND PLACE SIGNS, in plain shapes and words of our own. Pure: plain arrays, in the world's metres.
//
//   make(line, spots) -> { strips, copies: [] }
//     a strip is one thing whole: { part: 'board' | 'marker' | 'sign', mat: 'sheet', level: 'near' | 'far', at: [x, z], text, position, normal, uv, sv, index }. Join a tile's in one
//     mesh. FAR says for each part where near gives way to far, and past where it is gone; a marker has no far
//   sheet() -> { w, h, cells, paint(ctx) }    the ONE picture they all wear, plates, letters, chevron, marker and bare steel: paint it on a canvas of w by h. uv has v = 0 at its foot
//   wordsOf(name)      what a sign says of a road, or null for one that needs none: the way in is named once, the hidden canyon is found and not told, and a town's own streets are not named at all
//   SHINE              the share of the sheet's colour that shows by night of itself, as a sign's face does with any light at all near
// A board's chevron points at the road from either face: whichever way one comes, that is the way the turn goes.
import { OUT } from './place.js';
import { spotAt, body, SUNK } from './lamps.js';
import { whole } from './lay.js';

export const FAR = { sign: { change: 120, gone: 600 }, board: { change: 120, gone: 600 }, marker: { change: 200, gone: 200 } };   // m from the eye
export const SHINE = 0.22;
export const BOARD = { wide: 0.46, tall: 0.61, up: 1.22 }, MARKER = { tall: 1.2, rail: 1.08, from: 0.55 }, SIGN = { up: 1.75, tall: 0.5, inner: 0.35 };   // m over the road's edge; inner: a plate's near side, out from the tar
const SAYS = { 'the drive': 'Hub', 'round the fountain': 'Fountain', 'the round place': 'Hub', 'the town\'s main street': 'Town', 'up the river': 'Upper river', 'down the river': 'Lower river', 'the mountain road': 'Lookout', 'out of the tower gate': 'Solar tower', 'the tower way': 'Solar tower', 'to the dwellings': 'Cliff houses', 'the spur road': 'Spur', 'the north-east road': 'Spur', 'the north descent': 'North rim', 'the west rim': 'West climb', 'the east valley': 'Solar farm', 'the high canyon': 'North rim', 'to the spur road': 'Spur', 'into the north canyon': 'North rim', 'to the south face': 'Oscar\'s Way', 'the south face': 'Oscar\'s Way', 'the shelf road': 'Papa\'s Road' };
const NONE = [/, its round$/, /^the north-east arm$/, /^town, /, /^visitors, /, /^lookout, /, /^over the river$/, /^up to the corner$/, /^the east rim$/, /^the rim loop, /, /^the loop at the edge$/, /^the slot$/, /^canyon, /, /^the hidden /, /^gooseneck, /, /second way in$/, /^(through|before) the /, /^behind /, /^the south gap/];

export function wordsOf(name) {
  if (NONE.some((q) => q.test(name))) return null; if (SAYS[name]) return SAYS[name];
  if (/^station /.test(name)) return 'Fuel'; const w = name.replace(/, .*$/, '').replace(/^(to )?(the )?/, ''); return w ? w[0].toUpperCase() + w.slice(1) : null;
}

// ---- the sheet: rows of plates, as many side by side as fit, and a row of small cells. Its size is fixed by the words, so the arrays and the picture agree without a canvas ----
const ROW = 96, WIDE = 1024, HIGH = 2304, GAP = 6, WORDS = ['Hub', 'Fountain', 'Town', 'Upper river', 'Lower river', 'Lookout', 'Solar tower', 'Cliff houses', 'Rim road', 'Gate track', 'Nuclear plant', 'Solar farm', 'Narrow way', 'Dam', 'Motel', 'Drive-in', 'Fuel', 'West valley', 'Gooseneck', 'South loop', 'West climb', 'Road north', 'East climb', 'Race circuit', 'Drift track', 'Spur', 'North rim', 'Oscar\'s Way', 'Papa\'s Road'].sort((a, b) => b.length - a.length);   // the longest first: as listed they need a row more than the sheet has
const SMALL = { left: [0, ROW], right: [ROW + GAP, ROW], steel: [2 * (ROW + GAP), 24], marker: [3 * (ROW + GAP), 24], board: [4 * (ROW + GAP), 144] };   // x, width; all from the top of the first two rows
const PLATE = '#2c5c55', CREAM = '#efe6cf', YELLOW = '#e2a21c', INK = '#17150f';
export function sheet() {
  const cells = {}, cell = (x, y, w, h) => ({ x, y, w, h, uv: [(x + 1) / WIDE, 1 - (y + h - 1) / HIGH, (x + w - 1) / WIDE, 1 - (y + 1) / HIGH] });
  cells.left = cell(SMALL.left[0], 0, ROW, ROW); cells.right = cell(SMALL.right[0], 0, ROW, ROW); cells.steel = cell(SMALL.steel[0], 0, 24, ROW); cells.marker = cell(SMALL.marker[0], 0, 24, 191); cells.board = cell(SMALL.board[0], 0, 144, 191);
  const rows = []; for (const t of WORDS) { const wide = Math.round(ROW * (0.56 * t.length + 0.5)); let i = rows.findIndex((x) => x + wide <= WIDE); if (i < 0) i = rows.push(0) - 1; cells[`text ${t}`] = cell(rows[i], (2 + i) * (ROW + GAP), wide, ROW); rows[i] += wide + GAP; }   // each in the first row with room for it
  const paint = (c) => {
    const fill = (q, colour) => { c.fillStyle = colour; c.fillRect(q.x - GAP / 2, q.y - GAP / 2, q.w + GAP, q.h + GAP); }, way = (points, colour) => { c.fillStyle = colour; c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
    c.fillStyle = '#7b7d79'; c.fillRect(0, 0, WIDE, HIGH); fill(cells.steel, '#8b8d88');
    for (const k of ['left', 'right']) { const q = cells[k], e = k === 'left' ? -1 : 1, X = (x) => q.x + q.w / 2 + e * x, m = q.y + q.h / 2; fill(q, PLATE); way([[X(34), m], [X(4), m - 30], [X(4), m - 11], [X(-32), m - 11], [X(-32), m + 11], [X(4), m + 11], [X(4), m + 30]], CREAM); }
    for (const t of WORDS) { const q = cells[`text ${t}`]; fill(q, PLATE); c.fillStyle = CREAM; c.font = '600 62px "Segoe UI", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, q.x + q.w / 2, q.y + q.h / 2 + 2, q.w - 18); }
    // a board: a chevron that points to the left of the cell, the road's side
    { const q = cells.board, x = q.x, y = q.y, w = q.w, h = q.h; fill(q, YELLOW); way([[x + 16, y + h / 2], [x + w * 0.58, y + 14], [x + w - 12, y + 14], [x + w * 0.42, y + h / 2], [x + w - 12, y + h - 14], [x + w * 0.58, y + h - 14]], INK); }
    // a marker, its head at the top: pale, a dark band aslant under the head, an amber glass in it
    { const q = cells.marker; fill(q, '#d9d4c6'); way([[q.x - 3, q.y + 26], [q.x + q.w + 3, q.y + 14], [q.x + q.w + 3, q.y + 74], [q.x - 3, q.y + 86]], INK); c.fillStyle = '#ff9a2e'; c.fillRect(q.x + 7, q.y + 32, q.w - 14, 34); }
  };
  return { w: WIDE, h: HIGH, cells, paint };
}

const CELLS = sheet().cells, STEEL = CELLS.steel.uv;
// a frame at a place: x away from the road, y over the road's edge, z toward the drivers who have it on their right
function frame(c) { const cos = Math.cos(c.yaw), sin = Math.sin(c.yaw); return (x, y, z) => [c.x + x * cos + z * sin, c.edge + y, c.z - x * sin + z * cos]; }
// a box without a floor. Each of its faces wears `side`; front and back wear their own where they are given, null leaves one out
function box(b, at, x0, x1, y0, y1, z0, z1, { side = STEEL, front = side, back = side, lid = true, flanks = true }) {
  const p = at;
  if (front) b.quad(p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1), front); if (back) b.quad(p(x1, y0, z0), p(x0, y0, z0), p(x0, y1, z0), p(x1, y1, z0), back);
  if (flanks) { b.quad(p(x1, y0, z1), p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1), side); b.quad(p(x0, y0, z0), p(x0, y0, z1), p(x0, y1, z1), p(x0, y1, z0), side); } if (lid) b.quad(p(x0, y1, z1), p(x1, y1, z1), p(x1, y1, z0), p(x0, y1, z0), side);
}

const CLEAR = 8;   // m along the road a turn board keeps from a sign
// the ways a sign's arrows point, 1 to the right and -1 to the left. A road that crosses touches both edges alike; one that begins on this road touches the edge it leaves by far longer than the other
const waysOf = (meets, side) => { const long = (m) => m.to - m.from, most = Math.max(0, ...meets.map(long)); return new Set(meets.filter((m) => long(m) > most / 2).map((m) => m.side * side)); };
export const make = (...a) => whole(making(...a));
export function* making(line, { boards, markers, signs, rails }) {
  const strips = [], L = line.length, apart = (a, b) => { const d = Math.abs(a - b); return line.closed ? Math.min(d % L, L - (d % L)) : d; };
  const put = (part, c, more, level, f) => { const b = body(); f(b); const m = b.done(), sv = new Float32Array(m.position.length / 3 * 2); for (let i = 0; i < sv.length; i += 2) { sv[i] = c.s; sv[i + 1] = c.v; } strips.push({ part, mat: 'sheet', level, at: [c.x, c.z], ...more, ...m, sv }); };
  // how far under the road's edge the land lies, out from the tar
  const down = (c, out) => line.point(c.s, c.side, out, 0, 'land')[1] - c.edge - SUNK;
  const post = (b, at, c, x, w, top, out) => box(b, at, x - w, x + w, down(c, out + x), top, -w - 0.03, w - 0.03, { lid: false });

  // a board close before a sign would stand in front of its name, so that one is left out; a road that has no name put up hides nothing
  const own = NONE[0].test(line.road.name) || /tower gate$/.test(line.road.name), hides = (q) => !own && signs.some((o) => o.side === q.side && apart(o.s, q.s) < CLEAR && wordsOf(o.text));
  for (const q of boards) { yield 'a board'; if (hides(q)) continue; const c = spotAt(line, q, OUT.board), at = frame(c), w = BOARD.wide / 2, y0 = BOARD.up, y1 = y0 + BOARD.tall, front = CELLS.board.uv, back = [front[2], front[1], front[0], front[3]];
    put('board', c, {}, 'near', (b) => { box(b, at, -w, w, y0, y1, 0, 0.02, { front, back }); post(b, at, c, 0, 0.03, y1 - 0.08, OUT.board); });
    put('board', c, {}, 'far', (b) => box(b, at, -w, w, y0, y1, 0, 0.02, { front, back, lid: false, flanks: false })); }

  const railed = (q) => (rails || []).some((r) => r.side === q.side && [0, L, -L].some((k) => (k && !line.closed ? false : q.s + k >= r.from && q.s + k <= r.to)));
  for (const q of markers) { if (strips.length % 8 === 7) yield 'markers'; const c = spotAt(line, q, OUT.marker), on = railed(q); put('marker', c, { rail: on }, 'near', (b) => box(b, frame(c), -0.06, 0.06, on ? MARKER.from : down(c, OUT.marker), on ? MARKER.rail : MARKER.tall, -0.02, 0.02, { side: CELLS.marker.uv })); }

  // a sign points to where the road it names leaves, on one side or on both
  const told = new Set();
  if (!own) for (const q of signs) { yield 'a sign'; const text = wordsOf(q.text), words = text && CELLS[`text ${text}`]; if (!text) continue; if (!words) throw new Error(`sign: no plate for "${text}" on the sheet`);
    if (told.has(`${text} ${Math.round(q.s / 100)}`)) continue; told.add(`${text} ${Math.round(q.s / 100)}`);
    const c = spotAt(line, q, OUT.sign), at = frame(c), ways = waysOf(line.meets.filter((m) => m.road.name === q.text && apart(m.s, q.s) < 40), q.side), T = SIGN.tall, parts = [];
    if (ways.has(-1)) parts.push([T, CELLS.left.uv]); parts.push([T * words.w / ROW, words.uv]); if (ways.has(1)) parts.push([T, CELLS.right.uv]);
    const wide = parts.reduce((n, [w]) => n + w, 0), x0 = SIGN.inner - OUT.sign, x1 = x0 + wide, y0 = SIGN.up, y1 = y0 + T, face = (b) => { let x = x0; for (const [w, uv] of parts) { b.quad(at(x, y0, 0.02), at(x + w, y0, 0.02), at(x + w, y1, 0.02), at(x, y1, 0.02), uv); x += w; } };
    const legs = wide > 1.4 ? [x0 + 0.35, x1 - 0.35] : [(x0 + x1) / 2];
    put('sign', c, { text }, 'near', (b) => { face(b); box(b, at, x0, x1, y0, y1, 0, 0.02, { front: null }); for (const x of legs) post(b, at, c, x, 0.035, y1 - 0.06, OUT.sign); });
    put('sign', c, { text }, 'far', face); }
  return { strips, copies: [] };
}
