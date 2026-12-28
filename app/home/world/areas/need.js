// app/home/world/areas/need.js: WHICH PLACES ARE NEEDED NOW, with no DOM and no three.js. node --test app/test/world-need.test.js
//
// Every place was loaded at every opening, whoever would see it. Which of them show from the hub, on the way to the protos and in each idle shot is known (shows.json), and so are the shots to come
// (idlecam.js coming), so a place is made only once somebody is about to see it:
//   1. what shows from the hub;   2. what the shot shows that is cut to next, or that somebody looks at;   3. the coming shots, one after the other, as far as their list goes
// On the way to the round place behind the hub, what shows there goes first. What none of these shows is not loaded. ON THE ROOF and in the air round the hub all is needed that has a row anywhere. An eye out in the land (the builder's) needs all there is, the nearest first (whatnext.js); back in the hub the rest waits again. A place that stands stays.
// A table of another land, or none: all of them, as they come in the list.
//
//   const need = createNeed({ table, mark, all, back, coming })      table: shows.json's; mark: the land's own (outside/seen.js); all: the lists of every place there is; back: { a, r } the bearing of the
//                                                                    place behind the hub, and how far off its middle is, or null; coming(n) -> names of shots
//     need.where({ x, y, z })         'hub', 'protos', 'by' or 'out' (by: on the roof, or flying round the hub: byhub.js): by where an eye stands that is not an idle camera's
//     need.groups({ at, shot })       lists of names, the first needed first. at: where()'s; shot: the one cued, or null
//     need.of(shot)                   the places a shot shows, or null where that is not known. One about a car has no row: it stands in the hub
//     need.known                      whether the table is of this land
//
// WHOEVER FLIES THE LAND FOR HIS WORK (the track builder) needs every place, and says where he looks: only the order is chosen, and how early a close version is asked for.
//
//   const by = createByView({ plan })       plan: { name: { x, y, z, swap, footprint } } (plan.js)
//     by.tell({ eye, heading, speed, road })  as often as he likes. eye, heading: { x, y, z }; m/s; road: [{ x, z }] along the road being drawn, or null
//     by.tell(null)                   he has gone: nobody says where he looks any more
//     by.told()                       whether anybody has
//     by.pick(names)                  the one to make next: by the road, before the eye, where the flight is heading, the near and the large first; then the rest
//     by.close(name)                  is its close version to be ready: from the eye, from where the flight will be in LEAD s, or from the road
export const LEAD = 6, ASIDE = 3, BY_ROAD = 0.5, SIGHT = Math.cos(50 * Math.PI / 180);   // s; how much further off a place counts that is not before the eye; how much nearer one by the road; half of what he sees to either side
export const IN = { r: 62, y: 8.6 } /* (over the slab and higher than that is the roof, on whichever side of it) */, THERE = { r: 30, half: 8, y: 16 };   // shots looked ahead; m: the hub under its roof, a standing man on which is higher; round the middle of the place behind it, to either side of the way there, and over the sand
const rowIs = (r) => Array.isArray(r) && r.every((n) => typeof n === 'string');
import { nearest } from './byhub.js';
export function createNeed({ table = null, mark = '', all, back = null, coming = () => [] }) {
  if (!Array.isArray(all) || !all.every(Array.isArray)) throw new Error('WORLD_NEED: needs the lists of all places');
  const T = table && table.land === mark && [table.hub, table.protos].every(rowIs) && table.shots && Object.values(table.shots).every(rowIs) ? table : null;
  const of = (shot) => (T ? T.shots[shot] || T.hub : null);
  const out = (p) => (nearest(p) > 1 ? 'out' : 'by');
  const where = ({ x, y, z }) => { const over = Math.hypot(x, z) < IN.r; if (over && y < IN.y) return 'hub'; if (over || !back || y > THERE.y) return out({ x, y, z });
    const on = x * Math.cos(back.a) + z * Math.sin(back.a), off = Math.abs(z * Math.cos(back.a) - x * Math.sin(back.a)); return Math.hypot(on - back.r, off) < THERE.r || (on > 0 && on < back.r && off < THERE.half) ? 'protos' : out({ x, y, z }); };
  const groups = ({ at = 'hub', shot = null } = {}) => { if (!T || at === 'out') return all; const first = at === 'protos' ? [T.protos, T.hub] : at === 'by' ? [T.hub, T.roof || [], T.protos, ...Object.values(T.shots)] : [T.hub];
    return [...first, ...(shot ? [of(shot)] : []), ...coming(Infinity).map(of)]; };
  return { where, groups, of, known: !!T };
}

const point = (p) => p && [p.x, p.y, p.z].every(Number.isFinite);
export function createByView({ plan }) {
  if (!plan) throw new Error('WORLD_NEED: needs the places\' plan');
  let v = null; const reach = ({ footprint: f = {} }) => Math.max(f.r || 0, Math.hypot(f.w || 0, f.d || 0) / 2);
  const tell = (view) => { if (view === null) { v = null; return; } const { eye, heading, speed = 0, road = null } = view; if (!point(eye) || !point(heading) || !Number.isFinite(speed)) throw new Error('WORLD_NEED: an eye and a heading are { x, y, z }, a speed a number'); v = { eye, heading, speed, road: Array.isArray(road) && road.length ? road : null }; };
  const off = (p, e) => Math.hypot(p.x - e.x, (p.y || 0) - e.y, p.z - e.z), then = () => { const s = v.speed * LEAD; return { x: v.eye.x + v.heading.x * s, y: v.eye.y + v.heading.y * s, z: v.eye.z + v.heading.z * s }; };
  const byRoad = (p) => { let d = Infinity; if (v.road) for (const q of v.road) d = Math.min(d, Math.hypot(p.x - q.x, p.z - q.z)); return d; };
  // how far off a place counts, m: from its edge, so that of two as far away the larger goes first
  const from = (p, e, r) => { const d = off(p, e), x = p.x - e.x, z = p.z - e.z, flat = Math.hypot(x, z) * Math.hypot(v.heading.x, v.heading.z), seen = d <= r || flat < 1e-6 || (x * v.heading.x + z * v.heading.z) / flat > SIGHT; return Math.max(0, d - r) * (seen ? 1 : ASIDE); };
  const cost = (name) => { const p = plan[name]; if (!p) return 0; const r = reach(p); return Math.min(from(p, v.eye, r), from(p, then(), r), Math.max(0, byRoad(p) - r) * BY_ROAD); };
  return { tell, told: () => !!v, pick: (names) => { let best = names[0], least = Infinity; for (const n of names) { const c = cost(n); if (c < least) { least = c; best = n; } } return best; },
    close: (name) => { const p = plan[name]; return !!v && !!p && !!p.swap && Math.min(off(p, v.eye), off(p, then()), byRoad(p)) < p.swap; } };
}
