// coreshell.js: the app's state and actions for the EQUATION CORE (the core spec's build step (d)). No DOM and no
// Tauri, so it runs headless under node --test and unchanged in the webview (app/lib/cjs.js). it is the app's ONLY builder
// (the user: "can we keep only the equation mode?"): app/shell.js, the old piece builder's shell, is kept only as a test driver for
// the shared preview and validation (its keys moved to app/core/keys.js; app/README.md says why).
//
//   const shell = await createCoreShell({ storage, exporter })
//   shell.extend({ length, targets })   shell.candidate({ length, targets })   shell.undo()   shell.redo()
//   shell.beginBrush({ mode, channel, s0, r })   shell.brushTo(delta)   shell.endBrush()      one undo step per drag
//   shell.close()
//   await shell.exportTo(dir)   shell.openExample(fitText, readText, name)   await shell.save(name)   await shell.open(name)
//   shell.buildExport(opts)   shell.exportDoc()   shell.commitDoc(doc)                       (install and share codes use them)
//   await shell.buildExportAsync(opts)   the same export, run in its own process when the page has one (exporter.runSegmentsAsync); Export and Install use it
//   shell.exportArgs(opts)   the export's arguments [segments, meta, opts], writing nothing (both builds start from it)
//   shell.restore()   await shell.discardRecovery()   await shell.flushAutosave()   await shell.cleanExit()   (autosave)
//   (save also writes the undo history beside the track, open reads it back: see UNDO_CAP below)
//   await shell.backupNow(reason)   await shell.listVersions()   await shell.openVersion(file)   (amendment: previous versions;
//   every Save also moves the file it overwrites into track-backups, natively: src-tauri/src/backups.rs)
//
// AUTOSAVE AND CRASH RESTORE (carried from the piece builder, app/shell.js, the same rules). While the track has unsaved changes it
// is written (debounced by `autosaveMs`) through storage.saveAutosave as { schema: 1, kind: 'core', name, doc } with the document's
// canonical text. Saving under a name, or cleanExit(), clears it. On the next start an autosave left behind is OFFERED as
// state.recovery, never applied behind the user's back: restore() takes it, discardRecovery() clears it. A damaged autosave's bytes are
// kept as a "damaged autosave" backup before this session may autosave over it (or, if they cannot be kept, it is left as it was and this
// session does not autosave), and the app starts anyway, saying so. THE OLD PIECES AUTOSAVE: the native side keeps ONE autosave file, and a piece-builder
// autosave left from (it has no `kind`) cannot be opened here; rather than let the first core autosave overwrite it, it is
// copied aside as an ordinary saved word track (storage.saveDoc, the name in the message), and only then is the file this builder's.
//
// THE SEAM IS THE PIECE BUILDER'S (app/README.md "The seam"), so the preview, the cameras and validation are reused unchanged:
//   state.resolved = { segments, closed }: `segments` are src/core/adapter.js toSegments(doc), the same src/geom segments the
//   piece builder resolves to, so app/preview/trackmodel.js diffs them and extends or sculpts the mesh incrementally by itself.
//   state.history.present is the CORE document (src/core/document.js), with its own undo history.
// Every edit goes through the core (src/core: extend, sculpt, close); the shell never edits a document itself.
// A FAILED ACTION changes nothing and says why (state.message), as app/shell.js does.
// SAVED PIECES, THE UI HALF (the core is src/core/piece.js):
//   shell.selectPiece(i, { extend })   shell.clearSelection()   shell.selectionInfo()   await shell.savePiece(name)   await shell.listPieces()   await shell.insertPiece(name, { mirror })
//   await shell.renamePiece(from, to)   await shell.deletePieceFile(name)   shell.deleteSelection()   shell.proposeDelete()   await shell.applyDelete()   shell.cancelDelete()
//   shell.cutSelection()   await shell.applyCut()   shell.cancelCut()   (the selected pieces cut out, the track left open at the gap)
//   await shell.smoothRamps()   (Track ▸ Smooth ramps: the bank, cup and edge ramps re-laid C2, the route kept; a backup first, one undo step)
//   await shell.bankLap()       (Track ▸ Bank the lap: a closed lap banked as Close banks the lap it closes, the route kept; a backup first, one undo step)
// TIMING: state.lastStep = { op, ms } for the last edit, the document operation plus the adapter's segments (spec test 6's
// "per step" is measured by the bench on the same calls, not on this field).
'use strict';

const D = require('../../src/core/document.js');
const PL = require('../../src/doc/pitlane.js');   // D677: the pit lane's smallest gap from the road (PIT_GAP_MIN_M)
const EXT = require('../../src/core/extend.js'), { extend } = EXT;
const LV = require('../../src/core/level.js');
const TB = require('../../src/core/turnby.js');
const GT = require('../../src/core/gridturn.js');   // 2026-10-12: Turn to grid
const SH = require('../../src/core/sharp.js');
const SC = require('../../src/core/sculpt.js');
const { sculpt, pieceOffsets } = SC;
// A BANK DRAG IS APPLIED AS GIVEN, past a full turn too (D677 (2), his answer 6 of 2026-11-27 01:11: lighthouse exo_memory/briefs/t180_unmakeable_shapes.md:68).
// Sculpt's bank handle and the bank brush both reach brushTo below. From his 2026-10-06 rule (entered by 89b1859) until D677 (2), a drag that would take the bank at
// its centre past one turn was sent on as the delta landing back within it (bankWithinTurn), so a piece rolling -340 -> -392 dragged by -10 unwound to -16 at the
// drag's first step. Now the road rolls on, as a typed bank does (panel.js inHeadTurn); the handle's label still shows the bank within one turn (handles.js format, D259).
// The ghost's bank handle and the extra bank handle do not come through here: they write the bank field or its rows, which lay in the head's turn since 2067c88
// (panel.js inHeadTurn). Two holds at one turn stay there, his to rule on: the ghost handle crossing a full turn from inside one writes the field within one
// turn, and the extra bank handle holds at one turn of its field (D641 R1, handles.js).
const { close } = require('../../src/core/close.js');
// a preview's overlap check (the middle delete's; Close's preview went in the one-press Close) builds the track's mesh and validates it as the export does (src/export/fromwords.js). It lives in
// app/core/overlapjob.js, ONE pure function that the shell runs on the page (no runner given: tests) or that a Web Worker runs (app/core/overlapworker.js), so a preview never freezes the page
const { overlapCheck } = require('./overlapjob.js');
// 2026-10-15: the close itself (Finish to start, a window, the whole lap) and how far each piece moves are app/core/closejob.js, ONE pure job the shell runs on the page
// (no closeRunner given: tests) or that a Web Worker runs (app/core/closeworker.js), so working out a preview never holds the window (4.1 s on a 24 km track)
const CJ = require('./closejob.js');
const RG = require('../validate-ui/redgroups.js');   // every red in plain words, grouped, with where
const EW = require('./exportwords.js');   // the export's warnings in the user's words
const overlapPlacesText = (ck, segs, o) => RG.placesText({ places: RG.groupReds(ck.overlaps, segs, o).flatMap((g) => g.places) });   // "N places", merged as the red list shows them
const AD = require('../../src/core/adapter.js');
const { toSegments } = AD;
const GHOST_CHORDS = 48, GHOST_TURN = 0.03, GHOST_PROBES = 16;   // the drag's ghost: at most 48 chords, none turning the heading by more than 0.03 rad (1.7 degrees), the curvature read at 17 stations
const PC = require('../../src/core/piece.js');   // saved pieces (save a run, put one at the head, mirror it, delete pieces)
const BS = require('../../src/core/bankswing.js');   // Bank the bend: one bank swing laid across a stretch of road
const SR = require('../../src/core/smoothramps.js');   // Track ▸ Smooth ramps
const EV = require('../../src/core/even.js');   // Sculpt's Even: a run's width brought to one value (D678)
const EVW = require('./evenwords.js');   // what Even says when it lands
const { bankLapWith, budgetNote } = require('../../src/core/finish.js');   // Track ▸ Bank the lap
const RAMP_WORD = Object.freeze({ phi: 'bank', c: 'cup', e: 'edge', er: 'right edge' });
// the offset channels h and l: offsetPath(doc, segments, path) lifts a path and recomputes its frame.
// Not at 17c2301; when the adapter exports it, the shell hands it on as `resolved.lift`, so the preview and the export
// read the road AS BRUSHED (the segments alone do not carry the offsets).
const offsetPath = typeof AD.offsetPath === 'function' ? AD.offsetPath : null;
// THE READOUT (src/core/readout.js): a piece's length and the change it makes in turn, climb and bank, for the panel
// (the ghost, candidateReadout) and the labels on the track (every placed piece, pieceReadout)
const RD = require('../../src/core/readout.js');
const SHPR = require('../../src/core/shaperead.js');   // an undone piece with no kept values: what its shape does, read (computed only when the panel asks)
// THE HEAD'S STATE: what the track is doing at its open end, for Extend's fields to SHOW instead of blanks. On an empty track it
// is the state extend() starts the first piece from (src/core/extend.js: level, straight, the family's measured width and rate)
const { WIDTHS, RATES } = require('../../src/geom/fonts.js');
const XS = require('./xsec.js');   // the cross-section channels' names: the edge curve and the tube
const CL = require('./centreline.js');   // the Sculpt guard (the centreline must not move)
const JU = require('../../src/core/jump.js');   // the free jump: a free flight and the landing you place by hand
const JW = require('./jumpwords.js');   // the core's jump refusals in plain words
const LD = require('./landing.js');
const GL = require('./griplike.js');   // the grip field's checks and words   // the landing's number boxes: values and units

const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9 _-]{0,59}$/;
const PREFIX = 'eq-';                 // core documents are stored under this prefix; the old piece builder's word tracks (no prefix) stay on disk, unlisted
const BRUSH_MODES = Object.freeze(['local', 'rate']);
// (the user, 11:55: "when you save a track, but then close program, reopen and go back to it, you cannot undo pieces of the track ... not cool"): THE UNDO HISTORY SURVIVES SAVE AND RESTART.
// Save writes a SIDECAR, storage.saveUndo(PREFIX + name, text), beside the track (natively eq-<name>.t180undo; the track file is unchanged, so share codes, exports and older builds read it as ever):
// { schema: 1, kind: 'core-undo', present, past: [...], future: [...] }, every document D.serialize'd, the last UNDO_CAP steps (the past's newest, the future's nearest). Open restores it ONLY when its
// `present` is the opened file byte for byte; a mismatch (the file was replaced, pasted, edited elsewhere, or saved by an older build) drops it silently, never mixed; a sidecar that is damaged opens
// the track with no history and says so once. The autosave carries the same text in its `undo` field, so Restore after a crash can undo too.
const UNDO_CAP = 200;
const UNDO_KIND = 'core-undo';
const serialText = new WeakMap();   // a document is immutable: its text is computed once, so a save or an autosave only serializes the steps made since the last
const textOf = (d) => { let t = serialText.get(d); if (t === undefined) { t = D.serialize(d); serialText.set(d, t); } return t; };
/** The sidecar text for a history whose present is `presentText`: the last UNDO_CAP past steps and the UNDO_CAP nearest future ones. */
// THE VALUES THAT MADE A STEP (2026-11-25, the user: "it shows you the values of the shape ... helps users remember how they got the shape they did"): the panel notes, for the document an
// Extend (or a Level, a Jump, ...) made, what was typed to make it ({ before, made }); the shell keeps them beside the history and the undo file carries them in an OPTIONAL `made` list
// (one entry per step of past, present, future in order, null where none were kept). The track file is untouched, and a reader that does not know `made` ignores it (it reads kind, schema,
// present, past and future only: checked against 3b33b38, app/test/undo-values.test.js row R8).
const madeOf = new WeakMap();
function packHistory(h, presentText) {
  const past = h.past.slice(-UNDO_CAP), future = h.future.slice(0, UNDO_CAP), chain = [...past, h.present, ...future];
  const made = chain.map((x, k) => { const r = k > 0 ? madeOf.get(x) : null; return r && r.before === chain[k - 1] ? r.made : null; });
  return JSON.stringify({ schema: 1, kind: UNDO_KIND, present: presentText, past: past.map(textOf), future: future.map(textOf), ...(made.some((m) => m) ? { made } : {}) });
}
// A SAVED PIECE'S RECIPE (L238; the user, 2026-11-25 07:02: "i need to know how to make it by hand with the program, as well, in saved pieces ... it allows you to tweak the piece"): the numbers an
// Extend was typed with, kept beside the saved piece (<name>.t180recipe, the pieces folder; the piece file is unchanged, piece.js refuses unknown fields). Only for a piece the panel laid in ONE step
// that is still exactly what that step laid (the same piece objects): a run of several steps has no single set of numbers, a piece changed since (a grip, a sculpt) is not what the numbers made, and a
// step that was not an Extend has its own command to lay it again. The recipe names the piece file's text by a hash (FNV-1a with its length) so a sidecar left beside another file of the same name is
// not used.
const RECIPE_KIND = 'piece-recipe';
const textHash = (t) => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return `${t.length}:${h.toString(16)}`; };
/** The made record of the one Extend that laid exactly the selected pieces of `d` (history `h` holds it), or null. */
function recipeMade(h, s, d) {
  const chain = [...h.past, h.present];
  for (let k = chain.length - 1; k > 0; k--) {
    const r = madeOf.get(chain[k]);
    if (!r || r.before !== chain[k - 1] || !r.made || r.made.op !== 'extend') continue;
    const added = chain[k].pieces.slice(chain[k - 1].pieces.length);
    if (added.length !== s.ids.length || added.length === 0 || s.from > s.to) continue;
    if (added.every((P, i) => d.pieces[s.from + i] === P)) return r.made;
  }
  return null;
}
/** { history } for a sidecar that belongs to `presentText` (the opened document `d`), { mismatch: true } for one that belongs to another file, { bad: why } for one that cannot be read. All or nothing. */
function unpackHistory(sideText, presentText, d) {
  let o;
  try { o = JSON.parse(sideText); } catch (e) { return { bad: `it is not JSON (${e.message})` }; }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return { bad: 'it is not a record' };
  if (o.kind !== UNDO_KIND || o.schema !== 1) return { bad: 'it is not an undo history this build reads' };
  if (typeof o.present !== 'string' || !Array.isArray(o.past) || !Array.isArray(o.future)) return { bad: 'it is missing its present, past or future' };
  if (o.present !== presentText) return { mismatch: true };
  // SHARED PIECES (2026-10-13, the user on ELYSIUM: after reopening, each undo froze the window): every step was parsed on its own, so a piece unchanged between
  // two steps was two different objects, and everything that reuses work for an unchanged piece by its OBJECT (the segment cache, adapter.js toSegments `cache`; the
  // preview's keys; the checker) saw 24 km of new road on every undo: 54 to 102 s an undo, measured. Now a piece whose text is the same as one already read IS that
  // object (the opened track's own pieces first), as it would have been had the history been made in this session.
  const known = new Map(d.pieces.map((P) => [JSON.stringify(P), P]));
  const shared = (doc) => { let same = true; const pieces = doc.pieces.map((P) => { const k = JSON.stringify(P), have = known.get(k); if (have) { if (have !== P) same = false; return have; } known.set(k, P); return P; }); return same ? doc : Object.freeze({ ...doc, pieces: Object.freeze(pieces) }); };
  const docs = (list, what) => list.map((t, i) => { if (typeof t !== 'string') throw new Error(`${what} step ${i + 1} is not text`); try { return shared(D.parse(t)); } catch (e) { throw new Error(`${what} step ${i + 1}: ${e.message}`); } });
  try {
    const past = docs(o.past, 'past'), future = docs(o.future, 'future');
    if (Array.isArray(o.made)) { const chain = [...past, d, ...future]; o.made.forEach((m, k) => { if (k > 0 && k < chain.length && m && typeof m === 'object' && !Array.isArray(m)) madeOf.set(chain[k], { before: chain[k - 1], made: m }); }); }   // values that cannot be read are dropped, never the history
    return { history: Object.freeze({ ...D.createHistory(d), past: Object.freeze(past), future: Object.freeze(future) }) };
  } catch (e) { return { bad: e.message }; }
}
// SCULPT: the channels that shape a placed piece without steering the track (bank, width, wall rise, cup, edge angle, edge start, tube sweep). Turn (kh), climb (kv) and the height and sideways offsets
// are NOT in it: they carry everything after them. In Sculpt the brush takes these only, and every step is checked against the centreline (app/core/centreline.js)
const SCULPT_CHANNELS = Object.freeze(['phi', 'c', 'w', 'e', 's', 'r', 't', 'er']);
// SCULPT AS ITS OWN MODE (the user's go, 2026-10-20 14:53, on the design's §3): the tools, named by what the hand does, each
// resolved to the brush's (mode, channel) and its FAMILY, which sets the guard. SHAPE: the centreline does not move, and the shape guard stays on. LOCAL: the road inside the window moves and the
// road after it does not (the offset channels are zero outside it). ROUTE: the road after the window moves (a rate or a length changed); on a closed lap it is re-closed on RELEASE, never per step.
// Smooth takes the channel of the tool used last, and its family follows that channel.
const SCULPT_TOOLS = Object.freeze({
  'grab-up': Object.freeze({ mode: 'local', channel: 'height', family: 'local' }),
  'grab-side': Object.freeze({ mode: 'local', channel: 'lateral', family: 'local' }),
  stretch: Object.freeze({ mode: 'stretch', channel: null, family: 'route' }),
  bend: Object.freeze({ mode: 'rate', channel: 'kh', family: 'route' }),
  climb: Object.freeze({ mode: 'rate', channel: 'kv', family: 'route' }),
  twist: Object.freeze({ mode: 'rate', channel: 'phi', family: 'shape' }),
  width: Object.freeze({ mode: 'rate', channel: 'w', family: 'shape' }),
  cup: Object.freeze({ mode: 'rate', channel: 'c', family: 'shape' }),
  edge: Object.freeze({ mode: 'rate', channel: 'e', family: 'shape' }),
  'edge-right': Object.freeze({ mode: 'rate', channel: 'er', family: 'shape' }),
  'edge-start': Object.freeze({ mode: 'rate', channel: 's', family: 'shape' }),
  wall: Object.freeze({ mode: 'rate', channel: 'r', family: 'shape' }),
  sweep: Object.freeze({ mode: 'rate', channel: 't', family: 'shape' }),
  smooth: Object.freeze({ mode: 'smooth', channel: null, family: null }),
  // EVEN (D678): the selected run's width to one value, the far rim held when the drag starts from a rim (src/core/even.js); it moves l and h with w, so it is local
  even: Object.freeze({ mode: 'even', channel: 'w', family: 'local' }),
});
/** The family a channel's edit belongs to: the rates steer the road after them, the offsets move only the road under the window, the rest shape it. */
const familyOf = (ch) => (ch === 'kh' || ch === 'kv' ? 'route' : ch === 'height' || ch === 'lateral' || ch === 'h' || ch === 'l' ? 'local' : 'shape');
/** how much of a route tool's drag the re-closed lap still holds in the window: the drag's own change (its rate channel, or Stretch's piece
 *  lengths) projected onto what the close left, 1 = all of it, 0 = none. At the seam the close can only re-solve the piece the tool changed, so the drag is taken back; the release
 *  says so instead of only "closed again". null when the pieces cannot be compared (the drag changed nothing measurable, or the arrays differ). */
function keptShare(base, open, closed, idx, tool) {
  const T = SCULPT_TOOLS[tool];
  if (!T || !base || !open || !closed) return null;
  let num = 0, den = 0;
  for (const i of idx) {
    const b = base.pieces[i], o = open.pieces[i], c = closed.pieces[i];
    if (!b || !o || !c) return null;
    if (T.mode === 'stretch') { const d = o.length - b.length; num += (c.length - b.length) * d; den += d * d; continue; }
    const bb = b.channels && b.channels[T.channel], oo = o.channels && o.channels[T.channel], cc = c.channels && c.channels[T.channel];
    if (!bb || !oo || !cc || bb.length !== oo.length || oo.length !== cc.length) return null;
    for (let k = 0; k < bb.length; k++) { const d = oo[k] - bb[k]; num += (cc[k] - bb[k]) * d; den += d * d; }
  }
  return den > 0 ? num / den : null;
}
/** the release's message when the lap's start pieces closed it and the drag was kept whole. */
function startMovedWords(tool, report) {
  const word = tool === 'climb' ? 'climb' : tool === 'stretch' ? 'stretch' : 'bend';
  return `the lap is closed again: to keep your ${word}, the start of the lap moved (${report})`;
}
/** the release's message. Under half kept, the drag was undone and the user is told what to do; under 0.9, how much was taken back; otherwise as before. */
function closedAgainWords(tool, kept, report) {
  const word = tool === 'climb' ? 'climb' : tool === 'stretch' ? 'stretch' : 'bend';
  if (kept != null && kept < 0.5) return `the lap is closed again: your ${word} was undone to close the lap; ${word} further from the start, or open the lap first (${report})`;
  if (kept != null && kept < 0.9) return `the lap is closed again: closing it took back ${Math.round((1 - kept) * 100)}% of your ${word} (${report})`;
  return `the lap is closed again: ${report}`;
}
/** Smooth works on the document's own channel: the Grab tools' 'height' and 'lateral' are its h and l. */
const coreChannel = (ch) => (ch === 'height' ? 'h' : ch === 'lateral' ? 'l' : ch);
// THE CORE'S BRUSH: src/core/sculpt.js brush(doc, { mode: 'hill' | 'swerve' | 'value' | 'rate', channel, s0, r, delta })
// -> { doc, note? }. It is used when sculpt.js exports it (not at 17c2301, where this was written), and may be
// injected (`brushFn`, tests). The LOCAL brush is its hill (channel 'height') and swerve ('lateral'); they need the document's
// offset channels h and l (pending a decision), and until then the core's brush refuses them by name (NOT_YET), which the
// shell shows as the message. With no E brush at all the local mode is not offered, and the rate brush is the older sculpt().

// The default timers CALL the globals rather than hold them as methods (a browser's setTimeout refuses to run as a method of another
// object, "Illegal invocation", WebView2; app/test/timers-regression.test.js found it in the piece builder).
const callTimers = { setTimeout: (fn, ms) => setTimeout(fn, ms), clearTimeout: (t) => clearTimeout(t) };
const exportError = (code, message) => Object.assign(new Error(message), { name: 'ExportError', code });

