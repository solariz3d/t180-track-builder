#!/usr/bin/env node
// mutation-sets.cjs: run the mutation harnesses by name, all of them, or the ones a change reaches.
//
//   node scripts/mutation-sets.cjs run apron core-mutation     (npm run test:mutation -- apron core-mutation)
//   node scripts/mutation-sets.cjs run --all                   (npm run test:mutation:all)
//   node scripts/mutation-sets.cjs select [--since <ref>] [--run] [--list] [file …]
//                                                              (npm run test:mutation:changed: select --run)
//   node scripts/mutation-sets.cjs guards                      (each harness and the files that reach it)
//
// A harness is one *mutation.test.js file (scripts/test-fast.cjs's MUTATION). npm test leaves them out; a change runs the ones it
// reaches. `run` takes harness paths, file names, or short names (`apron` is test/apron_mutation.test.js); options that start
// with --test (e.g. --test-reporter=tap) go to node. `select` takes the changed files as arguments, or reads them from git: the
// files that differ between <ref> (by default the newest v* tag) and the working tree, and new untracked files.
//
// A harness is REACHED by a change to:
//   - the harness file itself, or a file it requires by a relative path (its own machinery, e.g. test/inner_run.js);
//   - a file one of its mutants is planted in ("planted");
//   - a file it names: its inner tests, their helpers and fixtures ("named").
// A change that only reaches a harness through what its tests load (their require closure) does not reach it.
//
// How a harness is READ, without running it: its source is run in a sandbox where node:test, child_process and every relative
// require are inert stand-ins and fs only reads (a write does nothing), so no test body runs and nothing is written. Its mutant list is the top-level MUTATIONS or
// MUTANTS. The files it names are every string in its top-level constants and its mutant list, every `*.test.js` string in its
// source and every run of string arguments to path.join, each kept when it is a file in the tree (tried from the root, src/,
// app/, test/, app/test/, scripts/, tools/ and any folder a constant holds). A mutant is planted where its patch text is
// found, in any file the mutant or the harness names. A harness is UNREAD, and so always selected,
// when its source throws, it has no mutant list, a mutant has no patch text, a patch text is found in no file it names, or it
// names no test file. Every harness in the tree reads today (test/mutation_sets.test.js row 4).
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm'), { spawnSync, execFileSync } = require('child_process');
const { MUTATION } = require('./test-fast.cjs');

const ROOT = path.join(__dirname, '..');
const DIRS = ['test', 'app/test'];
const BASES = ['', 'src/', 'app/', 'test/', 'app/test/', 'scripts/', 'tools/'];
const posix = (p) => p.split(path.sep).join('/');

function harnesses(root) {
  const all = [];
  for (const d of DIRS) if (fs.existsSync(path.join(root, d))) for (const f of fs.readdirSync(path.join(root, d)).sort()) if (f.endsWith('.test.js') && MUTATION.test(f)) all.push(`${d}/${f}`);
  return all;
}

// an inert stand-in: any property is itself, any call returns itself, it iterates as empty and reads as ''
function inert() {
  const f = function () { return p; };
  const p = new Proxy(f, {
    get: (t, k) => (k === Symbol.toPrimitive ? () => '' : k === Symbol.iterator ? function* () {} : k === 'then' ? undefined : p),
    apply: () => p, construct: () => p,
  });
  return p;
}
// fs as the reader gives it: the reads are real; every write does nothing (a folder a harness makes at load is named, never made)
const FS_READS = new Set(['readFileSync', 'existsSync', 'readdirSync', 'statSync', 'lstatSync', 'realpathSync', 'constants']);
const READ_ONLY_FS = new Proxy({}, { get: (t, k) => (FS_READS.has(k) ? fs[k] : k === 'mkdtempSync' ? (p) => `${p}read-only` : inert()) });

function isFile(root, rel) {
  try { return !rel.startsWith('..') && !path.isAbsolute(rel) && fs.statSync(path.join(root, rel)).isFile(); } catch { return false; }
}

