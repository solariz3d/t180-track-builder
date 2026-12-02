// items.js: what File, Edit, View and Settings hold, as contract M entries (app/menubar/menubar.js). The page's own controls keep their ids and
// their wiring and are moved in as they are ({ node }); the parts' entries (the Edit selection, File ▸ Developer) are passed in and placed under a heading.
//
//   fileItems(ctx, { developer })        the slot under File's own controls: Developer ▸ (trackmenu.developerItems: Open example…) when there is any
//   apronField(doc, shell)               Track ▸ Edge apron, the track's apron width in metres, its slope and the underside's depth (D680), each set through the shell (one undo step), with help lines
//   editItems(ctx, { selection })        Undo, Redo, then the selection's entries (piecesui.items, which bring their own Selection heading), when there are any
//   viewItems(ctx)                       Drag handles and Colour by grip (saved settings), Show the guide, Reference track… (L243: the page's panel, app/reference/panel.js)
//   settingsItems(ctx, { soundRow, acFolder, acAllow, blenderItem })   sound, the theme, how the turn and climb are read, the grid step, mirror on insert, the checker's wall
//                                        raycasting, the Assetto Corsa folder and launch permission, Reset the guide
//   authorName(settings)                 the saved author name, trimmed, at most 64 characters; '' for none (then the export writes t180-track-builder)
//   authorField(doc, settings)           Settings ▸ Author name, a text field that saves what is typed (trimmed, at most 64)
//   acNodes(container)                   the Assetto Corsa folder button and the launch-permission tick that app/install/index.js put in `container`
//   DEFAULTS                             each saved setting's value when none is saved: today's defaults in app/core/panel.js, piecesui.js and validate-ui
'use strict';

const DEFAULTS = Object.freeze({ turnClimbAs: 'corner', dragHandles: true, colourByGrip: false, gridStep: 90, mirrorOnInsert: false, csp: true, theme: 'sigil' });
const val = (ctx, key) => ctx.settings.get(key, DEFAULTS[key]);
const tick = (label, key, title) => ({ label, title, checked: (ctx) => val(ctx, key) === true, toggle: (on, ctx) => ctx.settings.set(key, on) });
/** a choice of one, as ticks: picking one sets it; unticking the one that is set keeps it (the menu is rebuilt and shows it ticked again) */
const choice = (key, options) => options.map(([value, label, title]) => ({ label, title, checked: (ctx) => val(ctx, key) === value, toggle: (on, ctx) => { if (on) ctx.settings.set(key, value); } }));

function fileItems(ctx, { developer = [] } = {}) {
  return developer.length ? [{ separator: true }, { section: 'Developer' }, ...developer] : [];
}

// D572: Track ▸ Edge apron (app/core/trackmenu.js), the width of the apron every export of this track lays outside the road's open edges (src/export/apron.js), saved with the track
// (app/core/coreshell.js setEdgeApron). Built each time Track opens, so it shows the open track's width; a width the shell refuses puts back the width kept.
// The help line is the librarian's ruling (2026-10-30): at 0 the side face is scenery, not physics
const APRON_HELP = '0 closes the gap visually only; a wheel can still drop under.';
function apronField(doc, shell) {
  const label = doc.createElement('label'), span = doc.createElement('span'), input = doc.createElement('input'), help = doc.createElement('span');
  label.className = 'author-row apron-row'; span.textContent = 'Edge apron (m)';
  label.title = 'a strip outside each open edge of the road, sloping down, so a wheel that drops off the edge rides back up instead of hanging under the road. Saved with the track; 2.0 m unless set';
  input.type = 'number'; input.min = '0'; input.max = '10'; input.step = '0.1'; input.value = String(shell.edgeApron());
  input.setAttribute('aria-label', 'edge apron width in metres');
  help.className = 'apron-help'; help.textContent = APRON_HELP;
  input.onchange = () => {
    const t = String(input.value || '').trim(), w = Number(t);
    if (t !== '' && Number.isFinite(w)) shell.setEdgeApron(w);
    input.value = String(shell.edgeApron());
  };
  // D680 (the user, 2026-11-29 01:10: "it comes normal how it is, but then can be tweaked in different ways from there ... to even how thick the bottom underside is"):
  // the apron's Slope and the underside's depth beside the width, each one undo step through the shell, each ranged by measurement (src/core/document.js). A second
  // help line gives the ranges in plain words; a third appears when the track's apron no longer catches the D563 wheel the default catches (the shell's edgeApronLimits).
  const knobs = typeof shell.edgeApronLimits === 'function', fields = [input], warn = doc.createElement('span');
  // and, first, where the cap lays the set slope shallower than set on this road's banking (the shell's edgeApronLimits capText, empty when it does not)
  const refresh = () => { if (knobs) { const L = shell.edgeApronLimits(); warn.textContent = [L.capText || '', L.caught ? '' : apronWheelHelp(L)].filter(Boolean).join(' '); } };
  const knob = (text, aria, [lo, hi], step, get, setTo) => {
    const s = doc.createElement('span'), i = doc.createElement('input');
    s.textContent = text; i.type = 'number'; i.min = String(lo); i.max = String(hi); i.step = step; i.value = String(get());
    i.setAttribute('aria-label', aria);
    i.onchange = () => { const t = String(i.value || '').trim(), v = Number(t); if (t !== '' && Number.isFinite(v)) setTo(v); i.value = String(get()); refresh(); };
    fields.push(s, i);
  };
  const width = input.onchange; input.onchange = () => { width(); refresh(); };
  if (knobs) {
    const L = shell.edgeApronLimits();
    knob('Slope from level (°)', 'edge apron slope from level in degrees', L.slopeDeg, '1', () => shell.edgeApronSlope(), (v) => shell.setEdgeApronSlope(v));
    knob('Underside depth (m)', 'underside depth in metres', L.depthM, '0.1', () => shell.undersideDepth(), (v) => shell.setUndersideDepth(v));
    const range = doc.createElement('span'); range.className = 'apron-help'; range.textContent = apronRangeHelp(L);
    warn.className = 'apron-help'; refresh();
    label.append(span, ...fields, help, range, warn);
  } else label.append(span, input, help);
  return label;
}
/** D680: the second help line: what Slope and Underside depth do, and their ranges, in plain words. D683: and that a flat apron catches no dropping wheel (the user,
 *  2026-11-30 23:51: "People could make a flat apron on the top of the crest of the banking"), the slope under which it gives the wheel up rounded down */
