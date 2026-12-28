// index.js: THE HUB'S WORLD, DRESSED FOR THE GAME: which material each piece wears in a kn5, and what the track's settings say to the Shaders Patch.
//
//   openLook({ ground = 'b', rock = 'b', sand = 'blown' })  -> look
//     look.dress(pieces, colours)   pieces: worldplace.js's, each with its materialKey and uvs in metres; colours: { key: { colour } } as openPlace gives. -> { pieces, left, unknown }: the same pieces with their
//                                   uvs laid for the game and materialKey the NAME OF A MATERIAL of look.materials(); left: what does not go over, a row of table.js LEFT each; unknown: keys no row takes
//     look.land({ sheet, base, mask, span, gain, ground, rock })   -> { floor, wall, far }: names, for a sheet of the land (worldskin.js bake), and the gain it was painted with; ground, rock: another way than the look's own
//     look.road(kind, { half, out }) -> a name: 'kept' (tar somebody looks after: dark, its lines whole) | 'tar' (old) | 'earth', half its tar's width and how far its strip reaches; uv: u across the strip 0 to 1, v metres along / pictures.LONG
//     look.lap(picture, mask), look.leaves(picture) -> a name: worldlap.js's and worldleaf.js's pictures worn
//     look.wear(style, colour)      -> { name, at, metres }, for a piece that says its own kind: hand at and metres to cells.js layIn
//     look.materials() look.textures()  what was asked for so far, for scene.js. Ask when all is dressed
//     look.ini({ lamps, sky })      the text of extension/ext_config.ini; lamps: [{ at: [x, y, z], power }]
//     look.files()                  [{ name, data }] pictures, and the script of fx.js, that must lie beside ext_config.ini
//     look.own                      { make, say, need, file }: how fx.js lays its own materials, settings and pictures into the same track
//
// THE WAYS, side by side in the trial (trial.js); which is best is for the eye, in the game:
//   ground  a  ksMultilayer, the plain game's: scans from above, no relief        b  the same, its repeat hidden by the patch
//           c  ksMultilayer_fresnel_nm, which the patch makes ..._nm4: relief for each scan        d  the patch's own layered material with roughness
//   rock    a  ksMultilayer: the scan from above, drawn out down a wall      b  ksMultilayer_objsp, which the patch makes ..._nm4: the scan by the face's own metres at three sizes, with relief
//           c  ksPerPixelMultiMap_NMDetail: one scan, one size, with relief
// Every shader written into the kn5 is the plain game's own, so that without the patch, or where it does not know the name it is asked for, the track still loads and that plain look is what is left.
//   sand    blown  the wind's ripples painted in it (ripples.js), on ground a and b      plain  the scan as it is, which c and d always wear: a relief of their own lies over it
'use strict';
const SKIN = require('../worldskin.js'), PIC = require('./pictures.js'), WIND = require('./ripples.js'), { kindOf, KINDS } = require('./table.js'), { openCells, layIn, MULT } = require('./cells.js'), { WORLD, GLASS, BEAMS, endOf, lampOf, SHINE, lift } = require('./rules.js');
const TONE = SKIN.TONE, FLAT_N = 'look_flat_n.dds', LAYERS = [['R', 'sand'], ['G', 'gravel'], ['B', 'cliff'], ['A', 'clay']], NIGHT = 'NIGHT_SMOOTH';
const PLACED = { rock: 'scan:cliff', tar: 'scan:asphalt', earth: 'scan:gravel' };   // a place's own rock and its bits of road are pieces like any other: the scan, in the thing's colour
const SIZES = [[163, 75, 'broad'], [31, 75, 'mid'], [6.1, 65, 'grain'], [1.83, 40, 'grain']];   // rock b: metres of a repeat, its share of 255, and which of rockOf's pictures: the three the hub lays one over the other, and the scan's own
const EASED = lift(1.5);   // the ring's marble is brighter than its colour by so much in the hub, most of all in its own shade (roadside/ring/marble.js eased)