async function createCoreShell({ storage = null, exporter = null, brushFn = typeof SC.brush === 'function' ? SC.brush : null, stretchFn = typeof SC.stretch === 'function' ? SC.stretch : null, smoothFn = typeof SC.smooth === 'function' ? SC.smooth : null, now = () => Date.now(), autosaveMs = 1500, timers = callTimers, overlapRunner = null, closeRunner = null, evenRunner = null } = {}) {
  const ok = (msg) => ({ message: msg, messageKind: 'ok' });
  // AUTOSAVE: what the last session left behind, read once at the start (the header says what happens to each kind)
  const canAutosave = !!storage && typeof storage.saveAutosave === 'function';
  let recovery = null, startMessage = null;
  if (canAutosave && typeof storage.openAutosave === 'function') {
    const left = await storage.openAutosave();
    if (left) {
      // A DAMAGED autosave ("left alone" held only until the session's first autosave overwrote it): its bytes are kept
      // as a backup first ("damaged autosave", native backup_track), and only then may this session autosave; if they cannot be kept, the
      // file is left as it is and this session does not autosave over it, exactly as for a Pieces autosave that cannot be kept aside.
      const keepDamaged = async (why) => {
        try {
          if (typeof storage.backupDoc !== 'function') throw new Error('nowhere to keep it');
          const file = await storage.backupDoc('damaged autosave', left);
          startMessage = `an autosave was found but could not be read (${why}); its bytes were kept as ${file} in the app's track-backups folder`;
        } catch (e) { startMessage = `an autosave was found but could not be read (${why}), and could not be kept aside (${e.message}); it is left as it was, and this session does not autosave over it`; recovery = { blocked: true }; }
      };
      let o = null, unreadable = null;
      try { o = JSON.parse(left); } catch (e) { unreadable = e.message; }
      if (!unreadable && (!o || typeof o !== 'object' || Array.isArray(o))) unreadable = 'it is not an autosave record';
      if (unreadable) await keepDamaged(unreadable);
      else if (o.kind === 'core') {
        try { recovery = { name: o.name || null, doc: D.parse(o.doc), docText: o.doc, undoText: o.undo }; } catch (e) { await keepDamaged(e.message); }
      } else {
        const aside = `pieces autosave ${new Date().toISOString().slice(0, 10)}`;
        try {
          if (typeof o.doc !== 'string' || typeof storage.saveDoc !== 'function') throw new Error('nowhere to keep it');
          await storage.saveDoc(aside, o.doc);
          startMessage = `an unsaved track from the old Pieces builder was found; this builder makes equation tracks and cannot open it, so it was kept as the saved word track "${aside}" in the app's tracks folder`;
        } catch (e) { startMessage = `an unsaved track from the old Pieces builder was found and could not be kept aside (${e.message}); it is left as it was, and this session does not autosave over it`; recovery = { blocked: true }; }
      }
    }
  }
  let st = {
    mode: 'core', history: D.createHistory(D.createDoc('untitled')), resolved: { segments: [], closed: false }, resolveError: null,
    message: startMessage, messageKind: startMessage ? 'error' : null, name: null, dirty: false, lastEdited: null, lastStep: null, keptBend: null, brush: null, landingDrag: null, spawnsDrag: null, levelTail: null, levelTailDrag: null, exportReds: null,
    localBrush: !!brushFn, recovery: recovery && !recovery.blocked ? recovery : null,
    selection: null, deleteProposal: null, undoGhost: null, pieceGhost: null, libraryStamp: 0, proposalCheck: null,   // the pieces picked on the track, a pending middle delete, and a counter the library list redraws on
    cutProposal: null,   // a pending cut (cutSelection's preview), dropped with the document it was made on
    bankProposal: null,   // a pending Bank the bend (proposeBankSwing's preview), dropped with the document it was made on
    sculpt: false,   // the Sculpt switch: the brush and the handles on a placed piece change its shape only, never the route
    lastToolChannel: null,   // the channel of the Sculpt tool used last, which Smooth works on
    closePending: null,   // 2026-10-15: a close the worker is working out, { base, finish, startedAt }: no preview yet (closeRunner)
    evenCheck: null,   // D678 repair: Even's sentence being checked after the level, { after, status 'checking', startedAt, via }: its words not said yet (evenRunner)
  };
  // a Pieces autosave that could not be kept aside is never overwritten: this session simply does not autosave
  const mayAutosave = canAutosave && !(recovery && recovery.blocked);
  const subs = new Set();
  let currentJob = null;   // the overlap check running for the preview on screen: { entry, job }
  /** spawnsInfo's answer for document d (memoised by spawnsInfo; `auto` as it normalises it). */
  let spawnsMemo = null;
  // the automatic start's path, GROWN when a piece is added (a placement built the whole track's path again, 13 ms on a 12-piece track with a 1,000 m piece, the measurement of 2026-10-19).
  // An open track whose segments begin with the last one's (the very same objects) at the same start is that path, copied and extended (geom's extendPath gives what buildPath gives, to the bit);
  // anything else is built in full. The path handed out is never grown in place (the copy is), so an answer already given does not change under its reader.
  let spawnPathMemo = null;
  function spawnPath(segs, closed, start) {
    const G = require('../../src/geom/index.js'), sk = start ? JSON.stringify(start) : null, was = spawnPathMemo;
    let p0 = null;
    if (was && !closed && !was.closed && was.sk === sk && segs.length > was.segs.length && was.segs.every((g, j) => g === segs[j])) {
      const p = was.path, blocks = p.blocks.slice(); blocks[blocks.length - 1] = { ...blocks[blocks.length - 1] };
      p0 = G.extendPath({ ...p, samples: p.samples.slice(), starts: p.starts.slice(), segFirst: p.segFirst.slice(), segEnd: p.segEnd.slice(), blocks }, segs);
    } else if (was && was.closed === closed && was.sk === sk && was.segs.length === segs.length && was.segs.every((g, j) => g === segs[j])) p0 = was.path;
    else p0 = G.buildPath(segs, { step: 2, closed, ...(start ? { start } : {}) });
    spawnPathMemo = { segs, closed, sk, path: p0 };
    return p0;
  }
  function spawnsInfoOf(d, auto) {
    const segs = st.resolved.segments;
    try {
      let layout, path, firstLength;
      if (d.spawns) ({ layout, path, firstLength } = spawnsLayout(d, segs, st.resolved.lift, st.resolved.start, { open: !d.closed, base: spawnPath(segs, !!d.closed, st.resolved.start) }));
      else {   // the automatic start, with a pit lane to show: the same placement the export makes
        const p0 = spawnPath(segs, !!d.closed, st.resolved.start);
        path = st.resolved.lift ? st.resolved.lift(p0) : p0;
        try { layout = startLayout(segs, st.resolved.lift, st.resolved.start, { open: !d.closed, base: p0 }); } catch (e) { if (e.code !== 'NO_START_STRAIGHT') throw e; layout = null; }
      }
      // the pit lane: built as the export builds it (src/geom/pitlane.js); a lane that cannot be built says why, in the export's words
      let lane = null, laneError = null;
      if (d.pitLane) {
        try { lane = require('../../src/geom/pitlane.js').buildPitLane(path, segs, laneRoad(d)); } catch (e) { if (e.name !== 'PitLaneError') throw e; laneError = e.message; }
        if (layout) layout = withPitBoxes(layout, d.pitLane);
      }
      if (!layout) return { spawns: d.spawns, pitLane: d.pitLane, lane: lane && laneOutline(lane, d.pitLane.width), laneError, error: 'the start cannot be placed automatically (no straight long enough): place it by hand' };
      const M = require('../../src/markers/index.js'), r = M.placeAll(layout, path, segs, lane ? { lane: { path: lane.path, segments: lane.segments } } : {});
      const res = require('../../src/markers/layout.js').resolveLayout(layout, path, segs);
      return { spawns: d.spawns, pitLane: d.pitLane, firstLength, layout, placed: r.placed, check: r.check, notes: res.notes, missing: res.missing, lane: lane && laneOutline(lane, d.pitLane.width), laneError };
    } catch (e) { return { spawns: d.spawns, pitLane: d.pitLane, error: e.message }; }
  }
  let autoDue = false, autoTimer = null;
  const set = (patch) => {
    if ('message' in patch && !('messageKind' in patch)) patch = { ...patch, messageKind: patch.message ? 'error' : null };
    // a close PREVIEW belongs to the document it was made from; any change of document drops it, so no stale ghost or Apply survives an edit, an undo or an open
    if (patch.history && st.closeProposal && !('closeProposal' in patch) && patch.history.present !== st.closeProposal.base) patch = { ...patch, closeProposal: null };
    // a SELECTION of pieces and a delete PREVIEW likewise belong to the document they were made on (piece numbers mean nothing on another)
    if (patch.history && st.selection && !('selection' in patch) && patch.history.present !== st.selection.base) patch = { ...patch, selection: null };
    // THE UNDO GHOST (2026-11-25) likewise: the road an undo took off the end, shown over the document the undo left; any other change of document (a redo, an edit, an open) drops it
    if (patch.history && st.undoGhost && !('undoGhost' in patch) && patch.history.present !== st.undoGhost.base) patch = { ...patch, undoGhost: null };
    // THE PIECE GHOST (L238) is a saved piece shown over the document it would be added to: any change of document, or picking a piece on the track, drops it
    if (patch.history && st.pieceGhost && !('pieceGhost' in patch) && patch.history.present !== st.pieceGhost.base) patch = { ...patch, pieceGhost: null };
    if (patch.selection && st.pieceGhost && !('pieceGhost' in patch)) patch = { ...patch, pieceGhost: null };
    if (patch.history && st.deleteProposal && !('deleteProposal' in patch) && patch.history.present !== st.deleteProposal.base) patch = { ...patch, deleteProposal: null };
    if (patch.history && st.cutProposal && !('cutProposal' in patch) && patch.history.present !== st.cutProposal.base) patch = { ...patch, cutProposal: null };
    if (patch.history && st.bankProposal && !('bankProposal' in patch) && patch.history.present !== st.bankProposal.base) patch = { ...patch, bankProposal: null };
    const before = st.history.present;
    st = Object.freeze({ ...st, ...patch });
    // the overlap check belongs to the preview it was started for; when that preview goes (Cancel, an edit, an Undo, another selection) the check is STOPPED (the worker terminated)
    if (st.proposalCheck && st.proposalCheck.proposal !== st.closeProposal && st.proposalCheck.proposal !== st.deleteProposal) { abortCheck(); st = Object.freeze({ ...st, proposalCheck: null }); }
    if (mayAutosave && st.dirty && st.history.present !== before) {
      autoDue = true;
      if (autosaveMs > 0) { if (autoTimer) timers.clearTimeout(autoTimer); autoTimer = timers.setTimeout(() => { autoTimer = null; return writeAutosave(); }, autosaveMs); }
    }
    for (const f of subs) f(st); return st;
  };
  async function writeAutosave() {
    if (!autoDue) return;
    autoDue = false;
    const h = st.history, payload = JSON.stringify({ schema: 1, kind: 'core', name: st.name, doc: textOf(h.present), ...(h.past.length || h.future.length ? { undo: packHistory(h, textOf(h.present)) } : {}) });   // its history rides along
    try { await storage.saveAutosave(payload); } catch (e) { set({ message: `autosave failed: ${e.message}` }); }
  }
  /** The saved track a save under `name` would write over, when it is not the open one: { name, savedAt } (savedAt in ms, or null), else null. */
  async function replaceTarget(name) {
    const want = name.toLowerCase(), open = st.name ? st.name.toLowerCase() : null;
    if (open === want) return null;
    const hit = (await storage.listDocs()).find((n) => n.startsWith(PREFIX) && n.slice(PREFIX.length).toLowerCase() === want);
    if (!hit) return null;
    const savedAt = typeof storage.docSavedAt === 'function' ? await storage.docSavedAt(hit) : null;
    return { name: hit.slice(PREFIX.length), savedAt: Number.isFinite(savedAt) ? savedAt : null };
  }
  async function clearAutosave() {
    autoDue = false;
    if (autoTimer) { timers.clearTimeout(autoTimer); autoTimer = null; }
    if (mayAutosave && typeof storage.clearAutosave === 'function') await storage.clearAutosave();
  }
  // ── THE OVERLAP CHECK OFF THE UI THREAD (the user reads a 10 s freeze as broken: Close's preview took 13.4 s on TEST 1, a middle delete's 8.5 to 10.3 s on 13 km) ──
  // With an overlapRunner (the page's: a Web Worker) a preview is shown AT ONCE (the ghost and the per-piece displacement) and its overlap check runs off the thread: state.proposalCheck is
  // { proposal, status 'checking' | 'done' | 'failed', result, error, startedAt, ms, via }, Apply is refused until it is 'done', and Cancel (or any change that drops the preview) terminates the worker.
  // With no runner (the tests, and a page that cannot make a worker is handled below) the check is run on the spot, exactly as it always was, and the proposal carries it as .check.
  function abortCheck() { const j = currentJob; currentJob = null; if (j && j.job) { try { j.job.cancel(); } catch (e) { /* already finished */ } } }
  const checkOf = (p) => (p.check || (st.proposalCheck && st.proposalCheck.proposal === p && st.proposalCheck.status === 'done' ? st.proposalCheck.result : null));
  /** Start the check of proposal `p` (whose document is `d`) and return its entry, for the caller to set as state.proposalCheck together with the proposal; `onDone(entry)` gives the state patch (the message) to set when it ends. A worker that cannot start falls back to the page, AFTER the preview has painted. */
  function beginCheck(p, d, closed, onDone) {
    abortCheck();
    const speed = Number.isFinite(st.designSpeedKmh) && st.designSpeedKmh > 0 ? st.designSpeedKmh : null;
    let job = null;
    if (overlapRunner) { try { job = overlapRunner.start({ doc: d, designSpeedKmh: speed, closed }); } catch (e) { job = null; } }
    const entry = Object.freeze({ proposal: p, status: 'checking', startedAt: now(), via: job ? 'worker' : 'page', result: null, error: null, ms: null, timing: null });
    currentJob = { entry, job };
    const run = job ? job.promise : new Promise((res, rej) => timers.setTimeout(() => { try { res(overlapCheck(p.resolved, speed, { closed })); } catch (e) { rej(e); } }, 0));
    const finish = (r) => {
      if (!currentJob || currentJob.entry !== entry) return;   // cancelled, replaced or dropped meanwhile: this answer is stale
      currentJob = null;
      const done = Object.freeze({ ...entry, ...r, ms: now() - entry.startedAt });
      set({ proposalCheck: done, ...onDone(done) });
    };
    run.then((result) => finish({ status: 'done', result: Object.freeze(result), timing: (job && job.timing) || null }), (e) => { if (!(e && e.cancelled)) finish({ status: 'failed', error: String((e && e.message) || e) }); });
    return entry;   // the caller puts it in the SAME state change as the preview (a panel drawn for the preview must already see its check)
  }
  const doc = () => st.history.present;
  const refusalsOf = { doc: null, map: new Map() };   // (2026-11-10) changeRefusal's kept answers, for one document
  // 2026-10-15: THE CLOSE OFF THE THREAD (closeRunner): the job being worked out for closeBest, { job }, and its stop
  let closeJob = null;
  // the open track's reds as the page's live checker found them, per document (app/validate-ui/index.js noteCheck): a press reuses them instead of checking
  // the open track again (64 s of a 25 km press). Only a check with CSP on counts, as the press checks with it on
  const checked = new WeakMap();
  function abortClose() { const j = closeJob; closeJob = null; if (j) { try { j.job.cancel(); } catch (e) { /* already finished */ } } }
  // ── EVEN'S SENTENCE AFTER THE LEVEL, OFF THE PAGE (D678 repair, U6: on a 27.6 km closed lap the release waited 33 s for it) ──
  // The release (and a typed width) says the first sentence at once (evenwords.js evenDone) and checks the new middle's line as a JOB (evenwords.js evenCheck):
  // through the page's evenRunner (app/validate-ui/checkrunner.js createEvenRunner: the check job in a Web Worker), or, with none (the tests, a page with no
  // Worker), on the page in a timer after the release. state.evenCheck says it is pending; its words are said only if the track is still the document the check
  // was asked about (an edit, an Undo or another level meanwhile drops them). whenEvenChecked() is the promise of the state once it has landed.
  let evenJob = null, evenLanded = null;
  function abortEven() { const j = evenJob; evenJob = null; if (j && j.job) { try { j.job.cancel(); } catch (e) { /* already finished */ } } }
  function beginEvenCheck(before, after, res) {
    abortEven();
    const req = Object.freeze({ before, after, window: res.window, value: res.value, hold: res.hold, reading: res.reading, why: res.why, banked: res.banked, kept: res.keptMove ? res.keptMove() : null });   // plain data for the job (L271: the words carry the reading and the kept edge's move)
    let job = null;
    if (evenRunner) { try { job = evenRunner.start(req); } catch (e) { job = null; } }
    const entry = Object.freeze({ after, status: 'checking', startedAt: now(), via: job ? 'worker' : 'page' });
    evenJob = { entry, job };
    const run = job ? job.promise : new Promise((resolve, reject) => timers.setTimeout(() => { try { resolve(EVW.evenCheck(req)); } catch (e) { reject(e); } }, 0));
    const mine = () => evenJob && evenJob.entry === entry;
    evenLanded = run.then((said) => {
      if (!mine()) return st;   // replaced or cancelled meanwhile
      evenJob = null;
      if (doc() !== after) return set({ evenCheck: null });   // the track changed: the words were about a document no longer there
      return set({ evenCheck: null, ...ok(said.message), evenLeaves: said.leaves });
    }, (e) => {
      if (!mine() || (e && e.cancelled)) return st;
      evenJob = null;
      if (doc() !== after) return set({ evenCheck: null });
      return set({ evenCheck: null, message: `${EVW.evenDone(res)} The check of where the car runs on the new middle could not be made: ${(e && e.message) || e}`, messageKind: 'error' });
    });
    return entry;   // the caller puts it in the SAME state change as the level
  }
  /** The boxes' values ({ forward, left, up, heading, pitch, bank }, in m and degrees) as the pose the core takes (radians). */
  const landingPose = (ui) => Object.assign({}, ...Object.entries(ui || {}).map(([k, v]) => LD.poseOf(k, v)));
  // the Jump button's document: the current piece placed as Extend would place it (extendOpts, or null: take off from the track's end as it is), a free flight to the default landing, a 60 m straight
  // the turn field read as a corner (extendOpts.turnDeg) is placed by Extend alone (TB.extendCorner). Jump, Level and To floor solve or place the piece
  // their own way and would drop it, so they refuse it by name, and the turn typed is never silently lost
  // Level and To floor place a corner turn exactly (src/core/level.js builds on Turn by's piece and solves only the climb) and drop a
  // climb corner (the fields carry the last piece's climb on, and the climb is what they solve), so they do not call this; Jump still refuses both
  const noCorner = (o, what, turnOk = false) => {
    if (o && ((!turnOk && 'turnDeg' in o) || 'climbDeg' in o)) {
      const which = [!turnOk && 'turnDeg' in o ? `turn ${o.turnDeg}°` : null, 'climbDeg' in o ? `climb ${o.climbDeg}°` : null].filter(Boolean).join(' and ');
      throw new D.CoreError('TURN_AS_CORNER', `${what} takes ${turnOk ? 'the climb as a rate' : 'the turn and the climb as rates'}: set "turn & climb as" to rate, or place the ${which} with Extend first`);
    }
  };
  const jumpFor = (extendOpts) => { noCorner(extendOpts, 'Jump'); return JU.jumpHere(doc(), extendOpts || null); };
  let reads = null;   // the last pieceReadouts answer, { doc, reads, poses } (src/core/readout.js pieceReadouts)
  // the user, 2026-10-12: "a solid lag when putting the pieces down". Every commit converted EVERY piece again (about 90 ms on a 9-piece
  // track); the cache returns an unchanged piece's last segments, so a placement converts only what changed (adapter.js toSegments `cache`)
  const segCache = new WeakMap();
  const tailPaths = new WeakMap();   // Level end's span: the path a resolved track builds, once (levelTailInfo)
  const segmentsOf = (d, more) => (d.pieces.length ? toSegments(d, { cache: segCache, ...more }) : []);
  // (the user: "even turning a 1000m straight isnt smooth and laggy as hell"): while a handle is DRAGGED the ghost of the next piece is rebuilt on every move, and a
  // piece is cut into chords of 2 m, so its cost grew with its length (1,000 m: 20 ms a move; 5,000 m: 100 ms). The ghost's piece is now cut into at most GHOST_CHORDS chords
  // (never shorter than the 2 m it always was, and never so long that the heading turns more than GHOST_TURN radians in one), so a drag costs about the same at 1,000 m as
  // at 20,000 m; the piece that is placed, the export and the full ghost built when the drag stops are cut as before. A drag is a preview, and the release is exact.
  const ghostSegM = (P) => {
    let kmax = 0; for (let j = 0; j <= GHOST_PROBES; j++) { const v = D.valuesAt(P, (P.length * j) / GHOST_PROBES); kmax = Math.max(kmax, Math.abs(v.kh), Math.abs(v.kv)); }
    return Math.max(2, Math.min(P.length / GHOST_CHORDS, kmax > 0 ? GHOST_TURN / kmax : Infinity));
  };
  // THE START POSE travels with the segments (found by test 1): the geometry's shape depends on the start PITCH, so a path
  // grown from the origin at pitch 0 is not the document's lap. A real track opened as an example starts where its first station is.
  // THE UNDO GHOST (the user, 2026-11-25 01:33: "you should see the ghost of the piece you undo every time you undo"): an undo that took pieces off the END leaves the road it took as the
  // see-through ghost over the document it left, from the redo state the shell already holds (its pieces are the very objects the placed ones are, so the segment cache answers every
  // one but the removed: nothing is rebuilt). The preview draws a ghost only as an EXTENSION of the placed road, so an undo that changed a piece and removed none has none.
  const undoGhostOf = (was, now) => {
    if (was.closed || now.closed || was.pieces.length <= now.pieces.length || !now.pieces.every((P, i) => P.id === was.pieces[i].id)) return null;
    try { return Object.freeze({ base: now, candidate: { segments: segmentsOf(was), closed: false, start: startOf(was), lift: liftFor(was) }, readout: RD.pieceReadout(was, was.pieces.length - 1), removed: was.pieces.length - now.pieces.length, shapeWords: () => SHPR.shapeWords(SHPR.readFromShape(was, was.pieces.length - 1)) }); } catch (e) { return null; }
  };
  const startOf = (d) => ({ pos: d.start.pos.slice(), theta: d.start.heading, p: d.start.pitch });
  const resolvedOf = (d) => { const segments = segmentsOf(d); return { resolved: Object.freeze({ segments, closed: !!d.closed, start: startOf(d), lift: offsetPath && segments.length ? (p) => offsetPath(d, segments, p) : undefined }), resolveError: null }; };
  // THE GHOST'S LIFT (D678 N5, pane B's read of Even 2.1, "the lavender wash"): a candidate hands on its own document's offsets h and l, as resolvedOf hands on the placed track's.
  // Without it, on a banked road (where the next piece re-lays the last placed piece's bank, D642) the preview's re-laid ghost (app/preview/trackmodel.js ghostSteps) ran from the
  // first grab on and drew the road there with NO offset, up to 2 m beside the placed one, as soon as Sculpt was off; and on any road (B's read 2.4, a flat one) whose head's middle a
  // grab or an Even moved, the copy-and-extend ghost began the next piece at the unoffset head, beside where placing lays it (1.94 m in B's read). Both now lift with it. The lift
  // reads the segments the ghost is built from (a drag's coarse ones when given); otherwise the document's own (the shell's segment cache), found the first time the preview lifts.
  // Every ghost hands it on: the next piece's (candidate), the Jump's (candidateJump), the undone piece's (undoGhostOf) and a saved piece's (showPiece); ghost-offset.test.js rows 1-7.
  const liftFor = (d, segments) => (offsetPath ? (p) => offsetPath(d, segments || (segments = segmentsOf(d)), p) : undefined);
  /** Run an edit; a core error becomes the message, and nothing else changes. */
  // the worst roll rate (°/m) on the road over lap distance [s0, s1], read as the checker reads it (src/validate rollRates, its 20 m chord); a closed lap wraps
  const rollOn = (d, s0, s1) => {
    const V = require('../../src/validate/index.js'), { segments, path } = AD.toPath(d, { step: 2 }), S = path.samples, L = path.lengthM;
    const inside = (x) => (d.closed ? [x, x + L, x - L].some((y) => y >= s0 - 1e-9 && y <= s1 + 1e-9) : x >= s0 - 1e-9 && x <= s1 + 1e-9);
    return V._internal.rollRates(S, (i) => segments[S[i].seg].kind !== 'gap', !!d.closed, L).filter((q) => inside(q.s)).reduce((m, q) => Math.max(m, q.rate), 0);
  };
  const attempt = (fn) => { try { return fn(); } catch (e) { if (e.name === 'CoreError') { set({ message: e.message }); return null; } throw e; } };
  // THE PASS CLEARANCE (D623, src/validate/passclear.js; the user, 2026-11-02: "forbid building the track a little bit closer because of the bulk of the underside").
  // An edit that puts the road closer over another pass than its underside's depth plus a car's room is REFUSED by name, and nothing changes. Only a break the edit
  // MAKES is refused: a track that already has one (opened that way) is still edited freely elsewhere, and the checker shows the old one red. The rule reads the
  // track from the first station the edit moved (or, when the apron's width changed, the whole of it), before and after; an after finding is new when no before one
  // sits at the same place (its s and its other pass's s within CLEAR_SAME_M, or its point within CLEAR_NEAR_M) at least as short.
  const CLEAR_SAME_M = 4, CLEAR_NEAR_M = 2, CLEAR_WORSE_M = 0.01;
  const clearancePath = (res, closed) => { const p0 = spawnPath(res.segments, closed, res.start); return res.lift ? res.lift(p0) : p0; };
  // where the cap lays a slope set from level shallower than set (src/export/apron.js levelCapOf), read on the path the pass-clearance guard reads, once a road
  const capPaths = new WeakMap();
  function apronCapOf(d, res = st.resolved) {
    const A = require('../../src/export/apron.js'), a = A.apronSettingsOf(d);
    if (!a.level || !res || !res.segments || !res.segments.length) return null;
    let p = capPaths.get(res); if (!p) { p = clearancePath(res, !!d.closed); capPaths.set(res, p); }
    return A.levelCapOf(p.samples, a.slopeDeg, a.depthM);
  }
  // the status line's words for a slope or a depth set: the cap's sentence after them when it binds
  const withCap = (msg, d) => { const t = require('../../src/export/apron.js').levelCapText(apronCapOf(d)); return t ? `${msg}. ${t}` : msg; };
  const kmAt = (s) => `${(s / 1000).toFixed(2)} km`;
  // WIN (D678, Even's step only; lighthouse exo_memory/handback/p-d678-even-build-A_2026-11-27.md, 5.2b): the level's window { w0, w1 } (lap distance). Only the stations
  // inside it are read, each against every station of the lap: outside it Even moves nothing past one stored step (0.0123 mm on a 27.6 km lap), and reading from the
  // window to the lap's end cost 4 s a step there. commit and the level-end drag pass none, and read as before.
  // BEFORE_RES (L271 item 2 (a)): the resolved road the edit is measured against, st.resolved unless given; Even's release passes the road before its drag, since by
  // then st.resolved is the dragged road.
  function passClearanceGuard(before, after, res, win = null, beforeRes = st.resolved) {
    if (!res.segments.length) return;
    const PCL = require('../../src/validate/passclear.js'), A = require('../../src/export/apron.js');
    // D680: the apron the track exports with, its width, slope and underside depth (apron.js apronSettingsOf), each the default when the track never set it
    const apronOpts = (x) => { const a = A.apronSettingsOf(x); return { apronM: a.widthM, slopeDeg: a.slopeDeg, depthM: a.depthM, level: a.level }; };
    const sameApron = (a, b) => { const x = apronOpts(a), y = apronOpts(b); return x.apronM === y.apronM && x.slopeDeg === y.slopeDeg && x.depthM === y.depthM && x.level === y.level; };
    const pa = clearancePath(res, !!after.closed), segsB = beforeRes && beforeRes.segments;
    const pb = before && before.pieces.length && segsB && segsB.length ? clearancePath(beforeRes, !!before.closed) : null;
    // the first station the edit moved: the two paths share their stations, to the bit, up to it
    let from = 0;
    if (pb && sameApron(before, after)) {
      const A0 = pb.samples, B0 = pa.samples, m = Math.min(A0.length, B0.length);
      while (from < m && A0[from].s === B0[from].s && A0[from].pos[0] === B0[from].pos[0] && A0[from].pos[1] === B0[from].pos[1] && A0[from].pos[2] === B0[from].pos[2]) from++;
      if (from >= B0.length) return;   // no station of the new track moved: nothing to read
    }
    let to = pa.samples.length - 1;
    if (win) {
      const S = pa.samples; while (from < S.length && S[from].s < win.w0 - 1e-9) from++;
      while (to >= 0 && S[to].s > win.w1 + 1e-9) to--;
      if (from > to) return;   // no station of the window: nothing to read
    }
    const now2 = PCL.passClearance(pa, res.segments, { ...apronOpts(after), from, ...(win ? { to } : {}) });
    if (!now2.length) return;
    const was = pb ? PCL.passClearance(pb, segsB, { ...apronOpts(before), from: Math.min(from, pb.samples.length), ...(win ? { to: Math.min(to, pb.samples.length - 1) } : {}) }) : [];
    const same = (f, b) => f.shortM <= b.shortM + CLEAR_WORSE_M && ((Math.abs(f.s - b.s) <= CLEAR_SAME_M && Math.abs(f.otherS - b.otherS) <= CLEAR_SAME_M) || Math.hypot(f.at[0] - b.at[0], f.at[1] - b.at[1], f.at[2] - b.at[2]) <= CLEAR_NEAR_M);
    const fresh = now2.filter((f) => !was.some((b) => same(f, b)));
    if (!fresh.length) return;
    // the place named: where the two roads themselves meet, when they do anywhere (the plainest fact); else the shortest
    const worst = (l) => l.reduce((m, f) => (f.shortM > m.shortM ? f : m)), clips = fresh.filter((f) => f.clip);
    const w = clips.length ? worst(clips) : worst(fresh), idAt = (s) => RG.pieceAt(res.segments, s, { closed: !!after.closed });
    // where: this road (w.s), whose room a car needs, and the other pass (w.otherS), whose road, plank or underside comes into it
    const here = `the road at ${kmAt(w.s)} (${idAt(w.s)})`, there = `the road at ${kmAt(w.otherS)} (${idAt(w.otherS)})`;
    const what = w.clip ? `${there} meets ${here}` : w.gapM <= 0 ? `the underside of ${there} reaches into ${here}` : `the underside of ${there} is ${w.gapM.toFixed(2)} m over ${here}`;
    throw new D.CoreError('PASS_CLEARANCE', `too close to another pass of the road: ${what}; a road over another must keep its underside ${w.needM.toFixed(1)} m clear for a car${fresh.length > 1 ? ` (${fresh.length} places)` : ''}. Nothing changed.`);
  }
  /** Commit a new document as one undo step, timing the operation plus the adapter. */
  const commit = (op, make, extra = {}, guardWin = null) => attempt(() => {
    const t0 = now(), d = make(), r = resolvedOf(d), ms = now() - t0;
    passClearanceGuard(doc(), d, r.resolved, typeof guardWin === 'function' ? guardWin() : guardWin);   // D623: a new break of the pass clearance is refused by name (CoreError: the message, nothing changes)
    return set({ history: D.commit(st.history, d), ...r, dirty: true, message: null, lastStep: { op, ms }, ...extra });
  });
  const lastRoad = (d) => { for (let i = d.pieces.length - 1; i >= 0; i--) if (d.pieces[i].type === 'road') return i; return -1; };
  // the WHOLE-LAP close's protected stretch (the old one-click close, and the whole-lap route of closeBest): the stretch edited last AND the user's straights,
  // since close.js spreads the correction over every piece it is not told to avoid, and left alone it bent a 300 m straight to a 370 m radius
  const wholeLapEdited = (d) => { const last = lastRoad(d); return [...new Set([...(st.lastEdited || [last]), ...straightPieces(d)])]; };
  // the brush, as the core gives its API: height -> hill, sideways -> swerve; a rate channel (kh, kv) -> rate, which re-closes a
  // closed lap itself; bank, width, rise -> value. Without the core's brush, the rate brush is the older sculpt().
  const brushed = (b, delta) => {
    if (b.mode === 'follow') return followed(b, delta);
    if (b.mode === 'stretch') return stretched(b, delta);
    if (b.mode === 'smooth') return smoothed(b, delta);
    if (b.mode === 'even') return evened(b, delta);
    const at = { s0: b.s0, r: b.r, delta, ...(b.sharp ? { sharp: true } : {}) };   // sharp: an opt-in, off by default
    if (b.mode === 'local') return brushFn(b.base, { mode: b.channel === 'lateral' ? 'swerve' : 'hill', ...at });
    if (brushFn) return brushFn(b.base, { mode: b.channel === 'kh' || b.channel === 'kv' ? 'rate' : 'value', channel: b.channel, ...at });
    return sculpt(b.base, { channel: b.channel, ...at });
  };

  // STRETCH, a route tool on a length: the window's road (one piece, or the selected run) made `delta` metres longer by core in ONE call (src/core/sculpt.js
  // stretch(doc, which, L1, { keepRate }): which is a piece index or { from, to }, L1 the road's new length; one factor for the whole run, the bend kept by its area-keeping
  // factor unless keepRate, the joints rebuilt). The pieces it changed are what the release re-closes around.
  const stretched = (b, delta) => {
    const L = b.pieces.reduce((a, i) => a + b.base.pieces[i].length, 0);
    if (!(L + delta > 0)) throw new D.CoreError('BAD_STRETCH', `Stretch: the run is ${L.toFixed(1)} m; it cannot be made ${(L + delta).toFixed(1)} m long`);
    const which = b.span.from === b.span.to ? b.span.from : { from: b.span.from, to: b.span.to };
    const res = stretchFn(b.base, which, L + delta, { keepRate: !!b.keepRate });
    return { doc: res.doc, changed: (res.pieces || b.pieces).map((piece) => ({ piece })) };
  };
  // THE GRAB THAT FOLLOWS: the drag's delta is a SET { h, l, w, phi, c } from the panel's follow
  // (app/core/zonegrab.js), and the core brushes it in one step (src/core/sculpt.js brush `channels`). The pressed point lands on the pointer only when each channel's VALUE at the
  // press changes by what follow asked, so each is divided by the value one unit of brush gives there (reading, at s0 itself; once per base, channel and radius).
  const followRatios = new WeakMap();
  const followRatio = (b, ch) => {
    let m = followRatios.get(b.base); if (!m) followRatios.set(b.base, m = {});
    const id = `${ch}@${b.s0}@${b.r}@${b.sharp}`; if (m[id] !== undefined) return m[id];
    let k = 1;
    try {
      const c = centreOf(b.base, b.s0), unit = c && brushFn(b.base, { mode: 'value', channel: ch, s0: b.s0, r: b.r, delta: 1, sharp: !!b.sharp }).doc;
      const got = unit ? D.channelAt(unit.pieces[c.piece], ch, c.u).v - D.channelAt(b.base.pieces[c.piece], ch, c.u).v : NaN;
      if (Number.isFinite(got) && got > 0.2 && got <= 1.5) k = got;
    } catch (e) { if (!(e instanceof D.CoreError)) throw e; }   // a channel the brush refuses here is refused by the step itself, in its own words
    return (m[id] = k);
  };
  const followed = (b, delta) => {
    if (!delta || typeof delta !== 'object') return { doc: b.base, changed: [] };
    const channels = {}; for (const [ch, v] of Object.entries(delta)) if (v !== 0) channels[ch] = v / followRatio(b, ch);
    if (!Object.keys(channels).length) return { doc: b.base, changed: [] };
    const res = brushFn(b.base, { mode: 'value', channels, s0: b.s0, r: b.r, sharp: !!b.sharp });
    // the grab is sharp by itself, so Sharp's own sentence (for the tick the user turns on) is not said at every step; any other note is
    const note = res && res.note ? res.note.split(' · ').filter((x) => x !== SC.SHARP_NOTE).join(' · ') || null : null;
    return res ? { ...res, note } : res;
  };
  // EVEN, the drag of a selected run's width handle (D678): the run brought to the width at its centre plus the drag, on a 0.5 m snap (the call: snap while
  // dragging), within the width handle's range; the far rim held as the drag began (b.hold). The core's result rides along for the release's words
  const evenValue = (b, delta) => Math.min(EV.EVEN_MAX_M, Math.max(EV.EVEN_MIN_M, Math.round((b.value0 + delta) / EV.EVEN_SNAP_M) * EV.EVEN_SNAP_M));
  const evened = (b, delta) => { const res = EV.even(b.base, { from: b.span.from, to: b.span.to, value: evenValue(b, delta), hold: b.hold }); return { doc: res.doc, changed: res.changed.map((piece) => ({ piece })), even: res }; };
  // SMOOTH, one channel's Laplacian relax under the window, the drag's delta its strength; the core returns a document or { doc, changed, note }
  const smoothed = (b, lambda) => { const res = smoothFn(b.base, coreChannel(b.channel), b.s0, b.r, lambda); return res && res.doc ? res : { doc: res, changed: [] }; };
  /**: the road piece holding lap distance s, and how far into it: { piece, u }, or null. A run's handles read their values here, at the run's centre,
   *  and its ratio is read here too, because on an EVEN run the middle piece's own middle sits half a radius from the centre (measured: a two-piece run landed half the value asked). */
  const centreOf = (d, s) => { const off = pieceOffsets(d); for (let i = 0; i < d.pieces.length; i++) if (d.pieces[i].type === 'road' && s >= off[i] && s <= off[i] + d.pieces[i].length) return { piece: i, u: s - off[i] }; return null; };
  /** a tool's window: the selected RUN (or one piece) as s0 and r, or the radius on the road as given. { s0, r, pieces } or a refusal { message }. */
  const toolWindow = (d, { s0, r, piece, run }) => {
    const span = run || (Number.isInteger(piece) ? { from: piece, to: piece } : null);
    if (!span) return { s0, r, pieces: piecesIn(d, s0 - r, s0 + r) || [] };
    const off = pieceOffsets(d), roads = [];
    for (let i = span.from; i <= span.to; i++) if (d.pieces[i] && d.pieces[i].type === 'road') roads.push(i);
    if (!roads.length) return { message: `SCULPT_PIECE: pieces ${span.from} to ${span.to} hold no road` };
    const lo = off[span.from], hi = off[span.to] + d.pieces[span.to].length;
    return { s0: (lo + hi) / 2, r: (hi - lo) / 2, pieces: roads };
  };
  // THE RELEASE OF A ROUTE TOOL ON A CLOSED LAP. The drag ran on the lap OPEN (no close() per step); endBrush only starts this job and returns. The window's own
  // close first (only the window's pieces move, every other piece bit-identical), in the close worker when there is one; refused, the whole-lap close once with the window protected
  // (the rate brush's old rule); refused again, the drag is DROPPED whole and the message says so (the user's call). The re-closed lap lands as the drag's present: ONE undo step.
  let releaseJob = null;
  const runCloseJob = (args) => {
    const onPage = () => { try { return { out: CJ.runClose(args) }; } catch (e) { if (e && e.name === 'CoreError') return { refused: e.message }; throw e; } };
    let job = null;
    if (closeRunner) { try { job = closeRunner.start(args); } catch (e) { job = null; } }
    if (!job) return Promise.resolve().then(onPage);
    if (releaseJob) releaseJob.job = job;
    return job.promise.then((a) => (a.refused ? { refused: a.refused.message } : { out: { ...a.out, doc: a.out.doc && CJ.relink(args.doc, a.out.doc) } }), (e) => (e && e.cancelled ? { cancelled: true } : onPage()));
  };
  const releaseRoute = (b) => {
    const open = doc();
    // nothing changed (no step, or a step that left the open lap as it was): the lap as it was, no close and no undo step
    if (!b.changedPieces || !b.changedPieces.length || D.serialize(open) === D.serialize(b.base)) return set({ history: b.baseHistory, ...resolvedOf(b.baseHistory.present), brush: null, message: null });
    const win = b.changedPieces, entry = { b, job: null };
    releaseJob = entry;
    set({ brush: { ...b, closing: true }, message: null });
    const closes = (r) => !!(r && r.out && r.out.converged && r.out.doc);
    const stillOurs = () => releaseJob === entry && st.brush && st.brush.closing && st.history.present === open;
    // The closing equations hold the lap's SEAM joint, which only the
    // two road pieces beside the start line can move, so a window away from the seam is refused however wide (+1 to +8 each side all refused on sculpt-frame row 3's lap, ~90 ms a
    // try; it replaced the window grown by one piece each side). The tries: the window; the window and the lap's last road piece; and the first too; then the whole lap.
    // A try that is the one before it (the window already holds that piece) is not run again.
    const road = open.pieces.map((P, i) => (P.type === 'road' ? i : -1)).filter((i) => i >= 0), lastR = road[road.length - 1], firstR = road[0];
    const withSeam = (...more) => [...new Set([...win, ...more])].sort((x, y) => x - y);
    // AWAY FROM THE SEAM (a window holding neither the first nor the last road piece)
    // the lap's START PIECES are tried first, the window left as the drag made it, so the user's bend is kept whole (measured: 100% kept, against 51-55% by the window tries,
    // which re-solve the bent piece). This reverses the window-first order there. At the seam the tries are the window's, unchanged.
    // That try is taken only when its result passes the bar (closejob.js barMiss: the road outside the window moves no further than the
    // drag moved it, the start straight still fits, no new red); a miss is refused by name, CLOSE_BAR, and the tries below run in the window order.
    const startTry = firstR !== lastR && !win.includes(firstR) && !win.includes(lastR) ? [firstR, lastR] : null;
    const tries = [...(startTry ? [startTry] : []), ...[win, withSeam(lastR), withSeam(lastR, firstR)].filter((w, k, all) => !k || w.length !== all[k - 1].length)];
    const whole = (rs) => runCloseJob({ doc: open, whole: true, edited: win }).then((r) => (closes(r) || r.cancelled ? r : { failed: [...rs, r] }));
    // the start-pieces try is taken only when its result passes the bar (closejob.js barMiss); a miss is a refusal like any other
    const jobFor = (w) => (w === startTry ? { doc: open, window: w, bar: { base: b.base, edited: win } } : { doc: open, window: w });
    const attempt = (k, rs) => (k === tries.length ? whole(rs) : runCloseJob(jobFor(tries[k])).then((r) => (closes(r) ? { ...r, tried: tries[k] } : r.cancelled || !stillOurs() ? r : attempt(k + 1, [...rs, r]))));
    entry.promise = attempt(0, [])
      .then((r) => {
        if (r.cancelled || !stillOurs()) {   // dropped (Esc), or the document replaced meanwhile
          if (releaseJob !== entry) return st;   // Esc: cancelBrush has already cleared it
          releaseJob = null;   // the history was replaced under the job (adopt, newDoc, an open): the brush it held is cleared, so no tool stays refused
          return st.brush && st.brush.closing ? set({ brush: null, message: 'the track changed while the lap was being closed again, so that re-close was dropped' }) : st;
        }
        releaseJob = null;
        if (r.failed) {
          const why = r.failed.map((x) => (x.refused ? x.refused : x.out && x.out.report) || 'refused').join('; then: ');
          return set({ history: b.baseHistory, ...resolvedOf(b.baseHistory.present), brush: null, message: `ROUTE_NO_CLOSE: the lap could not be closed again after this ${b.tool}, so the drag was dropped and the track is as it was (the window: ${why})` });
        }
        const closed = r.out.doc, h = D.endDrag(D.dragTo(st.history, closed));
        const byStart = !!startTry && r.tried === startTry;   // the start pieces closed it, so the drag is as the user made it, and those pieces moved
        const said = byStart ? startMovedWords(b.tool, r.out.report) : closedAgainWords(b.tool, keptShare(b.base, open, closed, win, b.tool), r.out.report);   // a drag the close took back is said, not only "closed again"
        const keptBend = byStart ? Object.freeze({ doc: closed, pieces: Object.freeze([...startTry]) }) : null;   // the preview hatches these pieces while this is the document
        return set({ history: h, ...resolvedOf(closed), brush: null, dirty: true, lastEdited: win, keptBend, lastStep: { op: `brush:${b.tool}:close`, ms: now() - entry.t0 }, ...ok(said) });
      }, (e) => {
        if (!stillOurs()) { if (releaseJob === entry) { releaseJob = null; if (st.brush && st.brush.closing) return set({ brush: null }); } return st; }
        releaseJob = null;
        return set({ history: b.baseHistory, ...resolvedOf(b.baseHistory.present), brush: null, message: `ROUTE_NO_CLOSE: the re-close failed (${(e && e.message) || e}), so the drag was dropped and the track is as it was` });
      });
    entry.t0 = now();
    return st;
  };

  // what a Sculpt drag really gives at the piece's middle per unit of delta. The brush adds its delta to the control points under a falloff, so the VALUE at the middle peaks a little under
  // the delta (0.995 of it on a 100 m piece): a bank drag to 180 left 179.10 while the handle said 180.00. The brush is linear (the core's value mode is this same sculpt), so one unit run on the drag's base gives the ratio; the drag's
  // delta is divided by it and lands on the value asked for. Worked out once a drag (cached on its base document); 1 where it cannot be read.
  const sculptRatios = new WeakMap();
  const sculptRatio = (b) => {
    const key = b.base; let m = sculptRatios.get(key); if (!m) sculptRatios.set(key, m = {});
    const id = `${b.channel}@${b.ratioAt ? `${b.ratioAt.piece}:${b.ratioAt.u}` : b.sculptPiece}@${b.r}`;
    if (m[id] !== undefined) return m[id];
    let k = 1;
    try {
      const i = b.ratioAt ? b.ratioAt.piece : b.sculptPiece, P = b.base.pieces[i], unit = sculpt(b.base, { channel: b.channel, s0: b.s0, r: b.r, delta: 1 }).doc.pieces[i], mid = b.ratioAt ? b.ratioAt.u : P.length / 2;
      const got = D.channelAt(unit, b.channel, mid).v - D.channelAt(P, b.channel, mid).v;
      if (Number.isFinite(got) && got > 0.5 && got <= 1.5) k = got;
    } catch (e) { if (!(e instanceof D.CoreError)) throw e; }   // a brush that will not run at unit delta is refused by its own step, with its own words
    return (m[id] = k);
  };

  // the RIGHT edge er beside the left (e) in headState and pieceState, so the panel's "right edge °" shows its own side (the panel cannot read the document:
  // src/core/document.js pulls node's fs). Where the document has no er, the right follows the left, as src/core/extend.js makes it
  /** open a TOOL drag: resolve the tool, its channel and family; the window; the guard by family. */
  const openTool = ({ tool, channel, s0, r, sharp, piece, run, keepRate, hold }) => {
    const T = SCULPT_TOOLS[tool];
    if (!T) return set({ message: `BAD_TOOL: "${tool}" is not a Sculpt tool (${Object.keys(SCULPT_TOOLS).join(', ')})` });
    if (st.brush) return set({ message: 'a brush drag is already open' });
    const ch = T.mode === 'smooth' ? channel || st.lastToolChannel : T.channel, family = T.mode === 'smooth' ? (ch ? familyOf(ch) : null) : T.family;
    if (T.mode === 'smooth' && !ch) return set({ message: 'SMOOTH_CHANNEL: smooth which channel? Use a tool first, or pick the channel in the strip' });
    if (T.mode === 'local' && !brushFn) return set({ message: 'the height/lateral brush is not in this build yet: use the rate brush' });
    if (T.mode === 'stretch' && !stretchFn) return set({ message: 'NOT_YET: Stretch is not in this build yet' });
    if (T.mode === 'smooth' && !smoothFn) return set({ message: 'NOT_YET: Smooth is not in this build yet' });
    // EVEN works on a selected piece or run (its handles, or the typed width), never on a radius on the road
    if (T.mode === 'even' && !Number.isInteger(piece) && !run) return set({ message: 'EVEN_RUN: Even works on a selected piece or run: select it (Shift-click for a run), then drag its width handle, or type the width under "Even ▾"' });
    if (T.mode === 'even' && hold !== undefined && !EV.HOLDS.includes(hold)) return set({ message: `EVEN_HOLD: hold is one of ${EV.HOLDS.join(', ')}, got ${hold}` });
    const d = doc();
    // a run Even refuses (a jump, a tube or a split width in reach, a closed lap's start line) is said as the drag opens, not at its first step
    if (T.mode === 'even' && attempt(() => EV.evenWindow(d, run || { from: piece, to: piece })) === null) return st;
    if (T.mode === 'stretch' && !Number.isInteger(piece) && !run) {   // the piece under the brush, as the hint says
      const c = Number.isFinite(s0) ? centreOf(d, s0) : null;
      if (!c) return set({ message: 'Stretch: there is no road under the brush to stretch' });
      piece = c.piece;
    }
    const w = toolWindow(d, { s0, r, piece, run });
    if (w.message) return set({ message: w.message });
    // ROUTE on a CLOSED lap: the drag runs on the lap OPEN, so the brush never closes it per step; the release closes it again
    const closedRoute = family === 'route' && d.closed, base = closedRoute ? Object.freeze({ ...d, closed: false }) : d;
    // the guard by family: SHAPE keeps the shape guard (every step and at the end); local and route have none
    const guard = family === 'shape' ? { sculpt: true, baseResolved: st.resolved, sculptPiece: Number.isInteger(piece) && !run ? piece : undefined, ...(run ? { ratioAt: centreOf(d, w.s0) || undefined } : {}) } : {};
    const mode = T.mode === 'smooth' ? 'smooth' : T.mode;
    // Even's drag is measured from the run's width at its centre, where the run's handle reads it (sculptInfo)
    const evenAt = T.mode === 'even' ? (() => { const c = centreOf(d, w.s0); return { hold: hold || 'centre', value0: c ? D.channelAt(d.pieces[c.piece], 'w', c.u).v : NaN, evenBaseResolved: st.resolved }; })() : {};
    return attempt(() => set({
      history: D.beginDrag(st.history),
      brush: { mode, channel: ch, s0: w.s0, r: w.r, sharp: !!(sharp && brushFn), base, delta: 0, tool, family, pieces: w.pieces, span: run || (Number.isInteger(piece) ? { from: piece, to: piece } : null), keepRate: !!keepRate, baseHistory: st.history, ...(closedRoute ? { closedBase: d } : {}), ...guard, ...evenAt },
      lastToolChannel: T.mode === 'smooth' || !ch ? st.lastToolChannel : ch,
      message: null,
    }));
  };
  // and the right side's width less the width, wd (D677 (b)): 0 where the document has none, so the panel's "right width m" shows the width there
  const withRight = (h, end) => ({ ...h, er: end && end.er && Number.isFinite(end.er.v) ? end.er.v : h[XS.CHANNEL.edge], wd: end && end.wd && Number.isFinite(end.wd.v) ? end.wd.v : 0 });
  const api = {
    getState: () => st,
    /** the values that made a step: the panel notes { before, made } for the document its Extend made; madeFor(doc) gives them back ({ before, made } or undefined). Saved in the undo file. */
    noteMade: (after, rec) => { madeOf.set(after, rec); },
    madeFor: (d) => madeOf.get(d),
    subscribe(f) { subs.add(f); return () => subs.delete(f); },
    brushModes: () => BRUSH_MODES.filter((m) => m !== 'local' || !!brushFn),
    /**
     * SCULPT (the user, 09:17: "a separate mode to sculpt pieces once they are already put down, so they don't change the structure of the rest of the track, it's mostly
     * just banking and cupping tweaks"). On: the brush offers only sculptChannels() and every step is checked against the centreline; beginSculpt reshapes the ONE selected road piece
     * (or `piece`) in place, with the brush centred on it and as wide as it is, so the joints are untouched and stay C1; one drag is one undo step.
     */
    sculptChannels: () => SCULPT_CHANNELS.slice(),
    setSculpt(on) { if (st.brush) return set({ message: 'finish the brush drag first' }); return set({ sculpt: !!on, message: null }); },
    beginSculpt({ channel, piece, sharp = false, tool, keepRate = false, from, to, hold } = {}) {
      if (!st.sculpt) return set({ message: 'SCULPT_OFF: turn Sculpt on first' });
      const d = doc(); let i = piece;
      // a RUN given as from..to (the page's handles on a run): the run is the window; a tool's family sets the guard, and with no tool it is a shape channel's, guarded as shape
      if (Number.isInteger(from) && Number.isInteger(to) && from !== to) {
        if (from < 0 || to >= d.pieces.length || from > to) return set({ message: `SCULPT_PIECE: pieces ${from} to ${to} are not a run of this track` });
        if (tool !== undefined) return api.beginBrush({ tool, run: { from, to }, sharp, keepRate, hold });
        if (!SCULPT_CHANNELS.includes(channel)) return set({ message: `SCULPT_CHANNEL: Sculpt offers only the shape channels (${SCULPT_CHANNELS.join(', ')}); "${channel}" would move the track after it. Turn Sculpt off to use it` });
        const w = toolWindow(d, { run: { from, to } }); if (w.message) return set({ message: w.message });
        if (st.brush) return set({ message: 'a brush drag is already open' });
        return attempt(() => set({ history: D.beginDrag(st.history), brush: { mode: 'rate', channel, s0: w.s0, r: w.r, sharp: !!(sharp && brushFn), base: d, delta: 0, pieces: w.pieces, baseHistory: st.history, sculpt: true, baseResolved: st.resolved, sculptPiece: undefined, ratioAt: centreOf(d, w.s0) || undefined }, message: null }));
      }
      // with a tool, the window may be the selected RUN: the run, centred on its middle, as wide as it; the selection's longWay rule already keeps it inside the lap
      if (tool !== undefined && i === undefined) {
        const s = st.selection; if (!s || s.base !== d) return set({ message: 'select a piece or a run first: click it on the track' });
        if (s.from !== s.to) return api.beginBrush({ tool, run: { from: s.from, to: s.to }, sharp, keepRate, hold });
        i = s.from;
      }
      if (i === undefined) { const s = st.selection; if (!s || s.base !== d || s.from !== s.to) return set({ message: 'select ONE piece first: click it on the track' }); i = s.from; }
      const P = d.pieces[i];
      if (!P || P.type !== 'road') return set({ message: `SCULPT_PIECE: piece ${i} is not a road piece` });
      if (tool !== undefined) return api.beginBrush({ tool, s0: pieceOffsets(d)[i] + P.length / 2, r: P.length / 2, sharp, piece: i, keepRate, hold });
      return api.beginBrush({ mode: 'rate', channel, s0: pieceOffsets(d)[i] + P.length / 2, r: P.length / 2, sharp, piece: i });
    },
    /** The piece the Sculpt handles are on, for the panel: { index, id, length, hasCup, values: { phi (degrees), w (m), c (degrees) } at its middle, halfAt(f) the half-width (m) at a share of its length }, or null (Sculpt off, or not ONE road piece selected). */
    sculptInfo() {
      const s = st.selection, d = doc();
      if (!st.sculpt || !s || s.base !== d) return null;
      // a RUN's handles stand on its middle road piece; one piece is the run of one
      let m = Math.floor((s.from + s.to) / 2); if (!d.pieces[m] || d.pieces[m].type !== 'road') { m = -1; for (let k = s.from; k <= s.to; k++) if (d.pieces[k] && d.pieces[k].type === 'road' && (m < 0 || Math.abs(k - (s.from + s.to) / 2) < Math.abs(m - (s.from + s.to) / 2))) m = k; }
      const P = m >= 0 ? d.pieces[m] : null; if (!P || P.type !== 'road') return null;
      const at = (ch, u) => D.channelAt(P, ch, u).v, mid = P.length / 2;
      // a RUN's values are read at its centre, where the window peaks and its drag lands (item 5); one piece reads at its own middle, as before
      const c0 = s.from !== s.to ? (() => { const w = toolWindow(d, { run: { from: s.from, to: s.to } }); return w.message ? null : centreOf(d, w.s0); })() : null;
      const val = (ch) => (c0 ? D.channelAt(d.pieces[c0.piece], ch, c0.u).v : at(ch, mid)), cupAt = c0 ? !!d.pieces[c0.piece].cup : !!P.cup;
      return { index: m, from: s.from, to: s.to, id: P.id, length: P.length, hasCup: !!P.cup, values: { phi: val('phi') * 180 / Math.PI, w: val('w'), c: cupAt ? val('c') : null }, halfAt: (f) => at('w', Math.max(0, Math.min(1, f)) * P.length) / 2 };
    },
    sculptTo: (delta) => api.brushTo(delta),
    endSculpt: () => api.endBrush(),
    /**
     * EVEN, TYPED (D678): the selected piece or run (or from..to) brought to width `value` (m, exact: no snap), `hold` 'left' | 'right' | 'centre' (src/core/even.js);
     * one undo step, and the words of app/core/evenwords.js. Refused by name with nothing changed: no run, a drag open, or the core's refusals.
     */
    evenRun({ value, hold = 'centre', from, to } = {}) {
      if (st.brush) return set({ message: 'finish the brush drag first' });
      const d = doc(), s = st.selection, span = Number.isInteger(from) && Number.isInteger(to) ? { from, to } : s && s.base === d ? { from: s.from, to: s.to } : null;
      if (!span) return set({ message: 'EVEN_RUN: select the piece or the run to even first: click it on the track (Shift-click for a run)' });
      if (value == null || (typeof value === 'string' && value.trim() === '')) return set({ message: 'EVEN_VALUE: type the width to bring the run to, in metres, or pick the width of the road before or after the run' });
      const v = typeof value === 'string' ? Number(value) : value;
      let res = null;
      const done = commit('even', () => { res = EV.even(d, { ...span, value: v, hold }); return res.doc; }, {}, () => res && res.window);   // the guard over Even's window only, as at the release (L271 item 2 (a))
      if (!res || doc() !== res.doc) return done;   // refused: the message says why, and nothing changed
      return set({ ...ok(EVW.evenDone(res)), evenLeaves: null, evenCheck: beginEvenCheck(d, doc(), res), lastEdited: res.changed, ...(s && s.base === d ? { selection: Object.freeze({ ...s, base: res.doc }) } : {}) });
    },
    /** EVEN's picks: the width just before the selected run and just after it ({ before, after }, m; null where there is no road), for the typed field. */
    evenPicks() {
      const d = doc(), s = st.selection; if (!s || s.base !== d) return null;
      const prev = (() => { for (let i = s.from - 1; i >= 0; i--) { const P = d.pieces[i]; if (P.type === 'flight') return null; if (P.type === 'road') return P; } return null; })();
      const next = (() => { for (let i = s.to + 1; i < d.pieces.length; i++) { const P = d.pieces[i]; if (P.type === 'flight') return null; if (P.type === 'road') return P; } return null; })();
      return { before: prev ? D.channelAt(prev, 'w', prev.length).v : null, after: next ? D.channelAt(next, 'w', 0).v : null };
    },
    /**
     * THE FREE JUMP (the user: "instead of clicking extend, it says jump ... it then lets the user move around a blank straight piece ... through testing in the game trial and error driving it
     * themselves"; the core is src/core/jump.js). jump(extendOpts) is the Jump button: the current piece placed as Extend would place it (extendOpts: what Extend takes, or null to take off from the
     * track's end as it is), then a free flight to a default landing (40 m ahead, the same height, lined up) and a 60 m straight landing: ONE undo step. The core refuses by name (NO_TAKEOFF, CLOSED,
     * JUMP_AFTER_JUMP, BAD_FLIGHT, ...) and the message is that refusal in plain words (app/core/jumpwords.js). candidateJump is the ghost of it for the preview (flagged `jump`, so the
     * Extend handles stay off it); it throws the core's CoreError, which the panel puts through the same words.
     */
    candidateJump(extendOpts) { const d = jumpFor(extendOpts); return { segments: segmentsOf(d), closed: false, start: startOf(d), jump: true, lift: liftFor(d) }; },
    jump(extendOpts) {
      let d; try { d = jumpFor(extendOpts); } catch (e) { if (e && e.name === 'CoreError') return set({ message: JW.jumpWords(e) }); throw e; }
      return commit('jump', () => d, { lastEdited: null, ...ok('Jump placed: move its landing by hand.') });
    },
    /**
     * THE LANDING, while it is the head (the last piece, or the flight still waiting for its landing): null otherwise. { flightId, index, pose } with pose = the number boxes' values in their units
     * (forward, left, up in m; heading, pitch, bank in degrees: app/core/landing.js BOXES), read from the document's readout.
     */
    landing() {
      const d = doc(), L = JU.landingOf(d); if (!L) return null;
      const r = api.pieceReadouts()[L.index];
      return r && r.landing ? { flightId: L.flight.id, index: L.index, pose: LD.boxValues(r.landing) } : null;
    },
    /** Move the landing to the typed values ({ forward, left, up, heading, pitch, bank }, any of them, in the boxes' units): ONE undo step. A refusal says why in plain words and changes nothing. */
    moveLanding(ui) {
      let d; try { d = JU.setLanding(doc(), landingPose(ui)); } catch (e) { if (e && e.name === 'CoreError') return set({ message: JW.jumpWords(e) }); throw e; }
      const was = JU.landingOf(doc()), now2 = JU.landingOf(d);   // the same pose is no step
      return was && now2 && D.FLIGHT_POSE.every((k) => was.flight[k] === now2.flight[k]) ? st : commit('landing', () => d, { lastEdited: null });
    },
    /** A DRAG of the landing (the handles): beginLanding opens it, landingTo(ui) moves the landing to the values from the document as it was when the drag began, endLanding is ONE undo step for the whole drag. */
    beginLanding() {
      if (st.landingDrag) return set({ message: 'a landing drag is already open' });
      const L = JU.landingOf(doc()); if (!L) return set({ message: JW.jumpWords({ code: 'LANDING_NOT_HEAD' }) });
      return attempt(() => set({ history: D.beginDrag(st.history), landingDrag: { base: doc(), flightId: L.flight.id }, message: null }));
    },
    landingTo(ui) {
      const b = st.landingDrag; if (!b) return set({ message: 'no landing drag is open' });
      let d; try { d = JU.setLanding(b.base, landingPose(ui)); } catch (e) { if (e && e.name === 'CoreError') return set({ message: JW.jumpWords(e) }); throw e; }   // a step the core refuses (too close to the take-off) leaves the drag at its last good step
      return attempt(() => { const t0 = now(), h = D.dragTo(st.history, d), r = resolvedOf(d); return set({ history: h, ...r, dirty: true, lastStep: { op: 'landing', ms: now() - t0 }, message: null }); });
    },
    endLanding() {
      if (!st.landingDrag) return st;
      return attempt(() => set({ history: D.endDrag(st.history), landingDrag: null, lastEdited: null }));
    },

    /** EXTEND at the build head: one new piece continuing the last (src/core/extend.js). `targets` set channels (absolute); `turnDeg` (B, the turn field
     *  read as a corner) makes the piece turn exactly that many degrees and end straight (src/core/turnby.js extendCorner). */
    extend: (opts) => commit('extend', () => TB.extendCorner(doc(), opts), { lastEdited: [doc().pieces.length] }),
    /** LEVEL: extend with the fields' piece, its climb solved so it ends straight and level (pitch 0); src/core/level.js. One undo step, like extend. */
    extendLevel: (opts) => commit('level', () => LV.extendLevel(doc(), opts), { lastEdited: [doc().pieces.length] }),
    /** TO FLOOR: …and on the floor (height 0). Too short a piece is refused by name with the length that works (FLOOR_TOO_SHORT), as the message. */
    extendToFloor: (opts) => commit('toFloor', () => LV.extendToFloor(doc(), opts), { lastEdited: [doc().pieces.length] }),
    /** TURN BY: extend with the fields' piece, its turn solved so it turns EXACTLY `deg` degrees (+ = left) and ends straight (turn rate 0); src/core/turnby.js.
     *  One undo step, like extend; too short a piece is refused by name with the length that works (TURN_TOO_SHORT), as the message. */
    extendTurnBy: (opts, deg) => commit('turnBy', () => TB.extendTurnBy(doc(), opts, (Number(deg) * Math.PI) / 180), { lastEdited: [doc().pieces.length] }),
    /** TURN TO GRID (2026-10-12, the user: "its hard to get a straight aligned to the grid from a free flowing spiral turn"): the heading at the end of the track,
     *  degrees (+ = left; 0 = along the grid's +Z), from the segments the preview draws (src/core/gridturn.js). */
    endHeadingDeg: () => (doc().pieces.length && st.resolved ? GT.endHeadingDeg(st.resolved.segments, doc().start.heading) : (doc().start.heading * 180) / Math.PI),
    /** Extend with the fields' piece turned by Turn by onto the nearest `stepDeg` grid direction (90, 45 or 15), ending straight. A tie goes the way the turn field
     *  or the head is turning. On the grid already: nothing is placed, and the message says so (use Straight). One undo step, like Turn by. */
    extendTurnToGrid: (opts, stepDeg = 90) => {
      let turn; try { const kh = opts && opts.targets && Number.isFinite(opts.targets.kh) ? opts.targets.kh : (D.endState(doc()) || { kh: { v: 0 } }).kh.v; turn = GT.gridTurnDeg(api.endHeadingDeg(), Number(stepDeg), Math.sign(kh)); } catch (e) { if (e.code) return set({ message: e.message }); throw e; }
      if (Math.abs(turn) < 1e-6) return set({ message: `the end is already on the ${stepDeg}° grid (heading ${api.endHeadingDeg().toFixed(2)}°): use Straight` });
      return api.extendTurnBy(opts, turn);
    },
    /** SHARP: a corner of `deg` degrees (+ = left) at radius R m, ramped in and out over `ramp` m, exiting dead straight; src/core/sharp.js. Its two pieces
     *  are ONE undo step; a radius too tight for the width is refused by name with the tightest that works (SHARP_TOO_TIGHT), as the message, and nothing changes. */
    extendSharp: (opts, { deg, R, ramp }) => commit('sharp', () => SH.extendSharp(doc(), opts, { angle: (Number(deg) * Math.PI) / 180, R: Number(R), ramp: Number(ramp) }), { lastEdited: [doc().pieces.length, doc().pieces.length + 1] }),
    /**
     * REMOVE THE HEAD (Ctrl+Backspace, the piece builder's key moved to this page): the last piece goes, as ONE undo step. An
     * empty track is refused by name. On a closed loop the loop is OPEN again (what Close changed in the other pieces stays; Ctrl+Z puts
     * the closed lap back whole), and the message says so.
     */
    removeHead() {
      const d = doc();
      if (!d.pieces.length) return set({ message: 'NOTHING_TO_REMOVE: the track has no pieces' });
      const wasClosed = !!d.closed;
      const r = commit('removeHead', () => Object.freeze(D.checkDoc({ ...d, closed: false, pieces: Object.freeze(d.pieces.slice(0, -1)) })), { lastEdited: null });
      return wasClosed && st.history.present !== d ? set(ok('removed the last piece: the loop is open again (Ctrl+Z puts the closed lap back)')) : r;
    },
    // THE LATER CHANGES' NUMBERS FOR THE PANEL (L139, pane C, at B's word): the core's own, passed through, because the panel may not require src/core/extend.js
    // (it pulls node's fs, which the app's loader refuses). null where this core does not export them: the panel then lays 85% and offers nothing
    // D642 (pane B's additive model): a fourth argument, the field's own first ramp still moving under the change ({ step, length }, extend.js secondMinM), passed through
    secondMinM: (ch, a, b, base) => (typeof EXT.secondMinM === 'function' ? EXT.secondMinM(ch, a, b, base) : null),
    // D642 (E's review of d87ba99: the panel's fit check ran secondMinM's full search, a dozen probe roads, on every drag move): whether a change of `span` metres holds, as
    // secondMinM would say, at most ONE probe (extend.js spanHolds, what changeLists asks). null where this core does not export it: the panel then compares with secondMinM
    spanHolds: (ch, a, b, base, span) => (typeof EXT.spanHolds === 'function' ? EXT.spanHolds(ch, a, b, base, span) : null),
    // (2026-11-10) a bank change its comfort length does not pass is decided on the road as built, which only laying it can tell (extend.js bankAsBuilt): the refusal
    // of change k of field ch when these options are laid now, { needM, built (the built road refused it, not its floor), message }, or null when that change is laid
    // k null: any change of that field. The answers are kept for the document and the options (the panel asks the same options from its readout, ghost and handles)
    changeRefusal: (opts, ch, k) => {
      const d = doc(); let key = null; try { key = JSON.stringify([opts, ch, k]); } catch (e) { /* not kept */ }
      if (refusalsOf.doc !== d) { refusalsOf.doc = d; refusalsOf.map.clear(); }
      if (key !== null && refusalsOf.map.has(key)) return refusalsOf.map.get(key);
      let out = null;
      try { TB.extendCorner(d, opts); } catch (e) {
        if (e && e.code === 'BAD_SECOND' && e.channel === ch && (k === null || e.change === k)) out = { needM: e.needM, built: !!e.built, longer: !!e.longer, message: e.message };
      }
      if (key !== null) { if (refusalsOf.map.size >= 16) refusalsOf.map.delete(refusalsOf.map.keys().next().value); refusalsOf.map.set(key, out); }
      return out;
    },
    bankFitFloorM: () => (Number.isFinite(EXT.BANK_FIT_FLOOR_M) ? EXT.BANK_FIT_FLOOR_M : null),
    secondFloorM: () => (Number.isFinite(EXT.SECOND_FLOOR_M) ? EXT.SECOND_FLOOR_M : null),
    cornerMinM: (d, o) => (typeof TB.cornerMinM === 'function' ? TB.cornerMinM(d, o) : null),
    cornerChangeMinM: (d, o, deg, baseDeg) => (typeof TB.cornerChangeMinM === 'function' ? TB.cornerChangeMinM(d, o, deg, baseDeg) : null),   // L139 R1 (pane B): a later corner's shortest, by its angle; D642: and the first corner's degrees under it
    /** The GHOST of an extension: the track as it would be, not committed (the preview's 't180-ghost' candidate), with its offsets' lift (liftFor). */
    candidate: (opts, { coarse = false } = {}) => {
      if (coarse) { const n0 = doc().pieces.length, dc = TB.extendCorner(doc(), opts), sc = segmentsOf(dc, { segMFor: (P, pi) => (pi >= n0 && P.type === 'road' ? ghostSegM(P) : undefined) }); return { segments: sc, closed: false, start: startOf(dc), lift: liftFor(dc, sc) }; }   // the drag's ghost
      const d = TB.extendCorner(doc(), opts); return { segments: segmentsOf(d), closed: false, start: startOf(d), lift: liftFor(d) };
    },
    /** The ghost's readout: what extend(opts) would place, before it is placed (A: the same numbers as after). Throws on bad fields. */
    candidateReadout: (opts) => RD.candidateReadout(doc(), opts),
    /** what easing the ghost's piece out would add (readout.js candidateCorner), apart from candidateReadout, whose numbers are the placed piece's. Through the
     *  shell, because the panel loads in the webview with no node built-in and the core's readout pulls src/core/document.js (core-pieces-ui.test.js row 17). */
    candidateCorner: (opts) => RD.candidateCorner(doc(), opts),
    /**
     * The head's END state in the core's units: kh, kv (rad/m), phi (rad), w (m), c (degrees; a legacy piece's is the edge it renders).
     * And the cross-section channels (app/core/xsec.js): the edge angle and the tube sweep in degrees, the edge start as a share,
     * each the default (0, 0.64, 0) where the document has no such channel: a piece without an edge, a pre-/4 document, or a core without them.
     * An empty track gives the first piece's START (extend.js's own: bowl, level, straight, WIDTHS.bowl, the edge that renders). Read only.
     */
    headState() {
      const e = D.endState(doc());
      // the head piece: the last ROAD piece (a flight carries the road's state), whose `tube` says whether the sweep is the head's
      const roads = doc().pieces.filter((p) => p.type === 'road'), headIsTube = !!(roads.length && roads[roads.length - 1].tube);
      if (e) return withRight({ kh: e.kh.v, kv: e.kv.v, phi: e.phi.v, w: e.w.v, c: e.c.v, ...XS.headOf(e, headIsTube) }, e);
      const fam = 'bowl';   // extend.js: `family || (last ? last.family : 'bowl')`
      return withRight({ kh: 0, kv: 0, phi: 0, w: WIDTHS[fam], c: D.legacyEdgeDeg(fam, WIDTHS[fam], RATES[fam]), ...XS.headOf(null) }, null);
    },
    /** A placed ROAD piece's end values in headState's shape, with its length and whether it is a tube; null for no such piece (2026-10-15: a selected
     *  piece lends them to the Extend fields, so a new piece can be made like it). */
    pieceState(id) {
      const P = doc().pieces.find((x) => x.id === id);
      if (!P || P.type !== 'road') return null;
      const e = D.pieceEnd(P);
      return withRight({ kh: e.kh.v, kv: e.kv.v, phi: e.phi.v, w: e.w.v, c: e.c.v, ...XS.headOf(e, !!P.tube), length: P.length, tube: !!P.tube }, e);
    },
    /** what the ROAD piece at track distance `s` is, for Sculpt's zone grab (app/core/zonegrab.js zoneAt's `piece`): { id, cup, edge, tube, family, s (an edge
     *  piece's edge start there, else null), walls (a half-pipe whose wall rise there is above 0) }, or null where there is no road piece. Read only. */
    zoneInfo(s) {
      const d = doc(), c = Number.isFinite(s) ? centreOf(d, s) : null; if (!c) return null;
      const P = d.pieces[c.piece];
      return { id: P.id, cup: !!P.cup, edge: !!P.edge, tube: !!P.tube, family: P.family, s: P.edge ? D.channelAt(P, 's', c.u).v : null, walls: P.family === 'half-pipe' && D.channelAt(P, 'r', c.u).v > 0 };
    },
    /** why a brush on `channel` centred at s0 with radius r would be refused because a piece under it lacks that channel (src/core/sculpt.js checkReach's
     *  rule), in the hover's words, or null. The window is the radius as given (the brush may widen it; a press then says why in the message line). Read only. */
    zoneRefusal(channel, s0, r) {
      const flag = D.OPTIONAL[channel]; if (!flag || !Number.isFinite(s0) || !(r > 0)) return null;
      const d = doc(), idx = piecesIn(d, s0 - r, s0 + r) || [], P = idx.map((i) => d.pieces[i]).find((x) => x && x.type === 'road' && !x[flag]);
      return P ? `no ${flag} on piece ${P.id}: extend with ${flag === 'edge' ? 'an' : 'a'} ${flag} target first` : null;
    },
    /** Every placed piece's readout, in order: computed ONCE per document (the labels read it every frame). */
    // 2026-10-14 (ELYSIUM: ~260 ms of every placed piece on the window's thread, every one of the 43 labels read again): a ROAD piece's readout reads
    // its own piece, the pose entering it and its corners alone, so a piece whose object, entering pose and corners are the ones it had keeps its readout.
    // (row 3's re-close frame, 85-91 ms of it here): the readouts are read all at once (src/core/readout.js pieceReadouts: the document checked once,
    // the pose carried on), and the carry is by POSE, not by the pieces before it, so a Grab's window no longer reads every piece after it again.
    // (A history read back from its file gives each step its own start object: the poses compare by value, so that carries too.)
    pieceReadouts() {
      const d = doc();
      if (!reads || reads.doc !== d) reads = RD.pieceReadouts(d, reads);
      return reads.reads;
    },

    /**
     * THE BRUSH, one drag = one undo step. beginBrush fixes the brush (its mode, channel, centre s0 and radius r, all on the
     * document as it was when the drag began); brushTo(delta) applies the WHOLE delta to that base, so a drag never
     * accumulates rounding; endBrush commits. mode 'local' is the core's height/lateral brush (channel 'height' | 'lateral');
     * 'rate' is src/core/sculpt.js on one channel (kh, kv, phi, w, r).
     */
    beginBrush({ mode = brushFn ? 'local' : 'rate', channel, s0, r, sharp = false, piece, tool, run, keepRate = false, hold }) {
      if (tool !== undefined) return openTool({ tool, channel, s0, r, sharp, piece, run, keepRate, hold });
      if (!BRUSH_MODES.includes(mode)) return set({ message: `brush mode "${mode}" is not one of ${BRUSH_MODES.join(', ')}` });
      if (mode === 'local' && !brushFn) return set({ message: 'the height/lateral brush is not in this build yet: use the rate brush' });
      if (st.brush) return set({ message: 'a brush drag is already open' });
      // the older sculpt cannot re-close; the core's rate brush does, so this guard is only for the fallback
      if (!brushFn && doc().closed && mode === 'rate' && (channel === 'kh' || channel === 'kv')) return set({ message: 'the loop is closed: a heading or pitch rate brush would open it. Undo the close, or brush height, bank or width' });
      // in Sculpt only the shape channels, as a value brush; anything that would steer the track is refused by name before the drag opens
      if (st.sculpt && (mode !== 'rate' || !SCULPT_CHANNELS.includes(channel))) return set({ message: `SCULPT_CHANNEL: Sculpt offers only the shape channels (${SCULPT_CHANNELS.join(', ')}); ${mode === 'local' ? `the ${channel} brush` : `"${channel}"`} would move the track after it. Turn Sculpt off to use it` });
      const sculpting = st.sculpt ? { sculpt: true, baseHistory: st.history, baseResolved: st.resolved, sculptPiece: piece } : {};
      return attempt(() => set({ history: D.beginDrag(st.history), brush: { mode, channel, s0, r, sharp: !!(sharp && brushFn), base: doc(), delta: 0, ...sculpting }, message: null }));
    },
    /**
     * THE GRAB THAT FOLLOWS (the user, 15:12: "the mouse click gives a singular point you then drag to sculpt the track simple as that"): a Sculpt drag whose delta is a SET of
     * value channels { h, l, w, phi, c } (the panel's follow, app/core/zonegrab.js), brushed in one step on the press's window [s0 − r, s0 + r]; brushTo takes the set, endBrush is one
     * undo step, Esc drops it. Moves only the road under the window, as Grab always did (no centreline guard: h and l are the offsets). Refused by name with Sculpt off, without the
     * core's brush, with a drag open, or off the road. (The user, 15:39: "i noticed the rest of the track behind it
     * changed, can we somehow isolate the change"): the grab is SHARP by itself (src/core/sculpt.js: the knots under the window refined first, so the brush acts at the radius
     * asked instead of widening it to 3 knot spans); `sharp` is read no more, so the strip's Sharp tick keeps governing the other tools only.
     */
    beginFollow({ s0, r } = {}) {
      if (!st.sculpt) return set({ message: 'SCULPT_OFF: turn Sculpt on first' });
      if (!brushFn) return set({ message: 'NOT_YET: the grab is not in this build yet' });
      if (st.brush) return set({ message: 'a brush drag is already open' });
      if (!Number.isFinite(s0) || !(Number(r) > 0)) return set({ message: `the grab needs a place on the road and a radius above 0 m (got ${s0}, ${r})` });
      const d = doc(); if (!centreOf(d, s0)) return set({ message: 'Grab: there is no road under the press' });
      return attempt(() => set({ history: D.beginDrag(st.history), brush: { mode: 'follow', family: 'local', s0, r: Number(r), sharp: typeof D.refineKnots === 'function', base: d, delta: null, pieces: piecesIn(d, s0 - r, s0 + r) || [], baseHistory: st.history }, message: null }));
    },
    brushTo(delta0) {
      const b = st.brush; if (!b) return set({ message: 'no brush drag is open' });
      if (b.closing) return set({ message: 'the lap is being closed again after this drag: a moment' });
      const delta = b.sculpt && (Number.isInteger(b.sculptPiece) || b.ratioAt) ? delta0 / sculptRatio(b) : delta0;   // so the middle of a Sculpt piece reads the value asked for; a bank as given, past a turn too (D677 (2))
      return attempt(() => {
        const t0 = now(), res = brushed(b, delta), d = res.doc, r = resolvedOf(d), ms = now() - t0;
        // the exact, cheap guard at every step: nothing the path is made of may have moved (the drag stays at its last good step)
        // Even's pass clearance (D623) is read once, at the release (endBrush), not on each step: on his 27.6 km lap it was 1.8 s of a 2.5 s step (L271 item 2 (a))
        if (b.sculpt) { const moved = CL.routeMovedDetail(b.base, b.baseResolved.segments, d, r.resolved.segments, b.baseResolved.start, r.resolved.start); if (moved) throw new D.CoreError('SCULPT_MOVES_CENTRELINE', `Sculpt can't do that: ${CL.plainWhy(moved)}. The drag stays at its last good step.`); }   // (F3: the reason in plain words, not the internal field)
        // the radius the brush really used (the core's brush widens a narrow one; always shown), and any note of its
        // the radius really used: the core's brush reports it as radiusUsed (sculpt.js), shown whenever it widened
        const used = Number.isFinite(res.radiusUsed) ? res.radiusUsed : Number.isFinite(res.rUsed) ? res.rUsed : null;
        const widened = used !== null && used > b.r + 1e-9 ? `brush widened to ${used.toFixed(0)} m (asked ${b.r.toFixed(0)} m), so the track outside it stays exactly as it was` : null;
        // a rate brush on a closed lap re-closes: a re-close that failed left the track OPEN, and says so
        const reclose = res.close && !res.close.converged ? `the loop could not re-close after this brush, so it is open now: ${res.close.report}` : null;
        // a Sculpt drag on a piece shorter than the brush's smallest window (120 m) is "widened" by the core's rule, but the change stays inside the piece (measured: the neighbours are the very same objects),
        // so that note is only worth saying when a piece other than the sculpted one really changed
        const spilled = b.sculpt && Number.isInteger(b.sculptPiece) ? (res.changed || []).filter((c) => c.piece !== b.sculptPiece).map((c) => c.piece) : [];
        const note = b.sculpt && Number.isInteger(b.sculptPiece) && !spilled.length ? null : [widened, res.note, reclose, spilled.length ? `Sculpt also changed ${spilled.map((i) => d.pieces[i].id).join(', ')} at the joint` : null].filter(Boolean).join(' · ') || null;
        const h = D.dragTo(st.history, d);
        // a Sculpt step keeps the same pieces in the same places, so the piece the handles are on stays selected (a selection otherwise belongs to the document it was made on);
        // 0.4.29: so does a grab's step (beginFollow), or its run's dots vanished after the first step
        const keep = (b.sculpt || b.mode === 'follow' || b.mode === 'even') && st.selection ? { selection: Object.freeze({ ...st.selection, base: h.present }) } : {};
        return set({ history: h, ...r, ...keep, brush: { ...b, delta, rUsed: used, ...(b.tool ? { changedPieces: (res.changed || []).map((c) => c.piece) } : {}), ...(res.even ? { evenRes: res.even } : {}) }, dirty: true, lastStep: { op: `brush:${b.mode}`, ms }, message: note, messageKind: note ? 'ok' : null });
      });
    },
    endBrush() {
      const b = st.brush; if (!b) return st;
      if (b.closing) return st;   // its re-close is already running
      if (b.family === 'route' && b.closedBase) return releaseRoute(b);   // the pointer-up only starts the job
      // the direct check when a Sculpt drag ends: both centrelines built and compared bit for bit; a drag that moved it is dropped whole
      if (b.sculpt) { const moved = CL.pathMoved(CL.snapshot(b.baseResolved), st.resolved); if (moved) return set({ history: b.baseHistory, ...resolvedOf(b.baseHistory.present), brush: null, message: 'SCULPT_MOVES_CENTRELINE: Sculpt dropped this drag: when it ended, the track\'s centreline had moved (checked point by point), so the track is as it was.' }); }
      // EVEN's release: one undo step, and what it did said in plain words at once (app/core/evenwords.js evenDone); where the car now leaves the road on the new
      // middle is said when the check after the release lands (beginEvenCheck, D678 repair)
      // L271 item 2 (a): the pass clearance read ONCE, here, on the released road against the road before the drag; a new break refuses the whole drag by the guard's
      // own name and puts the track back as it was before it (as the centreline check's drop above does), so nothing changes
      if (b.mode === 'even' && b.evenRes && doc() !== b.base) {
        try { passClearanceGuard(b.base, doc(), st.resolved, b.evenRes.window, b.evenBaseResolved); } catch (e) { if (e.name !== 'CoreError') throw e; return set({ history: b.baseHistory, ...resolvedOf(b.baseHistory.present), brush: null, message: e.message }); }
      }
      if (b.mode === 'even') return attempt(() => { const res = b.evenRes && doc() !== b.base ? b.evenRes : null; return set({ brush: null, history: D.endDrag(st.history), lastEdited: b.pieces, ...(res ? ok(EVW.evenDone(res)) : {}), evenLeaves: null, ...(res ? { evenCheck: beginEvenCheck(b.base, doc(), res) } : {}) }); });
      // the brushed pieces are what close() goes round (the brush's window)
      // (endDrag keeps the same present, so a Sculpt selection, re-based at each step, still belongs to it)
      return attempt(() => set({ history: D.endDrag(st.history), brush: null, lastEdited: piecesIn(doc(), b.s0 - b.r, b.s0 + b.r) }));
    },
    /** One brush stroke with no drag (keys, tests): one undo step. */
    /** the radius changed during an open drag (the wheel, [ and ]): it sets the drag's r and takes NO step itself. The page drives the re-run with its brushTo in the same
     *  frame (the page), which applies the whole delta to the SAME base at the new r, so nothing accumulates and a frame steps once. */
    brushRadius(r) {
      const b = st.brush; if (!b) return set({ message: 'no brush drag is open' });
      if (b.closing) return set({ message: 'the lap is being closed again after this drag: a moment' });
      if (!(Number(r) > 0)) return set({ message: `the brush radius must be more than 0 m (got ${r})` });
      return set({ brush: { ...b, r: Number(r) }, message: null });
    },
    /** Esc drops an open drag: the document as it was when the drag began, and no undo step; a re-close still running is dropped with it. */
    cancelBrush() {
      const b = st.brush; if (!b) return st;
      if (releaseJob) { const j = releaseJob; releaseJob = null; if (j.job) try { j.job.cancel(); } catch (e) { /* gone already */ } }
      const h = b.baseHistory || D.endDrag({ ...st.history, present: st.history.dragBase });
      return set({ history: h, ...resolvedOf(h.present), brush: null, message: null });
    },
    /** the release re-close of a route tool on a closed lap, as a promise of the state when it has landed (tests; the page reads the state). */
    brushRelease: () => (releaseJob && releaseJob.promise) || Promise.resolve(st),
    sculptOnce: (b) => commit(`brush:${b.mode || 'rate'}`, () => brushed({ mode: 'rate', ...b, base: doc() }, b.delta).doc, { lastEdited: piecesIn(doc(), b.s0 - b.r, b.s0 + b.r) }),

    /** CLOSE in one click (src/core/close.js): the correction goes round the stretch edited last. */
    close() {
      if (doc().closed) return set({ message: 'the loop is already closed' });
      if (lastRoad(doc()) < 0) return set({ message: 'there is no road to close yet: extend first' });
      return attempt(() => {
        // the correction goes round the stretch edited last AND the user's straights: close.js spreads it over every piece it
        // is not told to avoid, and left alone it bent a 300 m straight to a 370 m radius (measured). Guarded, the
        // straight keeps |κ| ≤ 1.2e-4 rad/m on that lap: nearly, not exactly, straight (the joints tie it to its neighbours)
        const edited = wholeLapEdited(doc());
        const t0 = now(), res = close(doc(), { edited });
        if (!res.converged) return set({ message: res.report });
        const r = resolvedOf(res.doc);
        return set({ history: D.commit(st.history, res.doc), ...r, dirty: true, lastStep: { op: 'close', ms: now() - t0 }, ...ok(`loop closed: ${res.report}`) });
      });
    },

    /**
     * CLOSE IS ONE PRESS ("one single press and the algo runs it"; the choice of how and the preview step are gone). The core runs every way of
     * closing the loop it has and picks one (app/core/closejob.js runCloseBest): the closed lap must PROVE and add no new red; then no new road; then the least
     * movement. It is applied AT ONCE as one undo step, and the message says what it did ("closed: bent the last 2 pieces (508 m) by up to 4.0 m"); the lap proof
     * is the guard the preview's Apply used to be. When none proves, nothing changes and the message says why, with the closest way's reason.
     * The document AS IT IS NOW goes to track-backups first (backupNow 'pre-close': hours of work on TEST 1 were lost to one Close, with no
     * copy from before it), so a Close can be undone after the app is closed; a copy that fails refuses the close by name, and nothing changes.
     * With a closeRunner (the page's Web Worker) the work is off the window's thread: state.closePending until it lands (an edit meanwhile drops it by name;
     * cancelClose stops it). A runner that cannot start, or a job that fails, closes on the page instead. Returns a promise of the state when it has landed.
     */
    closeBest() {
      abortClose();
      if (doc().closed) return Promise.resolve(set({ closePending: null, message: 'the loop is already closed' }));
      if (lastRoad(doc()) < 0) return Promise.resolve(set({ closePending: null, message: 'there is no road to close yet: extend first' }));
      const known = checked.get(doc()), base = doc(), t0 = now(), args = { doc: base, best: true, edited: wholeLapEdited(base), openReds: known && known.csp ? known.red : null };
      const changed = () => set({ closePending: null, message: 'the track changed while the close was being worked out: press Close again' });
      const land = async (out) => {
        if (doc() !== base) return changed();
        if (!out.converged) return set({ closePending: null, message: out.report });
        try { await api.backupNow('pre-close'); } catch (e) { return set({ closePending: null, message: `not closed: the copy from before the close could not be written (${e && e.message || e}); nothing changed` }); }
        if (doc() !== base) return changed();   // an edit while the copy was written: never commit a close of a track that is no longer there
        return set({ history: D.commit(st.history, out.doc), ...resolvedOf(out.doc), dirty: true, closePending: null, lastStep: { op: 'close', ms: now() - t0 }, ...ok(out.report) });
      };
      const onPage = () => { let out; try { out = CJ.runClose(args); } catch (e) { if (e && e.name === 'CoreError') return set({ closePending: null, message: e.message }); throw e; } return land(out); };
      let job = null;
      if (closeRunner) { try { job = closeRunner.start(args); } catch (e) { job = null; } }
      if (!job) return Promise.resolve().then(onPage);
      const entry = { job };
      closeJob = entry;
      set({ closePending: Object.freeze({ base, startedAt: t0 }), message: null });
      return job.promise.then((a) => {
        if (closeJob !== entry) return st;   // cancelled or replaced meanwhile
        closeJob = null;
        if (a.refused) return set({ closePending: null, message: a.refused.message });
        return land({ ...a.out, doc: a.out.doc && CJ.relink(base, a.out.doc) });
      }, (e) => {
        if (closeJob !== entry || (e && e.cancelled)) return st;
        closeJob = null;
        if (doc() !== base) return changed();
        set({ closePending: null });
        return onPage();
      });
    },
    cancelClose: () => { abortClose(); return set({ closePending: null, message: null }); },
    /** The promise of the state once Even's pending sentence has landed (said, or dropped because the track changed); the state at once when none is pending. */
    whenEvenChecked: () => (evenJob && evenLanded ? evenLanded : Promise.resolve(st)),
    /** the live checker's finished answer for document `d` (its reds, and whether CSP was on), kept for a press on that very document. */
    noteCheck(d, { csp = true, red = null } = {}) { if (d && typeof d === 'object' && Array.isArray(red)) checked.set(d, { csp: !!csp, red: red.map((x) => ({ reason: x.reason, s: x.s ?? x.s0 ?? 0 })) }); },
    /**
     * The overlap check of a preview (a closeProposal or a deleteProposal), for the panels: { status: 'done' | 'checking' | 'failed' | 'none', result, error, via, elapsedMs }. A preview made with no runner
     * carries its check, so it reads 'done' at once; with one it reads 'checking' until the worker answers. Apply is refused until 'done'.
     */
    proposalCheck(p) {
      if (p && p.check) return { status: 'done', result: p.check, error: null, via: 'page', elapsedMs: 0 };
      const e = st.proposalCheck;
      if (!p || !e || e.proposal !== p) return { status: 'none', result: null, error: null, via: null, elapsedMs: 0 };
      return { status: e.status, result: e.result, error: e.error, via: e.via, elapsedMs: e.status === 'checking' ? now() - e.startedAt : e.ms, timing: e.timing };
    },

    /**
     * SAVED PIECES, THE UI HALF (the core is src/core/piece.js; the user: "can we keep only the equation mode? And then we can save pieces from that we make", and
     * 10:xx: "highlight/select pieces on the track; the selection offers Save as piece or Delete").
     *
     * SELECT: piece i (a click on the track), or with `extend` the run from the piece selected first to i (a shift-click). A selection belongs to the document it was made on:
     * any change of the document drops it. SAVE AS PIECE: the selected run is kept relative to its own start (src/core/piece.js saveRun) in the pieces folder, under a name;
     * a name already used is REFUSED (delete the old piece first), and a run the core cannot keep (a mixed cross-section, say) says why.
     */
    selectPiece(i, { extend = false } = {}) {
      const d = doc();
      if (!Number.isInteger(i) || i < 0 || i >= d.pieces.length) return set({ message: `there is no piece ${i}: the track has pieces 0 to ${d.pieces.length - 1}` });
      const anchor = extend && st.selection && st.selection.base === d ? st.selection.anchor : i;
      // (the user: "Short way across start"): on a CLOSED lap a shift-click takes the SHORTER way round, by road length; across the start line it is from > to
      // (from..last, then 0..to), which src/core/piece.js saveRun keeps; a tie (within 1e-6 m: the lengths are decimal sums) stays the run that does not cross the line.
      // the short way only where it CAN be kept. When the run across the line is refused (MIXED_RUN: a cup at one side and a plain piece at the other, as on
      // TEST 1; SEAM_RUN) and the run inside the lap can be saved, the inside run is selected, and the line says why (longWay)
      let from = Math.min(anchor, i), to = Math.max(anchor, i), longWay = null;
      if (d.closed && from !== to) {
        const len = (a, b) => d.pieces.slice(a, b + 1).reduce((x, P) => x + (P.type === 'road' ? P.length : 0), 0), total = len(0, d.pieces.length - 1);
        if (total - len(from + 1, to - 1) < len(from, to) - 1e-6) {
          const refusal = (a, b) => { try { PC.saveRun(d, a, b, { name: 'selection' }); return null; } catch (e) { if (e.name !== 'CoreError') throw e; return e; } };
          const across = refusal(to, from);
          if (across && (across.code === 'MIXED_RUN' || across.code === 'SEAM_RUN') && !refusal(from, to)) {
            const kind = (P) => ({ cup: 'a cup', tube: 'a tube' })[D.kindOf(P)] || 'a plain piece', end = d.pieces[d.pieces.length - 1], start = d.pieces[0];
            longWay = across.code === 'SEAM_RUN' ? 'the long way round: the short way crosses the start line, where the road is not smooth'
              : D.kindOf(end) !== D.kindOf(start) ? `the long way round: the short way crosses the start line between ${kind(end)} and ${kind(start)}`
                : 'the long way round: the short way crosses the start line and mixes cross-sections';
          } else [from, to] = [to, from];
        }
      }
      const ids = from <= to ? d.pieces.slice(from, to + 1) : [...d.pieces.slice(from), ...d.pieces.slice(0, to + 1)];
      return set({ selection: Object.freeze({ base: d, anchor, from, to, longWay, ids: Object.freeze(ids.map((P) => P.id)) }), deleteProposal: null, cutProposal: null, bankProposal: null, message: null });
    },
    clearSelection: () => set({ selection: null, deleteProposal: null, cutProposal: null, bankProposal: null, message: null }),
    /**
     * LEVEL END OF THE SELECTED PIECE (Build ▸ Level end of <piece>; the user, 2026-11-09: "the level shouldnt level the whole turn, just the ending of the piece"):
     * src/core/level.js levelEnd over its default tail (the shortest that keeps the car on the road), ONE undo step, the piece kept selected. The tail then shows on the
     * track as a span (levelTailInfo) whose start is dragged earlier or later (app/core/leveltail.js): beginLevelTailDrag / levelTailDragTo(tailM) / endLevelTailDrag, each
     * step solved from the track as it was BEFORE the level, the whole drag one undo step. Every refusal (none or several pieces selected, a flight, a tail too short, no
     * tail that keeps the car on the road) is the message, and a step refused mid-drag leaves the track at the last tail that worked.
     */
    levelEndSelected() {
      const d = doc(), sel = st.selection && st.selection.base === d ? st.selection : null;
      if (!sel || sel.ids.length !== 1) return set({ message: 'Level end: select one road piece first (click it on the track), then Build ▸ Level end of it' });
      const i = d.pieces.findIndex((P) => P.id === sel.ids[0]);
      let tailM = null;
      commit('levelEnd', () => { const out = LV.levelEnd(d, i); tailM = LV.levelEndTail(d, i); return out; }, { lastEdited: [i] });
      if (doc() === d) return st;   // refused: the message says why
      return set({ selection: Object.freeze({ ...sel, base: doc() }), levelTail: { base: d, i, id: d.pieces[i].id, tailM, doc: doc() } });
    },
    /** The levelled piece's tail on the track, while the track is the one the level made: { id, i, tailM, s0, s1 (the piece on the path), from (the tail's start), halfW, path }; else null. */
    levelTailInfo() {
      const t = st.levelTail, segs = st.resolved && st.resolved.segments;
      if (!t || doc() !== t.doc || !segs || !segs.length) return null;
      let c = tailPaths.get(st.resolved);
      if (!c) {
        const { buildPath } = require('../../src/geom/index.js'), { segStarts } = require('../../src/markers/place.js');
        const p0 = buildPath(segs, { step: 2, closed: !!doc().closed, ...(st.resolved.start ? { start: st.resolved.start } : {}) }), path = st.resolved.lift ? st.resolved.lift(p0) : p0;
        tailPaths.set(st.resolved, c = { path, starts: segStarts(path, segs) });
      }
      const k = segs.findIndex((g) => g.id === t.id); if (k < 0) return null;
      const s0 = c.starts[k], s1 = s0 + segs.filter((g) => g.id === t.id).reduce((a, g) => a + g.length, 0), P = doc().pieces[t.i];
      return { id: t.id, i: t.i, tailM: t.tailM, s0, s1, from: Math.max(s0, s1 - t.tailM), halfW: D.channelAt(P, 'w', Math.max(0, P.length - t.tailM)).v / 2, path: c.path };
    },
    beginLevelTailDrag() {
      if (st.levelTailDrag) return set({ message: 'a level end drag is already open' });
      if (!api.levelTailInfo()) return set({ message: 'Level end: there is no levelled end to drag (Build ▸ Level end of a selected piece first)' });
      return attempt(() => set({ history: D.beginDrag(st.history), levelTailDrag: { from: st.levelTail.tailM }, message: null }));
    },
    levelTailDragTo(tailM) {
      const t = st.levelTail; if (!st.levelTailDrag || !t) return set({ message: 'no level end drag is open' });
      let d; try { d = LV.levelEnd(t.base, t.i, { tailM }); } catch (e) { if (e && e.name === 'CoreError') return set({ message: e.message }); throw e; }   // refused: the drag stays at its last good step
      return attempt(() => {
        const t0 = now(), r = resolvedOf(d);
        passClearanceGuard(t.base, d, r.resolved);
        const sel = st.selection && st.selection.ids.length === 1 && st.selection.ids[0] === t.id ? Object.freeze({ ...st.selection, base: d }) : st.selection;
        return set({ history: D.dragTo(st.history, d), ...r, selection: sel, levelTail: { ...t, tailM, doc: d }, dirty: true, lastStep: { op: 'levelEnd', ms: now() - t0 }, message: null });
      });
    },
    endLevelTailDrag() {
      if (!st.levelTailDrag) return st;
      return attempt(() => {
        const h = D.endDrag(st.history), sel = st.selection && st.levelTail && st.selection.ids[0] === st.levelTail.id ? Object.freeze({ ...st.selection, base: h.present }) : st.selection;
        return set({ history: h, levelTailDrag: null, selection: sel, levelTail: st.levelTail ? { ...st.levelTail, doc: h.present } : null, lastEdited: null });
      });
    },
    /**
     * GRIP of the selected pieces (the user: "change which piece has different grip"; the core is src/core/document.js setGrip): `g` a whole percent 50 to 150 (a number or the field's
     * text; anything else is refused in plain words, nothing changes). Only ROAD has grip, so a flight in the selection is left as it is. ONE undo step; the selection stays on the pieces.
     * 100 is AC's own road and writes no grip at all.
     */
    setGrip(g) {
      const s = st.selection, d = doc();
      if (!s || s.base !== d) return set({ message: 'select the pieces first: click a piece on the track (shift-click for a run)' });
      const c = GL.check(g); if (!c.ok) return set({ message: c.why });
      const idx = d.pieces.map((P, i) => (s.ids.includes(P.id) && P.type === 'road' ? i : -1)).filter((i) => i >= 0);
      if (!idx.length) return set({ message: 'the selection has no road piece: only road has grip' });
      if (idx.every((i) => D.gripOf(d.pieces[i]) === c.grip)) return set({ ...ok(`the selected piece${idx.length === 1 ? '' : 's'} already ${idx.length === 1 ? 'has' : 'have'} grip ${c.grip}%`) });
      let nd; try { nd = D.setGrip(d, idx, c.grip); } catch (e) { if (e && e.name === 'CoreError') return set({ message: e.message }); throw e; }
      return commit('grip', () => nd, { lastEdited: null, selection: Object.freeze({ ...s, base: nd }), ...ok(`grip ${c.grip}% on ${idx.length} piece${idx.length === 1 ? '' : 's'}${c.grip < GL.TESTED_MIN || c.grip > GL.TESTED_MAX ? ' (untested: drive it)' : ''}`) });
    },
    /**
     * SPAWNS (2026-10-09): place the start by hand. `sp` is { line: { along }, grid: { count, rowGapM, colGapM }, hotlap?: { piece, along } }, or null to go back
     * to the export placing the start itself. One undo step; a bad value is refused in plain words and nothing changes.
     */
    setSpawns(sp) {
      const d = doc();
      if (sp && (!d.pieces[0] || d.pieces[0].type !== 'road')) return set({ message: 'put the first piece down first: the start line goes on it' });
      let nd; try { nd = D.setSpawns(d, sp); } catch (e) { if (e && e.name === 'CoreError') return set({ message: e.message }); throw e; }
      if (nd === d || JSON.stringify(nd.spawns) === JSON.stringify(d.spawns)) return st;
      return commit('spawns', () => nd, { lastEdited: null, ...ok(sp ? 'start placed by hand' : 'start back to automatic') });
    },
    /**
     * THE PIT LANE (2026-10-09): `lane` is src/core/document.js's pit lane ({ side, leave, rejoin, offsetM, width, divergeM, mergeM, speedKmh, boxes,
     * boxSpacingM }), or null to remove it. One undo step; a bad value is refused in plain words. Whether it can be BUILT here (a join on a wall is refused)
     * is spawnsInfo's laneError: an unbuildable lane is still kept, so moving a join off the wall needs no retyping.
     */
    setPitLane(lane) {
      const d = doc();
      if (lane && (!d.pieces[0] || d.pieces[0].type !== 'road')) return set({ message: 'put the first piece down first: the pit lane leaves the road beside it' });
      // D677: under PIT_GAP_MIN_M the lane's run lies on the road's own edge and the export refuses it; refused here by name, the document unchanged.
      // Only a gap that CHANGES is judged (pane O's read): the panel sends the whole stored lane on every edit (pitui.js put), so a saved lane under the floor
      // still takes its width, boxes and joins, and keeps its gap
      const gapNow = d.pitLane ? d.pitLane.offsetM : undefined;
      if (lane && typeof lane.offsetM === 'number' && lane.offsetM !== gapNow && lane.offsetM < PL.PIT_GAP_MIN_M) return set({ message: `PIT_GAP_TOO_SMALL: the pit lane's gap from the road must be at least ${PL.PIT_GAP_MIN_M} m; with less, the lane lies on the road's own edge and the export refuses it` });
      let nd; try { nd = D.setPitLane(d, lane); } catch (e) { if (e && e.name === 'CoreError') return set({ message: e.message }); throw e; }
      if (JSON.stringify(nd.pitLane) === JSON.stringify(d.pitLane)) return st;
      return commit('pitLane', () => nd, { lastEdited: null, ...ok(lane ? 'pit lane set' : 'pit lane removed') });
    },
    /** D572: the edge apron's width in metres, as every export of this track lays it: the track's own (Track ▸ Edge apron), else the exporter's default. */
    edgeApron() { const w = doc().edgeApronM; return w === undefined ? require('../../src/export/apron.js').APRON_WIDTH_M : w; },
    /** D572: set the edge apron's width (0 to 10 m; 0 = no apron, the side face only), saved with the track. One undo step; a bad value is refused in plain words. */
    setEdgeApron(w) {
      const d = doc();
      let nd; try { nd = D.setEdgeApron(d, w); } catch (e) { if (e && e.name === 'CoreError') return set({ message: e.message }); throw e; }
      if (nd.edgeApronM === d.edgeApronM) return st;
      return commit('edgeApron', () => nd, { lastEdited: null, ...ok(`edge apron ${nd.edgeApronM} m`) });
    },
    /** D680: the edge apron's slope in degrees down from the road's lateral, as every export of this track lays it: the track's own (Track ▸ Edge apron), else the exporter's default. */
    edgeApronSlope() { return require('../../src/export/apron.js').apronSettingsOf(doc()).slopeDeg; },
    /** is this track's apron slope measured from level (it set one), or does it follow the road's tilt (the default, unset) */
    edgeApronSlopeFromLevel() { return require('../../src/export/apron.js').apronSettingsOf(doc()).level; },
    /** D680: set the edge apron's slope (D.APRON_SLOPE_MIN_DEG to D.APRON_SLOPE_MAX_DEG), saved with the track. One undo step; a bad value, or one whose apron would break the pass clearance, is refused in plain words. */
    setEdgeApronSlope(s) {
      const d = doc();
      let nd; try { nd = D.setEdgeApronSlope(d, s); } catch (e) { if (e && e.name === 'CoreError') return set({ message: e.message }); throw e; }
      if (nd.edgeApronSlopeDeg === d.edgeApronSlopeDeg) return st;
      return commit('edgeApronSlope', () => nd, { lastEdited: null, ...ok(withCap(`edge apron slope ${nd.edgeApronSlopeDeg}°`, nd)) });
    },
    /** D680: the underside's depth in metres under the road, as every export of this track lays it: the track's own (Track ▸ Edge apron), else the exporter's default. */
    undersideDepth() { return require('../../src/export/apron.js').apronSettingsOf(doc()).depthM; },
    /** D680: set the underside's depth (D.UNDERSIDE_MIN_M to D.UNDERSIDE_MAX_M), saved with the track. One undo step; a bad value, or one that would break the pass clearance, is refused in plain words. */
    setUndersideDepth(m) {
      const d = doc();
      let nd; try { nd = D.setUndersideDepth(d, m); } catch (e) { if (e && e.name === 'CoreError') return set({ message: e.message }); throw e; }
      if (nd.undersideDepthM === d.undersideDepthM) return st;
      return commit('undersideDepth', () => nd, { lastEdited: null, ...ok(withCap(`underside depth ${nd.undersideDepthM} m`, nd)) });
    },
    /** D680: what Track ▸ Edge apron shows beside its fields: each knob's measured range (src/core/document.js), the slopes and the width that still catch the D563 wheel,
     *  and whether this track's apron does (src/export/apron.js wheelCaught). And where the cap lays a set slope shallower than set (`cap`, null when it does not; `capText`). */
    edgeApronLimits() {
      const A = require('../../src/export/apron.js');
      return { slopeDeg: [D.APRON_SLOPE_MIN_DEG, D.APRON_SLOPE_MAX_DEG], depthM: [D.UNDERSIDE_MIN_M, D.UNDERSIDE_MAX_M], wheel: { slopeDeg: [A.WHEEL_SLOPE_MIN_DEG, A.WHEEL_SLOPE_MAX_DEG], widthM: A.WHEEL_REACH_M }, caught: A.wheelCaught(A.apronSettingsOf(doc())), ...(() => { const cap = apronCapOf(doc()); return { cap, capText: A.levelCapText(cap) }; })() };
    },
    /**
     * FLATTEN FOR THE PIT (the user's idea, 2026-10-09): lower the cup, tube sweep and edge to the plain road beside the whole pit lane, easing back over
     * 60 m either side (src/core/pitflat.js), so the lane can leave and rejoin and runs level beside the road. Shape only: the route does not move. One undo step.
     */
    flattenForPit() {
      const d = doc(), lane = d.pitLane;
      if (!lane) return set({ message: 'add a pit lane first' });
      const off = SC.pieceOffsets(d), at = (a) => { const i = d.pieces.findIndex((P) => P.id === a.word); return i < 0 ? null : off[i] + a.along; };
      const s0 = at(lane.leave), s1 = at(lane.rejoin);
      if (s0 === null || s1 === null) return set({ message: 'a pit lane join is on a piece that is not on the track any more: pick its piece again' });
      let nd; try { nd = require('../../src/core/pitflat.js').flattenUnder(d, { s0, s1, ramp: 60 }); } catch (e) { if (e && e.name === 'CoreError') return set({ message: e.message }); throw e; }
      // a TUBE opened under the racing line leaves the line without road where it opens (measured on the user's T-180 TUBE OVAL: downforce-ray gaps at every
      // ramp tried, 60 to 300 m), so the export will refuse it: say so now, not at export time
      const tubeOpened = nd.pieces.some((P, i) => P.tube && P.channels.t !== d.pieces[i].channels.t);
      return commit('flattenForPit', () => nd, { lastEdited: null, ...ok(tubeOpened
        ? 'the tube beside the pit lane is opened (Ctrl+Z closes it). A tube opened under the racing line usually leaves the line without road where it opens, and the export will say so: on a tube track, start the tube after the pit straight instead'
        : 'the road beside the pit lane is flattened (Ctrl+Z puts the walls back)') });
    },
    /**
     * Where the cars start, for the panel and the preview: { spawns, firstLength, placed, check, notes, missing } from the hand-placed layout, or null when the
     * track has no spawns (or nothing resolves yet). `placed` is src/markers placeAll's: every marker with its world position, or an `error`.
     * `{ auto: true }` (the preview's drag marks) answers for the AUTOMATIC start too, the placement the export would make, so there is a line to grab.
     */
    spawnsInfo(opts = {}) {
      const d = doc();
      if ((!d.spawns && !d.pitLane && !opts.auto) || !st.resolved || !st.resolved.segments || !st.resolved.segments.length) return null;
      // ONE ANSWER PER DOCUMENT (2026-10-13, ELYSIUM: every change built the 24 km path once for each of the three panels that ask, the start-and-grid
      // panel, the pit lane panel and the preview's marks, ~330 ms of each undo). The answer depends on the document and its resolved track alone, both
      // immutable, and `auto` changes it only on a track with neither spawns nor a pit lane; the callers only read it.
      const auto = !!opts.auto && !d.spawns && !d.pitLane;
      if (spawnsMemo && spawnsMemo.d === d && spawnsMemo.resolved === st.resolved && spawnsMemo.auto === auto) return spawnsMemo.info;
      const info = spawnsInfoOf(d, auto);
      spawnsMemo = { d, resolved: st.resolved, auto, info };
      return info;
    },
    /**
     * THE START, FOR DRAGGING (the user: "click the hotlap spawn and move it by mouse … click dragging the start line and then the pack of cars"): the road the
     * start sits on, in the path's own metres, so the preview can turn a pointer position into a place on the road. { path, starts, first: { id, s0, len }, roads:
     * [{ id, s0, s1 }] (every road piece, in lap order), spawns } or null when nothing resolves; `spawns` is the doc's block, or, on an automatic track, the block the
     * automatic layout comes to (what the first drag writes), or `error` says why it cannot (the automatic line is not on the first piece, where a hand-placed one must be).
     */
    spawnsPath() {
      const d = doc(), segs = st.resolved && st.resolved.segments, first = d.pieces[0];
      if (!segs || !segs.length || !first || first.type !== 'road') return null;
      const { buildPath } = require('../../src/geom/index.js'), { segStarts } = require('../../src/markers/place.js');
      const p0 = buildPath(segs, { step: 2, closed: !!d.closed, ...(st.resolved.start ? { start: st.resolved.start } : {}) }), path = st.resolved.lift ? st.resolved.lift(p0) : p0;
      const starts = segStarts(path, segs), span = (id) => { const k = segs.findIndex((g) => g.id === id); return k < 0 ? null : { id, s0: starts[k], s1: starts[k] + segs.filter((g) => g.id === id).reduce((a, g) => a + g.length, 0) }; };
      const roads = d.pieces.filter((P) => P.type === 'road').map((P) => span(P.id)).filter(Boolean), f = span(first.id);
      if (!f) return null;
      const out = { path, starts, first: { id: f.id, s0: f.s0, len: f.s1 - f.s0 }, roads, spawns: d.spawns || null };
      if (!d.spawns) {
        let lay = null; try { lay = startLayout(segs, st.resolved.lift, st.resolved.start, { open: !d.closed }); } catch (e) { if (e.code !== 'NO_START_STRAIGHT') throw e; }
        if (!lay) return { ...out, error: 'the start cannot be placed automatically (no straight long enough): tick "place by hand" first' };
        if (lay.line.word !== first.id) return { ...out, error: `the automatic start is on piece ${lay.line.word}; a start placed by hand goes on the first piece (${first.id}): tick "place by hand" to put it there` };
        const { PACK } = require('../../src/markers/layout.js'), g = lay.grid, one = g.pattern === '1-column';
        out.spawns = { line: { along: Math.min(Math.max(lay.line.along, 0), f.s1 - f.s0) }, grid: { count: Math.min(g.count, 64), rowGapM: Math.max(one ? g.rowGapM * 2 : g.rowGapM, PACK.rowGapMinM), colGapM: Math.max(g.colGapM, PACK.colGapMinM), poleBackM: g.poleBackM } };
      }
      return out;
    },
    /**
     * A DRAG of the start: beginSpawnsDrag opens it (on an automatic track it first writes the spawns the automatic layout comes to: "start placed by hand"),
     * spawnsDragTo(sp) sets the spawns block from the document as it was when the drag began, endSpawnsDrag is ONE undo step for the whole drag, conversion included.
     */
    beginSpawnsDrag() {
      if (st.spawnsDrag) return set({ message: 'a start drag is already open' });
      const P = api.spawnsPath(); if (!P) return set({ message: 'put the first piece down first: the start line goes on it' });
      if (P.error) return set({ message: P.error });
      const base = doc();
      return attempt(() => {
        let h = D.beginDrag(st.history);
        if (!base.spawns) h = D.dragTo(h, D.setSpawns(base, P.spawns));
        return set({ history: h, spawnsDrag: { base }, ...(base.spawns ? { message: null } : { dirty: true, lastStep: { op: 'spawns', ms: 0 }, message: 'start placed by hand' }) });
      });
    },
    spawnsDragTo(sp) {
      const b = st.spawnsDrag; if (!b) return set({ message: 'no start drag is open' });
      return attempt(() => { const t0 = now(), h = D.dragTo(st.history, D.setSpawns(b.base, sp)); return set({ history: h, dirty: true, lastStep: { op: 'spawns', ms: now() - t0 }, message: null }); });
    },
    endSpawnsDrag() {
      if (!st.spawnsDrag) return st;
      return attempt(() => set({ history: D.endDrag(st.history), spawnsDrag: null, lastEdited: null }));
    },
    /** The grip of the road at the head (100 on an empty track or one with no grip set): what the Extend field shows, and what the next piece takes unless it is changed. */
    headGrip() { const d = doc(); for (let i = d.pieces.length - 1; i >= 0; i--) if (d.pieces[i].type === 'road') return D.gripOf(d.pieces[i]); return D.GRIP_DEFAULT; },
    /** What the selection is, for the panel: { from, to, count, lengthM, atEnd, saveProblem }; saveProblem is why it cannot be kept as a piece (null when it can). null when nothing is selected. */
    selectionInfo() {
      const s = st.selection, d = doc();
      if (!s || s.base !== d) return null;
      let saveProblem = null;
      try { PC.saveRun(d, s.from, s.to, { name: 'selection' }); } catch (e) { if (e.name !== 'CoreError') throw e; saveProblem = e.message; }
      const byId = new Map(d.pieces.map((P) => [P.id, P]));   // the selection's own pieces in lap order (a run across a closed lap's start line is from > to)
      return { from: s.from, to: s.to, count: s.ids.length, ids: s.ids, lengthM: s.ids.reduce((a, id) => a + (byId.get(id).type === 'road' ? byId.get(id).length : 0), 0), atEnd: s.to === d.pieces.length - 1, closed: !!d.closed, longWay: s.longWay || null, saveProblem };
    },
    async savePiece(name) {
      if (!storage || typeof storage.savePiece !== 'function') return set({ message: 'saving a piece is not available here' });
      const s = st.selection, d = doc();
      if (!s || s.base !== d) return set({ message: 'select the pieces to keep first: click a piece on the track (shift-click for a run)' });
      let text;
      try { const piece = PC.saveRun(d, s.from, s.to, { name }); text = PC.serialize(piece); } catch (e) { if (e.name !== 'CoreError') throw e; return set({ message: e.message }); }
      try { await storage.savePiece(name, text); } catch (e) { return set({ message: `the piece was not saved: ${e && e.message || e}` }); }   // a name already used is refused by the native side, and says so
      // THE RECIPE (L238): the numbers that made it, beside the piece, when one Extend laid exactly these pieces; the piece is saved either way, and a recipe that could not be written is said
      let note = '';
      const made = typeof storage.saveRecipe === 'function' ? recipeMade(st.history, s, d) : null;
      if (made) { try { await storage.saveRecipe(name, JSON.stringify({ schema: 1, kind: RECIPE_KIND, piece: textHash(text), made })); } catch (e) { note = `; its numbers were not kept: ${e && e.message || e}`; } }
      return set({ libraryStamp: st.libraryStamp + 1, ...ok(`saved the piece "${name}": ${s.ids.length} piece${s.ids.length === 1 ? '' : 's'} from the track (it is in the library below)${note}`) });
    },
    /**
     * THE LIBRARY: every saved piece, [{ name, summary, thumb, error }] sorted by name. summary is src/core/piece.js summary (pieces, roads, flights, kind, lengthM,
     * turnDeg, climbDeg); thumb a plan-view outline for a thumbnail ({ w, h, points }). A file that cannot be read is LISTED with the reason (a named refusal), never hidden.
     */
    async listPieces() {
      if (!storage || typeof storage.listPieces !== 'function') return [];
      const out = [];
      for (const name of await storage.listPieces()) {
        try { const piece = PC.parse(await storage.openPiece(name)); out.push({ name, summary: PC.summary(piece), thumb: thumbOf(piece), error: null }); }
        catch (e) { out.push({ name, summary: null, thumb: null, error: String(e && e.message || e) }); }
      }
      return out;
    },
    /** ADD AT THE HEAD: the saved piece, put where the track ends, as ONE undo step; `mirror` adds its left/right mirror image. Refused by name (CLOSED, PIECE_KIND, a joint the document refuses...) with nothing changed. */
    async insertPiece(name, { mirror = false } = {}) {
      if (!storage || typeof storage.openPiece !== 'function') return set({ message: 'saved pieces are not available here' });
      let piece;
      try { piece = PC.parse(await storage.openPiece(name)); } catch (e) { return set({ message: `could not open the piece "${name}": ${e && e.message || e}` }); }
      const before = doc(), r = commit('insertPiece', () => PC.insert(before, piece, { mirror }), { lastEdited: null });
      if (!r) return st;
      return set(ok(`added the piece "${name}"${mirror ? ' mirrored' : ''} at the head: ${st.history.present.pieces.length - before.pieces.length} piece${st.history.present.pieces.length - before.pieces.length === 1 ? '' : 's'} (Ctrl+Z takes it back)`));
    },
    /**
     * A CLICK ON A SAVED PIECE SHOWS IT, it does not lay it (L238; the user, 07:02: "click a saved piece, it doesnt auto place it, it places the ghost that you then have to press place"). The piece
     * is the see-through ghost at the head, over the document it would be added to, with the numbers that made it when a recipe beside it belongs to this very file (not when it is mirrored: those are
     * the unmirrored numbers) and its shape read off otherwise (words say so). Nothing changes in the document. placePiece lays it (insertPiece's one undo step); dropPieceGhost, a change of
     * document or picking a piece on the track drops it. A refusal (CLOSED, a missing or damaged file...) is said by name and shows nothing.
     */
    async showPiece(name, { mirror = false } = {}) {
      if (!storage || typeof storage.openPiece !== 'function') return set({ message: 'saved pieces are not available here' });
      let text, piece;
      try { text = await storage.openPiece(name); piece = PC.parse(text); } catch (e) { return set({ message: `could not open the piece "${name}": ${e && e.message || e}`, pieceGhost: null }); }
      const d = doc();
      let after, candidate;
      try { after = PC.insert(d, piece, { mirror }); candidate = { segments: segmentsOf(after), closed: false, start: startOf(after), lift: liftFor(after) }; }
      catch (e) { if (e.name !== 'CoreError') throw e; return set({ message: e.message, pieceGhost: null }); }
      let numbers = null, note = null;
      if (!mirror && typeof storage.openRecipe === 'function') {
        try {
          const raw = await storage.openRecipe(name);
          if (raw !== null && raw !== undefined) {
            const r = JSON.parse(raw);
            if (r && r.kind === RECIPE_KIND && r.schema === 1 && r.made && typeof r.made === 'object' && r.piece === textHash(text)) numbers = r.made;
            else note = 'the saved numbers belong to another file of this name, so they are not used';
          }
        } catch (e) { note = `its saved numbers could not be read (${e && e.message || e})`; }
      }
      if (doc() !== d) return st;   // the document changed while the files were read: this ghost would be for a track that is gone
      const last = after.pieces.length - 1;
      let readout = null; try { readout = RD.pieceReadout(after, last); } catch (e) { readout = null; }
      return set({ pieceGhost: Object.freeze({ name, mirror: !!mirror, base: d, candidate, count: after.pieces.length - d.pieces.length, numbers, readOff: numbers === null, note, readout, words: () => SHPR.shapeWords(SHPR.readFromShape(after, last)) }), message: null });
    },
    /** Lay the piece the ghost shows: Add at head's own step (one undo step, the same document), the ghost gone. */
    async placePiece() {
      const g = st.pieceGhost;
      if (!g || g.base !== doc()) return set({ pieceGhost: null, message: 'no piece is shown to place' });
      return api.insertPiece(g.name, { mirror: g.mirror });
    },
    dropPieceGhost() { if (st.pieceGhost) set({ pieceGhost: null }); },
    /** Rename a saved piece: the new name must be free (a piece is never overwritten); the file's own name field changes with it. */
    async renamePiece(from, to) {
      // the recipe goes with the piece: called once the new file is in place (both paths below). The renamed piece's text differs (its name field), so the recipe is rewritten with the hash of THAT text (L238, pane C's read:
      // a recipe moved as it was no longer matched its piece, and the click showed no numbers). A case-only rename is one file on a case-blind store: the recipe is rewritten IN PLACE, no save-then-delete (that deleted it)
      const moveRecipe = async (inPlace) => {
        if (typeof storage.openRecipe !== 'function' || typeof storage.saveRecipe !== 'function' || typeof storage.deleteRecipe !== 'function') return '';
        try { const r = await storage.openRecipe(from); if (r === null || r === undefined) return ''; const rec = JSON.parse(r); if (rec.piece !== textHash(orig)) return '';   // a recipe that was not this piece's own (another file of the name) is not carried: re-stamping it would make it pass (pane C's C6)
          rec.piece = textHash(text); await storage.saveRecipe(to, JSON.stringify(rec)); if (!inPlace) await storage.deleteRecipe(from); return ''; }
        catch (e) { return `; its saved numbers were not moved: ${e && e.message || e}`; }
      };
      if (!storage || typeof storage.openPiece !== 'function' || typeof storage.savePiece !== 'function' || typeof storage.deletePiece !== 'function') return set({ message: 'saved pieces are not available here' });
      let text, orig;
      try { orig = await storage.openPiece(from); text = PC.serialize({ ...PC.parse(orig), name: to }); } catch (e) { return set({ message: `could not rename the piece "${from}": ${e && e.message || e}` }); }
      // A CASE-ONLY rename (Run to run): Windows names are case-blind, so "run" IS the file "Run" and saving under it is refused as a name in use. It is the same file: the new text goes
      // to a temporary name first, the old file is removed, the new name is written, the temporary one removed; a failure on the way puts the old file back (or keeps the temporary copy and says so), so the piece is never lost
      if (from !== to && from.toLowerCase() === to.toLowerCase()) {
        const tmp = `${to}-r`;
        try { await storage.savePiece(tmp, text); } catch (e) { return set({ message: `not renamed: ${e && e.message || e}` }); }
        try { await storage.deletePiece(from); } catch (e) { try { await storage.deletePiece(tmp); } catch (e2) { /* the copy stays: said below */ } return set({ libraryStamp: st.libraryStamp + 1, message: `not renamed: the old file could not be replaced (${e && e.message || e})` }); }
        try { await storage.savePiece(to, text); } catch (e) {
          try { await storage.savePiece(from, orig); await storage.deletePiece(tmp); return set({ libraryStamp: st.libraryStamp + 1, message: `not renamed: ${e && e.message || e}; the piece is as it was` }); }
          catch (e2) { return set({ libraryStamp: st.libraryStamp + 1, message: `the rename failed (${e && e.message || e}) and the piece is kept as "${tmp}"` }); }
        }
        try { await storage.deletePiece(tmp); } catch (e) { return set({ libraryStamp: st.libraryStamp + 1, message: `renamed the piece "${from}" to "${to}", but its temporary copy "${tmp}" could not be removed: ${e && e.message || e}` }); }
        return set({ libraryStamp: st.libraryStamp + 1, ...ok(`renamed the piece "${from}" to "${to}"${await moveRecipe(true)}`) });
      }
      try { await storage.savePiece(to, text); } catch (e) { return set({ message: `not renamed: ${e && e.message || e}` }); }
      try { await storage.deletePiece(from); } catch (e) { return set({ libraryStamp: st.libraryStamp + 1, message: `the piece was copied to "${to}" but the old one "${from}" could not be removed: ${e && e.message || e}` }); }
      return set({ libraryStamp: st.libraryStamp + 1, ...ok(`renamed the piece "${from}" to "${to}"${await moveRecipe()}`) });
    },
    /** Delete a saved piece FILE (the library entry), not pieces of the track. */
    async deletePieceFile(name) {
      if (!storage || typeof storage.deletePiece !== 'function') return set({ message: 'saved pieces are not available here' });
      try { await storage.deletePiece(name); } catch (e) { return set({ message: `the piece was not deleted: ${e && e.message || e}` }); }
      if (typeof storage.deleteRecipe === 'function') { try { await storage.deleteRecipe(name); } catch (e) { /* a sidecar left behind is harmless: the next piece of this name is checked against its hash */ } }
      return set({ libraryStamp: st.libraryStamp + 1, ...ok(`deleted the saved piece "${name}"`) });
    },

    /**
     * DELETE THE SELECTED PIECES OF THE TRACK. At the open end (the selection includes the last piece) the pieces simply go, as ONE undo step. In the MIDDLE the two sides
     * must meet again, and src/core/piece.js deleteRun does that by changing the first piece after the gap and moving everything after it along as one (C measured 357 of
     * 357 middle deletes doing so), so nothing is deleted until it is PREVIEWED: proposeDelete shows the track as it would be (a ghost), how far each piece after the gap
     * moves, and an OVERLAP CHECK of the result, as Close's preview does; applyDelete writes the track to its backups first ('pre-delete'), refuses by name if that copy
     * fails, and commits ONE undo step; cancelDelete drops it. A closed track has no open end to delete from (CLOSED), and a join the document refuses is DELETE_REJOIN.
     */
    deleteSelection() {
      const s = st.selection, d = doc();
      if (!s || s.base !== d) return set({ message: 'select the pieces to delete first: click a piece on the track (shift-click for a run)' });
      if (d.closed) return set({ message: 'CLOSED: a closed track has no open end to delete from; Ctrl+Backspace removes the last piece and opens the loop (Ctrl+Z puts it back)' });
      if (s.to === d.pieces.length - 1) {
        const n = s.to - s.from + 1;
        const r = commit('deletePieces', () => PC.deleteRun(d, s.from, s.to), { lastEdited: null, selection: null });
        return r ? set(ok(`deleted ${n} piece${n === 1 ? '' : 's'} at the end of the track (Ctrl+Z puts ${n === 1 ? 'it' : 'them'} back)`)) : st;
      }
      return api.proposeDelete();
    },
    proposeDelete() {
      const s = st.selection, d = doc();
      if (!s || s.base !== d) return set({ message: 'select the pieces to delete first: click a piece on the track (shift-click for a run)' });
      return attempt(() => {
        const t0 = now(), res = PC.deleteRun(d, s.from, s.to), r = resolvedOf(res), ms = now() - t0;
        const proposal = Object.freeze({ base: d, doc: res, resolved: r.resolved, from: s.from, to: s.to, removed: Object.freeze(s.ids.slice()), ms,
          displacement: Object.freeze(displacementAfterDelete(d, res)), check: overlapRunner ? null : Object.freeze(overlapCheck(r.resolved, st.designSpeedKmh, { closed: !!res.closed })) });
        const after = proposal.displacement.filter((x) => x.piece >= s.from), moved = after.filter((x) => x.maxM > 1e-3), n = s.to - s.from + 1;
        const words = (ck) => `delete preview: ${n} piece${n === 1 ? ' goes' : 's go'}; ${moved.length} of the ${after.length} piece${after.length === 1 ? '' : 's'} after the gap move${ck.overlaps.length ? `; the track OVERLAPS ITSELF in ${overlapPlacesText(ck, r.resolved.segments, { closed: r.resolved.closed })}` : ''}. Apply or cancel`;
        if (!overlapRunner) return set({ deleteProposal: proposal, ...ok(words(proposal.check)) });
        const entry = beginCheck(proposal, res, !!res.closed, (e) => (e.status === 'done' ? ok(words(e.result)) : { message: `the overlap check could not run: ${e.error}. Cancel the preview and delete again` }));
        return set({ deleteProposal: proposal, proposalCheck: entry, ...ok(`delete preview: ${n} piece${n === 1 ? ' goes' : 's go'}; ${moved.length} of the ${after.length} piece${after.length === 1 ? '' : 's'} after the gap move. Checking for overlaps: Apply is off until that finishes (Cancel stops it)`) });
      });
    },
    async applyDelete() {
      const p = st.deleteProposal;
      if (!p) return set({ message: 'nothing to apply: press Delete on the selected pieces first' });
      if (p.base !== doc()) return set({ deleteProposal: null, message: 'the track changed since the delete preview: select the pieces and delete again' });
      if (!checkOf(p)) return set({ message: 'the overlap check of this preview has not finished: Apply when it has (Cancel drops the preview)' });
      // as Close: the track AS IT IS NOW goes to track-backups first, and a copy that fails refuses the delete by name, with nothing changed
      try { await api.backupNow('pre-delete'); } catch (e) { return set({ message: `not deleted: the copy from before the delete could not be written (${e && e.message || e}); nothing changed` }); }
      if (st.deleteProposal !== p || p.base !== doc()) return set({ deleteProposal: null, message: 'the track changed while its copy was being written: select the pieces and delete again' });
      const n = p.to - p.from + 1;
      return set({ history: D.commit(st.history, p.doc), resolved: p.resolved, resolveError: null, dirty: true, deleteProposal: null, selection: null, lastEdited: null, lastStep: { op: 'deletePieces', ms: p.ms }, ...ok(`deleted ${n} piece${n === 1 ? '' : 's'} from the middle of the track (Ctrl+Z puts ${n === 1 ? 'it' : 'them'} back)`) });
    },
    cancelDelete: () => set({ deleteProposal: null, message: null }),

    /**
     * CUT THE SELECTED PIECES OUT (the user, 2026-10-17: "step 1 select and cut, two open ends, and then the user chooses how to connect them"). src/core/piece.js
     * cutRun takes them out and leaves the track OPEN at the gap, moving nothing kept (a closed lap is turned so the piece after the cut comes first). As the middle delete:
     * cutSelection PREVIEWS it (state.cutProposal; the track unchanged), applyCut copies the track to its backups first ('pre-cut'), refuses by name if that copy fails, and
     * commits ONE undo step; cancelCut drops it, and so does any change of the track or of the selection. No overlap check: nothing kept moves, so the cut adds no overlap.
     * The user connects the two ends with Extend or Close, and saves under a new name to keep the old track.
     */
    cutSelection() {
      const s = st.selection, d = doc();
      if (!s || s.base !== d) return set({ message: 'select the pieces to cut first: click a piece on the track (shift-click for a run)' });
      return attempt(() => {
        const t0 = now(), r = PC.cutRun(d, s.from, s.to), res = resolvedOf(r.doc), ms = now() - t0;
        const proposal = Object.freeze({ base: d, doc: r.doc, resolved: res.resolved, from: s.from, to: s.to, removed: r.removed, kept: r.kept, notes: r.notes, ms });
        return set({ cutProposal: proposal, deleteProposal: null, ...ok(`cut preview: ${cutWords(proposal)} Apply cut or Cancel cut`) });
      });
    },
    async applyCut() {
      const p = st.cutProposal;
      if (!p) return set({ message: 'nothing to apply: press Cut here on the selected pieces first' });
      if (p.base !== doc()) return set({ cutProposal: null, message: 'the track changed since the cut preview: select the pieces and cut again' });
      try { await api.backupNow('pre-cut'); } catch (e) { return set({ message: `not cut: the copy from before the cut could not be written (${e && e.message || e}); nothing changed` }); }
      if (st.cutProposal !== p || p.base !== doc()) return set({ cutProposal: null, message: 'the track changed while its copy was being written: select the pieces and cut again' });
      return set({ history: D.commit(st.history, p.doc), resolved: p.resolved, resolveError: null, dirty: true, cutProposal: null, deleteProposal: null, selection: null, lastEdited: null, lastStep: { op: 'cutPieces', ms: p.ms },
        ...ok(`cut: ${cutWords(p)} Connect the two ends with Extend, or Close; save under a new name to keep the old track (Ctrl+Z puts ${p.removed.length === 1 ? 'it' : 'them'} back)`) });
    },
    cancelCut: () => set({ cutProposal: null, message: null }),
    /**
     * BANK THE BEND: one bank swing laid over a stretch of road, across every joint in it (src/core/bankswing.js swingBank); the route does not move. The stretch is the
     * selected run with `leadIn` metres before it and `runOut` after (an open track's ends stop it); the peak is `peakAt` of the way along the run (0 to 1), and the
     * bank at the stretch's end is `exitDeg`, or as it is when that is null. As the cut: proposeBankSwing PREVIEWS it (state.bankProposal, the track unchanged) with the
     * checker's roll-rate read on the stretch (src/validate rollRates, its 20 m chord), applyBankSwing copies the track to its backups first ('pre-swing'), refuses by
     * name if that copy fails, and commits ONE undo step; cancelBankSwing drops it, and so does any change of the track.
     */
    proposeBankSwing({ peakDeg, peakAt = 0.5, leadIn = 80, runOut = 80, exitDeg = null } = {}) {
      if (st.brush) return set({ message: 'finish the brush drag first' });
      const s = st.selection, d = doc();
      if (!s || s.base !== d) return set({ bankProposal: null, message: 'select the bend first: click a piece on the track (shift-click for a run)' });
      const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));
      const pk = num(peakDeg), at = num(peakAt) ?? 0.5, li = num(leadIn) ?? 80, ro = num(runOut) ?? 80, ex = num(exitDeg);
      if (!Number.isFinite(pk)) return set({ bankProposal: null, message: 'type the peak bank first (degrees, + leans the road to the left)' });
      if (!(at > 0 && at < 1)) return set({ bankProposal: null, message: `peak at is a share of the selected run, between 0 and 1 (0.5 is its middle), got ${peakAt}` });
      if (!(li >= 0) || !(ro >= 0)) return set({ bankProposal: null, message: 'lead-in and run-out are metres, 0 or more' });
      if (ex !== null && !Number.isFinite(ex)) return set({ bankProposal: null, message: `exit bank is degrees, or blank for the bank there as it is, got ${exitDeg}` });
      // each piece's length from the offsets (a flight has no length of its own; the last piece's is its segments' sum), as src/core/bankswing.js reads them
      const off = pieceOffsets(d), n = d.pieces.length, last = n ? d.pieces[n - 1] : null;
      const total = n ? off[n - 1] + (last.type === 'road' ? last.length : toSegments(d).filter((g) => g.id === last.id).reduce((a, g) => a + g.length, 0)) : 0;
      const endOf = (i) => (i + 1 < n ? off[i + 1] : total);
      const r0 = off[s.from], r1 = endOf(s.to), peakS = r0 + at * (r1 - r0);
      const s0 = d.closed ? r0 - li : Math.max(0, r0 - li), s1 = d.closed ? r1 + ro : Math.min(total, r1 + ro);
      const t0 = now(); let nd;
      try { nd = BS.swingBank(d, { s0, s1, peakS, peakDeg: pk, exitDeg: ex, shape: 'rounded' }); } catch (e) { if (e && e.name === 'CoreError') return set({ bankProposal: null, message: e.message }); throw e; }
      const r = resolvedOf(nd), ms = now() - t0, roll = rollOn(nd, s0, s1), V = require('../../src/validate/index.js');
      const grade = roll > V.ROLL_RED_DEG_M ? 'RED' : roll > V.ROLL_AMBER_DEG_M ? 'AMBER' : null;
      const proposal = Object.freeze({ base: d, doc: nd, resolved: r.resolved, s0, s1, peakS, peakDeg: pk, exitDeg: ex, roll, grade, ms });
      const words = `bank the bend preview: ${pk}° at ${peakS.toFixed(0)} m, over ${(s1 - s0).toFixed(0)} m of road (${s0.toFixed(0)} to ${s1.toFixed(0)} m); peak roll ${roll.toFixed(2)} °/m; amber above ${V.ROLL_AMBER_DEG_M.toFixed(2)}, red above ${V.ROLL_RED_DEG_M.toFixed(2)}${grade ? ` (${grade}: a longer lead-in or run-out rolls it slower)` : ''}. Apply or Cancel`;
      return set({ bankProposal: proposal, ...ok(words) });
    },
    async applyBankSwing() {
      const p = st.bankProposal;
      if (!p) return set({ message: 'nothing to apply: preview Bank the bend first' });
      if (p.base !== doc()) return set({ bankProposal: null, message: 'the track changed since the bank preview: preview Bank the bend again' });
      try { await api.backupNow('pre-swing'); } catch (e) { return set({ message: `not banked: the copy from before could not be written (${e && e.message || e}); nothing changed` }); }
      if (st.bankProposal !== p || p.base !== doc()) return set({ bankProposal: null, message: 'the track changed while its copy was being written: preview Bank the bend again' });
      return set({ history: D.commit(st.history, p.doc), resolved: p.resolved, resolveError: null, dirty: true, bankProposal: null, lastEdited: null, lastStep: { op: 'bankSwing', ms: p.ms },
        ...ok(`banked the bend: ${p.peakDeg}° at its peak, peak roll ${p.roll.toFixed(2)} °/m; the route did not move (Ctrl+Z takes it back)`) });
    },
    cancelBankSwing: () => set({ bankProposal: null, message: null }),

    /**
     * TRACK ▸ SMOOTH RAMPS: the track's bank, cup and edge ramps re-laid by the C2 quintic (src/core/smoothramps.js), so a track laid before 0.4.20 gets the
     * smooth joints a new piece has; the route does not move. Only when asked: opening a track never does it. The track AS IT IS NOW goes to track-backups first
     * ('pre-smooth'), and a copy that fails refuses by name with nothing changed; then ONE undo step. An empty track, or one with no ramp to re-lay or none
     * that would change, is left as it is, and the message says so.
     */
    async smoothRamps() {
      if (st.brush) return set({ message: 'finish the brush drag first' });
      const d = doc();
      if (!d.pieces.length) return set({ message: 'the track is empty: there are no ramps to smooth' });
      const t0 = now(); let r;
      try { r = SR.smoothRamps(d); } catch (e) { if (e.name === 'CoreError') return set({ message: `not smoothed: ${e.message}; nothing changed` }); throw e; }
      const ms = now() - t0, notes = r.left.length ? ` (left as ${r.left.length === 1 ? 'it is' : 'they are'}: ${r.left.map((x) => `${x.id} ${RAMP_WORD[x.ch]}, ${x.why}`).join('; ')})` : '';
      if (!r.ramps.length) return set({ message: `no bank, cup or edge ramps to smooth on this track: nothing changed${notes}` });
      if (!r.moved) return set({ message: `the ${r.ramps.length === 1 ? 'ramp on this track is' : `${r.ramps.length} ramps on this track are`} already smooth: nothing changed${notes}` });
      try { await api.backupNow('pre-smooth'); } catch (e) { return set({ message: `not smoothed: the copy from before could not be written (${e && e.message || e}); nothing changed` }); }
      if (doc() !== d) return set({ message: 'the track changed while its copy was being written: smooth the ramps again' });
      const on = new Set(r.ramps.filter((x) => x.moved).map((x) => x.id)).size;
      return set({ history: D.commit(st.history, r.doc), ...resolvedOf(r.doc), dirty: true, lastEdited: null, lastStep: { op: 'smoothRamps', ms },
        ...ok(`smoothed ${r.moved} bank, cup and edge ramp${r.moved === 1 ? '' : 's'} on ${on} piece${on === 1 ? '' : 's'}: they now start and end without a jolt; the route did not move (Ctrl+Z puts them back)${notes}`) });
    },

    /**
     * TRACK ▸ BANK THE LAP: a lap that is already closed banked as Close banks the lap it closes (src/core/finish.js bankLapWith), so a lap closed
     * before Close banked (a flat closer) gets its bank without being opened. The bank rolls the road about its centre line, so the route does not move: a result
     * whose kh, kv or lengths differ is refused by name. The track AS IT IS NOW goes to track-backups first ('pre-bank', it changes every curve on the lap and
     * Undo lasts the session), and a copy that fails refuses by name with nothing changed; then ONE undo step. An open lap, or one with nothing to bank, is left as
     * it is, and the message says so; what the bank held back (the level rule's loops and steep ramps, a piece that would lean out, a flip) is said in plain words.
     */
    async bankLap() {
      if (st.brush) return set({ message: 'finish the brush drag first' });
      const d = doc();
      if (!d.closed) return set({ message: 'not banked: the lap is not closed (Close the loop banks the lap it closes); nothing changed' });
      const t0 = now(); let B;
      try { B = bankLapWith(d); } catch (e) { if (e.name === 'CoreError') return set({ message: `not banked: ${e.message}; nothing changed` }); throw e; }
      const ms = now() - t0, names = (ids) => ids.join(', '), they = (ids, one, many) => (ids.length === 1 ? one : many);
      const notes = [B.level.length ? `no bank on ${names(B.level)}: ${they(B.level, 'it climbs or dives', 'they climb or dive')} too steeply to bank (a loop or a steep ramp)` : null,
        B.withheld.length ? `no bank on ${names(B.withheld)}: banked, ${they(B.withheld, 'it', 'they')} would lean out of ${they(B.withheld, 'its', 'their')} turn` : null,
        B.eased.length ? `the bank eases to none where the turn changes direction faster than the road can roll (${names(B.eased)})` : null,
        B.none ? `no curve was banked: ${B.none}` : null,
        B.budget ? budgetNote(B.budget, 'lap') : null].filter(Boolean);
      if (B.doc === d) return set({ message: notes.length ? `nothing banked, nothing changed: ${notes.join('; ')}` : 'nothing to bank: every curve on this lap already has its bank; nothing changed' });
      const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
      if (B.doc.pieces.length !== d.pieces.length || B.doc.pieces.some((P, i) => P.length !== d.pieces[i].length || !same(P.channels.kh, d.pieces[i].channels.kh) || !same(P.channels.kv, d.pieces[i].channels.kv))) {
        return set({ message: 'not banked: the bank would have moved the route; nothing changed' });
      }
      try { await api.backupNow('pre-bank'); } catch (e) { return set({ message: `not banked: the copy from before could not be written (${e && e.message || e}); nothing changed` }); }
      if (doc() !== d) return set({ message: 'the track changed while its copy was being written: bank the lap again' });
      const banked = B.doc.pieces.filter((P, i) => !same(P.channels.phi, d.pieces[i].channels.phi)), up = D.valuesAt(d.pieces[0], 0).phi;
      let most = 0; for (const P of banked) { const n = Math.max(1, Math.ceil(P.length / 2)); for (let j = 0; j <= n; j++) most = Math.max(most, Math.abs(D.valuesAt(P, (P.length * j) / n).phi - up)); }
      return set({ history: D.commit(st.history, B.doc), ...resolvedOf(B.doc), dirty: true, lastEdited: null, lastStep: { op: 'bankLap', ms },
        ...ok(`banked the lap: ${banked.length} piece${banked.length === 1 ? '' : 's'} (${names(banked.map((P) => P.id))}), up to ${(most * 180 / Math.PI).toFixed(1)}° into ${banked.length === 1 ? 'its turn' : 'their turns'}; the route did not move (Ctrl+Z takes the bank back)${notes.length ? `; ${notes.join('; ')}` : ''}`) });
    },

    // undo and redo SAY what they changed (2026-10-13: on ELYSIUM the last steps were start-line moves, invisible in the preview, so undo looked broken)
    undo: () => attempt(() => { if (st.brush) return set({ message: 'finish the brush drag first' }); if (!st.history.past.length) return set({ message: 'nothing to undo' }); const h = D.undo(st.history); return set({ history: h, ...resolvedOf(h.present), dirty: true, undoGhost: undoGhostOf(st.history.present, h.present), message: `undid: ${stepWords(st.history.present, h.present)}` }); }),
    redo: () => attempt(() => { if (st.brush) return set({ message: 'finish the brush drag first' }); if (!st.history.future.length) return set({ message: 'nothing to redo' }); const h = D.redo(st.history); return set({ history: h, ...resolvedOf(h.present), dirty: true, message: `redid: ${stepWords(h.present, st.history.present)}` }); }),
    /** Put a prepared core document in front of the user, as opening one does: fresh history, nothing to undo. */
    adopt: (d) => attempt(() => { D.checkDoc(d); return set({ history: D.createHistory(d), ...resolvedOf(d), name: null, dirty: false, lastEdited: null, message: null, exportReds: null }); }),
    newDoc(name = 'untitled') { const d = D.createDoc(name); return set({ history: D.createHistory(d), ...resolvedOf(d), name: null, dirty: false, lastEdited: null, message: null, exportReds: null }); },

    /**
     * A REAL TRACK AS A LOCAL EXAMPLE: the position fit (`tools/piecewise.cjs --write`, t180b.pieces/1) and the read it was
     * fitted from, both picked by the user from their own reads/ folder. It opens OPEN (close it with one click), with a fresh
     * history, unsaved. Another author's layout: it is never part of the program, and nothing here writes it anywhere.
     */
    openExample(fitText, readText, name = 'Local example') {
      return attempt(() => {
        let fit, read;
        try { fit = JSON.parse(fitText); read = JSON.parse(readText); } catch (e) { throw new D.CoreError('BAD_EXAMPLE', `the example files are not JSON: ${e.message}`); }
        const d = D.fromPositionFit(fit, read, { name });
        return set({ history: D.createHistory(d), ...resolvedOf(d), name: null, dirty: true, lastEdited: null, exportReds: null, ...ok(`opened ${name}: ${d.pieces.length} pieces, open; close it to export`) });
      });
    },

    /** The document as it exports and installs: its name is the one it was saved under (the Save field), else its own. */
    exportDoc() { const d = doc(); return st.name && st.name !== d.name ? { ...d, name: st.name } : d; },
    /**
     * BUILD THE EXPORT, writing nothing (the Export button and Install to AC both use it, so an installed track is the exported one,
     * byte for byte): the start layout, then src/export/fromwords.js exportSegments through the exporter. A track that cannot export
     * throws an ExportError with a code (OPEN_LOOP, NO_START_STRAIGHT, or the exporter's own, e.g. RED with .red). `opts.test` is the
     * test export of an OPEN track (TEST_CLOSED on a closed one).
     */
    buildExport(opts = {}) {
      if (!exporter) throw exportError('NO_EXPORTER', 'export is not available here');
      return exporter.runSegments(...api.exportArgs(opts));
    },
    /**
     * (the user's white window, 2026-10-22: the export ran out of memory on the page's own thread and took the page with it): buildExport's export, run by
     * exporter.runSegmentsAsync in a process of its own when the page can give it one (app/export/exportrunner.js), so a failure there ends with a message and the page
     * stays drawn; on the page where it cannot. The track is read NOW, when it is asked for: an edit made while it runs is not in it. The core's offset lift goes as
     * the document it lifts by (meta.liftDoc), because a function cannot cross into another process. Rejects with an ExportError, as buildExport throws one
     */
    async buildExportAsync(opts = {}) {
      if (!exporter) throw exportError('NO_EXPORTER', 'export is not available here');
      const [segments, meta, o] = api.exportArgs(opts);
      if (typeof exporter.runSegmentsAsync !== 'function') return exporter.runSegments(segments, meta, o);
      return exporter.runSegmentsAsync(segments, meta.liftPath ? { ...meta, liftDoc: doc() } : meta, o);
    },
    /** The export's arguments for exporter.runSegments, [segments, meta, opts], from the open track as it is now; it throws the refusals above. Nothing is written. */
    exportArgs(opts = {}) {
      // opts.test is the TEST export of an unfinished OPEN track (the page's own button, never the default): it is written open, its grid laid on
      // the open path, its reds listed as warnings. A CLOSED track is refused it by name: the lap would be built open, with the end wall at its seam
      if (opts.test && doc().closed) throw exportError('TEST_CLOSED', 'this track is closed: use Export (the test export is for an unfinished, open track)');
      if (!doc().closed && !opts.test) throw exportError('OPEN_LOOP', 'the loop is not closed: close it first (one click), then export');
      // D572 / D680: the track's edge fields (Track ▸ Edge apron: its width, slope and underside depth) when it set them; a track that never did leaves them out, so
      // the exporter's defaults hold. Read by src/export/edgelay.js edgeOptsOf, the preview's own reading, so the two cannot disagree on which fields count (the merge, pane C)
      opts = { ...require('../../src/export/edgelay.js').edgeOptsOf(doc()), ...opts };
      let markers;
      // SPAWNS (2026-10-09): a track whose start was placed by hand exports exactly that; one that never was keeps the automatic placement
      if (doc().spawns) markers = spawnsLayout(doc(), st.resolved.segments, st.resolved.lift, st.resolved.start, { open: !!opts.test }).layout;
      else try { markers = startLayout(st.resolved.segments, st.resolved.lift, st.resolved.start, { open: !!opts.test }); } catch (e) { if (e.code !== 'NO_START_STRAIGHT') throw e; throw exportError('NO_START_STRAIGHT', `not exported: ${e.message}`); }
      const pit = laneRoad(doc());
      if (pit) markers = withPitBoxes(markers, doc().pitLane);
      return [st.resolved.segments, { name: api.exportDoc().name, description: 'Built from equations by t180-track-builder.', via: 'src/core/adapter.js toSegments', liftPath: st.resolved.lift, start: st.resolved.start, ...(pit ? { pitLane: pit } : {}) }, { ...opts, markers }];
    },
    /** EXPORT through the existing exporter (src/export/fromwords.js exportSegments, app/export/export.js), into `dir`. */
    async exportTo(dir, opts = {}) {
      if (!exporter) return set({ message: 'export is not available here' });
      // (the user: "when ever I export by myself, the track is errored in content manager before starting"): the target is resolved FIRST, then the track is refused or
      // exported, and the EMPTY folder the user made in the picker is removed WHATEVER the outcome (an open loop, a red, a narrow grid, a failure, a success): it was made for an
      // export, and Content Manager lists an empty track folder as damaged. A folder with anything in it is refused by resolveTarget and never touched. `stop` is every way out
      // that is not a success: it removes the folder, says so in the message, and keeps the message as exportRefusal so the page can show it where it cannot be missed.
      const t = await exporter.resolveTarget(dir, storage);   // an EMPTY folder directly in content\tracks exports to content\tracks and is then removed
      if (t.refused) return set({ message: t.refused.reason, exportReds: null, exportRefusal: t.refused.reason });
      dir = t.dir;
      let tidied = null; const tidy = async () => (tidied === null ? (tidied = await exporter.removeEmptyNote(storage, t)) : tidied);
      const stop = async (patch) => { const message = patch.message + await tidy(); return set({ ...patch, message, exportRefusal: message }); };
      try {
      let out;
      set({ message: 'exporting…' });   // the export runs on its own now, and the page stays usable while it does
      try { out = await api.buildExportAsync(opts); } catch (e) {
        if (e.name !== 'ExportError') throw e;
        // a red refusal names EVERY red in plain words, grouped, with where (the message was the export's own, every reason by its id: the user read
        // "downforce-ray-gap" first and nothing about 28 more that all said the road runs into itself)
        return stop({ message: e.code === 'RED' && Array.isArray(e.red) ? `not exported: ${RG.groupsText(RG.groupReds(e.red, st.resolved.segments, { closed: st.resolved.closed }))}` : e.message, exportReds: e.code === 'RED' ? e.red : null });
      }
      if (!storage || typeof storage.writeExport !== 'function') return stop({ message: 'there is nowhere to write the export here' });
      for (const f of out.folders) await storage.writeExport(dir, f.folder, f.files);
      const shown = EW.exportWarningsWords(out.result.warnings);   // the builders' notes off the screen, the rest in words
      const w = (shown.length ? ` (${shown.length} warning${shown.length > 1 ? 's' : ''}: ${shown.join(' · ')})` : '') + await tidy();
      return set({ ...ok(`exported ${out.folders.map((f) => f.folder).join(', ')} to ${dir}${w}`), exportReds: null, exportRefusal: null, lastExport: { dir, folders: out.folders.map((f) => f.folder) } });
      } catch (e) { await tidy(); throw e; }   // a failure nobody planned for (a write that throws): the empty folder still goes
    },

    /**
     * THE OVERWRITE QUESTION (app/core/overwrite.js): a save under the name of a saved track that is NOT the open one asks first,
     * through `confirmReplace({ name, savedAt })` (the page's themed dialog), and writes only on a true answer; anything else, or no way to ask,
     * writes NOTHING (no track, no undo sidecar, no autosave cleared) and says so. Re-saving the open track asks nothing. Windows names are
     * case-blind, so a name in another case is the same file. Replace keeps the replaced version in track-backups, as every save does.
     */
    async save(name, { confirmReplace = null } = {}) {
      if (!storage) return set({ message: 'saving is not available here' });
      if (!NAME_RE.test(name || '')) return set({ message: `a track name is 1 to 60 letters, digits, spaces, _ or -, starting with a letter or digit; got ${JSON.stringify(name)}` });
      const target = await replaceTarget(name);
      if (target) {
        const yes = typeof confirmReplace === 'function' ? await confirmReplace(target) : false;
        if (yes !== true) return set({ message: `not saved: a different track is already saved as "${target.name}", and it was left as it is` });
      }
      const body = D.serialize(doc());
      await storage.saveDoc(PREFIX + name, body);
      // then its undo history, beside it. AFTER the track, and a failure here never fails the save: the track is kept, and the one line says what was not.
      let note = null;
      if (typeof storage.saveUndo === 'function') {
        try { await storage.saveUndo(PREFIX + name, packHistory(st.history, body)); } catch (e) { note = `saved ${name}, but its undo history could not be kept (${e && e.message || e}): after reopening it, Ctrl+Z will not reach back past this save`; }
      }
      await clearAutosave();   // saved under a name: nothing is left to recover (as the piece builder did)
      return set({ name, dirty: false, message: note });
    },
    /**
     * A PASTED TRACK (a share code): it REPLACES the open one as one undo step, so the old track is one Ctrl+Z away. The document
     * is checked first; a bad one is refused by name and nothing changes.
     */
    commitDoc: (d) => attempt(() => { D.checkDoc(d); return set({ history: D.commit(st.history, d), ...resolvedOf(d), dirty: true, lastEdited: null, message: null, exportReds: null, lastStep: { op: 'paste', ms: 0 } }); }),
    /** Write the autosave now if one is due (the debounce would have written it after the pause). */
    flushAutosave: () => writeAutosave(),
    /** Take the track the last session left unsaved. It becomes the open track, with a fresh history, still unsaved. */
    restore() {
      if (!st.recovery) return set({ message: 'there is no unsaved track to restore' });
      const { doc: d, name, docText, undoText } = st.recovery;
      let history = D.createHistory(d), note = null;   // the autosave's history, when it has one and it is this document's
      if (undoText !== undefined && undoText !== null) {
        const r = typeof undoText === 'string' ? unpackHistory(undoText, docText, d) : { bad: 'it is not text' };
        if (r.history) history = r.history; else note = `the autosave's undo history could not be used (${r.mismatch ? 'it is not this track\'s' : r.bad}): the track was restored without it`;
      }
      return set({ history, ...resolvedOf(d), name, dirty: true, recovery: null, lastEdited: null, exportReds: null, message: note });
    },
    async discardRecovery() { await clearAutosave(); return set({ recovery: null }); },
    /** The window is closing on purpose: nothing is left to recover. */
    async cleanExit() { await clearAutosave(); },
    /**
     * BACKUP NOW (amendment: the user lost TEST 1 to one Close, with no copy from before it). Writes the document AS IT IS NOW
     * to the track's backups (native backup_track: track-backups/<eq-name>.<local time>.t180track, newest 20 kept), under the saved
     * name or, unsaved, under "unsaved". `reason` is said in the result. Resolves { file, reason }, or null where there is no native
     * side to write to (headless, a browser); a write that FAILS rejects, so the caller can refuse the operation it was guarding.
     * closeBest (one-press Close, the panel's one close path) awaits it first and refuses the close if it rejects.
     */
    async backupNow(reason = '') {
      if (!storage || typeof storage.backupDoc !== 'function') return null;
      const file = await storage.backupDoc(PREFIX + (st.name || 'unsaved'), D.serialize(doc()));
      return { file, reason };
    },
    /**
     * The open track's previous versions, newest first: [{ file, when, bytes, length, closed }] (when null for a hand-made one). An UNSAVED
     * track lists the unsaved pool, "eq-unsaved" (its copy from before Close was written there and could not be opened);
     * that pool is shared by every unsaved track, which the times tell apart.
     */
    async listVersions() {
      if (!storage || typeof storage.listBackups !== 'function') return [];
      const out = [];
      for (const b of await storage.listBackups(PREFIX + (st.name || 'unsaved'))) {
        const m = /\.(\d{4}-\d{2}-\d{2})_(\d{2})(\d{2})(\d{2})(?:_\d+)?\.t180track$/.exec(b.file);
        let length = null, closed = null;
        try { const d = D.parse(await storage.openBackup(b.file)); length = d.pieces.reduce((a, p) => a + (p.length || 0), 0); closed = !!d.closed; } catch (e) { /* listed, unreadable: shown without its numbers */ }
        out.push({ file: b.file, bytes: b.bytes, when: m ? `${m[1]} ${m[2]}:${m[3]}:${m[4]}` : null, length, closed });
      }
      return out;
    },
    /** Open a previous version AS A COPY: an unsaved track (no name), so a Save cannot overwrite the current file by accident. */
    async openVersion(file) {
      if (!storage || typeof storage.openBackup !== 'function') return set({ message: 'previous versions are not available here' });
      let d;
      try { d = D.parse(await storage.openBackup(file)); } catch (e) { return set({ message: `could not open that version: ${e.message}` }); }
      return set({ history: D.createHistory(d), ...resolvedOf(d), name: null, dirty: true, lastEdited: null, exportReds: null, ...ok(`opened the previous version ${file} as a copy: it is unsaved; save it under a name to keep it`) });
    },
    async open(name) {
      if (!storage) return set({ message: 'opening is not available here' });
      const text = await storage.openDoc(PREFIX + name), d = attempt(() => D.parse(text));
      if (!d) return st;
      // its undo history from the sidecar, if there is one and it is this file's; reading it never blocks the open
      let history = D.createHistory(d), note = null;
      if (typeof storage.openUndo === 'function') {
        try {
          const side = await storage.openUndo(PREFIX + name);
          if (side !== null && side !== undefined) { const r = unpackHistory(side, text, d); if (r.history) history = r.history; else if (r.bad) note = `the saved undo history for ${name} could not be used (${r.bad}): the track opened without it`; }
        } catch (e) { note = `could not read the undo history for ${name} (${e && e.message || e}): the track opened without it`; }
      }
      return set({ history, ...resolvedOf(d), name, dirty: false, lastEdited: null, message: note, exportReds: null });
    },
    /** The saved equation tracks (the piece builder's are not listed here). */
    async list() { if (!storage) return []; return (await storage.listDocs()).filter((n) => n.startsWith(PREFIX)).map((n) => n.slice(PREFIX.length)); },
    text: () => D.serialize(doc()),
    /** The design speed from the validation panel's slider: kept in the state, not part of the document. */
    setDesignSpeed(kmh) { if (!(kmh === null || (Number.isFinite(kmh) && kmh > 0))) return set({ message: `the design speed must be a positive km/h, or null, got ${kmh}` }); return set({ designSpeedKmh: kmh }); },
  };
  return api;
}

