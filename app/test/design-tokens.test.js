// design-tokens.test.js: node --test app/test/design-tokens.test.js
// A page beside the builder (the T-180 HUB, app/home) reads as the same program: it draws with the builder's tokens and leaves the builder's
// controls as the builder styles them (DESIGN.md, "Any new page … follows these rules"; his 2026-12-09 04:43, "copy the exact same design
// philosophy from track builder so that it looks like the same program"). Stated first, each failure naming file:line:
//   1 · no raw colour: a #hex, rgb()/hsl()/color()… or a named colour, except as the fallback inside var(--token, …) (DESIGN.md §1)
//   2 · no token the builder does not have, and no custom property the hub defines itself, but the layout-only ones named in LAYOUT_VARS (§1)
//   3 · no one-off size: font-size from the stated scale, weights in use, the three faces, corners from the one scale (§2, §4; spec §1, §3)
//   4 · no restyled builder control: a hub rule whose selector ends in a builder control may lay it out, never set its colour, background,
//       border, corner, font or shadow (§5, §7)
//   5 · no glow, and no focus mark but the builder's ring (§4; spec §5)
// THE BUILDER'S VOCABULARY is read from app/lib/tokens.css when it exists (the shared :root, ruled 2026-12-09 for both pages), else from
// app/index.html's :root, plus every token a skin (app/themes/*.css) sets. THE HUB'S STYLE is read as written: app/home/*.css, the <style>
// blocks and style="" attributes of app/home/*.html, and the .style.cssText / .style.<prop> / .style.setProperty strings of app/home/*.js, and the same in
// each page's own folder under app/home (drive/, settings/).
// Not read: a style set from a computed expression (a ternary, a variable), and the text of a <style> element a script makes.
// Not checked: spacing (the builder has none to hold a page to, by the spec's §7) and the words (DESIGN.md §6 is for a reader's eye).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const ADIR = process.env.APP_DIR || path.join(__dirname, '..');
const HOME = path.join(ADIR, 'home');

/** The custom properties a hub page may define itself: layout only, never a colour, a face or a corner. Each one is named and says why. */
const LAYOUT_VARS = new Set([
  '--slab-h',   // a slanted control's own height, which the hub look's --slab clip-path reads (app/themes/hub.css); a length, set per control
]);
/** The builder's controls (DESIGN.md §5): a selector ending in one of these is the builder's to style */
const CONTROL_TAGS = /^(button|input|select|textarea|summary|option|h3)$/;
const CONTROL_CLASSES = ['more', 'more-menu', 'menu-row', 'menu-check', 'menu-pick', 'pickers', 'picker', 'actions', 'head', 'message', 'panel-error', 'empty',
  'placeholder', 'ask-veil', 'ask-card', 'ask-row', 'ask-main', 'ask-quiet', 'bar'];
/** What restyles a control (as against laying it out) */
const RESTYLE = /^(color|background(-color|-image)?|border|border-(top|right|bottom|left)|border(-(top|right|bottom|left))?-(color|style)|border(-(top|bottom)-(left|right))?-radius|font|font-(family|size|weight|style)|box-shadow|text-shadow|accent-color)$/;
const SIZES = new Set([11, 12, 16, 18, 24]);            // DESIGN.md §2, app/index.html :88
const WEIGHTS = new Set([300, 400, 500, 600, 700]);      // DESIGN.md §2, the weights in use
const FACES = /^var\(--(display|body|mono)\)$/;
const NAMED = new Set(('aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral ' +
  'cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred ' +
  'darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite ' +
  'forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen ' +
  'lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray ' +
  'lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue ' +
  'mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid ' +
  'palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon ' +
  'sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white ' +
  'whitesmoke yellow yellowgreen').split(' '));
const COLOUR_PROP = /^(--.*|color|background.*|border.*|outline.*|.*shadow|fill|stroke|caret-color|accent-color|column-rule.*|text-decoration.*|text-emphasis.*)$/;

// ---- reading ------------------------------------------------------------------------------------------------------------------------------

const blank = (s) => s.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));   // comments out, line numbers kept
const lineAt = (s, i) => s.slice(0, i).split('\n').length;

