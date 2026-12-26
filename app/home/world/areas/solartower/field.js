// app/home/world/areas/solartower/field.js: THE MIRRORS: some ten thousand, each turned so the sun it takes goes to the receiver, face up when the sun is down.
//
//   await makeField({ ctx, kit, shapes, places }) -> { near, far, shade, standing(), setSun(sunOwn, el), tick(eyeOwn), dispose, stats }
//     shapes   heliostat.glb's parts        places   layout.js mirrors()
//     near     for the view from inside: real frames to FULL, plain frames to PLAIN, slabs on posts past it. Each kind of part is ONE draw for the whole field:
//              the mirrors near the eye are picked out again whenever the eye has moved STEP metres, and the slab's own shader leaves those out
//     shade    what every mirror lays on the ground, soft at the edge, for both
//     far      all of them in one draw, slabs only, for the view from the hub
//     sunOwn   toward the sun, in the area's own frame
import { geo } from '../../kit/place.js';
import { leafed, plantsOf, thinLeavesTo, FULL as WHOLE } from '../../kit/green.js';
import { pace } from '../aqueduct/mesh.js';
import { MIRROR, normalOf } from './layout.js';
import { pixelOf } from './pixel.js';
import { dotAt } from '../../kit/thin.js';

const FULL = 95, PLAIN = 320, STEP = 5;       // m: how far the real frames and the plain ones are drawn; how far the eye goes before they are picked again
const STONES = 75, GRASS = 260, SOFT = 240;   // m: how far the stones, the grass and the soft edge of the shade are drawn. The grass has no plain version: its blades thin with the distance (the kit's thin.js)
const ROOM = 2048;                             // more mirrors than can stand within PLAIN of any point (they are over 15.4 m apart: 1700)
const GAP = 0.035;                             // m: between two panes of a near mirror (tools/blender/solartower/heliostat.py)
const FACE = 0.6;                              // m: the glass in front of the pivot

