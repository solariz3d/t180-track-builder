// app/home/world/areas/tell.js: WHEN EACH PLACE WAS BEGUN, READY AND SHOWN, a line for each in the app's own log (input-late.log, beside the frames'; walk/record.js).
//
//   tellPlace({ name, begun, ready, shown, how })     s since the page opened, as the opening's own lines count. how: unseen (it lay outside the picture), cut, turning (the eye stands in the middle of it), covered (the intro lay over it), soft (the old picture faded over it), close, rested, passing, asked, at once (arrive.js)
const r2 = (x) => Math.round(x * 100) / 100;
export function tellPlace({ name, begun, ready, shown, how }, host = document.querySelector('t180-world'), stamp = () => new Date().toISOString()) {
  if (!host || typeof host.invoke !== 'function') return;   // (the builder, a bench: nobody keeps a log there)
  const line = { what: 'place', time: stamp(), name, begun: r2(begun), ready: r2(ready), shown: r2(shown), how };
  Promise.resolve().then(() => host.invoke('append_input_log', { text: `${JSON.stringify(line)}\n` })).catch((e) => console.warn(`a place was not written down: ${(e && e.message) || e}`));
}
