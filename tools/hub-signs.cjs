// tools/hub-signs.cjs: THE SIGNS' SHEET AS A PICTURE. The hub paints it on a canvas when it opens (app/home/world/roadside/signs.js sheet()); what is written for the game has no canvas, so a browser draws it once.
//
//   node tools/hub-signs.cjs      writes app/home/world/assets/signs/sheet.png and its manifest.json, which says what it was drawn from (src/export/look/prints.js mark)
//
// Run it again when a word, a colour or a place on the sheet has changed: until then the exporter refuses to write the signs.
'use strict';
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
const { opsOf, mark, SHEET } = require('../src/export/look/prints.js'), { chromePath, launchChrome, connect } = require('../app/test/soundrender.js');

async function main() {
  const { sheet } = await import(pathToFileURL(path.join(__dirname, '../app/home/world/roadside/signs.js')).href), drawn = opsOf(sheet()), exe = chromePath(); if (!exe) throw new Error('hub-signs: no Chrome found (set CHROME_PATH)');
  const { ch, dir, tgt } = await launchChrome(exe, ['--mute-audio'], 't180signs-'); let ws;
  try {
    let send; ({ ws, send } = await connect(tgt.webSocketDebuggerUrl)); const ask = async (expression) => { const d = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (!d.result || d.result.exceptionDetails) throw new Error(`hub-signs: ${JSON.stringify(d.result ? d.result.exceptionDetails : d).slice(0, 400)}`); return d.result.result.value; };
    await ask('document.title = "zz-headless-test"; true'); if (!await ask('document.fonts.check(\'600 62px "Segoe UI"\')')) throw new Error('hub-signs: this machine has no Segoe UI, and the letters would be others');
    const url = await ask(`(() => { const d = ${JSON.stringify(drawn)}, p = document.createElement('canvas'); p.width = d.w; p.height = d.h; const c = p.getContext('2d'); for (const [k, ...a] of d.ops) { if (k === '=') c[a[0]] = a[1]; else c[k](...a); } return p.toDataURL('image/png'); })()`);
    fs.mkdirSync(path.dirname(SHEET), { recursive: true }); fs.writeFileSync(SHEET, Buffer.from(url.split(',')[1], 'base64'));
    fs.writeFileSync(path.join(path.dirname(SHEET), 'manifest.json'), `{\n  "area": "signs",\n  "caps": {"fileBytes":500000,"videoBytes":500000},\n  "drawnFrom": "${mark(drawn)}",\n  "files": [\n    {"file":"sheet.png","source":"tools/hub-signs.cjs","licence":"own","author":"T-180"}\n  ]\n}\n`);
    console.log(`${SHEET}: ${drawn.w} x ${drawn.h}, ${(fs.statSync(SHEET).size / 1024).toFixed(0)} KB, drawn from ${mark(drawn)}`);
  } finally { if (ws) ws.close(); ch.kill(); await new Promise((r) => setTimeout(r, 300)); try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { console.error(`hub-signs: ${dir} is left: ${e.message}`); } }
}
main().then(() => process.exit(0), (e) => { console.error(e.stack); process.exit(1); });
