#!/usr/bin/env node
'use strict';
// Cycles stills of the hub blockout from the hub's own idle camera poses, each beside the hub's own still of the same pose.
//
//   node blender/stills/stills.js --hub <folder holding hub.blend and layout.json> --frame <world_frame.json> --out <new folder>
//        [--pair <folder of the hub's stills, as the index should link it>] [--blender <blender.exe>] [--samples 128]
//        [--plant wall,thinheads,noroad,spokewall] [--render shot01,shot03] [--sun-elev 21.56] [--sun-az 0]
//
// The poses are the frame file's idle table at u 0 (shot01..shot12) and its ground pose, in Blender coordinates, unmoved: a pose the
// blockout blocks is a finding, never a reason to move the camera. A stand-in box (the car ruler of app/home/world/outside/sizes.js)
// stands on every turntable. render_stills.py renders each pose and reads what it can see; this file writes the job, runs Blender,
// and writes stills.json and index.html into --out.
//
// The tone is the hub's: three's ACES fit pre-scales by 1/0.6, so Blender's ACES 1.3 view takes +log2(1/0.6) stops, plus each shot's ev.
// The sun comes from daylight.js's lightAt form (elevation, azimuth from south toward west; south is -z); the sky is a flat colour.

const fs = require('fs'), path = require('path');
const { spawnSync } = require('child_process');

const BLENDER_DEFAULT = process.env.BLENDER || 'C:/Program Files (x86)/Steam/steamapps/common/Blender/blender.exe';
const CAR = { length: 5.60, width: 2.36, height: 1.27 };   // sizes.js: CL and its note's width and height
const SIZE = [2400, 1350];                                 // the hub stills' size (1600 x 900 CSS at ratio 1.5)
const MASK = [1200, 675];
const EXPOSURE_BASE = Math.log2(1 / 0.6);
const SUN = { strength: 5.0, angle_deg: 0.53 };
const SKY = [0.55, 0.66, 0.85, 3.5];
const BLENDER_MS = 60 * 60 * 1000;

function arg(name, dflt) {
  const i = process.argv.indexOf(name);
  return i > 0 && i + 1 < process.argv.length ? process.argv[i + 1] : dflt;
}

// hub / must12 (x, y, z), Y up  ->  Blender (x, -z, y), Z up
const bl = (p) => [p[0], -p[2], p[1]];

function poses(frame) {
  const key = Object.keys(frame.idle).find((k) => k.startsWith('base_'));
  if (!key) throw new Error('the frame file has no idle base table');
  const out = frame.idle[key].map((s) => {
    const e = s.ends.find((x) => x.u === 0);
    if (!e) throw new Error(`shot ${s.shot} has no u 0 end`);
    return { name: `shot${String(s.shot).padStart(2, '0')}`, title: s.name, lens_mm: s.lens_mm, ev: s.ev,
      pos: e.pos.blender, target: e.target.blender, vfov_deg: e.vfov_deg, must12: { pos: e.pos.must12, target: e.target.must12 } };
  });
  const g = frame.ground_pose;
  out.push({ name: 'ground', title: 'the ground pose', lens_mm: g.lens_mm, ev: 0, pos: g.pos.blender, target: g.target.blender, vfov_deg: g.vfov_deg,
    must12: { pos: g.pos.must12, target: g.target.must12 } });
  return out;
}

function slots(layout) {
  return layout.slots.map((s) => {
    const [x, y] = bl([s.x, 0, s.z]);
    return { i: s.i, x, y, heading: Math.atan2(x, -y) };   // the box's length (+Y) points at the ring's centre
  });
}

function toSun(elevDeg, azDeg) {
  const e = elevDeg * Math.PI / 180, A = azDeg * Math.PI / 180, c = Math.cos(e);
  return bl([c * Math.sin(A), Math.sin(e), -c * Math.cos(A)]);
}

const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

