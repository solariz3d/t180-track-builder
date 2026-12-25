'use strict';
// tools/hub-walk-tape.cjs: turns a recorded run into a tape for app/test/hub-walk.test.js.
//   node tools/hub-walk-tape.cjs <trace.txt> <script.txt> <boxes.json> <x,y,z> <out.json>
// script: one line a stretch, "<seconds> <word>..."; words forward, back, left, right, sprint, jump, crouch, yaw=<degrees> (kept until changed; 0 looks along +z,
//         90 along +x, right of +z is +x); '#' starts a comment.
// trace:  one line a tick, "t <tick> <s> s pos <x> <y> <z> speed <v> vy <v> <mode>".
// boxes:  [[x0, y0, z0, x1, y1, z1], ...], upright and square to the axes.
// The tape: { start, boxes, input: [[ticks, wx, wz, keys]], x, y, z }: keys of f(orward) j(ump) c(rouch) s(print); x, y, z in whole millimetres, one a tick.
const fs = require('node:fs');
const [trace, script, boxes, start, out] = process.argv.slice(2);
if (!out) { console.error('usage: node tools/hub-walk-tape.cjs <trace.txt> <script.txt> <boxes.json> <x,y,z> <out.json>'); process.exit(2); }

let yaw = 0;
const input = [];
for (const raw of fs.readFileSync(script, 'utf8').split('\n')) {
  const w = raw.replace(/#.*/, '').trim().split(/\s+/);
  if (!w[0]) continue;
  const has = (k) => (w.includes(k) ? 1 : 0), turn = w.find((k) => k.startsWith('yaw='));
  if (turn) yaw = Number(turn.slice(4)) * Math.PI / 180;
  const f = has('forward') - has('back'), r = has('right') - has('left'), s = Math.sin(yaw), c = Math.cos(yaw), l = Math.max(1, Math.hypot(f, r));
  const keys = (f > 0 ? 'f' : '') + (has('jump') ? 'j' : '') + (has('crouch') ? 'c' : '') + (has('sprint') ? 's' : '');
  input.push([Math.round(Number(w[0]) * 240), +((s * f + c * r) / l).toFixed(9), +((c * f - s * r) / l).toFixed(9), keys]);
}
const at = [...fs.readFileSync(trace, 'utf8').matchAll(/^\s*t\s+(\d+)\s+\S+ s\s+pos\s+(\S+)\s+(\S+)\s+(\S+)/gm)];
at.forEach((m, i) => { if (Number(m[1]) !== i + 1) throw new Error(`the trace misses tick ${i + 1}`); });
const n = input.reduce((s, i) => s + i[0], 0);
if (at.length !== n) throw new Error(`the script has ${n} ticks, the trace ${at.length}`);
const mm = (k) => at.map((m) => Math.round(Number(m[k]) * 1000));
fs.writeFileSync(out, JSON.stringify({ start: start.split(',').map(Number), boxes: JSON.parse(fs.readFileSync(boxes, 'utf8')), input, x: mm(2), y: mm(3), z: mm(4) }) + '\n');
console.log(`${out}: ${n} ticks`);
