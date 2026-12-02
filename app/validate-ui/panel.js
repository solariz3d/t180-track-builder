// panel.js: the validation panel's logic, with no DOM (tested headless against the real shell). index.js mounts it.
//
//   const ctl = createValidationController(shell, { csp: true, designSpeedKmh, validate, onUpdate, schedule })
//     designSpeedKmh: left out (the app; the user: "it should always be maxed out"), FULL SPEED: an open track at the lap sim's cap,
//     970 km/h, a closed one on its ghost lap, as the export judges it. A number pins a speed for words without their own,
//     null gives none (tests and other hosts). ctl.setDesignSpeed(kmh | null) re-validates the whole track at it.
//     validate: further src/validate options (e.g. a `car` with an acceleration, so the lap sim gives loads).
//     schedule(fn): when to run a pending update. Default: at once (headless). The app passes one animation frame, and
//     changes arriving before it runs are coalesced into one update (several appends are still one append).
//   ctl.state -> { path, result, map, arcs, changed, full, how, error }      after every shell change that moved the track
//   ctl.setCsp(bool)                                                          re-validates the whole track for that export
//   ctl.dispose()
//
// FOLLOWING THE BUILD HEAD. The shell keeps `resolved` incrementally (resolveFrom), and a panel "should keep the
// previous path and use extendPath / revalidate when only the tail changed" (app/README.md). So, per change:
//   · an APPEND at the open head (the old segments are the same objects, and only new ones follow): extendPath, then
//     revalidate from the old end, then re-colour only what changed                              how: 'append'
//   · a SCULPT of an earlier word (a prefix kept by identity, the first changed segment still there; the part count
//     may change, e.g. an ease set to 0): rebuildPathFrom from it, revalidate from its start      how: 'sculpt'
//   · a TRIM, the head's word taken off (an undo of a placement; 2026-10-13, ELYSIUM's undo took 2.2 s of a frozen window
//     re-checking 24 km): revalidate from the start of the new head's word, the rest carried         how: 'trim'
//   · anything else (the first build, undo across a length change, a new or opened document, a closed loop): a full
//     buildPath and validate                                                                       how: 'full'
// The prefix check is by object identity, so a shell that resolved from scratch simply takes the full route.
//
// ONE PATH (from a hardening review). With `sharedPath` (a function returning the preview's { path, segments } as
// the preview's 't180:track-request' replies it, or { path, resolved }),
// the controller validates a 2 m VIEW of the preview's path (pathview.js: its stations ARE buildPath's at 2 m, bit for bit)
// instead of growing a second path next to it; `state.pathFrom` says 'shared' or 'own'. The view is used only when
// `resolved` is the very document being validated; otherwise (no preview, a preview not yet updated, a step that does not
// divide) the controller grows its own path as below, so the shared path can make validation faster, never different.
//
// THE LAP of a closed loop is proven only when no drag is open (state.history.dragBase): each drag tick validates with
// the lap DEFERRED (lap.reason 'deferred'), and the change that ends the drag proves it (src/validate lapOf), the same
// lap an undeferred validate gives.
// A geometry or validation error is reported in `error`, and the last good state stays on screen: it is never hidden.
// extendPath and rebuildPathFrom work IN PLACE (src/geom/path.js), so fromS is read before they run, and after an error
// the path is dropped: the next change rebuilds in full rather than build on a half-grown path.
'use strict';
const { buildPath, extendPath, rebuildPathFrom } = require('../../src/geom/index.js');
const { createLive, fromSOf } = require('./live.js');
const { jumpArcs } = require('./jumparcs.js');
const { viewOf } = require('./pathview.js');
const { lapOf } = require('../../src/validate/index.js');

/** A result with its lap replaced, keeping the non-enumerable raw findings the next revalidate carries. */
const withLap = (res, lap) => { const o = { ...res, lap }; Object.defineProperty(o, '_raw', { value: res._raw, enumerable: false }); return o; };

const STEP = 2;

/**
 * Where the drag window ends: the start of the second word after the dragged one (segment g's word, then the next
 * word, both checked), or null when that is past the track's end (then nothing is pending). Words are told apart by
 * the segments' id (one word resolves to several segments: a jump's flight and ramp, a turn's parts).
 */
function windowEnd(path, segments, g) {
  const idAt = (k) => segments[k] && segments[k].id;
  let k = g; while (k < segments.length && idAt(k) === idAt(g)) k++;          // the next word
  if (k >= segments.length) return null;
  let m = k; while (m < segments.length && idAt(m) === idAt(k)) m++;          // the one after it
  if (m >= segments.length) return null;
  return fromSOf(path, m);
}   // m between stations: the step the export and its tests use (inferred: not tuned for the preview)

