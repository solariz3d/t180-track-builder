// prints.js: WHAT WEARS A PICTURE OF ITS OWN IN THE GAME: the signs and turn boards, the painter's walls and the dam's face. A print goes with a piece (worldplace.js, worldroads.js: piece.print) and its uvs lie in that
// picture, v = 0 at its foot; everything else about the piece is as any other's.
//
//   signs()                 the sheet of roadside/signs.js as a browser drew it once (tools/hub-signs.cjs), sanded and faded as roadside/skins.js has it
//   printOf(material)       the print a material of the hub's stands for, or null: 'props-painter' (props/painter.js), 'dam-face' (areas/dam/wall.js)
//     print  { name, what, uv(u, v) -> [u, v], own(geometry, point) -> is that point in the picture, or null: all are; proud: m it is held before its wall over what the hub holds it, near and far; picture() -> { name, data } }
//   wear(look, print)       -> the name of a material: look is index.js openLook's
//   opsOf(sheet), mark(ops) what the sheet asks of a canvas, as a list, and a short name for that list: the drawn sheet says which it was drawn from, and one that is out of date is refused
'use strict';
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), { pathToFileURL } = require('node:url');
const { encodeDds } = require('../../texture/dds.js'), { decodePng } = require('../../texture/png.js'), PIC = require('./pictures.js'), { lift, glowOf, GLOW, srgb, linear } = require('./rules.js');
const WORLD = path.join(__dirname, '../../../app/home/world'), SHEET = path.join(WORLD, 'assets/signs/sheet.png'), LIN = Float64Array.from({ length: 256 }, (_, i) => linear(i));
const mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const once = (f) => { let kept = null; return () => kept || (kept = f()); };

// ---- the signs ----
function opsOf({ w, h, paint }) {
  const ops = []; paint(new Proxy({}, { get: (_, k) => (...a) => { ops.push([k, ...a]); }, set: (_, k, v) => { ops.push(['=', k, v]); return true; } })); return { w, h, ops };
}
const mark = (drawn) => crypto.createHash('sha256').update(JSON.stringify(drawn)).digest('hex').slice(0, 16);
// roadside/skins.js 'sheet': 0.78 of the print, and over it a little sand, 0.05 everywhere and up to 0.35 more where it is worn. SANDED: the mean of that, for all signs share this one picture
const FADED = 0.78, SAND = [0.46, 0.33, 0.24], SANDED = 0.09, SHINE = 0.22, LAMP = [1, 0.66, 0.33];
let sheet = null;
async function readSigns() {   // once, before a world is written: what the hub says today against what was drawn
  if (sheet) return; const { sheet: of } = await import(pathToFileURL(path.join(WORLD, 'roadside/signs.js')).href), now = mark(opsOf(of())), was = JSON.parse(fs.readFileSync(path.join(path.dirname(SHEET), 'manifest.json'), 'utf8')).drawnFrom;
  if (now !== was) throw new Error(`prints: the signs say something else than their drawn sheet (${now}, not ${was}): node tools/hub-signs.cjs`); sheet = decodePng(fs.readFileSync(SHEET));
}
const signs = once(() => ({ name: 'look_signs', what: 'words, arrows and chevrons', uv: (u, v) => [u, v], own: null, proud: null, night: LAMP.map((v) => +glowOf(SHINE * v, GLOW.night).toFixed(3)),
  picture: once(() => { if (!sheet) throw new Error('prints: ask readSigns() first'); const { width, height, rgba } = sheet, out = new Uint8Array(rgba.length); for (let i = 0; i < out.length; i += 4) for (let k = 0; k < 3; k++) out[i + k] = srgb(mix(LIN[rgba[i + k]] * FADED, SAND[k], SANDED)); return { name: 'look_signs.dds', data: Buffer.from(encodeDds({ width, height, rgba: out })) }; }) }));

// ---- the painter's walls: his sheet as it is, its holes cut. It is stored with its top first ----
const PAINTED = 0.72;   // props/painter.js: so much of his colours
const painter = once(() => ({ name: 'look_painter', what: 'the painter\'s pictures', uv: (u, v) => [u, 1 - v], own: null, proud: { near: 0.02, far: 0.12 }, cut: true, gain: PAINTED, picture: once(() => ({ name: 'look_painter.dds', data: fs.readFileSync(path.join(WORLD, 'assets/props/painter.dds')) })) }));

