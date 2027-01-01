// fonts.test.js: node --test app/test/fonts.test.js
// THE HUB DIRECTION'S TYPE, BUNDLED (L320, pane E; brief t180_home_launcher.md 02:07, "bundle the OFL fonts"; the direction's rule 6, Barlow Condensed
// for display and IBM Plex Sans for body). The faces are files in app/lib/fonts, each family with its SIL Open Font License text beside it; the one copy
// of the tokens (app/lib/tokens.css, linked first by the hub and the builder) imports their @font-face rules, so both pages have them; the hub look
// (app/themes/hub.css) names them first in --display and --body, with the builder's faces after. That they load in the window is
// app/test/home-drive-page.test.js row 6 (headless Chrome).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');

const APP = path.join(__dirname, '..');
const FONTS = path.join(APP, 'lib', 'fonts');
const read = (...p) => fs.readFileSync(path.join(APP, ...p), 'utf8');
const strip = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const WIDE = 'T-180 Wide';   // Michroma under the name fonts.css gives it (app/themes/tape.css)
const FAMILIES = { 'Barlow Condensed': 'OFL-BarlowCondensed.txt', 'IBM Plex Sans': 'OFL-IBMPlexSans.txt', [WIDE]: 'OFL-Michroma.txt' };
const WEIGHTS = ['300', '400', '600', '700'];

/** fonts.css's @font-face rules, each as { family, src, weight, style, display } */
function faces() {
  return [...strip(read('lib', 'fonts', 'fonts.css')).matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => {
    const get = (k) => { const r = new RegExp(`(?:^|;)\\s*${k}\\s*:\\s*([^;]+)`).exec(m[1]); return r ? r[1].trim() : null; };
    const src = get('src') || '';
    return { family: (get('font-family') || '').replace(/^["']|["']$/g, ''), file: (/url\(\s*["']?([^"')]+)["']?\s*\)/.exec(src) || [])[1] || null,
      format: (/format\(\s*["']?([^"')]+)/.exec(src) || [])[1] || null, weight: get('font-weight'), style: get('font-style'), display: get('font-display') };
  });
}

test('each face is a woff2 file in app/lib/fonts: both families at the weights the pages ask for (300, 400, 600, 700), upright, swapping in', () => {
  const f = faces();
  const want = [...Object.keys(FAMILIES).filter((fam) => fam !== WIDE).flatMap((fam) => WEIGHTS.map((w) => `${fam} ${w}`)), `${WIDE} 100 900`].sort();   // AMENDED: the tape look's Michroma has one weight, said to be all of them
  assert.deepEqual(f.map((x) => `${x.family} ${x.weight}`).sort(), want, 'the faces, one per family and weight');
  for (const x of f) {
    assert.equal(path.dirname(x.file), '.', `${x.family} ${x.weight}: a file beside fonts.css, not a link out (${x.file})`);
    const bytes = fs.readFileSync(path.join(FONTS, x.file));
    assert.equal(bytes.subarray(0, 4).toString('latin1'), 'wOF2', `${x.file} is a woff2 file`);
    assert.ok(bytes.length > 10000, `${x.file} is a whole font (${bytes.length} bytes)`);
    assert.deepEqual([x.format, x.style, x.display], ['woff2', 'normal', 'swap'], `${x.file}: woff2, upright, and words are never hidden while it loads`);
  }
});

test('each family ships with its SIL Open Font License 1.1 text, and every font file there is one fonts.css names', () => {
  for (const [fam, lic] of Object.entries(FAMILIES)) {
    const t = fs.readFileSync(path.join(FONTS, lic), 'utf8');
    assert.match(t, /SIL OPEN FONT LICENSE Version 1\.1/, `${lic} is the OFL 1.1`);
    assert.match(t.split('\n')[0], /^Copyright/, `${lic} starts with the family's copyright line (${fam})`);
  }
  const named = new Set(faces().map((x) => x.file));
  for (const f of fs.readdirSync(FONTS).filter((n) => /\.(woff2?|ttf|otf)$/i.test(n))) assert.ok(named.has(f), `${f} is named by fonts.css`);
});

test('the one copy of the tokens imports the faces before any rule, so the hub and the builder both have them', () => {
  const css = strip(read('lib', 'tokens.css')).trim();
  assert.match(css, /^@import url\(["']?fonts\/fonts\.css["']?\);/, 'tokens.css starts with the import');
  for (const [html, href] of [[read('home', 'index.html'), '../lib/tokens.css'], [read('index.html'), 'lib/tokens.css']]) assert.ok(html.includes(`<link rel="stylesheet" href="${href}">`), `${href} is linked`);
});

test('the hub look names the bundled faces first in --display and --body, then the builder\'s; the builder\'s own tokens name none of them', () => {
  const hub = strip(read('themes', 'hub.css')), base = strip(read('lib', 'tokens.css'));
  const token = (css, k) => (new RegExp(`--${k}\\s*:\\s*([^;]+);`).exec(css) || [])[1];
  assert.match(token(hub, 'display') || '', /^"Barlow Condensed", Bahnschrift\b/);
  assert.match(token(hub, 'body') || '', /^"IBM Plex Sans", "Segoe UI Variable Text"/);
  assert.doesNotMatch(token(base, 'display') + token(base, 'body'), /Barlow|Plex/, 'every other look keeps its system faces');
});