export async function makeField({ ctx, kit, shapes, places }) {
  const { THREE, TSL } = ctx, { light } = ctx, { Fn, float, vec2, vec3, vec4, uniform, attribute, varying, positionWorld, positionLocal, positionGeometry, normalGeometry, normalWorld, modelWorldMatrix, cameraPosition, cameraWorldMatrix, cameraProjectionMatrix, cameraProjectionMatrixInverse, screenUV, normalize, cross, reflect, dot, pow, mix, smoothstep, select, floor, fract, fwidth, abs, hash, length, mx_noise_float } = TSL;
  const U = light.U, C = (k) => vec3(U[k]), toSun = vec3(U.toSun), n = places.length, mats = [], geos = [];
  // each mirror's own numbers, beside its matrix: aMir where its post stands and its number, aNor the way it faces. The number keeps its dirt its own, whichever version is drawn
  const mir = attribute('aMir', 'vec3'), nor = attribute('aNor', 'vec3'), uAt = uniform(new THREE.Vector3(0, 1e6, 0)), uCut = uniform(0);
  const off = length(vec3(mir.x, MIRROR.pivot, mir.y).sub(uAt));   // from where the near ones were last picked

  // px in all of these: how large a pixel is on the mirror, metres across and up. What is painted on it asks that, so a far mirror is one calm sheet and a near one has its lines
  const { line, gone, every } = pixelOf(TSL), PAN = [MIRROR.w / 7, MIRROR.h / 5], wash = (f, per) => smoothstep(0.35, 0.9, f.mul(per));   // wash: 1 where noise of `per` to the metre is too fine to show

  // THE GLASS. It shows what stands where it looks: the sky, the sun's own disc, the canyon's wall low down, the sand below. Every facet is set a hair off its
  // neighbours, so the picture breaks along the joints. Dust lies in a film, thicker low on each facet, and old drops have run down it
  const glass = Fn(([Ng, P, uvM, id, px]) => {
    const cell = vec2(uvM.x.div(MIRROR.w).add(0.5).mul(7), uvM.y.div(MIRROR.h).add(0.5).mul(5)), f = floor(cell), q = fract(cell), h = hash(f.x.add(f.y.mul(7)).add(id.mul(35))), h2 = hash(f.x.mul(3).add(f.y.mul(11)).add(id.mul(29)).add(5));
    // far off no facet shows its own lean; together they still spread the sun's glint, wider and as much fainter
    const goneX = gone(px.x, PAN[0]), goneY = gone(px.y, PAN[1]), one = goneX.max(goneY), glint = mix(float(9000), float(6250), one);
    const N = normalize(Ng.add(vec3(h.sub(0.5), h2.sub(0.5), h.mul(7).fract().sub(0.5)).mul(float(1).sub(one).mul(0.012)))), V = normalize(P.sub(cameraPosition)), R = reflect(V, N);
    const sand = light.lit(vec3(0.6, 0.34, 0.2), vec3(0, 1, 0), P), rock = mix(light.lit(vec3(0.46, 0.2, 0.12), normalize(vec3(R.x.negate(), 0.15, R.z.negate())), P), C('hor'), 0.42);
    const sky = light.skyOf(vec3(R.x, R.y.max(0.02), R.z)), seen = mix(sand, mix(rock, sky, smoothstep(0.055, 0.085, R.y.add(mx_noise_float(vec3(R.x.mul(9), 0, R.z.mul(9))).mul(0.02)))), smoothstep(-0.012, 0.004, R.y));
    const s = dot(R, toSun).max(0), sun = C('sunCol').mul(U.oSun).mul(pow(s, glint).mul(glint.mul(260 / 9000)).add(pow(s, float(260)).mul(2.2)));
    const film = mx_noise_float(vec3(uvM.mul(0.6), id)).mul(0.5).add(0.5).mul(0.09).add(mix(smoothstep(0.35, 0, q.y), float(0.175), goneY).mul(0.10)).add(smoothstep(0.55, 0.9, mx_noise_float(vec3(uvM.x.mul(7), uvM.y.mul(0.5), id.mul(1.7)))).mul(float(1).sub(wash(px.x, 7))).mul(0.10)).add(0.03);
    // at the mirror's own edge only half a joint shows, and half of a thin line is a row of dashes: there it is drawn a point wide at least, and as much fainter
    const rule = (t, count, a, b, f) => { const c = (a + b) / 2, k = t.round(), d = abs(t.sub(k)), wide = f.mul(0.9).max(c); return select(k.lessThan(0.5).or(k.greaterThan(count - 0.5)), mix(d.add(f.mul(0.5)).min(wide).sub(d.sub(f.mul(0.5)).max(wide.negate())).max(0).div(f).mul(float(c).div(wide)), float(a + b), gone(f, 1)), every(d, a, b, f, 1)); };
    const joint = float(1).sub(rule(cell.x, 7, 0.012, 0.028, px.x.div(PAN[0]))).mul(float(1).sub(rule(cell.y, 5, 0.009, 0.02, px.y.div(PAN[1]))));
    return mix(seen.mul(0.88).add(sun), light.lit(vec3(0.62, 0.44, 0.31), N, P), film).mul(joint.mul(0.75).add(0.25)); });
  // BEHIND. Grey-coated steel pans, one to a facet, each with a folded rim; dust along each pan's foot and in blotches, and runs down from old rain. A back never
  // sees the sun: it is lit by the sky and by what the sunlit sand throws up. The sand close behind lies in the mirror's own shade, so its foot gets less
  const thrown = (alb, N, P) => { const E = C('sunCol').mul(U.oSun).mul(toSun.y.max(0)).mul(light.sunAt(P)).mul(smoothstep(1, 0.6, U.night)).add(C('oAmb').mul(0.6));
    return light.lit(alb, N, P).add(alb.mul(vec3(0.60, 0.42, 0.31)).mul(E).mul(float(0.5).sub(N.y.mul(0.5))).mul(smoothstep(-2, 9, P.y).mul(0.45).add(0.5))); };
  const back = (N, P, p, id, slab, px) => { const cell = vec2(p.x.div(MIRROR.w).add(0.5).mul(7), p.y.div(MIRROR.h).add(0.5).mul(5)), f = floor(cell), q = fract(cell), goneX = gone(px.x, PAN[0]), goneY = gone(px.y, PAN[1]), h = mix(hash(f.x.add(f.y.mul(7)).add(id.mul(35)).add(3)), float(0.5), goneX.max(goneY));
    const wide = px.x.max(px.y), ex = q.x.min(float(1).sub(q.x)).mul(PAN[0]), ey = q.y.min(float(1).sub(q.y)).mul(PAN[1]), rim = (a, b) => float(1).sub(float(1).sub(every(ex, a, b, px.x, PAN[0])).mul(float(1).sub(every(ey, a, b, px.y, PAN[1]))));   // rim: how much of the pixel lies within a..b metres of a pan's edge
    // every mirror's dirt is its own: taken from a different spot of the noise, and some have been out in far more weather than others
    const own = vec2(hash(id.add(11)), hash(id.add(5003))).mul(300), foul = hash(id.add(9001)), calm = wash(wide, 0.5), blot = mx_noise_float(vec3(p.mul(0.5).add(own), 3)), grain = mx_noise_float(vec3(p.mul(5), id)).mul(float(1).sub(wash(wide, 5)));
    const run = mix(smoothstep(0.08, 0.55, mx_noise_float(vec3(p.x.mul(4.6).add(own.x), p.y.mul(0.28).add(own.y), 7))), float(0.143), wash(px.x, 4.6)).mul(mix(q.y, float(0.5), goneY).mul(0.6).add(0.4)).mul(foul.mul(1.5).add(0.3)), dust = mix(smoothstep(0.34, 0.0, q.y), float(0.17), goneY).mul(0.36).mul(foul.mul(0.9).add(0.45)).add(mix(smoothstep(0.05, 0.6, blot), float(0.14), calm).mul(0.24)).add(0.02);
    let alb = mix(vec3(0.405, 0.43, 0.45), vec3(0.475, 0.50, 0.515), h).mul(blot.mul(float(1).sub(calm)).mul(0.06).add(grain.mul(0.03)).add(1)); alb = mix(alb, vec3(0.56, 0.385, 0.265), dust).mul(float(1).sub(run.mul(0.34)));
    alb = alb.mul(float(1).sub(rim(0.03, 0.16).mul(0.26))); alb = mix(alb, vec3(0.62, 0.61, 0.585), rim(0.05, 0.075).mul(0.6)).mul(float(1).sub(rim(0.012, 0.034).mul(0.6)));
    // on the slab, the trusses and the tube that a far one has no shape for
    if (slab) { const x = abs(p.x), bar = mix(line(abs(x.sub(3.7)), 0.05, 0.22, px.x).add(line(abs(x.sub(2.2)), 0.05, 0.22, px.x)).add(line(x, 0.05, 0.22, px.x)).min(1), float(5 * 0.27 / MIRROR.w), gone(px.x, 1.5)), tube = line(abs(p.y), 0.28, 0.42, px.y).mul(smoothstep(3.5, 3.3, x)); alb = mix(alb, vec3(0.36, 0.34, 0.32), bar.mul(0.55)); alb = mix(alb, vec3(0.40, 0.38, 0.35), tube); }
    return thrown(alb, N, P); };
  // how far the gap between two panes is shut (mirror() below), and how much of a point it takes there: painted as dark as it is when it stands open, or a joint would pale as the eye draws back
  // Farther off the painted joint alone is left, which is all a far mirror has
  const dotOf = (at) => dotAt(length(modelWorldMatrix.mul(vec4(at, 1)).xyz.sub(cameraPosition))), shut = (at) => smoothstep(GAP / 3, GAP / 1.5, dotOf(at)).mul(smoothstep(0.02, 0.1, length(nor.xz)));
  const gapped = (p, px, k) => { const across = (t, count, pan, f) => { const n = t.round(); return line(abs(t.sub(n)).mul(pan), GAP / 2, GAP / 2, f).mul(select(n.lessThan(0.5).or(n.greaterThan(count - 0.5)), float(0), float(1))); };
    return float(1).sub(float(1).sub(across(p.x.div(PAN[0]).add(3.5), 7, PAN[0], px.x)).mul(float(1).sub(across(p.y.div(PAN[1]).add(2.5), 5, PAN[1], px.y))).oneMinus().mul(k).mul(0.8)); };
  const mirror = (slab) => { const m = new THREE.MeshBasicNodeMaterial(); m.name = slab ? 'heliostat-slab' : 'heliostat-glass'; m.setupEnvironment = () => null; mats.push(m);
    m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), p = positionGeometry, id = floor(varying(mir.z).add(0.5)), px = fwidth(p.xy).toVar(), face = slab ? float(1) : gapped(p, px, varying(shut(vec3(mir.x, MIRROR.pivot, mir.y)).mul(smoothstep(GAP * 2, GAP * 0.7, dotOf(vec3(mir.x, MIRROR.pivot, mir.y))))));   // px before the two faces part
      return light.fog(select(normalGeometry.z.greaterThan(0.5), glass(N, P, p.xy, id, px).mul(face), back(N, P, p.xy, id, slab, px)), P); })();
    // THE GAP BETWEEN TWO PANES is open near by. Where it is hardly wider than a point it would break into dots that run along the joint, so there the panes grow until they meet, and the line
    // painted over the joint, which knows how large a point is, is what one sees of it. (Face up, by night, a mirror has no way its sides run that its normal could tell: the gap stays)
    if (!slab) m.positionNode = Fn(() => { const X = normalize(vec3(nor.z.add(1e-4), 0, nor.x.negate())), Y = cross(nor, X), d = positionLocal.sub(vec3(mir.x, MIRROR.pivot, mir.y)), u = vec2(dot(d, X), dot(d, Y)).toVar(), pan = vec2(...PAN), half = vec2(3.5, 2.5);
      const n = u.div(pan).add(half).round().sub(half).toVar(), by = n.mul(pan).sub(u).mul(shut(vec3(mir.x, MIRROR.pivot, mir.y))).mul(TSL.step(abs(n), half.sub(0.5))).toVar();
      return positionLocal.add(X.mul(by.x)).add(Y.mul(by.y)); })();
    if (slab) m.positionNode = Fn(() => select(off.lessThan(uCut), vec3(mir.x, -9, mir.y), positionLocal))();   // the near ones have a shape of their own: this one is folded to a point
    return m; };
  // the shade a mirror throws on its own frame, post and grass, for the kit's surfaces: is the glass between this point and the sun?
  const own = { lampsOn: () => vec3(0), at: (P) => { const N = varying(modelWorldMatrix.mul(vec4(nor, 0)).xyz), piv = varying(modelWorldMatrix.mul(vec4(mir.x, MIRROR.pivot, mir.y, 1)).xyz), X = normalize(vec3(N.z.add(1e-4), 0, N.x.negate())), Y = cross(N, X), d = P.sub(piv);
    const t = float(FACE).sub(dot(d, N)).div(dot(toSun, N).max(0.02)), h = d.add(toSun.mul(t)), e = float(MIRROR.w / 2).sub(abs(dot(h, X))).min(float(MIRROR.h / 2).sub(abs(dot(h, Y))));
    return float(1).sub(smoothstep(-0.03, 0.06, e).mul(smoothstep(-0.02, 0, t))); } };
  const small = { ...own, at: (P) => own.at(P).mul(0.65).add(0.35) };   // grass and stones are small: light gets round them
  const glassMat = mirror(false), slabMat = mirror(true), frame = { painted: { tint: [1.0, 1.02, 1.02], metal: 0.15, rust: 0, dust: 0.3, low: [0, 0], streak: 0.1 } }, foot = { painted: { tint: [0.8, 0.8, 0.78], metal: 0.35, rust: 0.04, streak: 0.45, low: [0.9, 0.6] } };
  // vary 0: a tone taken from the place in the draw would jump each time the near ones are picked again
  const dress = (wear, far, shadow = own) => (name) => (name === 'mirror' ? glassMat : kit.surface(name, { ...wear[name], vary: 0, shadow, ...(far ? { far: true } : {}) }));

  // ---- where they stand, and what each kind of part is drawn with ----
  // none is marked as changing (DynamicDrawUsage): three sends a marked list again every frame, changed or not. Whoever writes one says so (needsUpdate), and it goes then
  const per = (a, w) => new THREE.InstancedBufferAttribute(a, w);
  const mirA = new Float32Array(n * 3), aMirAll = per(mirA, 3), aNorAll = per(new Float32Array(n * 3), 3), norA = aNorAll.array, posts = per(new Float32Array(n * 16), 16), M = new THREE.Matrix4();
  places.forEach((p, i) => { mirA.set([p[0], p[1], i], i * 3); M.makeRotationY(p[2]).setPosition(p[0], 0, p[1]).toArray(posts.array, i * 16); });
  const slab = new THREE.BufferGeometry(); { const w = MIRROR.w / 2, h = MIRROR.h / 2, q = [[-w, -h], [w, -h], [w, h], [-w, h]]; slab.setAttribute('position', new THREE.Float32BufferAttribute([...q, ...q].flatMap(([x, y]) => [x, y, FACE]), 3)); slab.setAttribute('normal', new THREE.Float32BufferAttribute([1, 1, 1, 1, -1, -1, -1, -1].flatMap((z) => [0, 0, z]), 3)); slab.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6]); }   // a glass and a back, no sides
  slab.setAttribute('aMir', aMirAll); slab.setAttribute('aNor', aNorAll); geos.push(slab);
  const many = (g, m, matrices, name) => { const im = new THREE.InstancedMesh(g, m, 1); im.instanceMatrix = matrices; im.count = matrices.count; im.frustumCulled = false; im.name = name; return im; };
  const near = new THREE.Group(), heads = per(new Float32Array(n * 16), 16), all = many(slab, slabMat, heads, 'heliostats-far'); near.name = 'heliostats'; near.add(many(slab, slabMat, heads, 'heliostats-slabs'));
  // a far one's post: three sides, one plain colour
  { const g = new THREE.CylinderGeometry(0.5, 0.5, 5.8, 3, 1, true).translate(0, 2.9, 0), m = new THREE.MeshBasicNodeMaterial(); g.setAttribute('aMir', aMirAll); geos.push(g); mats.push(m); m.name = 'heliostat-post-far'; m.setupEnvironment = () => null;
    m.positionNode = Fn(() => select(off.lessThan(uCut), vec3(mir.x, -9, mir.y), positionLocal))(); m.colorNode = Fn(() => light.fog(thrown(vec3(0.40, 0.37, 0.33), normalize(normalWorld), positionWorld).mul(0.8), positionWorld))(); near.add(many(g, m, posts, 'heliostats-posts')); }
  // a set: the mirrors within some distance of the eye, one draw for each surface of each part. put(i) takes mirror i in; a set that turns has the head's matrices, the others their own
  const sets = [], set = (name, room = ROOM) => { const s = { mir: per(new Float32Array(room * 3), 3), nor: per(new Float32Array(room * 3), 3), by: [], draws: [], n: 0 }; sets.push(s);
    s.wear = (part, dressing, from, leaves = false) => { let b = s.by.find((q) => q.from === from); if (!b) { b = { from, to: per(new Float32Array(room * 16), 16), cols: leaves ? plantsOf(room) : null }; s.by.push(b); }   // leaves: a plant that thins; its matrix goes to the shader a second time (green.js)
      for (const q of part.prims) { const g = (leaves ? leafed(q.geometry) : q.geometry).clone(); g.setAttribute('aMir', s.mir); g.setAttribute('aNor', s.nor); if (leaves) b.cols.on(g); geos.push(g); const im = many(g, dressing(q.surface), b.to, `${name}-${q.surface}`); im.count = 1; s.draws.push(im); near.add(im); } return s; };
    s.put = (i, j = i) => { const k = s.n; if (k >= room) return; s.n++; for (let c = 0; c < 3; c++) { s.mir.array[k * 3 + c] = mirA[i * 3 + c]; s.nor.array[k * 3 + c] = norA[i * 3 + c]; } for (const b of s.by) { const A = b.from.array, B = b.to.array; for (let c = 0; c < 16; c++) B[k * 16 + c] = A[j * 16 + c]; if (b.cols) b.cols.put(k, A, j * 16); } };
    s.done = () => { if (!s.n) for (const b of s.by) { b.to.array.fill(0, 0, 16); if (b.cols) b.cols.data.array.fill(0, 0, 12); } s.mir.needsUpdate = s.nor.needsUpdate = true; for (const b of s.by) { b.to.needsUpdate = true; if (b.cols) b.cols.data.needsUpdate = true; } for (const d of s.draws) { if (d.isInstancedMesh) d.count = Math.max(1, s.n); else d.geometry.instanceCount = Math.max(1, s.n); } }; return s; };
  const full = set('heliostat').wear(shapes.head, dress(frame), heads).wear(shapes.post, dress(foot), posts), plain = set('heliostat-plain').wear(shapes.head_mid, dress(frame, true), heads).wear(shapes.post_mid, dress(foot, true), posts);

  // dry grass where the wash water runs off the glass, most of it in a clump or two at the damp side; and small stones, turned up when the footing was dug
  const rnd = (i, k) => Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1, E = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), Z = new THREE.Vector3();
  // a quarter of a million places: worked out a few milliseconds at a time, a frame between. make() answers in M, or null for none here
  const rest = pace(ctx.breathe), strew = async (each, make) => { const at = new Uint32Array(n + 1), all = new Float32Array(n * each * 16); let c = 0; for (let i = 0; i < n; i++) { for (let k = 0; k < each; k++) { const m = make(places[i], i, k); if (m) m.toArray(all, 16 * c++); } at[i + 1] = c; if (!(i & 63)) await rest(); } return { at, m: per(all.slice(0, 16 * c), 16) }; };
  const grass = await strew(5, (p, i, k) => { const h = rnd(i, k), g = rnd(i, k + 9), l = Math.hypot(p[0], p[1]); if (h > 0.45) return null; const out = -1.1 - 1.3 * g + (k === 3 ? 2.6 : 0), side = (rnd(i, 21) - 0.5) * 7 + (h - 0.22) * 4, x = p[0] / l, z = p[1] / l;
    return M.compose(V.set(p[0] + x * out - z * side, 0, p[1] + z * out + x * side), Q.setFromEuler(E.set(0, h * 40, 0)), Z.setScalar(0.55 + g * 1.25)); });
  const stones = await strew(18, (p, i, k) => { const h = rnd(i, k + 31), g = rnd(i, k + 47), a = h * 60, r = 1.3 + 11 * g ** 1.3, s = 0.035 + 0.16 * h ** 4; return M.compose(V.set(p[0] + r * Math.cos(a), s * 0.25, p[1] + r * Math.sin(a)), Q.setFromEuler(E.set(g * 0.5, h * 9, h * 0.4)), Z.set(s * 1.5, s * 0.85, s * (1 + g * 0.5))); });
  const rock = new THREE.IcosahedronGeometry(1, 1); { const p = rock.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.2 * Math.sin(x * 3.1 + z * 2.3) - 0.16 * Math.abs(Math.sin(y * 4 + x * 2)); p.setXYZ(i, x * k, y * k, z * k); } rock.computeVertexNormals(); geo(rock, { box: true }); geos.push(rock); }
  const straw = { painted: { tint: [0.86, 0.66, 0.36], rust: 0, wear: 0, dust: 0, streak: 0, low: [0, 0], twoSided: true } }, bits = { painted: { tint: [0.60, 0.39, 0.27], rust: 0, wear: 0, dust: 0.3, streak: 0, low: [0, 0] } };
  // every blade to WHOLE metres, then fewer and larger by the one rule; over the last of its reach a tuft draws into the ground, so none comes or goes in one frame
  const blades = (name) => { const m = kit.surface(name, { ...straw[name], vary: 0, shadow: small, thin: WHOLE }); m.positionNode = thinLeavesTo(GRASS - 10, WHOLE); return m; };   // 10 m: a tuft stands a little way from its mirror, and the eye has moved since they were picked
  const turf = set('heliostat-grass', 2 * ROOM).wear(shapes.tuft, blades, grass.m, true), rubble = set('heliostat-stones').wear({ prims: [{ geometry: rock, surface: 'painted' }] }, dress(bits, true, { ...own, at: (P) => own.at(P).mul(0.9).add(0.1) }), stones.m);

  // ---- THE SHADE ON THE GROUND: each mirror laid flat along the sun, in two draws. First the core, all of it dark; then a rim round it that fades out. The rim is
  // as wide as the sun's own disc makes it: nothing where the glass is near the ground, wider the farther the light has come. Both take their sun away by
  // multiplying, so where two mirrors shade one spot only one may count. That is done by depth, and the depth is worked out from the PIXEL, not from the
  // shape: two shapes on one spot then have the very same depth, and the second is never less than the first. (Taken from the shapes the two depths
  // differ, since each is bent up with distance over its own corners, and the sand under two mirrors came out black.)
  const uS = uniform(new THREE.Vector3(0, 1, 0)), uShade = uniform(0), uEye = uniform(new THREE.Vector3()), LIFT = 0.0012, soft = set('heliostats-shade-rim');
  const shadeOf = (rim) => { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: !rim, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); mats.push(m);
    m.name = rim ? 'heliostat-shade-rim' : 'heliostat-shade'; m.setupEnvironment = () => null; m.depthFunc = THREE.LessDepth;
    m.positionNode = Fn(() => { const c = positionGeometry, X = normalize(vec3(nor.z.add(1e-4), 0, nor.x.negate())), Y = cross(nor, X), piv = vec3(mir.x, MIRROR.pivot, mir.y).add(nor.mul(FACE)), sy = uS.y.max(0.05);
      const b = piv.y.add(Y.y.mul(c.y).mul(MIRROR.h / 2)).max(0).div(sy).mul(0.013).min(1.6).mul(smoothstep(SOFT, SOFT * 0.7, off)), g = c.z.sub(0.5).mul(b);    // g: metres out from the glass's true edge
      const p = piv.add(X.mul(c.x.mul(g.add(MIRROR.w / 2)))).add(Y.mul(c.y.mul(g.add(MIRROR.h / 2)))), f = p.sub(uS.mul(p.y.div(sy))); return vec3(f.x, length(f.sub(uEye)).mul(LIFT).min(2.4).add(0.04), f.z); })();
    m.depthNode = Fn(() => { const v = cameraProjectionMatrixInverse.mul(vec4(screenUV.x.mul(2).sub(1), float(1).sub(screenUV.y.mul(2)), 0.5, 1)), d = normalize(v.xyz.div(v.w)), dy = cameraWorldMatrix.mul(vec4(d, 0)).y, y0 = modelWorldMatrix.mul(vec4(0, 0.04, 0, 1)).y;
      // in the camera's own frame: worked through the world's large numbers it was too coarse, and the land came through in specks from the air
      const h = cameraPosition.y.sub(y0), t = h.div(h.max(0).div(100).add(1).mul(LIFT).sub(dy).max(1e-5)).clamp(0, 9000), c = cameraProjectionMatrix.mul(vec4(d.mul(t), 1)); return c.z.div(c.w); })();
    // what the ground keeps when its sun is taken: its sky light over all its light. The ground's own grain stays
    const k = varying(positionGeometry.z);
    m.colorNode = Fn(() => { const P = positionWorld, amb = C('oAmb').mul(0.9).add(vec3(0.030, 0.018, 0.010).mul(U.oSun)), whole = C('oAmb').add(C('sunCol').mul(U.oSun).mul(toSun.y.max(0))), s = light.sunAt(P).mul(uShade).mul(float(1).sub(light.haze(P))); return mix(vec3(1), amb.div(whole.max(1e-4)).min(1), rim ? s.mul(smoothstep(1, 0, k)) : s); })();
    return m; };
  const shade = new THREE.Group(); shade.name = 'heliostats-shade';
  const lay = (corners, index, a, b, m) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3)); g.setIndex(index); g.setAttribute('aMir', a); g.setAttribute('aNor', b); g.instanceCount = n; geos.push(g); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.name = m.name; shade.add(o); return o; };
  const ring4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]], core = lay(ring4.flatMap(([x, y]) => [x, y, 0]), [0, 1, 2, 0, 2, 3], aMirAll, aNorAll, shadeOf(false)); core.renderOrder = 1;
  const edge = lay([0, 1].flatMap((t) => ring4.flatMap(([x, y]) => [x, y, t])), [0, 1, 2, 3].flatMap((i) => { const j = (i + 1) % 4; return [i, 4 + i, 4 + j, i, 4 + j, j]; }), soft.mir, soft.nor, shadeOf(true)); edge.renderOrder = 1.1; edge.geometry.instanceCount = 1; soft.draws.push(edge);

  // which mirrors are near: gone through again when the eye has moved, or the sun
  let stale = true; const last = uAt.value;
  const pick = (eye) => { for (const s of sets) s.n = 0; const h = (eye.y - MIRROR.pivot) ** 2, F = FULL ** 2, P = (PLAIN + 0.05) ** 2, S = STONES ** 2, G = GRASS ** 2, R = SOFT ** 2;
    for (let i = 0; i < n; i++) { const x = mirA[i * 3] - eye.x, z = mirA[i * 3 + 1] - eye.z, d = x * x + z * z + h; if (d > P) continue; (d < F ? full : plain).put(i); if (d < R) soft.put(i);
      if (d < G) for (let j = grass.at[i]; j < grass.at[i + 1]; j++) turf.put(i, j); if (d < S) for (let j = stones.at[i]; j < stones.at[i + 1]; j++) rubble.put(i, j); }
    for (const s of sets) s.done(); last.copy(eye); stale = false; };

  const N = [0, 1, 0];
  const setSun = (s, el) => { const A = heads.array;
    for (let i = 0; i < n; i++) { const p = places[i]; normalOf(p[0], p[1], s, N); norA[i * 3] = N[0]; norA[i * 3 + 1] = N[1]; norA[i * 3 + 2] = N[2];
      let xx = N[2], xz = -N[0], l = Math.hypot(xx, xz); if (l < 1e-4) { xx = Math.cos(p[2]); xz = -Math.sin(p[2]); l = 1; } xx /= l; xz /= l;      // the width stays level; only the face tilts
      const yx = N[1] * xz, yy = N[2] * xx - N[0] * xz, yz = -N[1] * xx, j = i * 16;
      A[j] = xx; A[j + 1] = 0; A[j + 2] = xz; A[j + 3] = 0; A[j + 4] = yx; A[j + 5] = yy; A[j + 6] = yz; A[j + 7] = 0; A[j + 8] = N[0]; A[j + 9] = N[1]; A[j + 10] = N[2]; A[j + 11] = 0; A[j + 12] = p[0]; A[j + 13] = MIRROR.pivot; A[j + 14] = p[1]; A[j + 15] = 1; }
    heads.needsUpdate = true; aNorAll.needsUpdate = true; stale = true; uS.value.set(s.x, s.y, s.z); uShade.value = Math.max(0, Math.min(1, (el - 2.5) / 3)); };
  const dispose = () => { near.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); all.dispose(); mats.forEach((m) => m.dispose()); geos.forEach((g) => g.dispose()); };
  // is the full field in? While it is being made ready it is visible and has a parent already, but the parent does not hold it, so nothing draws it
  const standing = () => near.visible && !!near.parent && near.parent.children.includes(near);
  const tick = (eye) => { uEye.value.copy(eye); shade.visible = uShade.value > 0 && (eye.y > 40 || Math.hypot(eye.x, eye.z) < 1900); const inside = standing(); edge.visible = inside; uCut.value = inside ? PLAIN : 0;
    if (inside && (stale || last.distanceToSquared(eye) > STEP * STEP)) pick(eye); else if (!inside) { last.set(0, 1e6, 0); stale = true; } };
  return { near, far: all, shade, standing, setSun, tick, dispose, stats: { mirrors: n, headTris: shapes.head.tris, slabTris: n * 4 } };
}