/** every declaration in a CSS text: { at, sel, prop, value } (the innermost rule, so an @media block's rules are read too); `first` is the text's first line */
function cssDecls(file, css, first = 1) {
  const out = [], src = blank(css);
  for (const r of src.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sel = r[1].trim().replace(/\s+/g, ' '), body0 = r.index + r[1].length + 1;
    let off = 0;
    for (const d of r[2].split(';')) {
      const i = d.indexOf(':');
      if (i >= 0 && d.slice(0, i).trim()) out.push({ at: `${file}:${first - 1 + lineAt(src, body0 + off + d.search(/\S/))}`, sel, prop: d.slice(0, i).trim().toLowerCase(), value: d.slice(i + 1).replace(/!important/, '').trim() });
      off += d.length + 1;
    }
  }
  return out;
}
/** declarations in one inline style text (an attribute, a cssText), all on the line given */
const inlineDecls = (at, sel, text) => text.split(';').map((d) => d.trim()).filter((d) => d.includes(':')).map((d) => ({ at, sel, prop: d.slice(0, d.indexOf(':')).trim().toLowerCase(), value: d.slice(d.indexOf(':') + 1).replace(/!important/, '').trim() }));

/** The hub's style as written, every declaration with its file:line. [] when the tree has no app/home */
// A page's own folder (app/home/drive/, app/home/settings/; L318) is read too, its files named home/<folder>/<file>; before D707 a folder here threw EISDIR
function hubDecls(dir = HOME, sub = '') {
  if (!fs.existsSync(dir)) return null;
  const out = [], rel = (f) => `home/${sub}${f}`;
  // AMENDED (D707, pane E): the hub's pages may live in sub-folders (app/home/settings/, L318); a folder was read as a file (EISDIR, the
  // whole file crashed), so the walk now descends and holds every sub-page's style to the same rules
  for (const f of fs.readdirSync(dir).sort()) {
    if (fs.statSync(path.join(dir, f)).isDirectory()) { out.push(...hubDecls(path.join(dir, f), `${sub}${f}/`)); continue; }
    const text = fs.readFileSync(path.join(dir, f), 'utf8');
    if (f.endsWith('.css')) out.push(...cssDecls(rel(f), text));
    else if (f.endsWith('.html')) {
      for (const m of text.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)) out.push(...cssDecls(rel(f), m[1], lineAt(text, m.index + m[0].indexOf('>') + 1)));
      for (const m of text.matchAll(/<([a-zA-Z][\w-]*)\b[^>]*?\sstyle\s*=\s*(["'])([\s\S]*?)\2/g)) out.push(...inlineDecls(`${rel(f)}:${lineAt(text, m.index)}`, m[1].toLowerCase(), m[3]));
    } else if (f.endsWith('.js')) {
      const src = text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' ')).replace(/(^|[^:\\])\/\/[^\n]*/g, '$1');
      for (const m of src.matchAll(/\.style\.cssText\s*\+?=\s*(`[^`]*`|'[^']*'|"[^"]*")/g)) out.push(...inlineDecls(`${rel(f)}:${lineAt(src, m.index)}`, '(script)', m[1].slice(1, -1).replace(/\$\{[^}]*\}/g, '')));
      for (const m of src.matchAll(/\.style\.([a-zA-Z]+)\s*=\s*(`[^`]*`|'[^']*'|"[^"]*")/g)) if (m[1] !== 'cssText') out.push({ at: `${rel(f)}:${lineAt(src, m.index)}`, sel: '(script)', prop: m[1].replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`), value: m[2].slice(1, -1).replace(/\$\{[^}]*\}/g, '0') });
      for (const m of src.matchAll(/\.style\.setProperty\(\s*(['"`])([^'"`]+)\1\s*,\s*(`[^`]*`|'[^']*'|"[^"]*")/g)) out.push({ at: `${rel(f)}:${lineAt(src, m.index)}`, sel: '(script)', prop: m[2].trim(), value: m[3].slice(1, -1) });
    }
  }
  return out;
}

/** The builder's vocabulary: { names, from } — the custom properties of the shared tokens (tokens.css, else index.html's :root) and of every skin */
function builderTokens(adir = ADIR) {
  const names = new Set(), from = [];
  const add = (css) => { for (const m of blank(css).matchAll(/(--[\w-]+)\s*:/g)) names.add(m[1]); };
  const shared = path.join(adir, 'lib', 'tokens.css');
  if (fs.existsSync(shared)) { add(fs.readFileSync(shared, 'utf8')); from.push('lib/tokens.css'); }
  else {
    const html = fs.readFileSync(path.join(adir, 'index.html'), 'utf8'), style = (/<style>([\s\S]*?)<\/style>/.exec(html) || [, ''])[1];
    for (const m of blank(style).matchAll(/:root\s*\{([^{}]*)\}/g)) add(m[1]);
    from.push('index.html :root');
  }
  const themes = path.join(adir, 'themes');
  for (const f of fs.existsSync(themes) ? fs.readdirSync(themes).filter((x) => x.endsWith('.css')).sort() : []) { add(fs.readFileSync(path.join(themes, f), 'utf8')); from.push(`themes/${f}`); }
  return { names, from };
}

// ---- the rules: each takes the declarations and returns its failures as "file:line sel { prop: value }: why" ------------------------------

const say = (d, why) => `${d.at} ${d.sel} { ${d.prop}: ${d.value} }: ${why}`;
/** the value with every var(--x, fallback) taken out whole (balanced brackets), and url(…) too */
function withoutVars(v) {
  let out = '', i = 0;
  while (i < v.length) {
    const j = v.indexOf('var(', i), k = v.indexOf('url(', i), n = [j, k].filter((x) => x >= 0).sort((a, b) => a - b)[0];
    if (n === undefined) { out += v.slice(i); break; }
    out += v.slice(i, n) + ' ';
    let depth = 0, p = n + 3;
    for (; p < v.length; p++) { if (v[p] === '(') depth++; else if (v[p] === ')' && --depth === 0) break; }
    i = p + 1;
  }
  return out;
}
/** split a value at its top-level spaces or commas */
function parts(v, sep = /[\s,/]/) {
  const out = []; let depth = 0, cur = '';
  for (const ch of v) { if (ch === '(') depth++; if (ch === ')') depth--; if (depth === 0 && sep.test(ch)) { if (cur) out.push(cur); cur = ''; } else cur += ch; }
  if (cur) out.push(cur);
  return out;
}

function rawColours(decls) {
  const bad = [];
  for (const d of decls) {
    const v = withoutVars(d.value);
    const lit = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^)]*\)/.exec(v);
    const word = COLOUR_PROP.test(d.prop) ? (v.match(/(?<![\w-])[a-zA-Z]+(?![\w(-])/g) || []).find((w) => NAMED.has(w.toLowerCase())) : undefined;
    if (lit || word) bad.push(say(d, `a raw colour (${lit ? lit[0] : word}); a colour is a token (app/themes, the shared :root), here only as var(--token, fallback)`));
  }
  return bad;
}
function unknownTokens(decls, names) {
  const bad = [];
  for (const d of decls) {
    if (d.prop.startsWith('--') && !LAYOUT_VARS.has(d.prop)) bad.push(say(d, `the page defines ${d.prop} itself; a token is added to the builder's first (DESIGN.md: "add a token here first")`));
    for (const m of d.value.matchAll(/var\(\s*(--[\w-]+)/g)) if (!names.has(m[1]) && !LAYOUT_VARS.has(m[1])) bad.push(say(d, `${m[1]} is no token of the builder's`));
  }
  return bad;
}
const pxOf = (s) => { const m = /^(\d+(?:\.\d+)?)px$/.exec(s); return m ? Number(m[1]) : null; };
const okSize = (s) => s === 'inherit' || /^var\(--[\w-]+\)$/.test(s) || SIZES.has(pxOf(s));
const okWeight = (s) => s === 'inherit' || /^var\(--[\w-]+\)$/.test(s) || WEIGHTS.has(Number(s));
const okFace = (s) => s === 'inherit' || FACES.test(s.trim());
function okCorner(s) {
  if (/^(0|0px|50%|inherit)$/.test(s) || /^var\(--r[1-4]\)$/.test(s)) return true;
  return /^max\(\s*0(px)?\s*,\s*calc\(\s*var\(--r[1-4]\)\s*-\s*[^()]*(\([^()]*\))?[^()]*\)\s*\)$/.test(s);   // concentric: max(0px, calc(var(--rN) - pad))
}
function oneOffSizes(decls) {
  const bad = [];
  for (const d of decls) {
    if (d.prop === 'font-size' && !okSize(d.value)) bad.push(say(d, `font-size off the stated scale (${[...SIZES].join(', ')} px)`));
    if (d.prop === 'font-weight' && !okWeight(d.value)) bad.push(say(d, `a weight not in use (${[...WEIGHTS].join(', ')})`));
    if (d.prop === 'font-family' && !okFace(d.value)) bad.push(say(d, 'a face that is not var(--display), var(--body) or var(--mono)'));
    if (d.prop === 'font' && d.value !== 'inherit') {
      const m = /^(?:(?:italic|normal|small-caps)\s+)*(?:(\d{3}|var\([^)]*\))\s+)?(\S+?)(?:\/\S+)?\s+(.+)$/.exec(d.value);
      if (!m) bad.push(say(d, 'a font shorthand this test cannot read; write weight, size and face'));
      else {
        if (m[1] && !okWeight(m[1])) bad.push(say(d, `a weight not in use (${m[1]})`));
        if (!okSize(m[2])) bad.push(say(d, `font size off the stated scale (${m[2]})`));
        if (!okFace(m[3])) bad.push(say(d, `a face that is not var(--display), var(--body) or var(--mono) (${m[3]})`));
      }
    }
    if (/^border(-(top|bottom)-(left|right))?-radius$/.test(d.prop)) for (const p of parts(d.value, /[\s/]/)) if (!okCorner(p)) bad.push(say(d, `a corner off the one scale (${p}); var(--r1..--r4), 0, 50% or concentric (one capsule only, the builder's Export)`));
  }
  return bad;
}
function restyledControls(decls) {
  const bad = [];
  for (const d of decls) {
    if (!RESTYLE.test(d.prop) || d.sel === '(script)') continue;
    for (const one of d.sel.split(',')) {
      const last = one.trim().split(/\s*[>+~]\s*|\s+/).pop() || '';
      const tag = (/^([a-zA-Z][\w-]*)/.exec(last) || [])[1];
      const cls = CONTROL_CLASSES.find((c) => new RegExp(`\\.${c}(?![\\w-])`).test(last));
      if ((tag && CONTROL_TAGS.test(tag.toLowerCase())) || cls) bad.push(say(d, `restyles the builder's ${cls ? '.' + cls : tag} (${one.trim()}); a page lays it out, the builder styles it`));
    }
  }
  return bad;
}
/** a box-shadow or text-shadow value as layers { inset, x, y, blur, colour } (as theme.test.js reads them) */
function shadowLayers(value) {
  if (value === 'none') return [];
  return parts(value, /,/).map((l) => {
    const colour = (/(rgba?\([^)]*\)|hsla?\([^)]*\)|color-mix\(.*\)|var\([^)]*\)|#[0-9a-f]{3,8}\b|\b(black|white|transparent|currentColor)\b)/i.exec(l) || [''])[0];
    const nums = l.replace(colour, ' ').replace(/\binset\b/, ' ').trim().split(/\s+/).filter(Boolean).map((n) => parseFloat(n));
    return { inset: /\binset\b/.test(l), x: nums[0] || 0, y: nums[1] || 0, blur: nums[2] || 0, colour: colour.trim(), text: l.trim() };
  });
}
const blackAlpha = (c) => { const m = /^rgba?\(\s*0\s*,\s*0\s*,\s*0\s*(?:,\s*([\d.]+))?\s*\)$/.exec(c); return m ? (m[1] === undefined ? 1 : Number(m[1])) : (/^(#000|#000000|black)$/i.test(c) ? 1 : null); };
function glowsAndFocus(decls) {
  const bad = [];
  for (const d of decls) {
    if (/^(box-shadow|text-shadow)$/.test(d.prop)) for (const l of shadowLayers(d.value)) {
      if (l.blur > 0 && l.x === 0 && l.y === 0) bad.push(say(d, `a centred blur is a glow (${l.text}); the glow budget is 0 (spec §5)`));
      else if (d.prop === 'box-shadow' && !l.inset && l.blur > 0) { const a = blackAlpha(l.colour); if (a === null || a > 0.12 || l.blur > 12) bad.push(say(d, `a shadow is black, blur 12 px or less, alpha .12 or less (${l.text})`)); }
    }
    if (/^outline(-\w+)?$/.test(d.prop)) bad.push(say(d, 'focus is the builder\'s ring (2px solid var(--accent), 1 px off); a page sets no outline'));
  }
  return bad;
}

// ---- the rules, on small pages: each fires, and each passes what the builder itself writes -------------------------------------------------

const page = (css) => cssDecls('fixture.css', css);
const NAMES = new Set(['--bg', '--text', '--accent', '--r2', '--r3', '--menu-pad', '--display', '--body', '--hair']);

test('rule 1 names a raw colour by file:line, and lets a token and a token\'s fallback through', () => {
  assert.deepEqual(rawColours(page('.a { color: var(--text); background: color-mix(in srgb, var(--accent) 16%, transparent); border: 1px solid var(--hair, #24221f); }')), []);
  const bad = rawColours(page('.a { color: var(--text); }\n.b { background: #b0303a; }\n.c { border-color: rgba(8, 8, 7, .84); }\n.d { color: white; }'));
  assert.deepEqual(bad.map((b) => b.split(' ')[0]), ['fixture.css:2', 'fixture.css:3', 'fixture.css:4']);
});

test('rule 2 names an unknown token and a property the page defines, and lets a named layout variable through', () => {
  assert.deepEqual(unknownTokens(page('.a { --slab-h: 28px; height: var(--slab-h); color: var(--text); }'), NAMES), []);
  const bad = unknownTokens(page('.a { color: var(--select, var(--accent)); }\n:root { --live: #f00; }'), NAMES);
  assert.equal(bad.length, 2); assert.match(bad[0], /^fixture\.css:1 .*--select is no token/); assert.match(bad[1], /^fixture\.css:2 .*defines --live itself/);
});

test('rule 3 names a size, a weight, a face or a corner off the builder\'s scales, and passes the builder\'s own', () => {
  assert.deepEqual(oneOffSizes(page('.a { font: 400 12px var(--display); font-size: 16px; border-radius: var(--r2); }\n.b { border-radius: max(0px, calc(var(--r3) - var(--menu-pad))); }\n.c { border-radius: 50%; }')), []);
  const bad = oneOffSizes(page('.a { font: 600 13px var(--display); }\n.b { font-size: 28px; }\n.c { font-family: system-ui; }\n.d { border-radius: 999px; }\n.e { font-weight: 800; }'));
  assert.deepEqual(bad.map((b) => b.split(' ')[0]), ['fixture.css:1', 'fixture.css:2', 'fixture.css:3', 'fixture.css:4', 'fixture.css:5']);
});

test('rule 4 names a rule that restyles a builder control, and lets a page lay one out', () => {
  assert.deepEqual(restyledControls(page('.tabs button { width: 100%; margin-top: 4px; }\n.result dt { color: var(--dim); }')), []);
  const bad = restyledControls(page('#winctl button { border: 0; background: transparent; }\nh3 { color: var(--dim); }\n.state .ask-card { border-radius: var(--r3); }'));
  assert.deepEqual(bad.map((b) => b.split(' ')[0]), ['fixture.css:1', 'fixture.css:1', 'fixture.css:2', 'fixture.css:3']);
});

test('rule 5 names a glow, a heavy shadow and a page\'s own focus mark, and passes the builder\'s small neutral shadow', () => {
  assert.deepEqual(glowsAndFocus(page('.a { box-shadow: inset 0 1px 0 var(--hair), 0 2px 3px rgba(0, 0, 0, .12), 0 6px 12px rgba(0, 0, 0, .10); }')), []);
  const bad = glowsAndFocus(page('.a { box-shadow: 0 0 12px var(--accent); }\n.b { box-shadow: 0 18px 60px rgba(0, 0, 0, .6); }\n.c:focus { outline: 1px dashed var(--accent); }'));
  assert.deepEqual(bad.map((b) => b.split(' ')[0]), ['fixture.css:1', 'fixture.css:2', 'fixture.css:3']);
});

test('the hub\'s style is read from all three places: a stylesheet, an HTML page\'s <style> and style="", and a script\'s style strings', (t) => {
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 't180-design-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'a.css'), '/* a comment\n */\n.x { color: #fff; }\n');
  fs.writeFileSync(path.join(dir, 'b.html'), '<html>\n<style>\n.y { color: red; }\n</style>\n<button style="background: #000">\n');
  fs.writeFileSync(path.join(dir, 'c.js'), 'const a = 1;\nel.style.cssText = `color:#123;${X}`;\nel.style.borderColor = \'#abc\';\nel.style.setProperty(\'--own\', \'2px\');\n');
  fs.mkdirSync(path.join(dir, 'page')); fs.writeFileSync(path.join(dir, 'page', 'd.css'), '.z { background: #0f0; }\n');
  const decls = hubDecls(dir);
  assert.deepEqual(rawColours(decls).map((b) => b.split(' ')[0]), ['home/a.css:3', 'home/b.html:3', 'home/b.html:5', 'home/c.js:2', 'home/c.js:3', 'home/page/d.css:1'], 'a page\'s own folder is read too');
  assert.deepEqual(unknownTokens(decls, NAMES).map((b) => b.split(' ')[0]), ['home/c.js:4']);
  assert.deepEqual(restyledControls(decls).map((b) => b.split(' ')[1]), ['button'], 'an inline style on a <button> is a rule on the control');
});

// ---- the rules, on the hub as it is in this tree ---------------------------------------------------------------------------------------------

test('the builder\'s vocabulary is read: the shared tokens (lib/tokens.css, else index.html\'s :root) and every skin', () => {
  const { names, from } = builderTokens();
  for (const k of ['--bg', '--panel', '--text', '--dim', '--accent', '--hover', '--accent-hover', '--r1', '--r4', '--radius-factor', '--display', '--body', '--mono', '--menu-pad'])
    assert.ok(names.has(k), `${k} is a builder token (read from ${from.join(', ')})`);
  assert.ok(from.some((f) => f.startsWith('themes/')), 'the skins were read');
});

test('one copy of the tokens: once lib/tokens.css exists, both pages link it and app/index.html defines none of its names itself', (t) => {
  const shared = path.join(ADIR, 'lib', 'tokens.css');
  if (!fs.existsSync(shared)) return t.skip('no app/lib/tokens.css in this tree; the tokens are app/index.html\'s :root');
  const names = new Set([...blank(fs.readFileSync(shared, 'utf8')).matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
  const html = fs.readFileSync(path.join(ADIR, 'index.html'), 'utf8'), style = (/<style>([\s\S]*?)<\/style>/.exec(html) || [, ''])[1];
  assert.match(html, /<link rel="stylesheet" href="lib\/tokens\.css">/, 'app/index.html links lib/tokens.css');
  if (fs.existsSync(path.join(HOME, 'index.html'))) assert.match(fs.readFileSync(path.join(HOME, 'index.html'), 'utf8'), /<link rel="stylesheet" href="\.\.\/lib\/tokens\.css">/, 'app/home/index.html links ../lib/tokens.css');
  const again = [...blank(style).matchAll(/:root\s*\{([^{}]*)\}/g)].flatMap((m) => [...m[1].matchAll(/(--[\w-]+)\s*:/g)].map((x) => x[1])).filter((k) => names.has(k));
  assert.deepEqual(again, [], 'app/index.html\'s :root sets none of tokens.css\'s names again (one copy, not two kept equal)');
});

const HUB = hubDecls();
const onHub = (name, rule) => test(`the hub: ${name}`, (t) => {
  if (HUB === null) return t.skip('no app/home in this tree');
  assert.ok(HUB.length > 0, 'the hub\'s style was read');
  assert.deepEqual(rule(HUB), [], `DESIGN.md: ${name}`);
});
onHub('rule 1, no raw colour', rawColours);
onHub('rule 2, no token the builder does not have, and no property of its own but the layout ones', (d) => unknownTokens(d, builderTokens().names));
onHub('rule 3, no one-off size, weight, face or corner', oneOffSizes);
onHub('rule 4, no restyled builder control', restyledControls);
onHub('rule 5, no glow, and no focus mark but the builder\'s ring', glowsAndFocus);
