// home-settings.test.js: node --test app/test/home-settings.test.js. The hub's Settings page (app/home/settings/, L318 pane E): its DOM-free
// controller driven headless with the four native commands mocked at the boundary, the generated schema held to the rulings, and the page's
// style held to the builder's look by running design-tokens.test.js over a copy of the tree whose home/ is this folder.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const { createSettingsController, fromIni, toIni, stampOf, cmQuickDrive } = require('../home/settings/controller.js');
const SCHEMA = require('../home/settings/schema.js');

const VSYNC = { title: 'Video', heading: 'Resolution', label: 'Vertical synchronization', file: 'cfg/video.ini', section: 'VIDEO', key: 'VSYNC', kind: 'bool', def: false };
const LOGGING = { title: 'System', heading: '', label: 'Logging', file: 'system/cfg/assetto_corsa.ini', section: 'LOG', key: 'SUPPRESS', kind: 'bool', def: true, invert: true };
const MASTER = { title: 'Audio', heading: 'Levels', label: 'Master', file: 'cfg/audio.ini', section: 'LEVELS', key: 'MASTER', kind: 'number', scale: 100, def: 100, min: 0, max: 100 };
const FOV = { title: 'Video', heading: 'Resolution', label: 'FOV', file: 'cfg/video.ini', section: 'CAMERA', key: 'FOV', kind: 'number', int: true, scale: 1, def: 56, min: 10, max: 120 };
const AA = { title: 'Video', heading: 'Quality', label: 'Anti-aliasing', file: 'cfg/video.ini', section: 'VIDEO', key: 'AASAMPLES', kind: 'choice', def: 1, choices: [{ v: '1', label: 'Off' }, { v: '4', label: '4x' }] };
const LANG = { title: 'Miscellaneous', heading: 'Language', label: 'Language', file: 'cfg/launcher.ini', section: 'WINDOW', key: 'LANGUAGE', kind: 'language', def: 'en' };
const MINI = { rows: [VSYNC, MASTER, FOV, AA, LOGGING, LANG], files: ['cfg/audio.ini', 'cfg/launcher.ini', 'cfg/video.ini', 'system/cfg/assetto_corsa.ini'],
  readonly: [{ title: 'Video', heading: 'Resolution', label: 'Resolution', why: 'computed from several keys', file: 'cfg/video.ini', section: 'VIDEO', key: 'WIDTH' }, { title: 'Audio', heading: '', label: 'Device', why: 'no ini key of its own' }],
  cmOwn: [{ page: 'Drive', heading: 'Quick Drive', label: 'Expand bounds', key: 'Settings.DriveSettings.ExpandBounds' }, { page: 'Drive', heading: '', label: 'Other', key: 'Settings.X' }] };
const READ = { files: { 'cfg/video.ini': { exists: true, values: { VIDEO: { VSYNC: '0', AASAMPLES: '4', WIDTH: '2560' }, CAMERA: { FOV: '60' } } }, 'cfg/audio.ini': { exists: true, values: { LEVELS: { MASTER: '0.75' } } },
  'system/cfg/assetto_corsa.ini': { exists: true, values: { LOG: { SUPPRESS: '0' } } } }, languages: ['de', 'en'], docs_known: true, ac_known: true };

function mock(answers = {}) {
  const calls = [];
  const invoke = async (cmd, args) => {
    calls.push([cmd, args]);
    const a = answers[cmd];
    if (a instanceof Error) throw a;
    return typeof a === 'function' ? a(args) : a;
  };
  return { invoke, calls };
}
const NOW = () => new Date(2026, 11, 9, 7, 5, 9);

test('a file value is read as CM reads it: "1" alone is on, an inverted key flips, a 0-1 level is a percentage, a missing key is CM\'s default', () => {
  assert.equal(fromIni(VSYNC, '1'), true);
  assert.equal(fromIni(VSYNC, 'true'), false, 'CM\'s GetBool takes "1" only');
  assert.equal(fromIni(LOGGING, '0'), true, 'SUPPRESS=0 is logging on');
  assert.equal(fromIni(MASTER, '0.755'), 76);
  assert.equal(fromIni(MASTER, undefined), 100);
  assert.equal(fromIni(AA, undefined), '1');
  assert.equal(fromIni(FOV, 'x'), 56, 'a value that is not a number reads as the default');
});

test('a page value is written as CM writes it, and one out of range or off its list is refused', () => {
  assert.equal(toIni(LOGGING, false), '1');
  assert.equal(toIni(MASTER, 50), '0.5');
  assert.equal(toIni(FOV, 70.4), '70');
  assert.throws(() => toIni(FOV, 200), /above 120/);
  assert.throws(() => toIni(MASTER, -1), /below 0/);
  assert.throws(() => toIni(AA, '3'), /choices/);
  assert.throws(() => toIni(LANG, 'xx', ['en']), /language/);
  assert.throws(() => toIni(VSYNC, 'yes'), /on or off/);
  assert.throws(() => toIni({ kind: 'text' }, 'a;b'), /ini line/);
});

