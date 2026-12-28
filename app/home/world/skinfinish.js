// app/home/world/skinfinish.js: HOW A SKIN'S PAINT SHINES, read from the skin itself: the ext_config.ini in its folder, which Paint writes (src/paint/skin/finish.js) and the
// game's shader patch reads. Paint and the hub take their numbers from FINISH, here, so a car looks the same in both. No page and no card: a test runs it as it is.
//
//   finishesOf(text) -> Map(a material's name, lowercase -> its kind)     only the kinds of FINISH; what else a maker's file holds is left as it was, and no error
//   finished(set, finishes, names)   the materials of a skin, each given its finish. What it had by the model alone is kept in userData.plain, for Paint to take the finish off again
/** What a kind of finish is here, as near as this material comes to the game's. */
export const FINISH = Object.freeze({
  gloss: { roughness: 0.38, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04 }, matte: { roughness: 0.85, metalness: 0, clearcoat: 0.0001, clearcoatRoughness: 1 },
  metallic: { roughness: 0.34, metalness: 0.7, clearcoat: 1, clearcoatRoughness: 0.04 }, pearl: { roughness: 0.22, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.02 }, chrome: { roughness: 0.03, metalness: 1, clearcoat: 1, clearcoatRoughness: 0.02 },
});
const KIND = { solid: 'gloss', matte: 'matte', metallic: 'metallic', pearl: 'pearl', chrome: 'chrome' };   // the patch's word -> ours

export function finishesOf(text) {
  const out = new Map(); let kind = null;
  for (const raw of String(text).replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = raw.replace(/;.*$/, '').trim(), section = line.match(/^\[\s*(.*?)\s*\]$/);
    if (section) { const m = section[1].match(/^Material_CarPaint_(\w+)$/i); kind = m ? KIND[m[1].toLowerCase()] || null : null; continue; }
    const list = kind && line.match(/^CarPaintMaterial\s*=(.*)$/i); if (list) for (const name of list[1].split(',')) if (name.trim()) out.set(name.trim().toLowerCase(), kind);
  }
  return out;
}

export function finished(set, finishes, names) {
  set.forEach((m, k) => { const kind = finishes.get(String(names[k] || '').toLowerCase()); if (!kind) return; const plain = {}; for (const q in FINISH[kind]) plain[q] = m[q]; m.userData.plain = plain; Object.assign(m, FINISH[kind]); });
  return set;
}
