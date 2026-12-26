// own.js: WHAT A SCENE SOMEBODY BROUGHT IN WEARS IN THE GAME: his own colours, pictures and shine, by the rules the hub's world goes by (rules.js), in shaders the plain game has. Pure: pictures are asked for.
//
//   openOwn({ picture, side }) -> own      picture(id, side) -> Promise of { width, height, rgba }, that picture no longer than `side` (side(id) says how long)
//     await own.wear(m) -> { name, at }    m: { name, colour: [r, g, b] linear, opacity, see: 'solid' | 'cut' | 'glass', cutoff, metal, rough, relief, glow: [r, g, b], pictures: { colour, shine, relief, glow } }, each picture an id or null.
//                                          at: null, the thing keeps its own uv; or a spot of the colours' picture, where every one of its points goes
//     own.materials(), own.textures()      for scene.js, when all is dressed
// THE SHADERS: solid and cut out, ksPerPixelMultiMap and ..._AT; see-through, ksPerPixelReflection, which is what the game's own tracks blend. A normal map's green points down in the game and up in Blender.
// NOT KEPT: a glow drawn by a picture shines evenly over the whole thing, by the picture's mean; glass does not bend what is behind it.
'use strict';
const { encodeDds } = require('../../texture/dds.js'), { openCells } = require('./cells.js'), { AMBIENT, DIFFUSE, shineOf, srgb, linear } = require('./rules.js');
const light = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], LIN = Float64Array.from({ length: 256 }, (_, i) => linear(i)), MAPS = 1024;
const dds = (name, img) => ({ name, data: Buffer.from(encodeDds(img)) });
const dot = (name, ...c) => { const rgba = new Uint8Array(64); for (let i = 0; i < 64; i++) rgba[i] = c[i & 3]; return dds(name, { width: 4, height: 4, rgba }); };

