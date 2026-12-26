// app/home/world/outside/yard.js: THE PLACES' OWN LAMPS ON THE LAND. The land itself asks for them, as it does for the street lamps (roadside/street.js), so their light falls on the very stone and sand that is
// drawn. (Each place used to lay a sheet of light over the land, in one colour and on a grid of its own: it hid the rock's face, stood out of it in teeth, and was one draw more a place.)
//
//   openYard({ U }) -> { on(P, N), add(lamps) -> off(), dispose }
//     on      a node, vec3: what to multiply the land's colour by, beside its other light. For the land and what is laid flat on it as part of it (a road, gravel, heaped sand). What a place builds takes the
//             same lamps from the place's own shadow (kit/shadow.js lampsOn, areas/circuit/lights.js), so it must not ask here as well
//     add     [{ at: [x, y, z], reach, colour, power, always?, tall? }], in the world. always: how much of it burns by day too (true: all). tall: a floodlight that gives its power so many metres under it
//             (lights.js); else a lamp as the kit's shadow reckons it. off() takes them away again
//   sorted(lamps) -> { data, cells, most }   the list the shader reads, pure: a number for each square of CELL m, where its lamps' names begin; those names, LAMPS to a square; two rows a lamp
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
const { Fn, If, Loop, Break, float, int, vec3, vec4, floor, dot, smoothstep, step, mix } = TSL;

export const CELL = 48, LAMPS = 16, ROWS = LAMPS / 4, ACROSS = 336;   // m; how many a square can name, the nearest; squares across the land
const HALF = ACROSS * CELL / 2, TOP = ACROSS * ACROSS / 4, NAMED = 4000, MOST = 1024, AT = TOP + ROWS * NAMED, SIZE = AT + 2 * MOST;   // in rows of four numbers: the squares, the names, the lamps

export function sorted(lamps, data = new Float32Array(4 * SIZE)) {
  if (lamps.length >= MOST) throw new Error(`yard: ${lamps.length} lamps, and there is room for ${MOST - 1}`);
  data.fill(0); const cells = new Map();
  lamps.forEach(({ at: [x, y, z], reach, colour = [1, 0.72, 0.42], power = 1, always = 0, tall = 0 }, i) => { if (![x, y, z, reach, power].every(Number.isFinite)) throw new Error(`yard: a lamp without a place, a reach or a power: ${JSON.stringify({ x, y, z, reach, power })}`);
    data.set([x, y, z, reach, ...colour.map((v) => v * power), tall || -Number(always)], 4 * (AT + 2 * (i + 1)));
    const from = (c) => Math.max(0, Math.floor((c - reach + HALF) / CELL)), to = (c) => Math.min(ACROSS - 1, Math.floor((c + reach + HALF) / CELL));
    for (let b = from(z); b <= to(z); b++) for (let a = from(x); a <= to(x); a++) { const x0 = a * CELL - HALF, z0 = b * CELL - HALF, d = Math.hypot(Math.max(x0 - x, x - x0 - CELL, 0), Math.max(z0 - z, z - z0 - CELL, 0)); if (d >= reach) continue; const k = b * ACROSS + a; if (!cells.has(k)) cells.set(k, []); cells.get(k).push({ n: i + 1, d: d / reach }); } });
  if (cells.size >= NAMED) throw new Error(`yard: lamps near ${cells.size} squares, and there is room for ${NAMED - 1}`);
  let next = TOP, most = 0; for (const [k, list] of cells) { most = Math.max(most, list.length); data[k] = next; list.sort((p, q) => p.d - q.d).slice(0, LAMPS).forEach((q, i) => { data[4 * next + i] = AT + 2 * q.n; }); next += ROWS; }
  return { data, cells: cells.size, most };
}

export function openYard({ U }) {
  const a = new THREE.StorageBufferAttribute(new Float32Array(4 * SIZE), 4), list = TSL.storage(a, 'vec4', SIZE).toReadOnly(), some = TSL.uniform(0), day = TSL.uniform(0), of = (row, k) => dot(list.element(row), step(TSL.abs(vec4(0, 1, 2, 3).sub(k)), vec4(0.5)));
  const on = Fn(([P, N]) => { const sum = vec3(0).toVar(), dusk = smoothstep(0.35, 0.8, U.night).mul(some).toVar();
    If(dusk.add(day).greaterThan(0), () => { const c = floor(P.xz.add(HALF).div(CELL)).toVar();
      If(c.x.greaterThanEqual(0).and(c.y.greaterThanEqual(0)).and(c.x.lessThan(ACROSS)).and(c.y.lessThan(ACROSS)), () => { const k = int(c.y).mul(ACROSS).add(int(c.x)).toVar(), at = int(of(k.div(4), float(k.mod(4)))).toVar();
        If(at.greaterThan(0), () => { Loop(LAMPS, ({ i }) => { const n = int(of(at.add(i.div(4)), float(i.mod(4)))).toVar(); If(n.equal(0), () => { Break(); });
          const L = list.element(n).toVar(), v = L.xyz.sub(P).toVar(), d = dot(v, v).sqrt().max(0.3).toVar();
          If(d.lessThan(L.w), () => { const C = list.element(n.add(1)).toVar(), faces = dot(N, v).div(d).toVar();
            If(C.w.greaterThan(0), () => { sum.addAssign(C.xyz.mul(C.w.div(d).pow(2).min(1.6)).mul(faces.mul(0.85).add(0.15).max(0)).mul(smoothstep(-0.05, 0.4, v.y.div(d))).mul(float(1).sub(smoothstep(L.w.mul(0.35), L.w, d))).mul(dusk)); })
              .Else(() => { const near = float(1).sub(smoothstep(0, L.w, d)); sum.addAssign(C.xyz.mul(near.mul(near)).mul(faces.mul(0.8).add(0.2).max(0)).div(d.mul(d).mul(0.06).add(1)).mul(mix(C.w.negate(), float(1), dusk))); }); }); }); }); }); });
    return sum; });
  let sets = [], gone = false;
  const fill = () => { if (gone) return; const all = sets.flat(); sorted(all, a.array); a.needsUpdate = true; some.value = all.length ? 1 : 0; day.value = all.some((l) => l.always) ? 1 : 0; };
  return { on: (P, N) => on(P, N), add: (lamps) => { const own = [...lamps]; sets.push(own); try { fill(); } catch (e) { sets = sets.filter((s) => s !== own); fill(); throw e; } return () => { if (!sets.includes(own)) return; sets = sets.filter((s) => s !== own); fill(); }; }, dispose: () => { gone = true; if (a.dispose) a.dispose(); } };
}