function openLook({ ground = 'b', rock = 'b', sand = 'blown' } = {}) {
  if (!['blown', 'plain'].includes(sand)) throw new Error(`look: no sand is called "${sand}"`);
  const cells = openCells(), mats = new Map(), pics = new Map(), files = new Map(), says = [], CELLS = 'look_cells.dds';
  const need = (...list) => { for (const t of list) pics.set(t.name, t); return list.map((t) => t.name); }, flat = () => need(PIC.plainOf(FLAT_N, 128, 128, 255, 255))[0], white = () => need(PIC.plainOf('look_white.dds', 255, 255, 255, 255))[0], half = () => need(PIC.plainOf('look_half.dds', 128, 128, 128, 0))[0];
  const make = (name, shader, gain, props, samplers, more = {}) => { if (!mats.has(name)) mats.set(name, { name, shader, alphaBlend: 0, alphaTested: false, depthMode: 0, props: Object.entries({ ksAmbient: WORLD.ambient * gain, ksDiffuse: WORLD.diffuse * gain, ksSpecular: 0, ksSpecularEXP: 1, ksEmissive: [0, 0, 0], ksAlphaRef: 0, ...props }).map(([k, v]) => ({ name: k, value: [].concat(v) })), samplers: samplers.map(([k, texture, slot], i) => ({ name: k, slot: slot === undefined ? i : slot, texture })), ...more }); return name; };
  const say = (what, text) => { if (!says.some((s) => s[0] === what)) says.push([what, text]); };
  // the one shader of all that is built: a colour, a scan over it, its relief, its shine
  const many = (name, base, scan, shine, detail = MULT, gain = 1, more = {}) => { const [spec, exp, c, most, e] = SHINE[shine], [d, n] = scan ? need(...PIC.scanOf(scan)) : [half(), flat()];
    return make(name, 'ksPerPixelMultiMap_NMDetail', gain / TONE, { ksSpecular: spec, ksSpecularEXP: exp, fresnelC: c, fresnelEXP: e, fresnelMaxLevel: most, isAdditive: 0, useDetail: 1, detailUVMultiplier: detail, shadowBiasMult: 0, detailNormalBlend: scan ? 1 : 0 }, [['txDiffuse', base], ['txNormal', flat()], ['txMaps', white()], ['txDetail', d], ['txNormalDetail', n]], more); };

  const layered = (shader, four) => `SHADER = ${shader}\n${LAYERS.map(([k], n) => `RESOURCE_${n} = txNormal${k}\nRESOURCE_TEXTURE_${n} = ${/\.dds$/.test(four[n]) ? four[n] : need(PIC.scanOf(four[n])[1])[0]}`).join('\n')}\nFILL_MISSING_TEXTURES = 1\n${LAYERS.map(([k]) => `PROP_... = tilingFix${k}, 1\n`).join('')}`;

  function wear(style, colour) {
    const [way, scan] = style.split(':'), at = way === 'net' || way === 'water' ? null : cells.spot(colour);
    if (way === 'scan') return { name: many(`look_${scan}`, CELLS, scan, SHINE[scan] ? scan : 'none'), at, metres: PIC.metresOf(scan) };
    // the dry lake's floor: its own picture from above, its repeat hidden by the patch as the land's is
    if (way === 'lake') { const name = 'look_lakebed', all = need(PIC.plainOf('look_all_red.dds', 255, 0, 0, 0))[0], own = need(PIC.lake())[0]; make(name, 'ksMultilayer', 1, { ...Object.fromEntries(LAYERS.map(([k]) => [`mult${k}`, 1 / WIND.PLATES])), magicMult: 1 / TONE }, [['txDiffuse', CELLS], ['txMask', all], ...LAYERS.map(([k]) => [`txDetail${k}`, own])]); say(name, `[SHADER_REPLACEMENT_...]\nMATERIALS = ${name}\nPROP_... = ksAlphaRef, -193\n`); return { name, at, metres: null }; }
    if (way === 'plain') return { name: many('look_plain', CELLS, null, 'none'), at, metres: null };
    if (['metal', 'glass', 'mirror'].includes(way)) return { name: many(`look_${way}`, CELLS, null, way), at, metres: null };
    if (way === 'marble' || way === 'marble_cut') return { name: many(`look_${way}`, CELLS, way, 'marble', MULT, EASED), at, metres: PIC.metresOf(way) };
    if (way === 'leaf') return { name: make('look_leaf', 'ksPerPixel', lift(1.25), {}, [['txDiffuse', CELLS]]), at, metres: null };   // a little more than its share: light comes through a leaf
    if (way === 'glow') { const name = make('look_glow', 'ksPerPixel', 1, {}, [['txDiffuse', CELLS]]);
      say('glow', `[MATERIAL_ADJUSTMENT_...]\nMATERIALS = ${name}\nKEY_0 = ksEmissive\nVALUE_0 = ${GLASS}, ${GLASS}, ${GLASS}\nCONDITION = ${NIGHT}\n\n[Material_DistantEmissive]\nMaterials = ${name}\nDotMaxDistance = 12000\n`); return { name, at, metres: null }; }
    if (way === 'net') return { name: make('look_net', 'ksPerPixelAT', 1, { ksAlphaRef: 0.5 }, [['txDiffuse', need(PIC.weave())[0]]], { alphaTested: true }), at, metres: 0.6 };
    if (way === 'water') { const c = colour.map((v) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055))), base = need(PIC.plainOf(`look_water_${c.join('_')}.dds`, ...c, 255))[0], name = many(`look_water_${c.join('_')}`, base, null, 'water', 1);   // its colour is the picture's mean: the patch reads the smallest size of it
      say(name, `[Material_Water]\nMaterials = ${name}\nType = LAKE\n`); return { name, at, metres: null }; }
    throw new Error(`look: no way to wear "${style}"`);
  }

  // rock throws its shade with both its sides: from its lit side alone the shade starts a little way off the wall and a thin edge lets light through
  const BOTH = 'DOUBLE_FACE_SHADOW_BIASED = 1\n';
  function land({ sheet, base, mask, span, gain = 1, ground: g = ground, rock: r = rock }) {
    const blown = sand === 'blown' && 'ab'.includes(g);
    need(base, mask); if (blown) need(PIC.blown(), PIC.clay()); const M = SKIN.materials({ name: sheet, baseTexture: base.name, maskTexture: mask.name, span, gain, light: WORLD }), lay = (name, m) => { mats.set(name, { ...m, name }); return name; }, scans = () => need(...M.scans);
    const four = LAYERS.map(([k, n]) => [`txDetail${k}`, `world_${n}.dds`]), mults = Object.fromEntries(LAYERS.map(([k, n]) => [`mult${k}`, 1 / SKIN.REPEAT[n]]));
    const out = {};
    const floor = !blown ? M.floor : { ...M.floor, props: M.floor.props.map((p) => (/^mult[RA]$/.test(p.name) ? { ...p, value: [1 / WIND.SIDE] } : p)), samplers: M.floor.samplers.map((s) => (s.name === 'txDetailR' ? { ...s, texture: PIC.blown().name } : s.name === 'txDetailA' ? { ...s, texture: PIC.clay().name } : s)) };
    if (g === 'a') { scans(); out.floor = lay(`${sheet}_ground_a`, floor); }
    else if (g === 'b') { scans(); out.floor = lay(`${sheet}_ground_b`, floor); say(out.floor, `[SHADER_REPLACEMENT_...]\nMATERIALS = ${out.floor}\nPROP_... = ksAlphaRef, -193\n`); }
    else if (g === 'c') { scans(); out.floor = make(`${sheet}_ground_c`, 'ksMultilayer_fresnel_nm', 1, { ...mults, magicMult: 1 / TONE, fresnelC: 0, fresnelEXP: 5, fresnelMaxLevel: 0, tarmacSpecularMultiplier: 0, detailNMMult: [1, 1] }, [['txDiffuse', base.name], ['txMask', mask.name], ...four, ['txDetailNM', flat(), 21]]);
      say(out.floor, `[SHADER_REPLACEMENT_...]\nMATERIALS = ${out.floor}\n${layered('ksMultilayer_fresnel_nm4', LAYERS.map((l) => l[1]))}`); }
    else if (g === 'd') { scans(); out.floor = lay(`${sheet}_ground_d`, M.floor); const own = LAYERS.map(([k, n]) => { const p = PIC.packed(n); files.set(p.albedo.name, p.albedo); files.set(p.rest.name, p.rest); return `Texture${k}AlbedoAO = ${p.albedo.name}\nTexture${k}NmMeRo = ${p.rest.name}\nMult${k} = ${1 / SKIN.REPEAT[n]}`; }), f = PIC.plainOf(FLAT_N, 128, 128, 255, 255); for (const t of [base, mask, f]) files.set(t.name, t);
      say(out.floor, `[Material_PBR_Multilayer]\nMaterials = ${out.floor}\nTextureAlbedo = ${base.name}\nTextureMask = ${mask.name}\nTextureNormal = ${f.name}\nDXT5NMNormalMap = 0\n${own.join('\n')}\nMagicMult = ${1 / TONE}\nNormalizeMask = 1\nApplyTilingFix = 1\nPerceptualRoughness = 1\nSceneryAO = 1\n`); }
    else throw new Error(`look: no way "${g}" to lay the ground`);
    if (r === 'a') { scans(); out.wall = lay(`${sheet}_rock_a`, M.floor); }
    else if (r === 'b') { const m = need(PIC.plainOf('look_rock_mask.dds', ...SIZES.map((s) => s[1])))[0], rock = PIC.rockOf(), [relief] = need(rock.relief), cliffs = SIZES.map((s) => need(rock[s[2]])[0]);
      out.wall = make(`${sheet}_rock_b`, 'ksMultilayer_objsp', gain, { ...Object.fromEntries(LAYERS.map(([k], i) => [`mult${k}`, [span / SIZES[i][0], span / SIZES[i][0]]])), magicMult: 1 / TONE }, [['txDiffuse', base.name], ['txMask', m], ...LAYERS.map(([k], i) => [`txDetail${k}`, cliffs[i]])]);
      say(out.wall, `[SHADER_REPLACEMENT_...]\nMATERIALS = ${out.wall}\n${layered('ksMultilayer_objsp_nm4', [relief, relief, relief, relief])}${BOTH}`); }
    else if (r === 'c') { scans(); out.wall = lay(`${sheet}_rock_c`, M.wall); }
    else throw new Error(`look: no way "${r}" to lay the rock`);
    out.far = lay(`${sheet}_far`, M.far); say(out.far, `[SHADER_REPLACEMENT_...]\nMATERIALS = ${out.far}\n${BOTH}`); return out;
  }
  // a road's strip is far longer than wide, so its grain needs a number for each way: the same shader as rock b
  const road = (kind, { half: h, out }) => { const [t, m] = PIC.roadOf(kind, { half: h, out }), scans = [kind === 'earth' ? 'gravel' : 'asphalt', 'sand'], four = [scans[0], scans[1], scans[1], scans[1]], name = `look_road_${kind}_${h}`; need(t, m);
    make(name, 'ksMultilayer_objsp', 1, { ...Object.fromEntries(LAYERS.map(([k], n) => [`mult${k}`, [2 * out / PIC.metresOf(four[n]), PIC.LONG / PIC.metresOf(four[n])]])), magicMult: 1 / TONE }, [['txDiffuse', t.name], ['txMask', m.name], ...LAYERS.map(([k], n) => [`txDetail${k}`, need(PIC.scanOf(four[n])[0])[0]])]);
    say(name, `[SHADER_REPLACEMENT_...]\nMATERIALS = ${name}\n${layered('ksMultilayer_objsp_nm4', four)}`); return name; };

  // a race track's tar (worldlap.js): its picture by the mesh's uv, the grain from above, for the tar is cut and its uvs run at no one size
  const lap = (t, m) => { need(t, m); return make('look_lap', 'ksMultilayer', 1, { multR: 1 / PIC.metresOf('asphalt'), multG: 1 / PIC.metresOf('sand'), multB: 1 / PIC.metresOf('sand'), multA: 1 / PIC.metresOf('sand'), magicMult: 1 / TONE }, [['txDiffuse', t.name], ['txMask', m.name], ...LAYERS.map(([k], n) => [`txDetail${k}`, need(PIC.scanOf(n ? 'sand' : 'asphalt')[0])[0]])]); };
  // a yard (worldyard.js): its picture by the mesh's uv, the road's own grain and relief from above
  const yard = (kind, name, t, m) => { const four = [kind === 'earth' ? 'gravel' : 'asphalt', 'sand', 'sand', 'sand']; need(t, m);
    make(name, 'ksMultilayer', 1, { ...Object.fromEntries(LAYERS.map(([k], n) => [`mult${k}`, 1 / PIC.metresOf(four[n])])), magicMult: 1 / TONE }, [['txDiffuse', t.name], ['txMask', m.name], ...LAYERS.map(([k], n) => [`txDetail${k}`, need(PIC.scanOf(four[n])[0])[0]])]); return name; };
  // cards that are cut to a leaf's outline by the picture's holes
  const leaves = (t) => make('look_leaf_cut', 'ksPerPixelAT', lift(1.6), { ksAlphaRef: 0.5 }, [['txDiffuse', need(t)[0]]], { alphaTested: true });

  function dress(pieces, colours = {}) {
    const out = [], left = new Map(), unknown = new Set();
    for (const p of pieces) { const row = kindOf(p.materialKey); if (!row) { unknown.add(p.materialKey); continue; } if (!row.style) { left.set(row.id, row); continue; }
      if (['ground', 'far'].includes(row.style)) throw new Error(`look: ${p.materialKey} is ${row.is}: ask land() for it`);
      const told = colours[p.materialKey], colour = told && Array.isArray(told.colour) ? told.colour : row.colour, w = wear(PLACED[row.style] || row.style, colour), own = w.at ? layIn(p, w.at, w.metres) : { positions: p.positions, normals: p.normals, uvs: Float32Array.from(p.uvs, (v) => v / (w.metres || 1)), indices: p.indices };
      out.push({ ...p, ...own, materialKey: w.name, kind: row.id, clear: false }); }
    return { pieces: out, left: [...left.values()], unknown: [...unknown] };
  }
  const textures = () => { const wanted = new Set([...mats.values()].flatMap((m) => m.samplers.map((s) => s.texture))); if (wanted.has(CELLS)) pics.set(CELLS, PIC.tex(CELLS, cells.picture())); for (const m of [...wanted]) if (!pics.has(m)) throw new Error(`look: no picture ${m}`); return [...pics.values()]; };
  // lamps: a wide warm cone under each head, no shadow of its own (the patch has room for 31 in all); it is let go where it is a speck
  const lampsIni = (lamps) => (lamps.length ? `[LIGHT_SERIES_...]\nDESCRIPTION = street lamps\n${lamps.map(({ at }, i) => `POSITION_${i} = ${at.map((v) => v.toFixed(2)).join(', ')}`).join('\n')}\nDIRECTION = 0, -1, 0\nSPOT = 150\nSPOT_SHARPNESS = 0.2\nRANGE = 24\nRANGE_GRADIENT_OFFSET = 0.1\nDIFFUSE_CONCENTRATION = 0.85\nCOLOR = ${lampOf([1, 0.66, 0.33], 2.6).join(', ')}\nFADE_AT = ${endOf(24).at}\nFADE_SMOOTH = ${endOf(24).smooth}\nSHADOWS = 0\nCONDITION = ${NIGHT}\n` : '');
  const ini = ({ lamps = [], bounced = false } = {}) => { for (const { at } of lamps) if (!at.every(Number.isFinite)) throw new Error('look: a lamp hangs nowhere');
    return ['; written by the track builder: how the hub\'s world looks in the game', '[INCLUDE]\nINCLUDE = common/conditions.ini, common/materials_track.ini, common/materials_pbr.ini\n', `[LIGHTING]\nBOUNCED_LIGHT_MULT = ${bounced ? '1, 1, 1, 1' : '0, 0, 0, 0'}\nLIT_MULT = ${BEAMS}\nCAR_LIGHTS_LIT_MULT = ${BEAMS}\n`, ...says.map((s) => s[1]), lampsIni(lamps)].filter(Boolean).join('\n').replace(/\n/g, '\r\n'); };
  const file = (f) => { files.set(f.name, f); };
  return { dress, land, road, lap, yard, leaves, wear, ini, textures, own: { make, say, need, file, many }, TONE, materials: () => [...mats.values()], files: () => [...files.values()], cells };
}
module.exports = { openLook, layIn, kindOf, KINDS, TONE, SIZES, NIGHT };
