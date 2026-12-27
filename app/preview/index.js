// index.js: the preview panel's seam (app/README.md "The seam"): mount(root, shell) puts the 3D preview in `root`.
// The camera panel (app/camera/index.js) is loaded separately, with its own module cache, so the two talk through two
// DOM events on the document rather than shared state:
//   't180-camera'       { detail: { mode } }           asks the preview for a camera mode
//   't180-camera-mode'  { detail: { mode, modes } }    the preview says which mode it is in (on mount and on every change)
// And one for the window proof (app/testhook/probe.js, scripts/prove_render.js), answered read-only:
//   't180-probe'        { detail: { reply(result) } }  the mode, the head on screen, the canvas size and DPR
// And the GHOST of the next piece (the palette sends it):
//   't180-ghost'        { detail: { candidate } | { word } }   show it: a resolved candidate (the document with the word
//                                                              appended, not committed), or a built-in word, resolved here
//                                                              the way shell.place() would (app/testhook/ghostword.js)
//   't180-ghost-clear'                                         hide it
// And the TEXTURE SET, from the textures panel (app/texture/index.js), bubbling to the document:
//   't180:textures'     { detail: { set } }            the set the export writes from; the preview's AC look draws it
// And the ONE SHARED PATH, for validation (app/validate-ui) instead of a second path of its own:
//   't180:track'          { detail: { path, segments, closed, how, g, fromS } }   sent after every change that moved the
//                          track (how 'extend' | 'sculpt' | 'full' | 'empty'; g the first changed segment, fromS where
//                          it starts, the old end for an append). The path is the preview's own: READ IT, never edit it.
//   't180:track-request'  { detail: { reply(track) } }   the current one, at once, for a reader mounted after the preview
// And for the EQUATION CORE's panel (app/core/panel.js):
//   't180-camera-focus'   { detail: { s } }                the camera goes to free mode above and behind the station at s, looking at it
//   't180-pick'           { detail: { x, y, reply(hit) } } the station under a canvas point (css px): { s, pos, px } or null
//   't180-grab-ray'       { detail: { reply(ray) } }       ray(x, y) -> { origin, dir, forward } under the pose shown now (Sculpt's grab plane), or null
// And for the 3D GRID and the SYMMETRY GUIDES (app/preview/guides.js, drawn here; the buttons are the camera panel's, app/camera/index.js):
//   't180:guides'          { detail: { grid?, mirror?, centre? } }   grid auto | ground | 3d | off; mirror off | x | z | both; centre { x, z } or null (the box's middle)
//   't180:guides-state'    { detail: state }                          what is asked and what is drawn (preview.guides()), on mount and on every change
//   't180:guides-request'  { detail: { reply(state) } }               the current one, at once, for a panel mounted after the preview
// And for the READOUT labels (app/core/labels.js), answered read-only from the preview's own view():
//   't180:view'           { detail: { reply(v) } }        { pose, mode, head } (head: the placed track's build head, or null)
//   't180:ghost-request'  { detail: { reply(g) } }        for the drag handles (and the flights): the ghost of the next piece as { samples, segments, jump, s0 } (jump: it is an Add-jump candidate), or null when none shows (preview.ghostInfo)
//   't180:land-request'   { detail: { reply(land) } }     the height sums of the world that is shown under the track (preview.land()), or null when none stands
//   't180:ghost-building' { detail: { reply(b) } }        true while an exact ghost is still being built a slice a frame (preview.ghostBuilding), so the handles do not ask for it again meanwhile
// And a REFERENCE TRACK, another track's road drawn see-through under the user's own (app/reference/panel.js sends it; nothing of it enters the document):
//   't180:reference'          { detail: { ribbon, nudge?, reply? } | { ribbon: null } }   show it (src/reference/ribbon.js ribbonOf), or hide it with ribbon null
//   't180:reference-request'  { detail: { reply(info) } }   what is shown (preview.reference()), or null
// And ASKED of the panel (the Sculpt cues), once a frame in Sculpt with no drag open:
//   't180:sculpt-hover'   { detail: { reply(h) } }        h = { s0, r, tool, channel? } (the brush under the pointer: its station, radius and tool) or null
//
// THE WORLD UNDER THE ROAD: a track that lies in the hub's world says so itself (its document's `world`, 'desert'), and the world is drawn under it (app/preview/worldview.js). It follows
// the open track with no reload: a new track, one opened or one restored brings the world or takes it away. For a track that names none, no file of the world is asked for: worldview.js is an ES module and is only ever reached by the import() below, by an address made at run time (cjs.js fetches every file a
// require names).
//
// A MOUNT THAT FAILS says why, twice: the reason is left visible in the panel ("The preview could not start: …"), and
// mount throws a PreviewMountError with the same message, for the page to show where it likes.
'use strict';