function indexHtml(job, reads, pair) {
  const rows = job.poses.map((p) => {
    const r = reads.poses[p.name], c = r.car;
    const carLine = c.in_frame_samples === 0 ? 'chosen car: not in frame'
      : `chosen car: ${Math.round(c.in_frame_share * 100)}% in frame, seen ${Math.round(c.seen_share_of_in_frame * 100)}% by ray, ${c.mask_seen_share === null ? '-' : Math.round(c.mask_seen_share * 100) + '%'} by mask`
      + (Object.keys(c.blocked_by || {}).length ? `; blocked by ${Object.entries(c.blocked_by).map(([k, v]) => `${k} (${v.nearest_m} m)`).join(', ')}` : '');
    const colLine = `column tops in view: ${r.columns.tops_in_view}, meeting a head: ${r.columns.meeting_head}`;
    const roadLine = `ring road seen: ${r.ring_road.seen} of ${r.ring_road.samples} samples; spoke seen: ${r.spoke.seen_m} m`;
    const left = pair ? `<figure><img src="${esc(pair.replace(/\\/g, '/').replace(/\/$/, '') + '/' + p.name + '.png')}" alt="hub ${esc(p.name)}"><figcaption>the hub today</figcaption></figure>` : '';
    const right = r.png ? `<figure><img src="${esc(r.png)}" alt="blockout ${esc(p.name)}"><figcaption>the blockout (Cycles)</figcaption></figure>` : '<p>not rendered</p>';
    return `<section><h2>${esc(p.name)}: ${esc(p.title)} (${esc(p.lens_mm)} mm, ev ${esc(p.ev)})</h2><div class="pair">${left}${right}</div>`
      + `<p>${esc(carLine)} · ${esc(colLine)} · ${esc(roadLine)}</p></section>`;
  }).join('\n');
  return `<!doctype html><html><head><meta charset="utf-8"><title>Hub blockout stills</title>
<link rel="icon" href="data:,"><style>body{font:14px sans-serif;background:#111;color:#ddd;margin:16px}.pair{display:flex;gap:8px}figure{margin:0;flex:1}
img{width:100%;display:block}figcaption{color:#999}h2{font-size:15px;margin:18px 0 6px}</style></head><body>
<h1>Hub blockout stills, pose for pose</h1>
<p>Left: the hub as it draws today. Right: the grey blockout in Cycles, same camera, ${job.size[0]} × ${job.size[1]}. Every turntable carries a plain box ${CAR.length} × ${CAR.width} × ${CAR.height} m for scale.
Cycles device: ${esc(reads.cycles_device.devices_used.join(', '))}. View: ${esc(reads.view.view)}, exposure +${EXPOSURE_BASE.toFixed(3)} stops plus each shot's ev.${reads.planted.length ? ' PLANTED: ' + esc(reads.planted.join(', ')) : ''}</p>
${rows}
</body></html>
`;
}

function main() {
  const hub = arg('--hub'), framePath = arg('--frame'), out = arg('--out');
  if (!hub || !framePath || !out) throw new Error('usage: stills.js --hub <folder> --frame <world_frame.json> --out <new folder> [--pair <folder>] [--plant list] [--render list]');
  if (fs.existsSync(out)) throw new Error(`--out ${out} already exists: give a new folder`);
  const blend = path.resolve(hub, 'hub.blend'), layoutPath = path.join(hub, 'layout.json');
  for (const f of [blend, layoutPath, framePath]) if (!fs.existsSync(f)) throw new Error(`missing ${f}`);
  const layout = JSON.parse(fs.readFileSync(layoutPath, 'utf8')), frame = JSON.parse(fs.readFileSync(framePath, 'utf8'));
  const list = (s) => (s ? s.split(',').map((x) => x.trim()).filter(Boolean) : null);
  const plant = list(arg('--plant')) || [];
  for (const p of plant) if (!['wall', 'thinheads', 'noroad', 'spokewall'].includes(p)) throw new Error(`unknown plant ${p}`);
  const samples = Number(arg('--samples', '128'));
  if (!(samples >= 1)) throw new Error('--samples must be a number >= 1');
  const job = {
    blend, size: SIZE, mask_size: MASK, samples, view: 'ACES 1.3', look: 'None', exposure_base: EXPOSURE_BASE,
    sun: { to_sun: toSun(Number(arg('--sun-elev', '21.56')), Number(arg('--sun-az', '0'))), ...SUN }, sky: SKY,
    car: CAR, slots: slots(layout), spoke: { phi: layout.ring.spoke, r0: layout.helix.outsideM },
    plant, render: list(arg('--render')), poses: poses(frame),
  };
  fs.mkdirSync(out, { recursive: true });
  const jobPath = path.join(out, 'job.json');
  fs.writeFileSync(jobPath, JSON.stringify(job, null, 1));
  const exe = arg('--blender', BLENDER_DEFAULT);
  const r = spawnSync(exe, ['-b', '--factory-startup', '--python-exit-code', '1', '--python', path.join(__dirname, 'render_stills.py'), '--', '--job', jobPath, '--out', out],
    { encoding: 'utf8', windowsHide: true, timeout: BLENDER_MS, maxBuffer: 256 << 20 });
  fs.writeFileSync(path.join(out, 'blender.log'), (r.stdout || '') + (r.stderr || ''));
  const readsPath = path.join(out, 'reads.json');
  if (r.status !== 0 || !fs.existsSync(readsPath)) {
    throw new Error(`blender exit ${r.status}${r.error ? ' ' + r.error.message : ''}: see ${path.join(out, 'blender.log')}`);
  }
  const reads = JSON.parse(fs.readFileSync(readsPath, 'utf8'));
  fs.writeFileSync(path.join(out, 'stills.json'), JSON.stringify({ job: { ...job, blend: path.basename(blend) }, reads }, null, 1));
  fs.writeFileSync(path.join(out, 'index.html'), indexHtml(job, reads, arg('--pair')));
  console.log(JSON.stringify({ out, device: reads.cycles_device, planted: reads.planted, columns: [reads.columns_meeting_head, reads.columns_total] }));
}

if (require.main === module) {
  try { main(); } catch (e) { console.error(e.message); process.exit(1); }
}
module.exports = { poses, slots, toSun, bl };