function openOwn({ picture, side = () => 4096 }) {
  const mats = new Map(), pics = new Map(), sheets = [openCells()], sheetName = (i) => `env_colours_${i}.dds`, homes = new Map();
  const keep = (key, make) => { if (!pics.has(key)) pics.set(key, make(`env_${pics.size}.dds`)); return pics.get(key).name; };
  const flat = () => keep('flat', (n) => dot(n, 128, 128, 255, 255)), white = () => keep('white', (n) => dot(n, 255, 255, 255, 255)), grey = () => keep('grey', (n) => dot(n, 128, 128, 128, 255));
  const spot = (colour) => { const k = colour.map(srgb).join(); if (!homes.has(k)) { let i = sheets.length - 1; if (sheets[i].count >= 1024) { sheets.push(openCells()); i++; } homes.set(k, { sheet: i, at: sheets[i].spot(colour.map((v) => Math.min(1, Math.max(0, v)))) }); } return homes.get(k); };
  const drawn = async (key, id, most, paint) => { if (!pics.has(key)) { const img = await picture(id, Math.min(most, side(id))), out = paint(img); if (!pics.has(key)) pics.set(key, dds(`env_${pics.size}.dds`, out)); } return pics.get(key).name; };
  const says = new Map(), meanOf = async (id) => { if (!says.has(id)) { const { rgba } = await picture(id, 64), s = [0, 0, 0]; for (let i = 0; i < rgba.length; i += 4) for (let k = 0; k < 3; k++) s[k] += LIN[rgba[i + k]]; says.set(id, s.map((v) => v / (rgba.length / 4))); } return says.get(id); };

  async function wear(m) {
    const p = m.pictures, solid = m.see === 'solid', strong = Math.max(...m.glow); let colour = m.colour, gain = 1 - 0.5 * m.metal * (p.shine ? 0.5 : 1), glow = [0, 0, 0], base, at = null, sheet = null;
    if (strong > 0 && p.glow) { const s = await meanOf(p.glow); glow = m.glow.map((v, k) => v * s[k]); } else if (strong > 0 && p.colour) glow = m.glow.slice();
    else if (strong > 0) { const hue = m.glow.map((v) => v / strong); gain *= Math.min(1, Math.max(0.05, light(colour) / Math.max(0.05, light(hue)))); colour = hue; glow = [strong, strong, strong]; }   // the colours' picture holds what it shines, since the game's glow is that picture's colour times a number
    const relit = light(m.colour);
    if (p.colour) {
      const f = [0, 1, 2].map((k) => Uint8Array.from(LIN, (v) => srgb(v * m.colour[k]))), a = solid ? null : m.opacity * (m.see === 'cut' ? 0.5 / Math.max(0.01, m.cutoff) : 1);   // the game cuts at a half
      base = await drawn(`c ${p.colour} ${f.map((l) => l[255])} ${a}`, p.colour, Infinity, ({ width, height, rgba }) => { const o = new Uint8Array(rgba.length); for (let i = 0; i < o.length; i += 4) { o[i] = f[0][rgba[i]]; o[i + 1] = f[1][rgba[i + 1]]; o[i + 2] = f[2][rgba[i + 2]]; o[i + 3] = a === null ? 255 : Math.min(255, Math.round(rgba[i + 3] * a)); } return { width, height, rgba: o }; });
    } else if (m.see === 'glass') { const c = [...colour.map(srgb), Math.round(255 * m.opacity)]; base = keep(`d ${c}`, (n) => dot(n, ...c)); } else { const s = spot(colour); at = s.at; sheet = s.sheet; base = sheetName(sheet); }

    let maps = white(), shine = shineOf(m.rough, m.metal, relit);
    if (p.shine && m.see !== 'glass') {   // green is how rough, blue how much a metal; the game wants strength, sharpness and mirroring, each a share of the material's number
      const table = new Map(), of = (g, b) => { const k = g >> 2 << 8 | b >> 2; let v = table.get(k); if (!v) table.set(k, v = shineOf(m.rough * g / 255, m.metal * b / 255, relit)); return v; }; let most = null;
      maps = await drawn(`s ${p.shine} ${m.rough} ${m.metal} ${relit}`, p.shine, MAPS, ({ width, height, rgba }) => { const n = rgba.length / 4, o = new Uint8Array(rgba.length), top = [1e-6, 1e-6, 1e-6, 1e-6]; for (let i = 0; i < n; i++) { const v = of(rgba[4 * i + 1], rgba[4 * i + 2]); for (let k = 0; k < 4; k++) if (v[k] > top[k]) top[k] = v[k]; }
        for (let i = 0; i < n; i++) { const v = of(rgba[4 * i + 1], rgba[4 * i + 2]); for (let k = 0; k < 3; k++) o[4 * i + k] = Math.round(255 * v[k === 2 ? 3 : k] / top[k === 2 ? 3 : k]); o[4 * i + 3] = 255; } says.set(`s ${p.shine} ${m.rough} ${m.metal} ${relit}`, top); return { width, height, rgba: o }; });
      most = says.get(`s ${p.shine} ${m.rough} ${m.metal} ${relit}`); shine = [...most, 5];
    }
    const relief = p.relief && m.see !== 'glass' ? await drawn(`n ${p.relief} ${m.relief}`, p.relief, Infinity, ({ width, height, rgba }) => { const o = new Uint8Array(rgba.length); for (let i = 0; i < o.length; i += 4) { const x = (rgba[i] / 127.5 - 1) * m.relief, y = -(rgba[i + 1] / 127.5 - 1) * m.relief, z = Math.max(0.05, rgba[i + 2] / 127.5 - 1), l = Math.hypot(x, y, z); o[i] = Math.round((x / l + 1) * 127.5); o[i + 1] = Math.round((y / l + 1) * 127.5); o[i + 2] = Math.round((z / l + 1) * 127.5); o[i + 3] = 255; } return { width, height, rgba: o }; }) : flat();

    const num = (v) => +v.toFixed(4), [spec, exp, square, glance, fast] = shine, look = { ksAmbient: num(AMBIENT * gain), ksDiffuse: num(DIFFUSE * gain), ksSpecular: num(spec), ksSpecularEXP: num(exp), ksEmissive: glow.map(num), ksAlphaRef: m.see === 'cut' ? 0.5 : 0, fresnelC: num(square), fresnelEXP: fast, fresnelMaxLevel: num(glance), isAdditive: 0 };
    const [shader, props, samplers] = m.see === 'glass' ? ['ksPerPixelReflection', look, [['txDiffuse', base]]]
      : [solid ? 'ksPerPixelMultiMap' : 'ksPerPixelMultiMap_AT', { ...look, nmObjectSpace: 0, useDetail: 0, detailUVMultiplier: 1, shadowBiasMult: 0, normalUVMultiplier: 0 }, [['txDiffuse', base], ['txNormal', relief], ['txMaps', maps], ['txDetail', grey()]]];
    const key = JSON.stringify([shader, props, samplers]);   // two that look alike are one: fewer things to draw
    if (!mats.has(key)) mats.set(key, { name: `env_${mats.size}_${String(at ? 'colours' : m.name || 'plain').replace(/[^A-Za-z0-9]+/g, '_').slice(0, 32)}`, shader, alphaBlend: m.see === 'glass' ? 1 : 0, alphaTested: m.see === 'cut', depthMode: m.see === 'glass' ? 1 : 0, props: Object.entries(props).map(([k, v]) => ({ name: k, value: [].concat(v) })), samplers: samplers.map(([k, texture], slot) => ({ name: k, slot, texture })), sheet });
    return { name: mats.get(key).name, at };
  }
  return { wear, materials: () => [...mats.values()].map(({ sheet, ...m }) => m), textures: () => { const used = new Set([...mats.values()].flatMap((m) => m.samplers.map((s) => s.texture))); return [...sheets.map((c, i) => dds(sheetName(i), c.picture())), ...pics.values()].filter((t) => used.has(t.name)); } };
}
module.exports = { openOwn };
