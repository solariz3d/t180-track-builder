// app/home/fx/fx.js: WHEN the hub's racing FX play (L320, his 01:58: "racing FX baked into animations within the client wrapper"). The FX mark events,
// they do not decorate (brief t180_home_launcher.md, the four moments), so the two rules here say which event is one. The drawing is page.js's; this is the
// rule, pure, so node tests it.
//
//   T180HubFx.swept(prev, next)   the cards a CHOICE swept: { car, track }, from the controller's choice before and after a change. A car or skin changed
//                                 sweeps the car's card; a track or layout changed sweeps the track's. A choice made from nothing (the first pick, a
//                                 scan that found nothing before) is not an event, so it sweeps nothing.
//   T180HubFx.tachOn(at)          the tach needle sweeps while the hub is LOADING or SCANNING: { scanning, loaded, total, settled }, where loaded and
//                                 total are the world's 'world-progress' and settled says its loading has ended (all read, or failed, or gone). Never idle.
(function () {
'use strict';
const id = (x) => (typeof x === 'string' && x !== '' ? x : null);

function swept(prev, next) {
  const p = prev || {}, n = next || {};
  const car = !!(id(p.car) && id(n.car)) && (p.car !== n.car || (p.skin || null) !== (n.skin || null));
  const track = !!(id(p.track) && id(n.track)) && (p.track !== n.track || (p.layout || null) !== (n.layout || null));
  return { car, track };
}

function tachOn({ scanning = false, loaded = 0, total = 0, settled = true } = {}) {
  if (scanning) return true;
  if (settled) return false;
  return Number.isFinite(loaded) && Number.isFinite(total) && total > 0 && loaded < total;
}

const api = { swept, tachOn };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180HubFx = api;
})();
