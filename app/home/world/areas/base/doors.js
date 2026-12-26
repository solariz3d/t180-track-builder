// app/home/world/areas/base/doors.js: WHAT FORTY YEARS DID TO THE HANGAR DOORS: ribbed sheets that weathered each a little apart, a few taken off and made good
// with another the size of a sheet, and rust that starts at a bolt and runs down from it. The shapes are tools/blender/base/buildings.py's (leaf).
//   DOOR_WEAR                 the kit's options for the doors: every sheet is the same old paint, so what differs is drawn here
//   doorSkin(ctx, place)      -> { on(object), skin(material), dispose }     on: puts it on the doors in what kit.many gave back; skin: the same over one material of the kit's
import { areaPoint } from '../grandstand/dress.js';
import { wornAs } from '../../kit/worn.js';
import { plain } from '../grandstand/rock.js';

const SAME = { as: 'painted', low: [0, 0], metal: 0.4, tint: [0.88, 0.87, 0.85], rust: 0, streak: 0.45, wear: 0.35 };
export const DOOR_WEAR = { painted: SAME, rust: SAME, white: SAME, steel: SAME };

const RIB = 0.56, FOOT = 0.44, BOLTS = [2.1, 4.3, 6.6, 8.9, 11.2, 13.4, 15.2, 16.7];   // m, buildings.py's: the ribs' pitch, the leaves' lower edge, the girts the sheets are bolted to

export function doorSkin(ctx, place) {
  const { Fn, vec2, vec3, float, mix, max, step, smoothstep, abs, floor, fract, sin, select, fwidth, length, mx_noise_float, positionWorld: P } = ctx.TSL, haze = ctx.light.haze, to = areaPoint(ctx, place), owned = new Map();
  const rnd = (x, y) => fract(sin(x.mul(12.9898).add(y.mul(78.233))).mul(43758.5453)), n = (x, y, k) => mx_noise_float(vec3(x, y, k));
  const wear = () => { const A = to.point(P).toVar(), x = A.x, y = A.y, px = max(fwidth(x), fwidth(y)).max(0.002).toVar(), rough = n(x.mul(2.3), y.mul(2.3), 3).toVar(), small = n(x.mul(9), y.mul(9), 4).mul(smoothstep(0.1, 0.02, px)).toVar();
    // a line's share of the pixel, so a thin one goes pale far off and never flickers
    const mark = (d, half) => smoothstep(half.add(px), half.sub(px).max(0), d).mul(half.div(px.mul(0.5).add(half)));
    // the sheets: three ribs wide, their ends at no one height
    const col = x.div(RIB * 3), i = floor(col), tall = rnd(i, float(3)).mul(1.4).add(2.6), row = y.add(rnd(i, float(9)).mul(3)).div(tall), j = floor(row), own = rnd(i, j.add(17)), ex = fract(col).sub(0.5).abs().oneMinus().sub(0.5).mul(RIB * 3), ey = fract(row).sub(0.5).abs().oneMinus().sub(0.5).mul(tall), lap = mark(ey, float(0.018)).mul(0.45);
    const made = step(0.972, own), kind = rnd(j.add(5), i), other = select(kind.greaterThan(0.6), vec3(1.3, 1.31, 1.32), select(kind.greaterThan(0.2), vec3(0.70, 0.69, 0.68), vec3(0.80, 0.60, 0.50)));
    let c = mix(vec3(own.sub(0.5).mul(0.13).add(1)), other.mul(rough.mul(0.08).add(1)), made).mul(lap.oneMinus()).mul(made.mul(mark(ex.min(ey), float(0.03))).mul(0.5).oneMinus());
    // the paint has gone chalky in broad runs, more of it the higher the sun reaches
    c = c.mul(n(x.mul(0.35), y.mul(0.06), 7).mul(0.22).add(n(x.mul(1.7), y.mul(0.1), 8).mul(0.1)).add(1));
    // rust: from a bolt, down, narrower as it goes; most bolts still hold, a few have bled for years
    const at = floor(x.div(RIB).add(0.5)), fx = x.sub(at.mul(RIB)); let rust = float(0);
    BOLTS.forEach((b, k) => { const d = float(b).sub(y), r = rnd(at, float(k * 7 + 1)), len = r.mul(r).mul(r).mul(3.1).add(0.12), on = step(0.4, rnd(at.add(50), float(k * 3 + 2))), down = d.div(len).clamp(0, 1), half = down.oneMinus().mul(0.034).add(0.012).add(r.mul(0.02)).add(small.mul(0.014)).max(0.004);
      const run = mark(abs(fx.add(rough.mul(0.05).mul(down))), half).mul(step(0, d)).mul(smoothstep(1, 0.25, down.add(rough.mul(0.2)))).mul(on).mul(r.mul(0.5).add(0.5)); rust = max(rust, max(run, mark(length(vec2(fx, d)), float(0.028)).mul(0.8))); });
    // and along the foot, where sand holds the wet against it
    rust = max(rust, smoothstep(0.1, -0.1, y.sub(FOOT).sub(0.22).sub(n(x.mul(0.8), 1, 5).mul(0.5).add(rough.mul(0.24)).add(small.mul(0.14)))).mul(0.75));
    return mix(c, vec3(0.50, 0.215, 0.115).mul(small.mul(0.3).add(rough.mul(0.2)).add(1)), rust.mul(0.88)); };
  const skin = (base) => { if (!owned.has(base)) { const m = plain(ctx, Fn(() => base.colorNode.mul(mix(vec3(1), wear(), haze(P).oneMinus())))()); m.side = base.side; wornAs(m, base); Object.assign(m.userData, base.userData); owned.set(base, m); } return owned.get(base); };
  return { skin, on: (o) => o.traverse((m) => { if (m.isMesh && /^(hangar_doors|leaf_back|leaf_front)/.test(m.name) && /-(painted|rust|white|steel)$/.test(m.name)) m.material = skin(m.material); }), dispose() { owned.forEach((m) => m.dispose()); owned.clear(); } };
}