/**
 * The cross-section under a path sample, as the mesh draws it: the segment's profile, or, where the segment carries a blend (a cup's does),
 * the blend evaluated at the sample. A segment without a blend gives its own profile object. (A reader of the cross-section under a path sample: the tests of the cup and chord readers take it from here.)
 */
function profilerOf(path, segments) {
  const Prof = require('../../src/geom/profile.js'), starts = []; let a = path.samples[0].s;
  for (const g of segments) { starts.push(a); a += g.length; }
  return (m) => { const g = segments[m.seg]; return Prof.readsBlend(g) && g.blend ? Prof.atSegment(g, m.s - starts[m.seg]) : g.profile; };
}

/**
 * what a cut does, in the words the line shows (a cutSelection preview, then applyCut's message): the pieces that go, where the track now starts and ends, and what became of
 * the start line, the hotlap and the pit lane (src/core/piece.js cutRun's notes). A note that is 'kept' or absent says nothing.
 */
function cutWords(p) {
  const n = p.removed.length, span = n === 1 ? p.removed[0] : `${p.removed[0]} to ${p.removed[n - 1]}`, N = p.notes, out = [];
  out.push(`${n} piece${n === 1 ? ' goes' : 's go'} (${span}); the track opens there: it now starts where ${p.kept[0]} began and ends at the end of ${p.kept[p.kept.length - 1]}, and the kept road stays where it is.`);
  if (N.line === 'reset') out.push(`The start line was on ${N.lineWas}, which is no longer the first piece, so it is at the start of ${N.lineNow} now: move it in Track ▸ Start & grid.`);
  if (N.hotlap === 'dropped') out.push('The hotlap spawn was on a cut piece and is removed.');
  if (N.pitLane === 'dropped') out.push('The pit lane ran over a cut piece and is removed.');
  return out.join(' ');
}