test('load reads the files and CM\'s own values for the mirror, and the rows show what the files hold', async () => {
  const m = mock({ settings_read: READ, settings_cm_values: { 'Settings.DriveSettings.ExpandBounds': 'True' } });
  const s = createSettingsController({ invoke: m.invoke, schema: MINI, now: NOW });
  await s.load();
  assert.equal(s.state.status, 'ready');
  assert.deepEqual(m.calls[1], ['settings_cm_values', { keys: ['Settings.DriveSettings.ExpandBounds', 'Settings.X'] }]);
  assert.deepEqual(s.groups().map((g) => g.title), ['Video', 'Audio', 'System', 'Miscellaneous']);
  assert.deepEqual(s.groups()[0].sections.map((x) => [x.heading, x.rows.map((r) => r.value)]), [['Resolution', [false, 60]], ['Quality', ['4']]]);
  assert.deepEqual(s.mirror().map((r) => r.current), ['cfg/video.ini [VIDEO] WIDTH = 2560', '']);
  assert.deepEqual(s.cmMirror().map((r) => r.current), ['True', '']);
});

test('save writes each changed file once, with the local stamp, and a change set back to the file\'s value is not written', async () => {
  const m = mock({ settings_read: READ, settings_cm_values: {}, settings_write: (a) => ({ file: a.file, backup: `${a.file}.bak-t180h-${a.stamp}` }) });
  const s = createSettingsController({ invoke: m.invoke, schema: MINI, now: NOW });
  await s.load();
  assert.equal(s.set(VSYNC, true), null);
  assert.equal(s.set(AA, '1'), null);
  assert.equal(s.set(FOV, 60), null, 'the same as the file: not a change');
  assert.equal(s.set(MASTER, 50), null);
  assert.equal(s.set(FOV, 500), 'above 120');
  assert.deepEqual(Object.keys(s.state.dirty).sort(), ['cfg/audio.ini|LEVELS|MASTER', 'cfg/video.ini|VIDEO|AASAMPLES', 'cfg/video.ini|VIDEO|VSYNC']);
  const r = await s.save();
  const writes = m.calls.filter((c) => c[0] === 'settings_write').map((c) => c[1]);
  assert.deepEqual(writes, [
    { file: 'cfg/video.ini', edits: [{ section: 'VIDEO', key: 'VSYNC', value: '1' }, { section: 'VIDEO', key: 'AASAMPLES', value: '1' }], stamp: '2026-12-09_070509' },
    { file: 'cfg/audio.ini', edits: [{ section: 'LEVELS', key: 'MASTER', value: '0.5' }], stamp: '2026-12-09_070509' },
  ]);
  assert.equal(r.saved.length, 2);
  assert.deepEqual(s.state.dirty, {});
  assert.equal(s.value(VSYNC), true, 'the saved value is what the row now shows');
  assert.deepEqual(await s.save(), { saved: [], failed: {} }, 'nothing held, nothing written');
});

test('a file whose write fails keeps its changes and its error, and the others are saved', async () => {
  const m = mock({ settings_read: READ, settings_cm_values: {}, settings_write: (a) => { if (a.file === 'cfg/audio.ini') throw new Error('could not back up'); return { file: a.file, backup: 'b' }; } });
  const s = createSettingsController({ invoke: m.invoke, schema: MINI, now: NOW });
  await s.load();
  s.set(VSYNC, true); s.set(MASTER, 10);
  const r = await s.save();
  assert.deepEqual(r.failed, { 'cfg/audio.ini': 'could not back up' });
  assert.deepEqual(Object.keys(s.state.dirty), ['cfg/audio.ini|LEVELS|MASTER']);
  s.revert();
  assert.deepEqual(s.state.dirty, {});
  assert.equal(s.value(MASTER), 75);
});

test('without the native side the page is an error state, never a throw', async () => {
  const s = createSettingsController({ schema: MINI });
  await s.load();
  assert.equal(s.state.status, 'error');
  assert.match(s.state.error, /not connected/);
  assert.match(await s.openCm(), /not connected/);
  assert.throws(() => createSettingsController({}), /no schema/);
});

test('the backup stamp is the local time as yyyy-mm-dd_hhmmss', () => {
  assert.equal(stampOf(new Date(2026, 0, 2, 3, 4, 5)), '2026-01-02_030405');
});

