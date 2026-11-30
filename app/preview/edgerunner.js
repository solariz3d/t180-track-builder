// edgerunner.js: builds the preview's EDGE (D680) OFF the page's thread, on ONE WARM WORKER (app/preview/edgeworker.js). The preview hands its edge layer
// (app/preview/edgelayer.js) a run(doc) from here:
//
//   const r = createEdgeRunner({ win })     THROWS when the page has no Web Worker (the preview then shows no edge, and its HUD says why: app/preview/index.js)
//   r.run(doc, set) -> { promise, cancel() }   set: the page's texture set (src/texture/set.js) or null, sent packed (packTextures below). promise resolves with
//                                           edgejob.runJob's result ({ chunks, materials, lane, ms }), or rejects with the worker's reason, or with
//                                           { cancelled: true } after cancel(). cancel() terminates the worker at once and makes a fresh warm one in its place
//   r.worker()                              the worker now in use (for the tests)
//   r.dispose()                             terminates it
// The worker is made when the runner is (it loads its modules while it sits idle) and kept between jobs. Every message carries the job's serial; an answer that is not the
// current job's is ignored. The layer asks for one job at a time; a second run() while one is running cancels the first (a guard, as app/core/overlaprunner.js).
'use strict';

const { packSet } = require('../export/exportjob.js');

/** The page's texture set (src/texture/set.js) as plain data for the edge's job, as the export's own process gets it (app/export/exportjob.js packSet), with the slots of
 *  every piece of `doc` (a core track's road segments carry their piece's id); null for no set. app/preview/edgejob.js runJob takes it as `textures`. */
const packTextures = (set, doc) => (set ? packSet(set, (doc && doc.pieces) || []) : null);

function createEdgeRunner({ win, url = 'preview/edgeworker.js', WorkerCtor = win && win.Worker } = {}) {
  if (typeof WorkerCtor !== 'function') throw new Error('this page has no Web Worker');
  let worker = new WorkerCtor(url), running = null, serial = 0;
  const replace = () => { try { worker.terminate(); } catch (e) { /* gone already */ } worker = new WorkerCtor(url); };
  return {
    worker: () => worker,
    run(doc, set = null) {
      if (running) running.cancel();
      const mine = worker, id = ++serial, job = { promise: null, cancel: null };
      let settled = false, reject;
      const done = () => { settled = true; running = null; mine.onmessage = mine.onerror = null; };
      const fail = (err, fresh) => { if (settled) return; done(); if (fresh) replace(); reject(err); };
      job.promise = new Promise((res, rej) => {
        reject = rej;
        mine.onmessage = (e) => {
          const m = e.data || {};
          if (settled || m.id !== id) return;
          if (!m.ok) return fail(new Error(m.error || 'the edge could not be built'), false);   // the export's functions refused the track: the worker is fine
          done(); res(m.result);
        };
        mine.onerror = (e) => fail(new Error((e && e.message) || 'the edge worker failed'), true);
        mine.postMessage({ id, doc, textures: packTextures(set, doc) });
      });
      job.cancel = () => fail(Object.assign(new Error('cancelled'), { cancelled: true }), true);
      running = job;
      return job;
    },
    dispose() { if (running) running.cancel(); try { worker.terminate(); } catch (e) { /* gone already */ } },
  };
}

module.exports = { createEdgeRunner, packTextures };