const apronRangeHelp = (L) => `Slope ${L.slopeDeg[0]} to ${L.slopeDeg[1]}° below level and underside depth ${L.depthM[0]} to ${L.depthM[1]} m. Unset, the apron follows the road's tilt at 25° and the underside is 1.5 m deep. On a banked road a set slope is from level on both sides: 0° is a level shelf. Under ${Math.floor(L.wheel.slopeDeg[0] * 10) / 10}° the apron does not catch a wheel that drops off the edge: a flat apron is runoff, not a catch. On a bank the high side falls further from the road than the slope and the low side less. On a steep bank the high side is held to the fall from the road the underside can be built under (more with a deeper underside), and a line below says where and at what angle. With either set, keep the width near 2 m.`;
/** D680: the third, shown only when the track's apron no longer catches the D563 wheel: the widths and slopes that do, rounded inward */
const apronWheelHelp = (L) => `This apron no longer catches a wheel that drops off the edge the way the default does: that needs a width of at least ${L.wheel.widthM} m and a slope from ${Math.max(L.slopeDeg[0], Math.ceil(L.wheel.slopeDeg[0] * 10) / 10)} to ${Math.floor(L.wheel.slopeDeg[1] * 10) / 10}°; a flatter one is runoff and a steeper one gives it up.`;

function editItems(ctx, { selection = [] } = {}) {
  return [
    { label: 'Undo', title: 'Ctrl+Z', run: (c) => c.shell.undo() },
    { label: 'Redo', title: 'Ctrl+Y or Ctrl+Shift+Z', run: (c) => c.shell.redo() },
    ...(selection.length ? [{ separator: true }, ...selection] : []),
  ];
}

function viewItems() {
  return [
    tick('Drag handles', 'dragHandles', 'marks on the ghost of the next piece (and on a sculpted piece) that you drag to change a value'),
    tick('Colour by grip', 'colourByGrip', 'the track coloured blue below 100% grip, white at 100%, orange above'),
    { separator: true },
    { label: 'Show the guide', title: 'the six-step first track', run: (c) => { const b = c.doc.querySelector('#guide .guide-open'); if (b) b.click(); } },
    { label: 'Reference track…', title: "show another track installed in Assetto Corsa under yours, see-through and at true scale, to study it by eye (read only: nothing is saved or exported)", run: (c) => { c.doc.dispatchEvent(new c.doc.defaultView.CustomEvent('t180:reference-panel')); } },
  ];
}