/**
 * how far each road or jump piece AFTER a deleted run moves: [{ piece (its number in `b`), id, maxM }], the largest distance between its centreline in `a` and in `b`,
 * station for station (a piece keeps its length, so it keeps its stations). The pieces before the gap are the same in both and read 0.
 */
function displacementAfterDelete(a, b) {
  const stations = (d) => {
    const segs = toSegments({ ...d, closed: false }), samples = AD.toPath({ ...d, closed: false }).path.samples, by = new Map();
    for (const m of samples) { const g = segs[m.seg]; if (!g) continue; if (!by.has(g.id)) by.set(g.id, []); by.get(g.id).push(m.pos); }
    return by;
  };
  const pa = stations(a), pb = stations(b), out = [];
  b.pieces.forEach((P, i) => {
    const x = pa.get(P.id), y = pb.get(P.id); if (!x || !y) return;
    let maxM = 0; for (let k = 0; k < Math.min(x.length, y.length); k++) maxM = Math.max(maxM, Math.hypot(x[k][0] - y[k][0], x[k][1] - y[k][1], x[k][2] - y[k][2]));
    out.push({ piece: i, id: P.id, maxM });
  });
  return out;
}
/**
 * a saved piece's PLAN VIEW for its thumbnail: the piece laid on an empty track, its centreline's ground plan (x, z) scaled to fit 100 x 60 with a margin, at most 48 points.
 * null when it cannot be laid out (the library still lists it).
 */