const { createPreview } = require('./preview.js');
const { createGuidesLayer } = require('./guideslayer.js');
const { createEdgeRunner } = require('./edgerunner.js');
const { MODES } = require('../camera/cameras.js');
const { probe } = require('../testhook/probe.js');
const { candidateFor } = require('../testhook/ghostword.js');

class PreviewMountError extends Error {
  constructor(message, cause) { super(message); this.name = 'PreviewMountError'; if (cause) this.cause = cause; }
}

const COMING = 'the desert is coming in, you can already draw';
/** The word of the world the open track is to be shown in, or null. The shell knows which are on this PC; without one that tells, only the desert is known. */
const worldAsked = (shell) => { if (shell.worldHere) return shell.worldHere(); const h = shell.getState().history, d = h && h.present; return d && d.world === 'desert' ? 'desert' : null; };
/** An environment somebody brought in: its pieces come from the page (app/core/environments.js answers 't180:environment-request'), its view from ownworld.js. */
async function openOwn({ canvas, doc, world, onFail }) {
  let asked = null; doc.dispatchEvent(new doc.defaultView.CustomEvent('t180:environment-request', { detail: { world, reply: (p) => { asked = p; } } }));
  if (!asked) throw new Error('its file is not here'); const { pieces, plain } = await asked, { openOwnView } = await import(new URL('preview/ownworld.js', doc.baseURI).href);
  return openOwnView({ canvas, pieces, plain, onFail });
}
/** The hub's desert. A builder that lies inside the hub's page (app/home/builderframe.js) draws the world that stands there; any other makes its own, and so does this one where the hub has none to lend. */
async function openDesert({ below, doc, onFail }) {
  const win = doc.defaultView, hub = win.parent && win.parent !== win ? win.parent.T180BuilderFrame : null, at = (f) => import(new URL(`preview/${f}`, doc.baseURI).href);
  if (hub) { try { return await (await at('hubview.js')).openHubView({ canvas: below, hub, onFail }); } catch (e) { console.warn(`the hub's world is not to be had, so the builder makes its own: ${e && e.message || e}`); hub.spoilt(); } }   // (two worlds at once are too much for a card: the hub's goes while this one stands)
  return (await at('worldview.js')).openWorldView({ canvas: below, onFail });
}
/** The world on a canvas of its own under the preview's: opened, then handed to the preview; what fails is said in the HUD and the builder goes on. `gone()`: the world is not wanted any more. A view may
 *  say when all of it stands (`whole`, a promise); the line stays until then. */