function createValidationController(shell, { csp = true, designSpeedKmh, validate: extra = {}, onUpdate = () => {}, schedule = (fn) => fn(), sharedPath = null, colours = true } = {}) {   // colours: false makes no colour map (live.js; the checker worker sends none back)
  let design = designSpeedKmh;
  // D623: the pass clearance, at the track's own apron width (the core shell's edgeApron(); a shell without one, the default)
  const apronOf = () => { try { return typeof shell.edgeApron === 'function' ? shell.edgeApron() : undefined; } catch (e) { return undefined; } };
  // D680: and its slope and the underside's depth (the core shell's edgeApronSlope() and undersideDepth(); a shell without them, the defaults)
  const knob = (f) => { try { return typeof shell[f] === 'function' ? shell[f]() : undefined; } catch (e) { return undefined; } };
  const vo = () => ({ passClearance: true, apronM: apronOf(), apronSlopeDeg: knob('edgeApronSlope'), apronSlopeLevel: knob('edgeApronSlopeFromLevel'), undersideDepthM: knob('undersideDepth'), ...extra, csp, ...(design === undefined ? { fullSpeed: true } : design == null ? {} : { designSpeed: design / 3.6 }) });
  let live = createLive({ validate: vo(), colours });
  let segs = null, path = null, resolvedSeen = null, source = null, lastClosed = null;   // source: 'shared' (a view of the preview's path) | 'own'
  const out = { state: { path: null, result: null, map: null, arcs: [], changed: null, full: true, how: null, error: null, pathFrom: null } };

  function plan(r) {
    const next = r.segments;
    if (!path || !segs || path.closed || r.closed) return { how: 'full' };
    let g = 0; const n = Math.min(segs.length, next.length);
    while (g < n && segs[g] === next[g]) g++;
    if (g === segs.length && next.length > segs.length) return { how: 'append', g };
    if (g < segs.length && g < next.length) return { how: 'sculpt', g };
    // a TRIM: the head's word(s) taken off, every remaining segment the very same object (an undo of a placement, a removed head). The road
    // before the new head's word cannot have changed, so it is carried and the check runs from the start of that word (it becomes the head)
    if (g === next.length && next.length > 0 && next.length < segs.length) { let k = next.length - 1; while (k > 0 && next[k - 1].id === next[k].id) k--; return { how: 'trim', g: k }; }
    return { how: 'full' };
  }

  /**
   * The preview's path for THIS resolved document, or null: only a path built from the very same document, known by
   * identity, either the resolved object ({ path, resolved }) or its segments array (the preview's 't180:track' detail,
   * { path, segments, … }, app/preview/index.js).
   */
  function shared(r) {
    if (!sharedPath) return null;
    let sh; try { sh = sharedPath(); } catch (e) { return null; }
    const same = sh && (sh.resolved === r || (sh.segments !== undefined && sh.segments === r.segments));
    return same && sh.path && !!sh.path.closed === !!r.closed ? sh.path : null;
  }

  function update(state, force = false) {
    const r = state.resolved, dragging = !!(state.history && state.history.dragBase);
    if (!r) { out.state = { ...out.state, error: state.resolveError || 'the document does not resolve' }; onUpdate(out.state); return; }
    if (r === resolvedSeen && !force) {
      // the same document, and the drag has ended: what the drag deferred is owed now. Stations past the drag window are
      // checked (revalidate from pendingFrom, equal to a full validate exactly), or, on a closed loop, the lap is proven
      const res = out.state.result;
      if (!dragging && res && res.pendingFrom != null && path) {
        try {
          const u = live.update(path, segs, { fromS: res.pendingFrom });
          out.state = { ...out.state, result: u.result, map: u.map, arcs: jumpArcs(u.result, path), changed: u.changed, full: false, how: 'drag-end' };
        } catch (e) { path = null; segs = null; source = null; live = createLive({ validate: vo(), colours }); out.state = { ...out.state, error: e.message }; }
        onUpdate(out.state);
      } else if (!dragging && res && res.lap && res.lap.reason === 'deferred') { out.state = { ...out.state, result: withLap(res, lapOf(out.state.path, segs, res)) }; onUpdate(out.state); }
      return;
    }
    resolvedSeen = r;
    if (!r.segments.length) { segs = r.segments; path = null; source = null; live = createLive({ validate: vo(), colours }); out.state = { path: null, result: null, map: null, arcs: [], changed: null, full: true, how: 'empty', error: null, pathFrom: null }; onUpdate(out.state); return; }
    // THE ROAD UNCHANGED (2026-10-13, ELYSIUM: undoing a start-line move re-checked all 24 km, seconds of a frozen window, for a road that had not moved). When every
    // segment is the very object the result was made from (the core shell reuses unchanged segments), the loop is open or closed as before, and the preview's
    // path is the one this result viewed (the preview grows and re-lifts a NEW path object for any change of the road, a hill brush included), the result stands.
    if (!force && segs && source === 'shared' && path && r.segments.length === segs.length && !!r.closed === lastClosed && r.segments.every((g, j) => g === segs[j])) {
      const sp = shared(r);
      if (sp && path.src === sp) { out.state = { ...out.state, how: 'same' }; onUpdate(out.state); return; }
    }
    let p = force ? { how: 'full' } : plan(r);
    try {
      let np = null, fromS;
      const sp = shared(r);
      if (sp) {
        // ONE PATH: a view of the preview's, which the preview has already grown for this document. The view keeps what
        // came before the change only when it is a view of the SAME path object (the preview grows it in place; a new
        // object means the preview rebuilt it, and so does this)
        const keep = p.how !== 'full' && p.how !== 'trim' && source === 'shared' && path && path.src === sp;
        // a trim needs no old view: the preview's path for the shorter track (rebuilt, or the copy it kept before the placement) has the same 2 m
        // stations bit for bit up to the new end, so a FRESH view of it carries the old result's stations by index
        if (!keep && !(p.how === 'trim' && source === 'shared')) p = { how: 'full' };
        np = viewOf(sp, STEP, keep ? path : null, keep ? p.g : 0);
        if (np) { if (p.how === 'append') fromS = path.lengthM; else if (p.how === 'sculpt' || p.how === 'trim') fromS = fromSOf(np, p.g); }
      }
      if (!np) {
        // the controller's OWN path: no preview path for this document, or one it cannot view at STEP
        if (source !== 'own') p = { how: 'full' };
        if (p.how === 'append') { fromS = path.lengthM; np = extendPath(path, r.segments); }
        else if (p.how === 'sculpt') { np = rebuildPathFrom(path, r.segments, p.g); fromS = fromSOf(np, p.g); }
        else { np = buildPath(r.segments, { step: STEP, closed: !!r.closed }); if (p.how === 'trim') fromS = fromSOf(np, p.g); }
      }
      const pathFrom = np.src ? 'shared' : 'own';
      // the lap is proven when no drag is open (a closed loop's lap, never on a drag tick)
      // THE DRAG WINDOW: while a drag is open, a sculpt checks the dragged word and the word after it; the rest of
      // the track is PENDING until the drag ends (above). Only a sculpt: an append or a full build checks everything
      const uptoS = dragging && p.how === 'sculpt' ? windowEnd(np, r.segments, p.g) : null;
      const u = live.update(np, r.segments, p.how === 'full' ? { lap: !dragging } : { fromS, lap: !dragging, uptoS });
      path = np; segs = r.segments; source = pathFrom; lastClosed = !!r.closed;
      out.state = { path, result: u.result, map: u.map, arcs: jumpArcs(u.result, path), changed: u.changed, full: u.full, how: p.how, error: null, pathFrom };
    } catch (e) {
      path = null; segs = null; source = null; live = createLive({ validate: vo(), colours });
      out.state = { ...out.state, error: e.message };
    }
    onUpdate(out.state);
  }

  let queued = false;
  const unsubscribe = shell.subscribe(() => { if (queued) return; queued = true; schedule(() => { queued = false; update(shell.getState()); }); });
  update(shell.getState());
  return {
    get state() { return out.state; },
    setCsp(v) { csp = !!v; live = createLive({ validate: vo(), colours }); update(shell.getState(), true); },
    setDesignSpeed(kmh) { design = kmh == null ? null : kmh; live = createLive({ validate: vo(), colours }); update(shell.getState(), true); },
    get designSpeedKmh() { return design; },
    dispose() { unsubscribe(); },
  };
}

/**
 * Counts for the panel's summary line. `jumps` is every jump validation checked, including one still PENDING at the
 * open head (no landing road yet): this replaced a counter that read the drawn arcs, which leave a pending jump out, so a
 * placed jump read "0 jumps" (reported 2026-09-27).
 */
function summary(state) {
  const r = state.result;
  if (!r) return { red: 0, amber: 0, lap: null, jumps: 0, jumpsPending: 0, pendingFrom: null };
  // pendingFrom: during a drag the counts cover the track up to it; a jump past it is deferred, not waiting for a landing
  return { red: r.red.length, amber: r.amber.length, lap: r.lap, jumps: r.jumps.length, jumpsPending: r.jumps.filter((j) => j.pending && !j.deferred).length, pendingFrom: r.pendingFrom == null ? null : r.pendingFrom };
}

module.exports = { createValidationController, summary, STEP, windowEnd };