function thumbOf(piece) {
  try {
    const d = PC.insert(D.createDoc('thumb'), piece), pts = AD.toPath({ ...d, closed: false }).path.samples.map((m) => [m.pos[0], m.pos[2]]);
    if (pts.length < 2) return null;
    const stride = Math.max(1, Math.ceil(pts.length / 48)), pick = pts.filter((_, i) => i % stride === 0 || i === pts.length - 1);
    const xs = pick.map((p) => p[0]), zs = pick.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const W = 100, H = 60, M = 6, k = Math.min((W - 2 * M) / Math.max(x1 - x0, 1e-6), (H - 2 * M) / Math.max(z1 - z0, 1e-6)), ox = (W - k * (x1 - x0)) / 2, oz = (H - k * (z1 - z0)) / 2;
    const r1 = (v) => Math.round(v * 10) / 10;
    return { w: W, h: H, points: pick.map((p) => [r1(ox + k * (p[0] - x0)), r1(oz + k * (p[1] - z0))]) };
  } catch (e) { return null; }
}
/** The road pieces the user built exactly straight and level (κh, κv and φ all exactly 0): close.js is told to go round them. */
function straightPieces(doc) { return doc.pieces.map((P, i) => (P.type === 'road' && ['kh', 'kv', 'phi'].every((ch) => P.channels[ch].every((c) => c === 0)) ? i : -1)).filter((i) => i >= 0); }

