// app/home/world/areas/circuit/parts.js: THE FEW SHAPES THAT STAND BESIDE THE RACE CIRCUIT'S TAR, each made once and stood many times along the lap (beside.js stands them, edge.js says where).
// Sums and a mesher's calls only, no imports: node reads it for the checks.
//
//   SHAPES.block(m, lite)        4 m of concrete wall, 1.0 high on a foot of 0.5, its faces leaning in toward the top
//   SHAPES.rail(m, lite)         4 m of guardrail: three rails of 0.31, the top one's edge at 1.0, on two posts 2 m apart, so the posts of a row of them keep that step
//   SHAPES.tyres(m, lite)        a 2 m pack of tyres: two rows of three stacks, five tyres high, 1.3 deep. The row toward the track is painted, the one behind it bare rubber
//   SHAPES.board(m, lite, n)     a braking board, 1.0 x 0.7 with its foot 0.8 up on two legs, and n on it in bars (BOARDS: 300, 200, 100, 50)
//   SHAPES.post(m, lite)         a marshal post: a deck of 3 x 2 under a roof on four legs, open toward the track, an orange panel on its front rail, a blank number board under the eave,
//                                and a light panel on a pole beside it, facing the track. Inside, near by: a lamp's shade under the roof, flags rolled in their rack, two extinguishers, a broom, a stool
//   SHAPES.mast(m, lite)         a lamp's mast, 10 m, its arm reaching 2.6 m toward the track
//   SHAPES.bracket(m, lite)      a lamp on a short arm out of a face of rock; its origin is where the arm leaves the rock
//   HEAD, POST                   where the glass of those two lamps is, and a post's panel and lamp: lights.js makes them shine
//   SHAPES.gate(m, lite)         one leaf of the gate in the guardrail, its post at the origin, standing open: it reaches 3.9 m away from the track
//   m: a Mesher (../aqueduct/mesh.js). lite: the same outline in a few faces and one surface, for afar
//
// THE FRAME of every one: the origin is the middle of its foot, on the ground; +x runs along the wall; the face at -z is the one seen from the track (a board's: by the car coming toward it).
// Everything goes DOWN under its zero, so a foot on ground a little lower than was said still stands in it.
// THE SURFACES are names of this file's own, and beside.js says what each is: concrete, zinc (galvanised steel), paint (a pack's colour), rubber, white, black, hut, orange, red, yellow, dark.
export const DOWN = 0.6, BOARDS = [300, 200, 100, 50];   // m
export const HEAD = { mast: [0, 9.9, -2.75], bracket: [0, -0.12, -1.5] }, POST = { panel: [-2.25, 2.62, -0.9], bulb: [0, 2.36, -0.15] };   // m, each in its own thing's frame

const along = (a, b) => [[a, 0, 0], [b, 0, 0]];
// an end face square to x, in bands from the foot up: [half its width, height]. way: +1 looks along +x, -1 back along it
const end = (m, name, x, bands, way) => { for (let k = 0; k + 1 < bands.length; k++) { const [w0, y0] = bands[k], [w1, y1] = bands[k + 1]; m.quad(name, [x, y0, way * w0], [x, y0, -way * w0], [x, y1, -way * w1], [x, y1, way * w1]); } };
// a round thing standing at (cx, cz): rings between the points of its outline [radius, height] from the foot up, a flat of it toward the track, and a lid on the last point
const round = (m, name, cx, cz, sides, outline, lid, mask = () => ({})) => {
  const P = (r, y, i) => { const a = (i + 0.5) * 2 * Math.PI / sides; return [cx + r * Math.cos(a), y, cz + r * Math.sin(a)]; };
  for (let k = 0; k + 1 < outline.length; k++) { const [r0, y0] = outline[k], [r1, y1] = outline[k + 1]; for (let i = 0; i < sides; i++) m.quad(name, P(r0, y0, i + 1), P(r0, y0, i), P(r1, y1, i), P(r1, y1, i + 1), mask(r0, r1)); }
  const [r, y] = outline[outline.length - 1]; for (let i = 0; i < sides; i += 2) m.quad(lid, [cx, y, cz], P(r, y, i + 2), P(r, y, i + 1), P(r, y, i), { r: 0.6 });
};