test('CM\'s Quick Drive state reads as named fields, and anything else as null', () => {
  assert.deepEqual(cmQuickDrive('{"Temperature":21,"crt":true,"crtv":36,"rte":false,"Time":41438,"WeatherId":"*15","ico":false}'),
    { temperature: 21, customRoadTemperature: true, roadTemperature: 36, randomTemperature: false, time: 41438, weatherId: '*15', idealConditions: false });
  assert.equal(cmQuickDrive('not json'), null);
  assert.equal(cmQuickDrive('7'), null);
});

// ---- the generated schema, held to the rulings -------------------------------------------------------------------------------------------

test('the schema writes only AC\'s files, never a CM or CSP key, and every row names a file on its list', () => {
  assert.ok(SCHEMA.rows.length > 100, `${SCHEMA.rows.length} rows`);
  for (const r of SCHEMA.rows) {
    assert.ok(SCHEMA.files.includes(r.file), `${r.src}: ${r.file}`);
    assert.ok(/^(cfg|system\/cfg)\/[a-z_]+\.ini$/.test(r.file), r.file);
    assert.ok(!/^__/.test(r.section) && !/^__/.test(r.key), `${r.src}: [${r.section}] ${r.key} is CM's or CSP's own`);
    assert.ok(/^[A-Za-z0-9_]+$/.test(r.section) && /^[A-Za-z0-9_]+$/.test(r.key), `${r.src}: [${r.section}] ${r.key}`);
  }
});

test('the rows his rulings leave out are not written: the H-shifter (F1), the ABS, TC, turbo, engine-brake and MGU messages (F2-F5), and the downshift notification (H1, not answered)', () => {
  const written = new Set(SCHEMA.rows.map((r) => `${r.file}|${r.section}|${r.key}`));
  // the keys, as A's L314 map reads them at the rows O's table marks "no" (AcSettingsView.xaml:161-176, :43; AcSettingsControls_Wheel_Buttons.xaml:23)
  for (const k of ['cfg/controls.ini|SHIFTER|ACTIVE', 'system/cfg/messages.ini|SYSTEM|ABS', 'system/cfg/messages.ini|SYSTEM|TC', 'system/cfg/messages.ini|SYSTEM|TURBO',
    'system/cfg/messages.ini|SYSTEM|BRAKE_ENGINE', 'system/cfg/messages.ini|SYSTEM|MGU', 'cfg/gameplay.ini|DOWNSHIFT_PROTECTION_NOTIFICATION|ACTIVE']) assert.ok(!written.has(k), k);
  assert.ok(written.has('system/cfg/messages.ini|SYSTEM|BRAKE_BIAS'), 'brake bias (F6) stays');
});

test('online messages and developer apps are in (his 07:16, "5. yes")', () => {
  assert.ok(SCHEMA.rows.some((r) => r.file === 'system/cfg/assetto_corsa.ini' && r.section === 'AC_APPS' && r.key === 'ENABLE_DEV_APPS'));
  for (const k of ['SERVER_PLAYER_JOINED', 'SERVER_PLAYER_DISCONNECTED', 'SERVER_KICKED_MSG', 'SERVER_SESSION_VOTING', 'SERVER_KICK_VOTING', 'SERVER_VOTE'])
    assert.ok(SCHEMA.rows.some((r) => r.file === 'system/cfg/messages.ini' && r.section === 'SYSTEM' && r.key === k), k);
});

// ---- the page's style is the builder's -----------------------------------------------------------------------------------------------------

test('design-tokens.test.js passes over the Settings page (run on a copy of the tree whose home/ is app/home/settings)', () => {
  const app = path.join(__dirname, '..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 't180-hs-'));
  try {
    for (const d of ['lib', 'themes']) fs.cpSync(path.join(app, d), path.join(tmp, d), { recursive: true });
    fs.copyFileSync(path.join(app, 'index.html'), path.join(tmp, 'index.html'));   // the builder's page: the one-copy-of-the-tokens row reads it
    fs.mkdirSync(path.join(tmp, 'home'));
    for (const f of fs.readdirSync(path.join(app, 'home', 'settings'))) if (/\.(css|js|html)$/.test(f)) fs.copyFileSync(path.join(app, 'home', 'settings', f), path.join(tmp, 'home', f));
    // a node --test run started inside another reports to its parent and exits 0 whatever happens (NODE_TEST_CONTEXT), so it is taken out
    const env = { ...process.env, APP_DIR: tmp };
    delete env.NODE_TEST_CONTEXT;
    const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', path.join(__dirname, 'design-tokens.test.js')], { env, encoding: 'utf8' });
    assert.match(r.stdout, /# pass [1-9]/, 'the run reported its rows');
    assert.match(r.stdout, /ok \d+ - the hub: rule 1/, 'the hub rows ran over the copy');
    assert.equal(r.status, 0, (r.stdout || '').split('\n').filter((l) => /not ok|home\/|Error/.test(l)).slice(0, 20).join('\n'));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
