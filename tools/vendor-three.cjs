// tools/vendor-three.cjs (L319 A): copy three.js into app/vendor/three/ as plain files the hub loads from the app itself (no npm, no CDN at run time;
// the builder has no package dependencies and keeps none). Run it by hand when three is updated:
//   node tools/vendor-three.cjs <an unpacked three npm package folder, e.g. one `npm pack three@0.187.0` gave>
// It copies the licence, the three ES-module builds the world uses (three.core.js, three.tsl.js, three.webgpu.js) and the addons named in ADDONS with
// every addon file they import, and rewrites the bare specifiers ('three', 'three/webgpu', 'three/tsl') to relative paths: the window's CSP refuses an
// inline import map (script-src 'self' and one hash), so the files must import each other by path. Nothing else in a file is changed. It writes
// app/vendor/three/README.md with the version and each file's sha256, so a later copy can be checked against this one.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const ADDONS = ['tsl/display/SSRNode.js', 'lights/RectAreaLightTexturesLib.js', 'utils/BufferGeometryUtils.js', 'loaders/GLTFLoader.js'];
const BUILDS = ['three.core.js', 'three.tsl.js', 'three.webgpu.js'];

function main(src) {
  if (!src) throw new Error('usage: node tools/vendor-three.cjs <three package folder>');
  const pkg = JSON.parse(fs.readFileSync(path.join(src, 'package.json'), 'utf8'));
  if (pkg.name !== 'three') throw new Error(`${src} is not the three package (name ${pkg.name})`);
  const out = path.join(__dirname, '..', 'app', 'vendor', 'three');
  fs.rmSync(out, { recursive: true, force: true });
  const written = [];
  const put = (rel, text) => { const p = path.join(out, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); written.push(rel); };
  put('LICENSE', fs.readFileSync(path.join(src, 'LICENSE')));
  for (const b of BUILDS) put(`build/${b}`, fs.readFileSync(path.join(src, 'build', b)));
  // an addon at addons/<rel>: bare specifiers become paths to ../build from its own folder; its relative imports are followed
  const seen = new Set(), todo = [...ADDONS];
  while (todo.length) {
    const rel = todo.pop(); if (seen.has(rel)) continue; seen.add(rel);
    let text = fs.readFileSync(path.join(src, 'examples', 'jsm', rel), 'utf8');
    for (const m of text.matchAll(/from\s+['"](\.{1,2}\/[^'"]+)['"]/g)) todo.push(path.posix.normalize(path.posix.join(path.posix.dirname(rel), m[1])));   // before the rewrite adds paths of its own
    const up = path.posix.relative(path.posix.dirname(`addons/${rel}`), 'build');
    text = text.replace(/from\s+(['"])three(\/webgpu|\/tsl)?\1/g, (_, q, sub) => `from ${q}${up}/${sub === '/tsl' ? 'three.tsl.js' : 'three.webgpu.js'}${q}`);
    if (/^(?!\s*\*).*from\s+['"]three[/'"]/m.test(text)) throw new Error(`${rel}: a three specifier this script does not map`);
    put(`addons/${rel}`, text);
  }
  const sha = (rel) => crypto.createHash('sha256').update(fs.readFileSync(path.join(out, rel))).digest('hex');
  const lines = written.sort().map((rel) => `| \`${rel}\` | sha256 \`${sha(rel)}\` |`);
  put('README.md', `# three.js ${pkg.version}, vendored\n\nthree.js (MIT, the licence is \`LICENSE\` here) for the hub's world (\`app/home/world/\`). Written by \`tools/vendor-three.cjs\`\n` +
    `from the npm package three@${pkg.version}: the three ES-module builds and the addons the world imports, with the bare specifiers\n` +
    `('three', 'three/webgpu', 'three/tsl') rewritten to relative paths (the window's CSP refuses an inline import map). Nothing else is changed.\n\n` +
    `| file | digest (after the rewrite) |\n|---|---|\n${lines.join('\n')}\n`);
  console.log(JSON.stringify({ version: pkg.version, files: written.length }));
}
main(process.argv[2]);
