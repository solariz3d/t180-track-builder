// app/home/world/props/dry.js: WHAT THE WIND LEAVES at the foot of things, made in Blender on the drive-in's sheet (tools/blender/props_cinema/cinema.py): dry grass, and paper with cups. Near only.
//   tuft(w, x, z, size, turn)     litter(w, x, z, turn, size)        on the land as it lies there
import { stand } from './made.js';

const SET = { file: 'props_cinema/cinema.glb', sheet: 'props_cinema/cinema', at: 26 }, land = (w, x, z) => (w.ground ? w.ground(x, z) : 0);
export const tuft = (w, x, z, size = 1, turn = 0) => w.fine(() => stand(w, SET, 'tuft', { x, y: land(w, x, z) - 0.01, z, turn, size }));
export const litter = (w, x, z, turn = 0, size = 1) => w.fine(() => stand(w, SET, 'litter', { x, y: land(w, x, z) + 0.005, z, turn, size }));
