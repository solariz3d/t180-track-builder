// app/home/world/areas/well/came.js: WHO CAME THROUGH: every way anybody went, kept from one evening to the next. Pure but for the store it is given.
//
//   openCame({ store, now, budget, fewest })  -> { list(), latest(), add(passage), version, trouble }
//     list()    [{ at, p }], the oldest first. at: when they left, ms; p: passage.js. None is thrown away to make room: the older ones keep fewer places. Only when all are as short as `fewest`
//               and there is still no room does the oldest go, after about a thousand
//     trouble   null, or why what was kept could not be read or this one not written. What could not be read is put aside, never written over
//   visitor(came, { least })                  -> { step(t, x, z), leave() }  one person, told each frame where they are; leave() keeps their way. Under `least` metres it was no way
//   here                                      { came, someone }: the one the page opened, and whether a person is about just now, not only a picture (world.js); read by what draws it (before.js)
import { keeper } from './passage.js';
export const KEY = 't180.well.came', here = { came: null, someone: false };

// as few as n places of a way, those that matter most to its shape and its pace: the one that would be missed least goes first
export function thinned(p, n) { if (p.length <= n) return p; const q = p.slice(), miss = (i) => { const [a, b, c] = [q[i - 1], q[i], q[i + 1]], k = (b[0] - a[0]) / (c[0] - a[0] || 1); return Math.hypot(a[1] + (c[1] - a[1]) * k - b[1], a[2] + (c[2] - a[2]) * k - b[2]); };
  const cost = q.map((_, i) => (i === 0 || i === q.length - 1 ? Infinity : miss(i))); while (q.length > n) { let w = 1; for (let i = 2; i < q.length - 1; i++) if (cost[i] < cost[w]) w = i; q.splice(w, 1); cost.splice(w, 1); for (const i of [w - 1, w]) if (i > 0 && i < q.length - 1) cost[i] = miss(i); } return q; }

const isWay = (w) => w && Number.isFinite(w.at) && Array.isArray(w.p) && w.p.length > 1 && w.p.every((q) => Array.isArray(q) && q.length === 3 && q.every(Number.isFinite)) && w.p.every((q, i) => !i || q[0] > w.p[i - 1][0]);

export function openCame({ store, now = Date.now, budget = 24000, fewest = 24 } = {}) {
  let all = [], trouble = null, version = 0;
  const raw = (() => { try { return store ? store.getItem(KEY) : null; } catch (e) { trouble = `cannot be read: ${e.message}`; return null; } })();
  if (raw) { let got = null; try { got = JSON.parse(raw); } catch (e) { trouble = `is no list: ${e.message}`; } const good = Array.isArray(got) ? got.filter(isWay) : [];
    if (!Array.isArray(got) || good.length < got.length) { trouble = trouble || `${Array.isArray(got) ? got.length - good.length : 'all'} of what was kept is no way`; try { store.setItem(`${KEY}.aside`, raw); } catch (e) { trouble += `, and could not be put aside: ${e.message}`; } } all = good; }
  const room = () => { let n = all.reduce((s, w) => s + w.p.length, 0); for (let i = 0; n > budget && i < all.length - 1; i++) { const was = all[i].p.length, want = Math.max(fewest, Math.min(was, was - (n - budget))); if (want < was) { all[i] = { ...all[i], p: thinned(all[i].p, want) }; n -= was - all[i].p.length; } } while (n > budget && all.length > 1) n -= all.shift().p.length; };
  return { list: () => all, latest: () => all[all.length - 1] || null, get version() { return version; }, get trouble() { return trouble; },
    add(passage) { if (!passage) return false; const w = { at: now(), p: passage.p }; if (!isWay(w)) throw new Error('who came: that is no way'); all.push(w); room(); version++; try { if (store) store.setItem(KEY, JSON.stringify(all)); } catch (e) { trouble = `could not be written: ${e.message}`; return false; } return true; } }; }

export function visitor(came, { least = 25 } = {}) { let k = null, far = 0, was = null;
  return { step(t, x, z) { if (!k) k = keeper(); if (was) far += Math.hypot(x - was[0], z - was[1]); was = [x, z]; k.add(t, x, z); },
    leave() { const w = k && far >= least ? k.passage() : null; k = null; far = 0; was = null; return w ? came.add(w) : false; } }; }
