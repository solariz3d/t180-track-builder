// app/home/world/outside/plant.js: WHERE THE POWER PLANT STANDS. Pure, so the land's tool and desert.js read one place: its field lies on a level floor
// behind a wide gap in the wall, on the low sun's side, wholly outside the ground kept clear round the hub. Moved? Run tools/hub-land.cjs again.
import * as S from './sizes.js';
export const PLANT = { bearing: -116, dist: 3000, y: -0.3 };   // deg; m from the hub; the height of its level ground
export function plantAt() { const a = PLANT.bearing * Math.PI / 180; return { x: PLANT.dist * Math.cos(a), z: PLANT.dist * Math.sin(a), r: S.m('field', 'outer')[0], y: PLANT.y }; }
