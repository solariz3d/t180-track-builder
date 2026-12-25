// app/home/world/areas/circuit/lay_worker.js: works the race circuit's tar out once, beside the page and not in it: the line, the driven line, the kerbs and every piece's points take some 150 ms,
// which would be a stop in the hub. Started and read by laid.js.
import { layRoad } from '../../outside/roadline.js';
import { layCircuit } from '../../outside/circuit_line.js';
import { wearOf, lengths } from './ribbon.js';

(async () => {
  const Q = layCircuit(layRoad), pieces = lengths(Q, await wearOf(Q)).map((l) => ({ ...l, index: Uint16Array.from(l.index) }));
  postMessage({ pieces, lap: { p: Q.p, y: Q.y, s: Q.s, w: Q.w, deck: Q.deck, pits: Q.pits, lean: Q.lean, bend: Q.bend, crown: Q.crown, crest: Q.crest } }, pieces.flatMap((l) => [l.pos.buffer, l.nor.buffer, l.lap.buffer, l.wear.buffer, l.index.buffer]));
})();