// startLayout and its constants live in app/core/startlayout.js now (moved verbatim), so the close job can run the exporter's start-straight check without the shell
const { STRAIGHT_K, startLayout } = require('./startlayout.js');

/**
 * THE HAND-PLACED START (the user, 2026-10-09: "move the start line around the first piece … a numbered grid that fits the track … a hotlap spawn I
 * plop down"): the layout the doc's `spawns` says, in src/markers/layout.js's shape, on the same path startLayout builds. The line is `along` metres into
 * the FIRST piece (clamped to it: a piece shortened after the line was placed keeps the line on it); the grid is two staggered columns of `count` slots
 * with the doc's spacing, pole 10 m behind the line (src/markers/layout.js PACK); the pit boxes stay automatic until the pit module exists (two boxes
 * on the centreline, 16 m behind the last grid slot); the hotlap is the doc's piece and distance, or the automatic design-speed run-up when not placed.
 * Returns { layout, path, firstLength }.
 */
function spawnsLayout(doc, segments, lift, start, { open = false, base = null } = {}) {
  const { buildPath } = require('../../src/geom/index.js'), Markers = require('../../src/markers/layout.js'), { segStarts } = require('../../src/markers/place.js');
  const sp = doc.spawns, first = doc.pieces[0];
  if (!sp) throw Object.assign(new Error('spawnsLayout: the track has no spawns'), { code: 'NO_SPAWNS' });
  if (!first || first.type !== 'road') throw Object.assign(new Error('the start line goes on the first piece, and the track has no first road piece'), { code: 'NO_START_STRAIGHT' });
  const p0 = base || buildPath(segments, { step: 2, closed: !open, ...(start ? { start } : {}) }), path = lift ? lift(p0) : p0;
  const firstLength = segments.filter((g) => g.id === first.id).reduce((a, g) => a + g.length, 0);
  const line = { word: first.id, along: Math.min(Math.max(sp.line.along, 0), firstLength) };
  const grid = { pattern: '2-staggered', count: sp.grid.count, poleBackM: sp.grid.poleBackM !== undefined ? sp.grid.poleBackM : Markers.DEFAULTS.poleBackM, rowGapM: sp.grid.rowGapM, colGapM: sp.grid.colGapM, edits: {} };
  // the pits, behind the grid, as an anchor (segment id and metres into the first segment carrying that id: anchorS's convention)
  const starts = segStarts(path, segments), sLine = Markers.anchorS(line, segments, starts);
  const lastBack = Math.max(...Markers.gridSlots(grid).map((x) => x.backM)), L = path.lengthM, s0 = path.samples[0].s;
  let sPit = sLine - (lastBack + 16); if (!open) sPit = ((sPit - s0) % L + L) % L + s0;
  let k = 0; for (let i = 0; i < segments.length; i++) if (starts[i] <= sPit) k = i;
  const firstOf = segments.findIndex((g) => g.id === segments[k].id);
  const pits = { at: { word: segments[k].id, along: Math.max(0, sPit - starts[firstOf]) }, count: Markers.DEFAULTS.pits, spacingM: Markers.DEFAULTS.pitSpacingM, u: 0, lane: null };
  const hotlap = sp.hotlap ? { at: { word: sp.hotlap.piece, along: sp.hotlap.along } } : { speedKmh: null };
  return { layout: { version: 1, height: Markers.DEFAULTS.height, gateInsetM: Markers.DEFAULTS.gateInsetM, line, grid, pits, hotlap, sectors: open ? [] : Markers.lapSectors(path, segments, sLine) }, path, firstLength };   // a closed lap's sector gates (2026-10-14)
}

