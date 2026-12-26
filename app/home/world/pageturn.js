// app/home/world/pageturn.js: THE PAGE'S TURN: work goes on once what runs now is over and the page has drawn and heard what waited. No DOM.
//
//   afterThis(f)       f() in a task of its own, after the one that runs now; several come in the order they were asked, each in its own
//   await pageTurn()   the same, for whoever waits
//
// ONE CHANNEL FOR ALL OF THEM, made once and never closed. A channel for each turn was two ports for the browser to make, close, and say goodbye to one by one when it next cleaned up: with
// several turns in every frame that was the larger part of the longest stop after the hub came in.
const line = []; let port = null;
export function afterThis(f) {
  if (typeof f !== 'function') throw new Error('WORLD_PAGETURN: needs a function');
  if (!port) { const c = new MessageChannel(); c.port1.onmessage = () => line.shift()(); port = c.port2; }
  line.push(f); port.postMessage(0);
}
export const pageTurn = () => new Promise(afterThis);
