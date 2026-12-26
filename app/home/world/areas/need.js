// app/home/world/areas/need.js: WHICH PLACES ARE NEEDED NOW, with no DOM and no three.js. node --test app/test/world-need.test.js
//
// Every place was loaded at every opening, whoever would see it. Which of them show from the hub, on the way to the protos and in each idle shot is known (shows.json), and so are the shots to come
// (idlecam.js coming), so a place is made only once somebody is about to see it:
//   1. what shows from the hub's floor;   2. what the shot shows that is cut to next, or that somebody looks at;   3. what shows from the round place behind the hub and the way there;
//   4. what shows from the roof;          5. the coming shots, one after the other
// What none of these shows is not loaded. AN EYE THAT GOES OUT INTO THE LAND by itself needs all there is, the nearest first (whatnext.js); back in the hub the rest waits again. A place that stands stays.
// A table of another land, or none: all of them, as they come in the list.
//
//   const need = createNeed({ table, mark, all, back, coming })      table: shows.json's; mark: the land's own (outside/seen.js); all: the lists of every place there is; back: { a, r } the bearing of the
//                                                                    place behind the hub, and how far off its middle is, or null; coming(n) -> names of shots
//     need.where({ x, y, z })         'hub', 'protos' or 'out': by where an eye stands that is not an idle camera's
//     need.groups({ at, shot })       lists of names, the first needed first. at: where()'s; shot: the one cued, or null
//     need.of(shot)                   the places a shot shows, or null where that is not known. One about a car has no row: it stands in the hub
//     need.known                      whether the table is of this land
export const AHEAD = 8, IN = { r: 62, y: 12 }, THERE = { r: 30, half: 8, y: 16 };   // shots looked ahead; m: the hub and a camera over its roof (outside/behind.js ROOM); round the middle of the place behind it, to either side of the way there, and over the sand
const rowIs = (r) => Array.isArray(r) && r.every((n) => typeof n === 'string');
export function createNeed({ table = null, mark = '', all, back = null, coming = () => [] }) {
  if (!Array.isArray(all) || !all.every(Array.isArray)) throw new Error('WORLD_NEED: needs the lists of all places');
  const T = table && table.land === mark && [table.hub, table.protos].every(rowIs) && table.shots && Object.values(table.shots).every(rowIs) ? table : null;
  const of = (shot) => (T ? T.shots[shot] || T.hub : null);
  const where = ({ x, y, z }) => { if (Math.hypot(x, z) < IN.r && y < IN.y) return 'hub'; if (!back || y > THERE.y) return 'out';
    const on = x * Math.cos(back.a) + z * Math.sin(back.a), off = Math.abs(z * Math.cos(back.a) - x * Math.sin(back.a)); return Math.hypot(on - back.r, off) < THERE.r || (on > 0 && on < back.r && off < THERE.half) ? 'protos' : 'out'; };
  const groups = ({ at = 'hub', shot = null } = {}) => { if (!T || at === 'out') return all; const first = at === 'protos' ? [T.protos, T.hub] : [T.hub];
    return [...first, ...(shot ? [of(shot)] : []), T.protos, T.roof || [], ...coming(AHEAD).map(of)]; };
  return { where, groups, of, known: !!T };
}
