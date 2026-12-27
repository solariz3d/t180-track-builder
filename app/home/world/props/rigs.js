// app/home/world/props/rigs.js: THE LONG LORRIES, made in Blender after photographs (tools/blender/props_rigs/) by the desert's own maker (cars.js) and put together here. Nose to +z, wheels on 0, 17.6 m long, the middle at 0.
//   put(w, 'rig', x, z, turn, { cab: 'long' | 'flat', load: 'box' | 'cold' | 'tank' | 'logs' | 'stock' | 'none', paint, on, name })
//   cab     a bonnet, or none and one tall face         paint   the cab's         on   the rails of an open trailer         name   a word on either side of a closed one, in the cab's paint
//   put(w, 'trailer', ...)  the same trailer standing alone on its legs         put(w, 'tractor', ...)  the same as a rig with load 'none'
import { stand } from './made.js';
import { word, rnd } from './shapes.js';

const PI = Math.PI, sides = [-1, 1], BAYS = [0, 1, 2, 3, 4, 5].map((i) => -7.8 + 2 * i);
export const RIGS = { file: 'props_rigs/rigs.glb', sheet: 'props_rigs/rigs', at: 32, many: 2 };
const one = (w, node, o) => stand(w, RIGS, node, o);
const wheel = (w, node, k, x, z, r) => one(w, node, { x: k * x, y: 0.52, z, turn: { ry: k > 0 ? 0 : PI, rx: r() * 2 * PI }, seen: 'black' });
const pairs = (w, zs, r) => { for (const z of zs) for (const k of sides) { wheel(w, 'rig_wheel', k, 1.10, z, r); w.fine(() => wheel(w, 'rig_wheel_in', k, 0.79, z, r)); } };

function tractor(w, { cab = 'long', paint = 'teal', r = rnd(1) }) { if (cab !== 'long' && cab !== 'flat') throw new Error(`props: a rig's cab is 'long' or 'flat', not "${cab}"`);
  one(w, `cab_${cab}`, { paint }); one(w, 'chassis', { seen: 'grey' }); pairs(w, [1.45, 2.65], r); for (const k of sides) wheel(w, 'rig_wheel', k, 1.06, cab === 'long' ? 7.72 : 6.9, r); }

const LOADS = {
  box: (w) => { for (const z of BAYS) one(w, 'box_bay', { z, seen: 'white' }); one(w, 'box_rear', { z: -8.8, seen: 'grey' }); one(w, 'box_front', { z: 3.2, seen: 'white' }); },
  cold: (w) => { LOADS.box(w); one(w, 'reefer', { z: 3.2, seen: 'grey' }); },
  tank: (w) => { for (const z of BAYS) one(w, 'tank_bay', { z, seen: 'enamel' }); one(w, 'tank_end', { z: 3.2, seen: 'enamel' }); one(w, 'tank_end', { z: -8.8, turn: PI, seen: 'enamel' }); },
  logs: (w, { on, r }) => { for (const z of BAYS) one(w, 'flat_bay', { z, paint: on, seen: 'timber' }); one(w, 'flat_front', { z: 3.1, seen: 'grey' });
    for (let q = 0; q < 4; q++) for (let i = 0; i < 6 - q % 2; i++) one(w, 'log', { x: (i - (5 - q % 2) / 2) * 0.41, y: 1.49 + q * 0.36, z: -2.9 + 0.25 * (r() - 0.5), turn: { ry: r() < 0.5 ? PI : 0, rz: 0 }, seen: 'brown' }); },
  stock: (w, { on }) => { for (const z of BAYS) one(w, 'stock_bay', { z, paint: on, seen: 'grey' }); one(w, 'stock_end', { z: 3.17, seen: 'grey' }); one(w, 'stock_end', { z: -8.77, turn: PI, seen: 'grey' }); },
};
function trailer(w, { load = 'box', on = 'cream', name = '', ink = 'red', r = rnd(1) }) { if (!LOADS[load]) throw new Error(`props: no trailer called "${load}": ${Object.keys(LOADS).join(', ')}`);
  one(w, 'under', { seen: 'black' }); pairs(w, [-6.1, -7.3], r); LOADS[load](w, { on, r }); if (name && (load === 'box' || load === 'cold')) for (const k of sides) w.at(k * 1.318, 0, -2.8, k * PI / 2, () => word(w, ink, name, 0.72, 0, 2.3, 0)); }

export const HAULERS = {
  rig: { size: [2.6, 4.2, 17.6], make: (w, o) => { tractor(w, o); if (o.load !== 'none') trailer(w, { ink: o.paint, ...o }); } },
  tractor: { size: [2.6, 4.5, 8.2], make: tractor },
  trailer: { size: [2.6, 4.0, 12.1], make: trailer },
};