async function openWorld({ root, canvas, preview, doc, world, gone }) {
  const own = world !== 'desert', coming = own ? 'the environment is coming in, you can already draw' : COMING;
  const below = doc.createElement('canvas'); below.className = 'preview-world'; below.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  root.insertBefore(below, canvas); canvas.style.position = 'relative';   // over the canvas below it
  let up = true; const drop = (why) => { if (!up || gone()) return; up = false; below.remove(); preview.setWorld(null, `the ${own ? 'environment' : 'desert'} could not be shown: ${why}`); };
  preview.setWorld(null, coming);
  try {
    const onFail = (e) => drop(e && e.message || e);
    const view = own ? await openOwn({ canvas: below, doc, world, onFail }) : await openDesert({ below, doc, onFail });
    if (gone() || !up) { view.dispose(); below.remove(); return; }
    if (view.first && preview.overlook) preview.overlook(view.first.eye, view.first.at);   // with no road yet he stands high over the whole land, and flies down to where he will begin
    if (!view.whole) { preview.setWorld(view); return; }
    preview.setWorld(view, COMING);
    // how far it is, said twice a second while it fills
    const say = view.count ? setInterval(() => { if (gone() || !up) return; const c = view.count(); preview.setWorld(view, `${COMING} (${c.in} of ${c.of} places)`); }, 500) : null;
    let note = null; try { await view.whole; } catch (e) { if (gone()) return; console.error(e); note = `part of the desert is missing: ${e && e.message || e}`; } finally { clearInterval(say); }
    if (!gone() && up) preview.setWorld(view, note);
  } catch (e) { console.error(e); if (gone()) below.remove(); else drop(e && e.message || e); }
}
/** Shows the world while the open track asks for it, and takes it away when it does not. Returns stop(). */
function followWorld({ root, canvas, preview, doc, shell }) {
  let shown = null;   // the world that was asked for last: { gone }, or null
  const close = () => { shown.gone = true; shown = null; preview.setWorld(null); for (const c of [...root.querySelectorAll('.preview-world')]) c.remove(); };
  const follow = () => {
    const world = worldAsked(shell); if (world === (shown && shown.world)) return;   // (a world that failed is not tried again until a track asks afresh)
    if (shown) close(); if (!world) return;
    const mine = shown = { world, gone: false }; void openWorld({ root, canvas, preview, doc, world, gone: () => mine.gone });
  };
  const off = shell.subscribe(follow); doc.addEventListener('t180:environments-changed', follow); follow();
  return () => { off(); doc.removeEventListener('t180:environments-changed', follow); if (shown) shown.gone = true; };   // the preview's own dispose gives the view back
}