export const SHAPES = {
  block(m, lite = false) {
    const half = 1.99, foot = 0.25;   // a finger's gap to the next one
    if (lite) { m.sweep('concrete', along(-half, half), [[-0.2, -DOWN], [-0.1, 1], [0.1, 1], [0.2, -DOWN]], { g: 0 }); return; }
    m.sweep('concrete', along(-half, half), [[-foot, -DOWN], [-foot, 0.08], [-0.16, 0.3], [-0.09, 1], [0.09, 1], [0.16, 0.3], [foot, 0.08], [foot, -DOWN]], { g: 0.14 });
    for (const way of [-1, 1]) end(m, 'concrete', way * half, [[foot, -DOWN], [foot, 0.08], [0.16, 0.3], [0.09, 1]], way);
  },

  rail(m, lite = false) {
    const R = 0.31, top = 1, foot = top - 3 * R;
    // from afar one sheet, seen from both sides: the three rails leave no gap between them
    if (lite) { m.quad('zinc', [2, foot, -0.07], [-2, foot, -0.07], [-2, top, -0.07], [2, top, -0.07]); m.quad('zinc', [-2, foot, -0.03], [2, foot, -0.03], [2, top, -0.03], [-2, top, -0.03]); return; }
    // each rail a pressed wave toward the track and a flat back, open at its ends: the next length goes on from there
    for (let k = 0; k < 3; k++) { const y = foot + k * R; m.sweep('zinc', along(-2, 2), [[-0.04, y + 0.012], [-0.1, y + 0.085], [-0.055, y + 0.155], [-0.1, y + 0.225], [-0.04, y + 0.298], [-0.025, y + 0.298], [-0.025, y + 0.012]], { closed: true, g: 0.1 }); }
    for (const x of [-1, 1]) m.box('zinc', [x, (top + 0.02 - DOWN) / 2, 0.035], [0.07, top + 0.02 + DOWN, 0.11], { skip: 'b' });
  },

  tyres(m, lite = false) {
    const T = 0.21, N = 5, R = 0.32, r = 0.265, high = N * T;   // a tyre's height, how many in a stack, its tread's and its shoulder's radius
    if (lite) { m.box('paint', [0, (high - DOWN) / 2, 0], [2, high + DOWN, 1.3], { skip: 'b' }); return; }
    // a stack's outline: a plain foot under the ground, then tyre on tyre, each from shoulder out to the tread and in again
    const stack = (tyre) => { const o = [[r, -DOWN]]; for (let i = 0; i < N; i++) for (const [q, y] of tyre) if (!i || y > 0) o.push([q, i * T + y]); return o; }, worn = (a, b) => ({ g: a === R && b === R ? 0.45 : 0.1 });
    // the row toward the track tyre by tyre; the row behind it, which shows only its top and a strip between two stacks, as plain drums
    const front = stack([[r, 0], [R, T / 2], [r, T]]), back = [[r, -DOWN], [R, 0.04], [R, high - 0.04], [r, high]];
    for (const x of [-2 / 3, 0, 2 / 3]) { round(m, 'paint', x, -0.33, 6, front, 'rubber', worn); round(m, 'rubber', x, 0.33, 6, back, 'rubber'); }
  },

  board(m, lite = false, n = 100) {
    const W = 1, H = 0.7, F = 0.8, t = 0.03, mid = F + H / 2;
    m.box('white', [0, mid, 0], [W, H, t]);
    if (lite) return;
    for (const x of [-0.36, 0.36]) m.box('white', [x, (F + H - 0.1 - DOWN) / 2, t / 2 + 0.02], [0.04, F + H - 0.1 + DOWN, 0.04], { skip: 'b' });
    // the number in bars, as a clock shows one, on the face at -z: seen from there +x is on the reader's left, so what is drawn to the right goes to -x
    const w = 0.22, h = 0.44, s = 0.055, gap = 0.07, text = String(n), all = text.length * w + (text.length - 1) * gap, z = -t / 2 - 0.004;
    const BAR = { a: [0, h - s, w, h], b: [w - s, h / 2, w, h], c: [w - s, 0, w, h / 2], d: [0, 0, w, s], e: [0, 0, s, h / 2], f: [0, h / 2, s, h], g: [0, (h - s) / 2, w, (h + s) / 2] }, LIT = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 5: 'afgcd' };
    [...text].forEach((ch, i) => { if (!LIT[ch]) throw new Error(`a braking board cannot show ${n}: it has no bars for "${ch}"`); const u = -all / 2 + i * (w + gap), v = mid - h / 2;
      for (const k of LIT[ch]) { const [u0, v0, u1, v1] = BAR[k]; m.quad('black', [-(u + u0), v + v0, z], [-(u + u1), v + v0, z], [-(u + u1), v + v1, z], [-(u + u0), v + v1, z]); } });
  },

  gate(m, lite = false) {
    const L = 3.9;
    m.box('orange', [0, (1.5 - DOWN) / 2, 0.05], [0.16, 1.5 + DOWN, 0.16], { skip: 'b' });
    if (lite) { m.box('zinc', [0, 0.75, L / 2], [0.05, 0.8, L]); return; }
    for (const y of [0.35, 0.75, 1.15]) m.box('zinc', [0, y, L / 2 + 0.13], [0.06, 0.08, L]);
    for (let i = 0; i <= 6; i++) m.box('zinc', [0, 0.75, 0.16 + i * (L - 0.06) / 6], [0.045, 0.82, 0.045]);
    m.box('orange', [0, 0.75, L * 0.55], [0.07, 0.3, 0.9]);
  },

  mast(m, lite = false) {
    const [, y, z] = HEAD.mast, top = y + 0.12;
    if (!lite) m.box('concrete', [0, (0.35 - DOWN) / 2, 0], [0.6, 0.35 + DOWN, 0.6], { skip: 'b' });
    for (const [a, b, w] of lite ? [[-DOWN, top, 0.16]] : [[0.35, 4.2, 0.2], [4.2, top, 0.14]]) m.box('zinc', [0, (a + b) / 2, 0], [w, b - a, w], { skip: 'b' });
    m.box('zinc', [0, top + 0.03, z / 2], [0.09, 0.09, -z]); m.box('dark', [0, y + 0.08, z], [0.74, 0.14, 0.42]);
  },

  bracket(m, lite = false) {
    const [, y, z] = HEAD.bracket;
    m.box('zinc', [0, 0.05, z / 2 + 0.3], [0.09, 0.09, 0.6 - z]); m.box('dark', [0, y + 0.08, z], [0.74, 0.14, 0.42]);
    if (!lite) m.box('zinc', [0, -0.05, 0.02], [0.4, 0.5, 0.08]);
  },

  post(m, lite = false) {
    const W = 3, D = 2, FLOOR = 0.25, ROOF = 2.45, wall = ROOF - FLOOR, back = D / 2 - 0.06;
    m.box('hut', [0, ROOF + 0.04, 0], [W + 0.3, 0.08, D + 0.3]);
    if (lite) { m.box('hut', [0, (1.35 - DOWN) / 2, 0], [W, 1.35 + DOWN, D], { skip: 'b' }); m.box('hut', [0, FLOOR + wall / 2, back], [W - 0.16, wall, 0.04], { skip: 'tb' }); return; }
    m.box('concrete', [0, (FLOOR - DOWN) / 2, 0], [W, FLOOR + DOWN, D], { skip: 'b' });
    for (const x of [-1, 1]) for (const z of [-1, 1]) m.box('hut', [x * (W / 2 - 0.08), FLOOR + wall / 2, z * (D / 2 - 0.08)], [0.08, wall, 0.08], { skip: 'tb' });
    m.box('hut', [0, FLOOR + wall / 2, back], [W - 0.16, wall, 0.04], { skip: 'tb' });   // the back, away from the track
    for (const x of [-1, 1]) m.box('hut', [x * (W / 2 - 0.06), FLOOR + 0.55, 0], [0.04, 1.1, D - 0.24], { skip: 'b' });   // the sides, to the waist
    m.box('hut', [0, FLOOR + 1.05, -back], [W - 0.24, 0.06, 0.05]);   // the rail one leans on, toward the track
    m.box('orange', [0.55, FLOOR + 0.76, -back - 0.04], [1.2, 0.5, 0.02]);
    m.box('white', [-1.05, ROOF - 0.2, -(D / 2 + 0.16)], [0.4, 0.3, 0.02]);   // its number's board, blank
    const pole = -(W / 2 + 0.75); m.box('hut', [pole, (ROOF - 0.1 - DOWN) / 2, -(D / 2 - 0.1)], [0.07, ROOF - 0.1 + DOWN, 0.07], { skip: 'b' });
    m.box('dark', [pole, ROOF + 0.17, -(D / 2 - 0.1)], [0.82, 0.55, 0.06]);   // the light panel's case
    // what a post keeps at hand: a lamp's shade, the rack with four rolled flags, two extinguishers by the way out, a broom, a stool
    m.box('dark', [POST.bulb[0], POST.bulb[1] + 0.04, POST.bulb[2]], [1, 0.05, 0.16]);
    m.box('dark', [-1.1, FLOOR + 0.3, -back + 0.2], [0.62, 0.1, 0.16]);
    ['yellow', 'red', 'white', 'yellow'].forEach((c, i) => { const x = -1.34 + i * 0.16; m.box('white', [x, FLOOR + 0.62, -back + 0.2], [0.025, 1.24, 0.025], { skip: 'b' }); m.box(c, [x, FLOOR + 0.98, -back + 0.2], [0.08, 0.5, 0.08]); });
    for (const x of [1.0, 1.24]) { m.box('red', [x, FLOOR + 0.27, 0.62], [0.16, 0.54, 0.16], { skip: 'b' }); m.box('dark', [x, FLOOR + 0.6, 0.6], [0.06, 0.12, 0.14]); }
    m.box('white', [-1.36, FLOOR + 0.75, 0.7], [0.03, 1.4, 0.03]); m.box('orange', [-1.36, FLOOR + 0.05, 0.7], [0.08, 0.1, 0.4], { skip: 'b' });
    m.box('orange', [0.3, FLOOR + 0.46, 0.35], [0.36, 0.05, 0.36]); for (const x of [0.16, 0.44]) for (const z of [0.21, 0.49]) m.box('dark', [x, FLOOR + 0.22, z], [0.035, 0.44, 0.035], { skip: 'tb' });
  },
};