const MAX_AUTHOR = 64;   // src/export/fromwords.js MAX_AUTHOR
function authorName(settings) {
  let v;
  try { v = settings.get('author', ''); } catch (e) { return ''; }   // a settings object that fails gives no name: the export writes today's author
  return typeof v === 'string' ? v.trim().slice(0, MAX_AUTHOR) : '';
}
function authorField(doc, settings) {
  const label = doc.createElement('label'), span = doc.createElement('span'), input = doc.createElement('input');
  label.className = 'author-row'; span.textContent = 'Author name';
  label.title = "the name written as the track's author in Assetto Corsa and Content Manager; blank writes t180-track-builder. The builder is credited either way";
  input.type = 'text'; input.maxLength = MAX_AUTHOR; input.placeholder = 't180-track-builder'; input.value = authorName(settings);
  input.setAttribute('aria-label', 'author name');
  input.onchange = () => { input.value = String(input.value || '').trim().slice(0, MAX_AUTHOR); settings.set('author', input.value); };
  label.appendChild(span); label.appendChild(input);
  return label;
}

function settingsItems(ctx, { soundRow = null, acFolder = null, acAllow = null, authorRow = null, blenderItem = null } = {}) {
  return [
    { section: 'Sound' }, ...(soundRow ? [{ node: soundRow }] : []),
    // each theme is a look with its own melody; the look changes at once and the melody as soon as its two files are in (app/index.html, app/sound.js).
    // Random (it was called Music; it is still saved as music, so a setting saved before reads the same). It is listed after the named looks: a new install
    // opens in Sigil (app/index.html's boot), and Random is one choice among them, not the first
    // A click on Random while it is ticked unticks its box (toggle false) and the saved value does not change, so no listener runs: it asks for a new pick
    // itself (ctx.repickTheme, app/index.html), so the click picks a look on a fresh start too (a review found this). Only when music was already SAVED: with nothing saved
    // (a fresh install) settings.set is a change, undefined to music, and its listener picks already; asking again picked twice, and 1 time in 3 came back to the start look
    { section: 'Theme' }, ...choice('theme', [
      ...[['aqua', 'Aqua'], ['skyline', 'Skyline'], ['glass', 'Glass'], ['aurora', 'Aurora']].map(([v, l]) => [v, l, `${l}'s look and its own melody, every start; the melody changes a moment after the look, once its files are in`])
        .flatMap((it) => (it[0] === 'skyline' ? [it, ['skyline-night', 'Skyline Night', 'Skyline at night: navy glass, a city glow on the horizon and a few stars, with Skyline\'s melody']] : [it])),   // Skyline Night, on Skyline's melody
      ['sigil', 'Sigil', 'the black-and-bone look, with its own melody, Obsidian'], ['music', 'Random', 'a look and its own melody, picked at random each start, and picked again when you choose this']])
      .map((it) => (it.label === 'Random' ? { ...it, toggle: (on, c) => { const was = c.settings.get('theme', undefined); c.settings.set('theme', 'music'); if (was === 'music' && typeof c.repickTheme === 'function') c.repickTheme(); } } : it)),
    { section: 'Turn & climb read as' }, ...choice('turnClimbAs', [['corner', 'corner °, ends straight'], ['rate', 'rate °/100 m']]),
    { section: 'Grid step (Turn to grid)' }, ...choice('gridStep', [[90, '90°'], [45, '45°'], [15, '15°']]),
    { section: 'Pieces' }, tick('Mirror on insert', 'mirrorOnInsert', 'add saved pieces as their left/right mirror image'),
    { section: 'Checker' }, tick('Wall raycasting (CSP)', 'csp', 'the checker\'s wall raycasting'),
    ...(acFolder || acAllow || authorRow ? [{ section: 'Assetto Corsa' }, ...(authorRow ? [{ node: authorRow }] : []), ...(acFolder ? [{ node: acFolder }] : []), ...(acAllow ? [{ node: acAllow }] : [])] : []),
    ...(blenderItem ? [{ section: 'Blender' }, blenderItem] : []),   // File ▸ Export for Blender's .fbx runs this Blender (app/menubar/blenderexport.js)
    { separator: true },
    { label: 'Reset the guide', title: 'the guide opens by itself again at the next start', run: (c) => c.resetGuide() },
  ];
}

function acNodes(container) {
  if (!container || !container.children) return { acFolder: null, acAllow: null };
  const kids = [...container.children];
  return {
    acFolder: kids.find((e) => e.tagName === 'BUTTON' && /^Assetto Corsa folder/.test(e.textContent)) || null,
    acAllow: kids.find((e) => e.tagName === 'LABEL' && e.querySelector && e.querySelector('input[type="checkbox"]')) || null,
  };
}

module.exports = { fileItems, editItems, viewItems, settingsItems, acNodes, authorName, authorField, apronField, APRON_HELP, apronRangeHelp, apronWheelHelp, DEFAULTS };