function mount(root, shell) {
  const doc = root.ownerDocument, win = doc.defaultView;
  const canvas = doc.createElement('canvas'), hud = doc.createElement('div');
  canvas.style.cssText = 'display:block;width:100%;height:100%;outline:none';
  hud.style.cssText = 'position:absolute;left:8px;bottom:6px;font:12px ui-monospace,Consolas,monospace;color:var(--dim);background:color-mix(in srgb, var(--veil, rgb(10,12,16)) 60%, transparent);padding:1px 5px;border-radius:3px;pointer-events:none';   // legible on the light AC road too
  hud.className = 'preview-hud';   // a page can place it (app/index.html moves it clear of its floating panel)
  root.append(canvas, hud);
  const announce = (mode) => doc.dispatchEvent(new win.CustomEvent('t180-camera-mode', { detail: { mode, modes: MODES.slice() } }));
  let p, real = null;
  // the layer is made AFTER the preview starts (a window with no WebGL fails with that reason, before any DOM is added), and the preview is handed a handle that forwards to it
  const layer = { update: (f) => { if (real) real.update(f); }, dispose: () => { if (real) real.dispose(); } };
  const publish = (t) => doc.dispatchEvent(new win.CustomEvent('t180:track', { detail: t }));
  // the Sculpt hover, asked of the panel (its answer to 't180:sculpt-hover', { reply }), for the wash of what a route tool moves
  const hoverAsk = () => { let got = null; doc.dispatchEvent(new win.CustomEvent('t180:sculpt-hover', { detail: { reply: (h) => { got = h; } } })); return got; };
  const publishGuides = (s) => doc.dispatchEvent(new win.CustomEvent('t180:guides-state', { detail: s }));
  // The export's apron and underside, built off the page (app/preview/edgerunner.js); a page with no worker shows none, and the preview's HUD says why
  let edgeRunner = null, edgeRun;
  // the page announces its texture set after the preview mounts (app/index.html mounts the road surface last), so the first edge job waits for it, and goes undressed if it
  // has not come in this long (a road surface that failed to start); without the wait every open ran two jobs, the first with no set
  const EDGE_SET_WAIT_MS = 10000;
  // the document and the page's texture set: the edge is laid as the page's Export lays it
  try { edgeRunner = createEdgeRunner({ win }); edgeRun = (d, set) => edgeRunner.run(d, set); }
  catch (e) { const why = String((e && e.message) || e); edgeRun = () => ({ promise: Promise.reject(new Error(why)), cancel() {} }); }
  try {
    // gridMode 'auto': the ground grid while the track is flat, the 3D lattice once it has height; the buttons in the camera panel turn it off
    // each late key event (preview.js checkLate) is raised as 't180:input-late', which the page appends to input-late.log (app/core/inputlog.js)
    p = createPreview({ canvas, shell, win, hud, onMode: announce, onTrack: publish, gridMode: 'auto', layer, onGuides: publishGuides, onInputLate: (r) => doc.dispatchEvent(new win.CustomEvent('t180:input-late', { detail: r })), hover: hoverAsk, edgeRun, edgeSetWaitMs: EDGE_SET_WAIT_MS,
      onLane: (l) => doc.dispatchEvent(new win.CustomEvent('t180:lane', { detail: l })) });   // the pit lane as the HUD shows it, for the checker panel
    real = createGuidesLayer({ root, win, onCentre: (c) => { p.setGuides({ centre: c }); } });
  } catch (e) {
    if (p) p.dispose();   // the preview came up and the layer did not: do not leave its frame loop running under the message
    if (edgeRunner) edgeRunner.dispose();
    const msg = `The preview could not start: ${e.message}`, note = doc.createElement('p');
    note.textContent = msg; note.setAttribute && note.setAttribute('role', 'alert');
    root.replaceChildren(note);
    throw new PreviewMountError(msg, e);
  }
  const leaveWorld = followWorld({ root, canvas, preview: p, doc, shell });
  const ask = (e) => { if (e.detail && e.detail.mode) p.setMode(e.detail.mode); };
  const answer = (e) => { if (e.detail && typeof e.detail.reply === 'function') e.detail.reply(probe(p, canvas, win)); };
  const showGhost = (e) => {
    const d = e.detail || {};
    try { p.showGhost(d.candidate || candidateFor(shell.getState(), d.word), { cheap: !!d.cheap, sliced: !!d.sliced }); } catch (err) { p.clearGhost(); if (typeof d.reply === 'function') d.reply({ error: err.message }); return; }
    if (typeof d.reply === 'function') d.reply({ ok: true });
  };
  const hideGhost = () => p.clearGhost();
  const textures = (e) => { p.setTextureSet(e.detail ? e.detail.set : null, e.detail ? e.detail.kind : undefined); };
  const viewNow = (e) => { if (!e.detail || typeof e.detail.reply !== 'function') return; const v = p.view(), h = v.track && v.track.path ? v.track.path.head : null; e.detail.reply({ pose: v.pose, mode: v.mode, head: h ? { pos: h.pos.slice(), T: h.T.slice() } : null }); };
  const pickNow = (e) => { if (e.detail && typeof e.detail.reply === 'function') e.detail.reply(p.pick(e.detail.x, e.detail.y)); };
  const rayNow = (e) => { if (e.detail && typeof e.detail.reply === 'function') e.detail.reply(p.grabRay()); };
  const landNow = (e) => { if (e.detail && typeof e.detail.reply === 'function') e.detail.reply(p.land()); };
  const trackNow = (e) => { if (e.detail && typeof e.detail.reply === 'function') e.detail.reply(p.track()); };
  const ghostNow = (e) => { if (e.detail && typeof e.detail.reply === 'function') e.detail.reply(p.ghostInfo()); };
  const buildingNow = (e) => { if (e.detail && typeof e.detail.reply === 'function') e.detail.reply(p.ghostBuilding()); };
  const setGuides = (e) => { if (!e.detail) return; try { p.setGuides(e.detail); } catch (err) { if (typeof e.detail.reply === 'function') e.detail.reply({ error: err.message }); } };
  const guidesNow = (e) => { if (e.detail && typeof e.detail.reply === 'function') e.detail.reply(p.guides()); };
  doc.addEventListener('t180:guides', setGuides);
  doc.addEventListener('t180:guides-request', guidesNow);
  doc.addEventListener('t180:textures', textures);
  doc.addEventListener('t180:track-request', trackNow);
  doc.addEventListener('t180:ghost-request', ghostNow);
  doc.addEventListener('t180:ghost-building', buildingNow);
  doc.addEventListener('t180-camera', ask);
  doc.addEventListener('t180-probe', answer);
  doc.addEventListener('t180-ghost', showGhost);
  doc.addEventListener('t180-ghost-clear', hideGhost);
  doc.addEventListener('t180-pick', pickNow);
  doc.addEventListener('t180-grab-ray', rayNow);
  doc.addEventListener('t180:land-request', landNow);
  doc.addEventListener('t180:view', viewNow);
  // a click on a red in a list moves the camera there ('t180-camera-focus', { s }: metres along the placed track)
  const focusNow = (e) => { if (e.detail && Number.isFinite(e.detail.s)) p.focus(e.detail.s); };
  doc.addEventListener('t180-camera-focus', focusNow);
  // the track checker's reds, drawn on the road (preview.js redMarks); the checker says them on 't180:validation' (app/validate-ui/index.js)
  const redsNow = (e) => { const r = e.detail && e.detail.result; p.setReds(r ? r.red : null); };
  doc.addEventListener('t180:validation', redsNow);
  // the checker panel asks for the pit lane when it mounts ('t180:lane-request', { reply }); after that it follows 't180:lane'
  const laneNowEv = (e) => { if (e.detail && typeof e.detail.reply === 'function') e.detail.reply(p.lane()); };
  doc.addEventListener('t180:lane-request', laneNowEv);
  // the reference track
  const referenceSet = (e) => { const d = e.detail || {}; let info = null; try { info = p.setReference(d.ribbon ? { ribbon: d.ribbon, nudge: d.nudge } : null); } catch (err) { if (typeof d.reply === 'function') d.reply({ error: err.message }); return; } if (typeof d.reply === 'function') d.reply(info); };
  const referenceNow = (e) => { if (e.detail && typeof e.detail.reply === 'function') e.detail.reply(p.reference()); };
  doc.addEventListener('t180:reference', referenceSet);
  doc.addEventListener('t180:reference-request', referenceNow);
  return { preview: p, unmount() { leaveWorld(); doc.removeEventListener('t180:lane-request', laneNowEv); doc.removeEventListener('t180:reference', referenceSet); doc.removeEventListener('t180:reference-request', referenceNow); doc.removeEventListener('t180-camera-focus', focusNow); doc.removeEventListener('t180:validation', redsNow); doc.removeEventListener('t180:guides', setGuides); doc.removeEventListener('t180:guides-request', guidesNow); doc.removeEventListener('t180:textures', textures); doc.removeEventListener('t180:track-request', trackNow); doc.removeEventListener('t180:ghost-request', ghostNow); doc.removeEventListener('t180:ghost-building', buildingNow); doc.removeEventListener('t180-camera', ask); doc.removeEventListener('t180-probe', answer); doc.removeEventListener('t180-ghost', showGhost); doc.removeEventListener('t180-ghost-clear', hideGhost); doc.removeEventListener('t180-pick', pickNow); doc.removeEventListener('t180-grab-ray', rayNow); doc.removeEventListener('t180:land-request', landNow); doc.removeEventListener('t180:view', viewNow); p.dispose(); if (edgeRunner) edgeRunner.dispose(); root.replaceChildren(); } };
}

module.exports = { mount, PreviewMountError };
