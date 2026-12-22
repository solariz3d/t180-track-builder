// app/home/world/outside/plant.js: WHERE THE POWER PLANT STANDS: the plan's own row for it (areas/plan.js), with its field's radius from the ruler. Pure, so the
// land's tool, scatter.js's checks and desert.js read one place. Moved? Change the plan and run tools/hub-land.cjs again.
import * as S from './sizes.js';
import { AREAS } from '../areas/plan.js';
export const PLANT = AREAS.solartower;
export function plantAt() { return { x: PLANT.x, z: PLANT.z, r: S.m('field', 'outer')[0], y: PLANT.y }; }