// a name found in a harness, as the tree files it can stand for
function resolve(root, name, bases) {
  if (typeof name !== 'string' || name.length > 300 || /[\s*?<>|"]/.test(name) || !/[./\\]/.test(name)) return [];
  if (path.isAbsolute(name)) { const rel = posix(path.relative(root, name)); return isFile(root, rel) ? [rel] : []; }
  const n = posix(name).replace(/^app:/, 'app/').replace(/^\.\//, '');
  const out = new Set();
  for (const b of bases) { const rel = path.posix.normalize(b + n); if (isFile(root, rel)) out.add(rel); }
  return [...out];
}

function leaves(v, out = [], depth = 0) {
  if (typeof v === 'string') out.push(v);
  else if (v && typeof v === 'object' && depth < 6) for (const x of Object.values(v)) leaves(x, out, depth + 1);
  return out;
}

// the patch texts of one mutant, and the strings it names besides them
function patchOf(m) {
  if (!m || typeof m !== 'object') return null;
  const texts = [], other = [];
  if (Array.isArray(m)) {   // [name, from, to]
    if (typeof m[1] !== 'string') return null;
    return { texts: [m[1]], other: leaves(m.filter((x, i) => i !== 1 && i !== 2)), control: false };
  }
  if ('from' in m && m.from !== null && m.from !== undefined) { if (typeof m.from !== 'string') return null; texts.push(m.from); }
  if (Array.isArray(m.edits)) for (const e of m.edits) {
    if (Array.isArray(e) && typeof e[1] === 'string') { texts.push(e[1]); other.push(...leaves(e[0])); } else if (e && typeof e === 'object' && typeof e.from === 'string') { texts.push(e.from); other.push(...leaves(e.file)); } else return null;
  }
  for (const [k, v] of Object.entries(m)) if (k !== 'from' && k !== 'to' && k !== 'edits') other.push(...leaves(v));
  return { texts, other, control: texts.length === 0 && m.from === null };
}

const fileText = new Map();
function textOf(root, rel) {
  const k = path.join(root, rel);
  if (!fileText.has(k)) fileText.set(k, fs.readFileSync(k, 'utf8').replace(/\r\n/g, '\n'));
  return fileText.get(k);
}

/** One harness, read: { harness, ok: true, mutants, planted, named, byMutant: [{ id, text, files }] } or { harness, ok: false, reason }. */
function readHarness(root, rel) {
  root = path.resolve(root);
  const fail = (reason) => ({ harness: rel, ok: false, reason });
  const abs = path.join(root, rel), src = fs.readFileSync(abs, 'utf8');
  const own = [];   // the files the harness requires by a relative path
  const req = (id) => {
    if (id === 'path' || id === 'node:path') return path;
    if (id === 'os' || id === 'node:os') return os;
    if (id === 'fs' || id === 'node:fs') return READ_ONLY_FS;
    if (typeof id === 'string' && /^\.{1,2}\//.test(id)) own.push(id);
    return inert();
  };
  const ctx = vm.createContext({
    require: req, __dirname: path.dirname(abs), __filename: abs, module: { exports: {} }, exports: {}, console: inert(), Buffer, URL,
    process: { env: { ...process.env }, platform: process.platform, arch: process.arch, execPath: process.execPath, versions: process.versions, argv: [], cwd: () => root, exit: inert(), on: inert() },
    setTimeout: inert(), clearTimeout: inert(), setImmediate: inert(),
  });
  try { new vm.Script(src, { filename: abs }).runInContext(ctx, { timeout: 10000 }); } catch (e) { return fail(`its source throws when read: ${e && e.message ? e.message.split('\n')[0] : e}`); }
  const get = (name) => { try { return new vm.Script(`typeof ${name} === 'undefined' ? undefined : ${name}`).runInContext(ctx); } catch { return undefined; } };
  const list = get('MUTATIONS') !== undefined ? get('MUTATIONS') : get('MUTANTS');
  if (!Array.isArray(list) || list.length === 0) return fail('it has no top-level MUTATIONS or MUTANTS list');
  const consts = [...new Set([...src.matchAll(/\b([A-Z][A-Z0-9_]*)\s*=(?![=>])/g)].map((m) => m[1]))].map(get).filter((v) => v !== undefined);
  // the folders its constants hold, as extra bases (e.g. SRC = src/geom)
  const bases = [...BASES];
  for (const s of leaves(consts)) if (path.isAbsolute(s)) { const r = posix(path.relative(root, s)); try { if (!r.startsWith('..') && fs.statSync(s).isDirectory()) bases.push(r === '' ? '' : `${r}/`); } catch { /* not a folder */ } }
  const named = new Set();
  const add = (names) => { for (const n of names) for (const f of resolve(root, n, bases)) named.add(f); };
  add(leaves(consts));
  add(leaves(list));
  add([...src.matchAll(/['"`]([^'"`\s]+\.test\.js)['"`]/g)].map((m) => m[1]));
  for (const m of src.matchAll(/path\.join\(([^()]*)\)/g)) {
    const parts = m[1].split(',').map((s) => s.trim()), lits = [];
    for (const p of parts) { const q = /^'([^']*)'$|^"([^"]*)"$/.exec(p); if (q) lits.push(q[1] !== undefined ? q[1] : q[2]); else if (lits.length) { add([lits.join('/')]); lits.length = 0; } }
    if (lits.length) add([lits.join('/')]);
  }
  named.delete(rel);
  const planted = new Set(), byMutant = [];
  let mutants = 0;
  for (const m of list) {
    const p = patchOf(m), id = Array.isArray(m) ? String(m[0]).split(' ')[0] : m && m.id ? m.id : JSON.stringify(m).slice(0, 60);
    if (!p) return fail(`mutant ${id} has no patch text the reader can read`);
    if (p.control) continue;
    mutants++;
    const mine = p.other.flatMap((n) => resolve(root, n, bases));
    for (const t of p.texts) {
      const tx = t.replace(/\r\n/g, '\n');
      const at = [...new Set([...mine, ...named])].filter((f) => textOf(root, f).includes(tx)).sort();   // every one: a text also quoted in a test file still marks the source it patches
      if (!at.length) return fail(`mutant ${id}: its patch text is in none of the files it or the harness names`);
      for (const f of at) planted.add(f);
      byMutant.push({ id, text: t, files: at });
    }
  }
  if (![...named].some((f) => f.endsWith('.test.js'))) return fail('it names no test file to run');
  for (const r of own) { let f = path.posix.normalize(path.posix.join(path.posix.dirname(rel), r)); if (!isFile(root, f) && isFile(root, `${f}.js`)) f += '.js'; if (isFile(root, f) && !named.has(f)) named.add(f); }
  return { harness: rel, ok: true, mutants, planted: [...planted].sort(), named: [...named].filter((f) => !planted.has(f)).sort(), byMutant };
}

/** The harnesses a set of changed files reaches, each with why: [{ file, as: harness|planted|named }] or [{ file: null, as: 'unread', reason }]. */
function select(changed, { root = ROOT } = {}) {
  const ch = new Set(changed.map(posix));
  const out = [];
  for (const h of harnesses(root)) {
    const r = readHarness(root, h);
    if (!r.ok) { out.push({ harness: h, why: [{ file: null, as: 'unread', reason: r.reason }] }); continue; }
    const why = [];
    for (const f of [...ch].sort()) {
      if (f === h) why.push({ file: f, as: 'harness' });
      else if (r.planted.includes(f)) why.push({ file: f, as: 'planted' });
      else if (r.named.includes(f)) why.push({ file: f, as: 'named' });
    }
    if (why.length) out.push({ harness: h, why });
  }
  return out;
}

/** Harness names as tree paths: a path, a file name, or a short name (apron, core-mutation). */
function resolveNames(root, names) {
  const all = harnesses(root);
  return names.map((n) => {
    const p = posix(n), hit = all.find((h) => h === p) || all.find((h) => path.posix.basename(h) === p)
      || all.find((h) => path.posix.basename(h) === `${p}.test.js`) || all.find((h) => path.posix.basename(h) === `${p}_mutation.test.js`)
      || all.find((h) => path.posix.basename(h) === `${p}-mutation.test.js`);
    if (!hit) throw new Error(`mutation-sets: ${n} is not a mutation harness (${all.length} in the tree; \`node scripts/mutation-sets.cjs guards\` lists them)`);
    return hit;
  });
}

/** `run`'s arguments: the harness files and the options for node. */
function runArgs(argv, root = ROOT) {
  const node = argv.filter((a) => a.startsWith('--test')), rest = argv.filter((a) => !a.startsWith('--'));
  const files = argv.includes('--all') ? harnesses(root) : resolveNames(root, rest);
  if (!files.length) throw new Error('mutation-sets run: names no harness (give names, or --all)');
  return { files, node };
}

function runFiles(files, node) {
  console.log(`mutation-sets: running ${files.length} harness${files.length === 1 ? '' : 'es'}: ${files.map((f) => path.basename(f)).join(', ')}`);
  const r = spawnSync(process.execPath, ['--test', '--test-concurrency=4', ...node, ...files], { cwd: ROOT, stdio: 'inherit' });
  if (r.error) throw r.error;
  return r.status === null ? 1 : r.status;
}

function changedSince(ref) {
  const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).split('\n').map((s) => s.trim()).filter(Boolean);
  const base = ref || git('describe', '--tags', '--abbrev=0', '--match', 'v*')[0];
  return { base, files: [...new Set([...git('diff', '--name-only', base), ...git('ls-files', '--others', '--exclude-standard')])] };
}

function main(argv) {
  const [cmd, ...args] = argv;
  if (cmd === 'run') { const { files, node } = runArgs(args); if (args.includes('--list')) { files.forEach((f) => console.log(f)); return 0; } return runFiles(files, node); }
  if (cmd === 'guards') {
    for (const h of harnesses(ROOT)) {
      const r = readHarness(ROOT, h);
      console.log(r.ok ? `${h}: ${r.mutants} mutants; planted ${r.planted.join(' ')}; named ${r.named.join(' ')}` : `${h}: UNREAD (always selected): ${r.reason}`);
    }
    return 0;
  }
  if (cmd === 'select') {
    const i = args.indexOf('--since'), ref = i >= 0 ? args[i + 1] : null;
    const given = args.filter((a, k) => !a.startsWith('--') && !(i >= 0 && k === i + 1));
    const { base, files } = given.length ? { base: null, files: given } : changedSince(ref);
    const sel = select(files);
    if (!args.includes('--list') || args.includes('--run')) {
      console.log(`mutation-sets: ${files.length} changed file${files.length === 1 ? '' : 's'}${base ? ` since ${base}` : ''}; ${sel.length} of ${harnesses(ROOT).length} harnesses reached`);
      for (const s of sel) console.log(`  ${s.harness}: ${s.why.map((w) => (w.as === 'unread' ? `UNREAD, always selected (${w.reason})` : `${w.file} (${w.as})`)).join(', ')}`);
    } else sel.forEach((s) => console.log(s.harness));
    if (!args.includes('--run')) return 0;
    if (!sel.length) { console.log('mutation-sets: no harness to run'); return 0; }
    return runFiles(sel.map((s) => s.harness), args.filter((a) => a.startsWith('--test')));
  }
  console.error('usage: node scripts/mutation-sets.cjs run <names…> | run --all | select [--since <ref>] [--run] [--list] [files…] | guards');
  return 2;
}

if (require.main === module) {
  let code;
  try { code = main(process.argv.slice(2)); } catch (e) { console.error(e.message); code = 2; }   // a usage error reads as one line, and fails
  process.exit(code);
}
module.exports = { harnesses, readHarness, select, resolveNames, runArgs };