/** The pit lane's ROAD part (src/doc/pitlane.js's shape, for src/geom/pitlane.js and the export's meta.pitLane), or null without a lane. */
/** What one undo step changed, in words, from the document after it (`from`) back to the one before it (`to`): the pieces first, then the start, the pit lane, the loop. */
function stepWords(from, to) {
  const said = [], ids = (d) => d.pieces.map((P) => P.id), a = ids(from), b = ids(to);
  const gone = a.filter((id) => !b.includes(id)), back = b.filter((id) => !a.includes(id));
  if (gone.length) said.push(`${gone.length === 1 ? 'piece' : 'pieces'} ${gone.join(', ')} placed`);
  if (back.length) said.push(`${back.length === 1 ? 'piece' : 'pieces'} ${back.join(', ')} removed`);
  const reshaped = to.pieces.filter((P) => a.includes(P.id) && JSON.stringify(P) !== JSON.stringify(from.pieces.find((Q) => Q.id === P.id))).map((P) => P.id);
  if (reshaped.length) said.push(`${reshaped.length === 1 ? 'piece' : 'pieces'} ${reshaped.slice(0, 4).join(', ')}${reshaped.length > 4 ? '…' : ''} reshaped`);
  if (JSON.stringify(from.spawns) !== JSON.stringify(to.spawns)) said.push('the start line or grid moved');
  if (JSON.stringify(from.pitLane) !== JSON.stringify(to.pitLane)) said.push('the pit lane changed');
  if (!!from.closed !== !!to.closed) said.push(from.closed ? 'the loop closed' : 'the loop opened');
  if (from.name !== to.name) said.push('the name changed');
  return said.length ? said.join('; ') : 'a change';
}
function laneRoad(doc) { if (!doc.pitLane) return null; const { boxes, boxSpacingM, ...road } = doc.pitLane; return road; }
/** The layout with the pit lane's boxes: its count and spacing (the boxes go ON the lane: src/markers/index.js placeAll moves them there). */
function withPitBoxes(layout, pitLane) { return { ...layout, pits: { ...layout.pits, count: pitLane.boxes, spacingM: pitLane.boxSpacingM } }; }
/** The lane's two edges as world polylines, for the preview: the lane's own path stations, out by half its width either way along its L. */
function laneOutline(lane, width) {
  const half = width / 2, S = lane.path.samples, stride = Math.max(1, Math.ceil(S.length / 400)), L = [], R = [];
  for (let i = 0; i < S.length; i += stride) { const m = S[i]; L.push(m.pos.map((v, k) => v + m.L[k] * half)); R.push(m.pos.map((v, k) => v - m.L[k] * half)); }
  return { left: L, right: R, lengthM: lane.path.lengthM, joins: lane.joins };
}

/** The road pieces overlapping [a, b] of the path's s (the adapter's s, flights and ramps included: sculpt.js pieceOffsets), for
 *  close's "edited last". */
function piecesIn(doc, a, b) {
  const off = pieceOffsets(doc), out = [];
  doc.pieces.forEach((P, i) => { if (P.type === 'road' && off[i] + P.length >= a && off[i] <= b) out.push(i); });
  return out.length ? out : null;
}

module.exports = { createCoreShell, NAME_RE, PREFIX, BRUSH_MODES, SCULPT_CHANNELS, SCULPT_TOOLS, STRAIGHT_K, piecesIn, straightPieces, startLayout, spawnsLayout, profilerOf, thumbOf, displacementAfterDelete };