// ---- the dam's face: the marks its own builder has just painted, in the colours of areas/dam/wall.js faceOf, with its pours and joints. What that shader adds from close by (fibres, tie holes, form edges) is finer than a dot here ----
const BARE = [0.362, 0.318, 0.262], RUN = [0.27, 0.252, 0.228], LIME = [0.70, 0.665, 0.60], WET = [0.42, 0.43, 0.36], FOOT = [0.44, 0.275, 0.18], JOINT = 0.022, SEAM = 0.018;
function damPicture({ data, width: w, height: h }, { half, high, joint, lift: pour }) {
  const rgba = new Uint8Array(4 * w * h), du = 2 * half / w, dv = high / h;
  // how much of a dot, `size` m wide and d m from a line's middle, a line of `wide` m to either side covers
  const covers = (d, wide, size) => Math.max(0, Math.min(1, (wide + size / 2 - d) / size)) * Math.min(1, 2 * wide / size), off = (x, every) => Math.abs(x - every * Math.round(x / every));
  for (let y = 0; y < h; y++) { const Y = (y + 0.5) * dv, seam = covers(off(Y, pour), SEAM, dv) * 0.6, foot = ss(1.5, 0, Y) * 0.5;
    for (let x = 0; x < w; x++) { const i = 4 * (y * w + x), o = 4 * ((h - 1 - y) * w + x), U = (x + 0.5) * du, dark = ss(0, 0.85, data[i] / 255) * 0.92, lime = ss(0.08, 0.85, data[i + 1] / 255) * 0.70, wet = ss(0.22, 0.62, data[i + 2] / 255), k = ((data[i + 3] / 255 - 0.5) * 1.15 + 1) * (1 - 0.42 * seam) * (1 - 0.55 * covers(off(U, joint), JOINT, du));
      for (let c = 0; c < 3; c++) { let v = mix(BARE[c] * k * mix(1, RUN[c], dark), LIME[c], lime); v = mix(v, v * WET[c], wet); rgba[o + c] = srgb(mix(v, FOOT[c], foot)); } } }
  return { width: w, height: h, rgba };
}
const dams = new WeakMap();
function damOf(m) { const t = m.userData.marks, lies = m.userData.lies; if (!t || !lies) throw new Error('prints: the dam\'s face no longer says its marks and how they lie (areas/dam/wall.js)');
  if (!dams.has(m)) dams.set(m, { name: 'look_dam', what: 'pours, runs and lime', uv: (u, v) => [u / (2 * lies.half) + 0.5, v / lies.high], own: (g, i) => g.attributes.color.getW(i) > 0.5, proud: null, scan: 'concrete', size: [2 * lies.half, lies.high], picture: once(() => ({ name: 'look_dam.dds', data: Buffer.from(encodeDds(damPicture(t.image, lies))) })) });
  return dams.get(m); }

const printOf = (m) => (m.name === 'props-painter' ? painter() : m.name === 'dam-face' ? damOf(m) : null);

function wear({ own: { make, say, need }, TONE }, p) {
  const base = need(p.picture())[0];
  // over a wall as large as the dam the scan needs a number for each way: the shader of the roads
  if (p.scan) { const [scan, relief] = need(...PIC.scanOf(p.scan)), all = ['R', 'G', 'B', 'A'], by = p.size.map((v) => v / PIC.metresOf(p.scan)); make(p.name, 'ksMultilayer_objsp', 1, { ...Object.fromEntries(all.map((k) => [`mult${k}`, by])), magicMult: 1 / TONE }, [['txDiffuse', base], ['txMask', need(PIC.plainOf('look_all_red.dds', 255, 0, 0, 0))[0]], ...all.map((k) => [`txDetail${k}`, scan])]);
    say(p.name, `[SHADER_REPLACEMENT_...]\nMATERIALS = ${p.name}\nSHADER = ksMultilayer_objsp_nm4\n${all.map((k, n) => `RESOURCE_${n} = txNormal${k}\nRESOURCE_TEXTURE_${n} = ${relief}`).join('\n')}\nFILL_MISSING_TEXTURES = 1\n`); return p.name; }
  make(p.name, p.cut ? 'ksPerPixelAT' : 'ksPerPixel', lift(p.gain || 1), p.cut ? { ksAlphaRef: 0.5 } : {}, [['txDiffuse', base]], p.cut ? { alphaTested: true } : {});
  if (p.night) say(p.name, `[MATERIAL_ADJUSTMENT_...]\nMATERIALS = ${p.name}\nKEY_0 = ksEmissive\nVALUE_0 = ${p.night.join(', ')}\nCONDITION = NIGHT_SMOOTH\n`);
  return p.name;
}
module.exports = { signs, readSigns, printOf, wear, opsOf, mark, damPicture, SHEET };
