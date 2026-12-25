// app/home/world/themes/mirror.js (L361 A, the port; his pick "i think C is the best?" 07:24): MIRROR's SURROUND for the Reflection Point world
// (themes/reflection.js). Carried from B's bench, variant C (lighthouse exo_memory/carry/mirror_c_2026-12-12/mirror.js, sha256 0d4527ec8fbcb59c…), with
// every value at C's defaults. The bench's switches that were off in C (the car's images in the mirrors, the smoke in the mirrors, the
// echoes under the water, the mullions, the still place) are not carried; their ids are in the hand-back (handback/p-l361-mirror-A_2026-12-12.md).
// The tyre smoke (the bench's &mtyre, off in C) is carried since L361 smoke, ON, and per wheel (below).
//
//   - THE SURROUND: three mirror walls, 16 m tall, close the arrival space into a triangular well round the car. Three mirrors at 60 degrees tile the
//     plane, so the walls run on in three families of parallel glass to the horizon, with steel bars along their tops and crystal seams where they meet.
//   - THE TRAVEL: the car stays still in the frame and the place streams past it at 20 m/s; its travel turns toward where the car points a beat behind
//     (a lag of 3 s), which is the drift. The wheels turn with the travel.
//   - THE SKY: the field of light folded by the same three mirrors (a slow pale kaleidoscope, a prismatic seam where the sky meets its reflection).
//   - THE TRAIL: the car's own past stood where it was, three echoes at 0.15, 0.4 and 0.75 s back (variant B since L361 mirror2), coloured by their age (gold, rose, violet, a cold
//     blue), and an aura round the present car; a screen-space feedback (no zoom, a 1.6 s life) carries the colour of the car's past on the frame.
//   - THE TYRE SMOKE (L361 smoke, his 17:56 on the smoke suggestion, "could be good now"; "smoke is how you see a car's line"): a sheet off
//     each wheel's contact patch along where that patch has been for the trail's reach, rising and leaning out with age, as much as that wheel slides
//     (wheelsteer.js slip and smoke: its own steer off the car's line, how sideways that corner goes), little rolling true; lit by the world's own
//     light (ctx.lit).
//
// ONE SURROUND FOR THE WORLD, NOT ONE A CAR (the port's one change of shape): the bench stood MIRROR at one piece in three, and its module kept one
// surround's state. In the hub every car stands in MIRROR, so the walls, the sky's frame and the feedback are built once and stand at the car shown
// (attach(slot, rec), called by reflection.js at the flight's white-out, when neither car is shown); each car keeps its own echoes, aura, wheels and
// past (rec.mir), worn again whenever the core puts another skin or version on it.
//
// mirrorPiece(ctx) -> { sky(d), setPresence(v), dress(slot, rec), attach(slot, rec, fresh, keep), release(), live(rec), leaving(), prime(slot, rec, rate),
//   setFrame(x, z, rotY), frame(), wear(slot, group, rec) -> spin,
//   tick(dt, camera, slot, rec), feedback(scenePass, col), feedbackStep(dt, camera, slot), cullAll(on), at(), atSlot(), travel(), info(), dispose() }
import * as STEER from './wheelsteer.js';   // L361 mirror2: where each wheel points (his 16:13)
import { depthAt, isSky } from '../depth.js';
import { billowsPiece, COVER_FAR } from './smoke.js';   // L361 smoke (C): Black Box's billows, beside the lit streaks (his 18:56)

export function mirrorPiece(ctx) {
  const { THREE, TSL, uT, uFlash, VIEW, GOLD_LOCAL, ABOVE, uFlow, wM, renderer, lit, wobbleAt, slopeAt } = ctx;   // lit() -> [lights above the water, under it] (L361 smoke)
  const SPEED = 35, MLAG = 3;                                           // m/s; s (his 18:41: "it should be faster than 20ms say 35")
  const { Fn, uniform, vec2, vec3, vec4, float, positionWorld, cameraPosition, normalize, dot, length, exp, pow, sin, cos, acos, atan, abs,
    smoothstep, mix, fract, max, min, select, clamp, varying, instanceIndex, positionLocal, normalLocal, positionView, cameraNear, cameraFar } = TSL;
  // the trail and the aura stand BEHIND the car in depth (moved along the eye's own ray, so on the screen they are exactly where they stand): the car
  // always covers them, and they show only outside its outline
  const PUSH = 4, behind = (more = 0) => depthAt(positionView.z.sub(more === 0 ? PUSH : more.add(PUSH)), cameraNear, cameraFar);

  // ---- the well, in the piece's own frame (the car at the origin) ----
  const PSI = Math.atan2(GOLD_LOCAL[1], GOLD_LOCAL[0]);               // one corridor runs to the shared gold sun
  const NRM = [0, 1, 2].map((k) => { const a = PSI + Math.PI / 2 + (2 * Math.PI * k) / 3; return [Math.cos(a), Math.sin(a)]; });   // the walls' outward normals
  const TAN = NRM.map((n) => [-n[1], n[0]]);                          // along each wall
  const CAM = [-VIEW[0] * 10.0, -VIEW[1] * 10.0];                     // the hub camera, ~10 m from the car
  let R_IN = 12; while (NRM.some((n) => n[0] * CAM[0] + n[1] * CAM[1] > R_IN - 3)) R_IN += 0.5;   // the camera stands well inside
  const SPAN = 3 * R_IN, H = 16;                                      // between parallel walls; their height
  const R_FIELD = 340, R_CARS = 165;                                  // m: the walls drawn; the reach the car's past is kept for (L361 trail: 55 -> 165, past the trail's 150 m)
  // the lattice's own translations: T1 crosses one wall of families 0 and 2, T2 one of families 1 and 2. The place streams by the car's travel taken
  // modulo these, so the walls loop with no seam (the shift is never more than ~0.8 SPAN)
  const nd = NRM[0][0] * NRM[1][1] - NRM[0][1] * NRM[1][0], T1 = [SPAN * NRM[1][1] / nd, -SPAN * NRM[1][0] / nd], T2 = [-SPAN * NRM[0][1] / nd, SPAN * NRM[0][0] / nd];
  const reduce = (x, z) => { const a = Math.round((NRM[0][0] * x + NRM[0][1] * z) / SPAN), b = Math.round((NRM[1][0] * x + NRM[1][1] * z) / SPAN); return [x - a * T1[0] - b * T2[0], z - a * T1[1] - b * T2[1]]; };
  const CELL = Math.max(Math.hypot(T1[0] + T2[0], T1[1] + T2[1]), Math.hypot(T1[0] - T2[0], T1[1] - T2[1])) / 2 + 2;   // the farthest the shift goes
  // L361 mirror2, his 16:09 ("remove the wire frame mirror shit since it doesnt rlly make sense"): the walls' glass, the bars along their tops and the
  // seams where they meet are not built. LATTICE = true builds all three again, as they were
  const LATTICE = false;
  const R_GLASS = R_IN + SPAN + 1;                                    // m: walls nearer than this are glass; beyond, the lattice is carried by bars and seams
  const MUL_X = 16, MUL_Y = 24;                                       // m between mullions, across and up
  const HUE = [0.10, 0.72, 0.74], KEY = [0.94, 0.96, 1.0];
  const HAZE = [0.80, 0.81, 0.79], TOP = [0.93, 0.935, 0.92];         // the folded sky: silver at the horizon, near white above

  const uP = uniform(0), uFrame = uniform(new THREE.Vector4(0, 0, 1, 0));   // the piece's presence; the slot's origin and turn
  const cHue = vec3(...HUE), cKey = vec3(...KEY), cHaze = vec3(...HAZE), cTop = vec3(...TOP);
  const toLocalDir = (d) => vec2(d.x.mul(uFrame.z).sub(d.z.mul(uFrame.w)), d.x.mul(uFrame.w).add(d.z.mul(uFrame.z)));   // world -> piece (sg.rotation.y)
  const toLocal = (P) => toLocalDir(vec3(P.x.sub(uFrame.x), 0, P.z.sub(uFrame.y)));
  const uShift = uniform(new THREE.Vector2());                          // where the car stands in the lattice's own frame (the travel, reduced)
  const toLat = (P) => toLocal(P).add(uShift);
  const edgeFade = (P) => smoothstep(R_FIELD - CELL - 60, R_FIELD - CELL - 8, length(toLocal(P)));   // the field's rim, gone before the wrap could show it
  const fieldM = Fn(([el]) => mix(cHaze, cTop, pow(el.max(0), 0.5)));

  // ---- THE SKY: a function of a direction above the horizon, folded by the well's mirrors (D3: the azimuth folded into 60 degrees) ----
  const W60 = Math.PI / 3, W120 = (2 * Math.PI) / 3;
  // L361 ray (his 05:59: "i dont know if the light raw in the background looks that good"): the fold seams were a thin rainbow line from the haze up,
  // six round the sky, one of them right over the gold sun, and the water mirrored it. RAY: 'seam' draws them as before; 'none' draws none; 'shaft'
  // draws none and instead one soft, wide shaft of the gold's light through the haze, rising from the gold sun's own bearing (not folded), which the
  // water mirrors and the motes catch (shaftOf, read by reflection.js). Two looks for him to choose from; not landed
  const RAY = 'shaft';   // his 06:09 "maybe B?": 'seam' is main's, 'none' look (a), 'shaft' look (b)
  const cSun = vec3(1.0, 0.86, 0.60);
  const bearing = (d) => { const dl = toLocalDir(d); return fract(atan(dl.y, dl.x).sub(PSI).div(2 * Math.PI).add(0.5)).sub(0.5).mul(2 * Math.PI); };   // rad from the gold's, in [-pi, pi]
  const shaft = Fn(([d]) => {
    const el = d.y.max(0), da = bearing(d);
    const q = da.div(el.mul(0.10).add(0.035));                                                        // across the shaft, which widens a little as it rises
    const core = exp(q.mul(q).mul(-4)).mul(0.35), body = exp(q.mul(q).negate()).mul(0.45);              // a brighter core in a soft body: no edge anywhere
    const rays = sin(q.mul(2.3).add(uT.mul(0.04))).mul(0.12).add(0.88);                                // faint rays in it, drifting slowly
    const halo = exp(da.mul(da).div(-0.05).sub(el.mul(el).div(0.003)));                              // the haze lit round the sun itself
    return core.add(body).mul(rays).mul(exp(el.mul(-2.0))).add(halo.mul(0.30)).min(1);
  });
  // a mote on the gold's bearing catches its light (scattered forward, toward the eye): a lobe wider than the shaft, as the motes stand near
  const catchOf = Fn(([d]) => { const da = bearing(d); return exp(da.mul(da).div(-0.04)); });
  // L361 ray, his 06:09 ("i almost wish there was a backdrop like far far away moutains like sky box illusion that never gets closer, would remind me
  // of an etheral lake or salt flat but its water"): a far range drawn in the sky by direction only, so it never comes nearer. Three layers low on the
  // horizon (about 0.5 to 5 degrees up), each farther one taller, paler and nearer the haze, their summits soft. Built on the TRUE azimuth (the gold's
  // bearing, unfolded), so the range runs once round the sky and does not repeat every 60 degrees as the folded sky does; its frequencies are whole
  // numbers, so it closes on itself behind the camera. A pass in it where the gold stands, so the shaft rises between the peaks. The water mirrors it
  // (reflection.js's background reads this sky below the horizon). MOUNTAINS = false is look B alone
  const MOUNTAINS = true;
  const RANGES = [   // farthest first. base, amp: rad up from the horizon; soft: rad of the summit's blur; f: [whole frequency, phase, weight], weights summing to 1
    { base: 0.028, amp: 0.060, soft: 0.0040, col: [0.74, 0.755, 0.80], f: [[5, 0.4, 0.40], [11, 2.1, 0.25], [23, 4.0, 0.17], [41, 1.3, 0.10], [79, 5.2, 0.08]] },
    { base: 0.016, amp: 0.038, soft: 0.0030, col: [0.66, 0.68, 0.745], f: [[7, 3.3, 0.38], [13, 0.9, 0.26], [29, 5.6, 0.17], [53, 2.7, 0.11], [97, 0.2, 0.08]] },
    { base: 0.007, amp: 0.022, soft: 0.0022, col: [0.585, 0.605, 0.68], f: [[4, 1.8, 0.36], [17, 4.6, 0.27], [37, 0.5, 0.18], [67, 3.9, 0.11], [131, 2.4, 0.08]] },
  ];
  const range = (da, el, pass, L) => {   // -> [how much of this layer covers the direction, its tone there]
    let s = float(0); for (const [n, p, w] of L.f) s = s.add(sin(da.mul(n).add(p)).mul(w));
    const r = s.mul(0.5).add(0.5), h = r.mul(r).mul(L.amp).add(L.base).mul(pass);                      // r*r: broad valleys, rounded peaks
    const m = float(1).sub(smoothstep(h.sub(L.soft), h.add(L.soft), el));
    const tone = mix(vec3(...L.col), cHaze, float(1).sub(smoothstep(0, h, el)).mul(0.35));             // the haze lying on the flat at its foot
    return [m, tone];
  };
  const sky = Fn(([d]) => {
    const dl = toLocalDir(d), el = d.y.max(0), ang = acos(el.min(1));
    const az = atan(dl.y, dl.x), x0 = fract(az.sub(PSI).div(W120)).mul(W120), x = x0.min(float(W120).sub(x0));   // x in [0, 60 deg]
    const col = fieldM(el).toVar();
    const u = x.mul(6 / W60), v = el.mul(9), t = uT;
    const w1 = sin(v.mul(1.1).add(sin(u.mul(1.3).add(t.mul(0.05))).mul(1.7)).add(t.mul(0.03)));
    const ph = u.mul(1.2).add(v.mul(1.6)).add(w1.mul(2.2));
    const band = pow(sin(ph).mul(0.5).add(0.5), 3.0).mul(sin(ph.mul(3.1).add(w1)).mul(0.15).add(0.85));
    const ph2 = u.mul(2.6).sub(v.mul(2.2)).add(w1.mul(1.4)).add(t.mul(0.02)), band2 = pow(sin(ph2).mul(0.5).add(0.5), 6.0);
    const mid = smoothstep(0.01, 0.08, el).mul(float(1).sub(smoothstep(0.75, 1.0, el)));
    col.addAssign(cKey.mul(1.5).sub(col).mul(band).mul(0.75).mul(mid));
    col.assign(mix(col, cHue.mul(0.8).add(0.18), band2.mul(0.45).mul(mid)));
    col.mulAssign(float(1).sub(band.mul(w1.mul(0.5).add(0.5)).mul(0.10).mul(mid)));
    if (RAY === 'seam') {
      const sx = min(x, float(W60).sub(x)), sw = el.mul(0.004).add(0.0025);                              // the fold seams, split like light at a mirror's edge
      const seam = vec3(exp(sx.div(sw).pow(2).negate()), exp(sx.sub(0.0035).div(sw).pow(2).negate()), exp(sx.sub(0.007).div(sw).pow(2).negate()));
      col.addAssign(cHue.mul(seam).mul(0.5).mul(smoothstep(0.01, 0.12, el)).mul(float(1).sub(smoothstep(0.5, 0.9, el))));
    }
    // L361 sunset (his 07:02: "perhaps a more prominent and vibrant sunset on the horizon, but still an alien feel"): saturated bands low on the
    // horizon, risen behind the far range, as soft on every bearing (his 07:29), with a gold foot on the gold's bearing (the anchor). Not Earth's order: from the horizon up, gold
    // only near the gold, then magenta, violet, and a thin teal band over them before the silver haze. Faint streaks drift across them. Then a second,
    // smaller sun, white with a cold glow, low in the violet to one side, with a thin ring of light round it. All by direction, so the far water mirrors it as it is
    { const da = bearing(d), near = exp(da.mul(da).div(-0.9));                                          // 1 on the gold's bearing, ~0.33 at 60 degrees off
      const az = near.mul(0.06).add(0.44), hb = near.mul(0.007).add(0.083), tt = el.div(hb);             // his 07:29 "the softer view": every bearing as soft as the 90-degree pan
      const streak = float(1).sub(pow(sin(el.mul(170).add(sin(da.mul(3).add(uT.mul(0.015))).mul(2.5)).add(sin(da.mul(11)).mul(0.6))).mul(0.5).add(0.5), 8).mul(0.14));   // thin, sparse
      const g = vec3(1.0, 0.60, 0.20), mg = vec3(0.96, 0.17, 0.58), vi = vec3(0.50, 0.20, 0.92), tl = vec3(0.16, 0.78, 0.72);
      const lo = mix(mg, g, near.mul(near).mul(float(1).sub(smoothstep(0.05, 0.30, tt))));                 // gold at the foot, on the gold's bearing only
      const sc = mix(mix(lo, vi, smoothstep(0.30, 0.62, tt)), tl, smoothstep(0.72, 0.86, tt));
      const s = az.mul(float(1).sub(smoothstep(0.86, 1.18, tt))).mul(0.88).add(near.mul(near).mul(float(1).sub(smoothstep(0.05, 0.30, tt))).mul(0.3));   // + the gold foot, kept clear
      col.assign(mix(col, sc.mul(streak), s));
      const DA2 = 0.42, EL2 = 0.07;                                                                     // the second sun: rad from the gold, rad up
      const dx = da.sub(DA2).mul(cos(el)), dy = el.sub(EL2), r = dx.mul(dx).add(dy.mul(dy)).sqrt();
      const ring = exp(r.sub(0.05).div(0.0030).pow(2).negate());
      col.addAssign(vec3(0.35, 0.55, 0.75).mul(exp(r.mul(-28)).mul(0.3)).add(vec3(0.55, 0.40, 0.95).mul(ring).mul(0.11)));   // its glow; the ring (softened to the bands)
      col.assign(mix(col, vec3(1.0, 0.98, 1.05), float(1).sub(smoothstep(0.0085, 0.0115, r)).mul(0.8))); }   // its disc
    if (RAY === 'shaft') col.assign(mix(col, cSun, shaft(d)));
    if (MOUNTAINS) { const da = bearing(d), pass = float(1).sub(exp(da.mul(da).div(-0.012)).mul(0.75));   // drawn over the shaft: it rises behind them
      for (const L of RANGES) { const [m, tone] = range(da, el, pass, L); col.assign(mix(col, tone, m)); } }
    col.addAssign(cKey.mul(exp(ang.mul(ang).mul(-70)).mul(16).add(exp(ang.mul(-4.5)).mul(0.45))));   // the key at the zenith
    return mix(col, cKey.mul(1.25), uFlash);
  });

  // ---- the walls' glass: silvered a little, a sheen up its height; the walls near the car only, a wall leaving that reach fading out ----
  const fogOf = (k) => float(1).sub(exp(length(cameraPosition.sub(positionWorld)).div(-k)));
  const glass = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  { const P = positionWorld, p = toLat(P), pc = toLocal(P), dist = length(cameraPosition.sub(P)), y = P.y.abs();
    // which wall this is: the family whose line the point lies on; along it, the mullions
    const fam = NRM.map((n, k) => { const s = p.x.mul(n[0]).add(p.y.mul(n[1])).sub(R_IN), dd = abs(fract(s.div(SPAN).add(0.5)).sub(0.5)); return { dd, a: p.x.mul(TAN[k][0]).add(p.y.mul(TAN[k][1])), off: abs(pc.x.mul(n[0]).add(pc.y.mul(n[1]))) }; });
    const is0 = fam[0].dd.lessThan(fam[1].dd).and(fam[0].dd.lessThan(fam[2].dd)), is1 = fam[1].dd.lessThan(fam[2].dd);
    const a = select(is0, fam[0].a, select(is1, fam[1].a, fam[2].a)), off = select(is0, fam[0].off, select(is1, fam[1].off, fam[2].off));
    const near = float(1).sub(smoothstep(R_GLASS, R_GLASS + 8, off)).mul(float(1).sub(edgeFade(P))).mul(smoothstep(2, 7, off));   // and a wall the car is passing through is no sheet across it
    const lw = dist.mul(0.0009).add(0.07);                                                              // a mullion never thinner than about a pixel
    const mx = abs(fract(a.div(MUL_X)).sub(0.5)).mul(MUL_X), my = abs(fract(y.div(MUL_Y)).sub(0.5)).mul(MUL_Y);
    const onX = smoothstep(float(MUL_X / 2).sub(lw.mul(1.5)), float(MUL_X / 2).sub(lw.mul(0.5)), mx), onY = smoothstep(float(MUL_Y / 2).sub(lw.mul(1.5)), float(MUL_Y / 2).sub(lw.mul(0.5)), my);
    const mull = float(1).sub(float(1).sub(onX).mul(float(1).sub(onY)));
    const V = normalize(cameraPosition.sub(P)), N = normalize(TSL.normalWorld), fr = pow(float(1).sub(abs(dot(N, V))), 3);
    const sheen = sin(y.mul(0.05).sub(uT.mul(0.08)).add(a.mul(0.01))).mul(0.5).add(0.5);
    const far = exp(dist.div(-160));
    const silver = mix(vec3(0.86, 0.89, 0.93), cHue.mul(0.5).add(0.5), sheen.mul(0.3));
    const edge = mix(vec3(0.40, 0.45, 0.53), cHue.mul(0.8).add(0.1), sheen.mul(0.4));
    glass.colorNode = mix(silver, edge, mull.mul(far));
    glass.opacityNode = float(0.06).add(fr.mul(0.22)).mul(uP).mul(near).min(0.9);   // (the mullions' own opacity was tried and dropped in the bench: a grid of stripes)
  }
  // the bars along the walls' tops: steel, a sheen of the glass's hue and gold running along them, into the light with distance
  const steel = new THREE.MeshBasicNodeMaterial();
  { const dist = length(cameraPosition.sub(positionWorld)), sh = sin(dist.mul(0.045).sub(uT.mul(0.25))).mul(0.5).add(0.5);
    const core = mix(vec3(0.36, 0.40, 0.48), mix(cHue, vec3(1.0, 0.66, 0.16), sh).mul(0.9), smoothstep(0.2, 1.0, sh).mul(0.55));
    steel.colorNode = mix(core, fieldM(float(0.02)), max(max(fogOf(300).mul(0.97), float(1).sub(uP)), edgeFade(positionWorld))); }
  // the seams where two walls meet: thin crystal edges, iridescent with the angle to the eye
  const crystal = new THREE.MeshBasicNodeMaterial();
  { const V = normalize(cameraPosition.sub(positionWorld)), N = normalize(TSL.normalWorld), c = abs(dot(N, V)), fr = pow(float(1).sub(c), 1.5);
    const film = vec3(cos(fr.mul(7).add(uT.mul(0.1))), cos(fr.mul(7).add(2.1).add(uT.mul(0.1))), cos(fr.mul(7).add(4.2).add(uT.mul(0.1)))).mul(0.5).add(0.5);
    const body = mix(vec3(0.80, 0.84, 0.90), film.mul(0.85), fr.mul(0.9)).mul(mix(0.82, 1.08, c));
    const close = float(1).sub(smoothstep(3, 8, length(toLocal(positionWorld)))).max(float(1).sub(smoothstep(2, 6, length(cameraPosition.xz.sub(positionWorld.xz)))));   // a seam passing through the car or the camera goes into the light
    crystal.colorNode = mix(body, fieldM(float(0.02)), max(max(fogOf(320).mul(0.96), float(1).sub(uP)), edgeFade(positionWorld).max(close))); }

  // ---- the surround, built once: the walls and their seams; attach() stands it at the car shown ----
  let glassList = [], glassIms = [], root = null, at = null, atSlot = null, capturing = false, nWalls = 0;
  const geos = [];
  const M4 = new THREE.Matrix4(), M5 = new THREE.Matrix4(), RY = new THREE.Matrix4(), OFF = new THREE.Matrix4();
  const Y = new THREE.Vector3(0, 1, 0), Qt = new THREE.Quaternion(), V0 = new THREE.Vector3(), S0 = new THREE.Vector3();
  function build() {
    root = new THREE.Group();
    const M = Math.ceil(R_FIELD / SPAN) + 1, walls = [], seams = [];
    for (const n of NRM) for (let m = -M; m <= M; m++) { const off = R_IN + m * SPAN; if (Math.abs(off) >= R_FIELD) continue; walls.push({ n, off, len: 2 * Math.sqrt(R_FIELD * R_FIELD - off * off) }); }
    const n0 = NRM[0], n1 = NRM[1], det = n0[0] * n1[1] - n0[1] * n1[0];
    for (let i = -M; i <= M; i++) for (let j = -M; j <= M; j++) { const c0 = R_IN + i * SPAN, c1 = R_IN + j * SPAN, x = (c0 * n1[1] - c1 * n0[1]) / det, z = (n0[0] * c1 - n1[0] * c0) / det; if (Math.hypot(x, z) < R_FIELD) seams.push([x, z]); }
    // each wall is one long pane along its whole line, above the water, and its image under it (drawn before the water, which lays its reflectance over it)
    if (LATTICE) {
      const near = walls.filter((w) => Math.abs(w.off) <= R_GLASS + CELL + 8); glassList = near; glassIms = [];   // the glass is chosen each frame from those that can come near
      for (const [y0, ro] of [[H / 2, 9], [-H / 2, 2]]) { const g = new THREE.PlaneGeometry(1, H), im = new THREE.InstancedMesh(g, glass, near.length); geos.push(g);
        near.forEach((w, k) => { Qt.setFromAxisAngle(Y, Math.atan2(w.n[0], w.n[1])); M5.compose(V0.set(w.n[0] * w.off, y0, w.n[1] * w.off), Qt, S0.set(w.len, 1, 1)); im.setMatrixAt(k, M5); });
        im.frustumCulled = false; im.renderOrder = ro; glassIms.push({ im, y0 }); root.add(im); }
      nWalls = walls.length;
      const barG = new THREE.BoxGeometry(1, 0.22, 0.22), barIm = new THREE.InstancedMesh(barG, steel, walls.length * 2); geos.push(barG);
      walls.forEach((w, k) => { Qt.setFromAxisAngle(Y, Math.atan2(w.n[0], w.n[1])); for (const sy of [1, -1]) { M5.compose(V0.set(w.n[0] * w.off, sy * H, w.n[1] * w.off), Qt, S0.set(w.len, 1, 1)); barIm.setMatrixAt(k * 2 + (sy > 0 ? 0 : 1), M5); } });
      barIm.frustumCulled = false; root.add(barIm);
      const seamG = new THREE.CylinderGeometry(0.42, 0.42, 2 * H, 6, 1), seamIm = new THREE.InstancedMesh(seamG, crystal, seams.length); geos.push(seamG);
      seams.forEach(([x, z], k) => seamIm.setMatrixAt(k, M4.makeTranslation(x, 0, z))); seamIm.frustumCulled = false; root.add(seamIm);
    }
  }
  function dress(slot, rec) { if (!root) build(); rec.mir = null; rec.trail = []; rec.trailT = 0; rec.tv = { psi: null, x: 0, z: 0 }; }
  // the surround stands at this car: in its holder (shown with its presence), the sky and the glass read in its frame (the caller starts its past
  // again on an arrival; an environment capture attaches for a moment and keeps it). L361 two sets: with `keep` (a flight's start), the car left
  // keeps its own set live (its travel, echoes, aura, smoke, billows) until its presence is gone or the flight ends (release); without it, its set
  // is hidden at once, as before
  const leaving = new Map();   // rec -> its slot: the cars being left, each still stepping its own set
  function attach(slot, rec, fresh = false, keep = false) {
    if (!root) build();
    const was = at;
    if (was && was !== rec && was.mir) { if (keep) leaving.set(was, atSlot); else was.mir.echo.visible = false; }
    leaving.delete(rec);   // a car flown back to while it was being left: its set is live, and goes on as the car shown
    const sg = slot.sg; rec.holder.add(root); at = rec; atSlot = slot;
    if (rec.mir) rec.mir.echo.visible = true;
    setFrame(sg.position.x, sg.position.z, sg.rotation.y);
    // an arrival: the car's past starts here, and its travel from where it points (and its wheels' turn from now); its travel is its own, from the
    // place where the last car's stood (so the place streams on with no jump), and the car left keeps its own
    if (fresh) { const o = was ? tvOf(was) : tvOf(rec); rec.tv = { psi: null, x: o.x, z: o.z }; rec.trail = []; if (rec.mir) rec.mir.thPrev = null; }
    tv = tvOf(rec);
  }
  function hideSet(rec) { if (rec.mir) rec.mir.echo.visible = false; const b = bills && bills.find((x) => x.holder === rec); if (b) { b.holder = null; b.piece.step(0, null, null); } }
  // the flight is over (or a cut): every car left gives up its set
  function release() { for (const rec of leaving.keys()) hideSet(rec); leaving.clear(); }
  // the frame the sky and the glass are read in (the flight turns it from one car's to the next under the white-out)
  function setFrame(x, z, rotY) { uFrame.value.set(x, z, Math.cos(rotY), Math.sin(rotY)); }

  // ---- AGE: one ramp from the present to the far past, warm near and cool far (gold, rose, violet, a cold blue): a thing's colour says how long ago ----
  const AGE = [[1.0, 0.60, 0.10], [1.0, 0.20, 0.50], [0.56, 0.22, 1.0], [0.10, 0.58, 1.0]];
  const ramp = Fn(([t]) => { const s = clamp(t, 0, 1).mul(AGE.length - 1);
    return mix(mix(mix(vec3(...AGE[0]), vec3(...AGE[1]), smoothstep(0, 1, s)), vec3(...AGE[2]), smoothstep(1, 2, s)), vec3(...AGE[3]), smoothstep(2, 3, s)); });

  // ---- the TRAIL: the car's own past, stood where it was. K echoes, each the car as it stood TIMES[k] seconds back, a little larger (the trail opens
  // outward), coloured by its age and fading with it ----
  // s back: variant B (L361 mirror2, his 16:04 'the car images behind the main one are too spread out'; C, his 07:24 pick, was 0.2, 0.6, 1.2, and the
  // port drew it where the bench does, to 0.4 px at the same pose); the growth an echo; m/s (the bench's images' beat, kept for the record's length)
  // L361 trail (his 17:09 'the trails needs to me more dense, and then like 10x further away'): B's three (0.15, 0.4, 0.75 s) become a dense run,
  // one echo every SPACING seconds out to REACH seconds back (1.875 s, ~38 m at 20 m/s, since his 17:54). His next 'more' or 'less' is one of these two numbers.
  // GROW is the growth an echo, now 0.012 so the last of the 50 is 1.6x, B's growth a second (0.02 at 0.25 s) carried to the new reach.
  const SPACING = 0.15, REACH = 2.75;   // his 18:16: 10 % longer (was 2.5 s), the same fade (TAIL is a share of the trail, so it stretches with it)   // his 18:06: a little past the quarter (was 1.875 s), with the far end fading out (TAIL below)   // his 17:54 "too long now, maybe cut it to quarter the amount": 7.5 s -> a quarter
  // L361 near (his 07:02: "it should be more compact the closer it is the car, right now there is a big gap from the car to the first trail"): the
  // echoes no longer stand every SPACING s (the first drawn was 0.30 s back, ~10 m at SPEED). They stand at times growing geometrically, NEAR_T0
  // s back and each NEAR_R times the last, out to REACH: dense at the car (~0.8 m apart at its rear), opening out with distance. An echo is drawn
  // only once it has cleared the car's own length (the gate in stepCar, L the car's length), so the first stands at the rear, never on the body.
  // SPACING stays as the age scale the growth, the fade and the depth were tuned on (one echo then = SPACING s now)
  // L362 near (his 17:16: "the car trail is too far behind, like there is still the gap between real car and the trail, also the trail is too close
  // to eachother when it starts too compacted"): the gate was [1.0, 1.15], so the first FULL echo stood a sixth of a car clear, behind a fade, and
  // the first echoes stood 0.6-0.8 m apart, stacked. Now the gate is full at 0.95 of a car (its nose just tucked behind the tail), the first echo
  // stands there (NEAR_T0 s at SPEED, ~5.4 m from the car's middle), and the GAPS grow geometrically: the first NEAR_G0 s (~1/3 of a car at
  // SPEED), each NEAR_R times the last, out to REACH, where the gap is ~0.28 s as before (it was ~0.30). 18 echoes (were 24).
  const NEAR_T0 = 0.155, NEAR_G0 = 0.053, NEAR_R = 1.11, NEAR_GATE = [0.85, 0.95];   // s; s, the first gap; the gaps' ratio; the gate's ramp, in car lengths of travel (from the car's middle)
  const nearAt = (k) => NEAR_T0 + NEAR_G0 * (NEAR_R ** k - 1) / (NEAR_R - 1);   // echo k's time back
  // L362 gap (his 18:41, 18:44: "half as close as it was"): an echo tb s back is drawn pushed this far behind in depth (ghostMat's depthNode: PUSH and
  // its age), so the car covers it where they meet until it stands more than this much nearer the eye; the fade for an echo nearer than the car
  // starts only there. It started 1.5 m nearer, so when the trail swung towards the camera the first echoes went (25 % of the time on train 42) and
  // the trail began 1.7 to 15 m back
  const pushOf = (tb) => PUSH + 1 + Math.max(0, tb / SPACING - 1) * 1.5;
  // and the fade at the lens (m from it): it was 2 to 6, so with the trail running back towards the camera (10 m from the car) the echoes 4 to 8 m
  // back went, a lens fade 15 to 60 % of the time on train 42; 1.5 to 4 keeps them, and still takes the ones that would fill the frame
  const LENS = [1.5, 4];
  const TIMES = Array.from({ length: Math.floor(Math.log(1 + (REACH - NEAR_T0) * (NEAR_R - 1) / NEAR_G0) / Math.log(NEAR_R)) + 1 }, (_, k) => +nearAt(k).toFixed(4)), K = TIMES.length, GROW = 0.012 / SPACING, WAVE = 30;   // GROW: a second of age (0.012 an echo, as before)
  // his 18:06 (his friend's point): the first echo sits on top of the car, so it is not drawn; and the trail fades out over its last part (TAIL) instead
  // of stopping. L361 outline (his 04:28: "remove the first trail outline off [two cars he named] and ALL THE cars"): the hero car kept it, by an
  // FNV-1a hash of its ids, and it read as an outline on that car; no car keeps it now
  const TAIL = [0.35, 1];   // the fade from 35 % of the trail to its end   // each echo's own fade: one that comes nearer the camera than the car fades, so a long trail cannot tangle over the car facing away
  // L361 two sets (his 01:20: "the first frame on changing cars while it zoomes away, you can see the FX downgrade and its not seemless"): each car's
  // echoes, aura and smoke read ITS OWN presence (rec.pres) and its own echo fades (ea), so the car being left keeps its set and fades only with itself
  // L361 near, ruled in part (13:48Z: the water's image "too faint"): an echo's twin is drawn under the water, which lays its own colour over it, so
  // the twin is given TW_A more opacity (to 1 at most) and TW_C more colour, to read in the water at about the echo's own strength
  const TW_A = 1.8, TW_C = 1.3;
  const ghostMat = (plane, pres, uEA, twin = false) => { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: true, side: THREE.FrontSide });
    // L361 near: t is the echo's AGE on the old scale (0 at SPACING s, 1 at the old last echo), so the colour, the opacity and the depth keep their
    // place along the trail now that the echoes stand denser near the car; the nearest (under SPACING s) take the newest's values
    const OLD_K = Math.round(REACH / SPACING), t = varying(pow(float(NEAR_R), float(instanceIndex)).sub(1).mul(NEAR_G0 / (NEAR_R - 1)).add(NEAR_T0).div(SPACING).sub(1).div(OLD_K - 1).max(0)), rim = pow(float(1).sub(dot(TSL.normalView, TSL.positionViewDirection).abs()), 1.6);
    m.colorNode = ramp(t).mul(mix(0.70, 1.10, rim)).mul(twin ? TW_C : 1);
    const ii = varying(float(instanceIndex)); let ea = float(0); uEA.forEach((u, k) => { ea = ea.add(u.mul(float(1).sub(abs(ii.sub(k)).min(1)))); });
    m.opacityNode = mix(0.78, 0.34, t).mul(rim.mul(0.55).add(0.45)).mul(twin ? TW_A : 1).min(1).mul(pres).mul(ea);
    m.depthNode = behind(t.mul((OLD_K - 1) * 1.5).add(1));   // each echo behind the one newer than it: they stack outward by age, the newest nearest the car
    m.clippingPlanes = plane ? [plane] : null; return m; };
  // the AURA on the present car: a shell a hand's width out, behind it in depth (so a band round its outline), warm, breathing slowly between gold and rose.
  // Not built (L361 afterimage, his 03:25: "i still dont like how there is a trail after image on top of the cars, like on the same place like an
  // outline, remove those"): it was that outline, and the trail laid its colour round the car too. AURA true builds it as it was
  const AURA = false, AURA_W = 0.10;
  const auraMatOf = (pres) => { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: true });
    const fr = pow(float(1).sub(dot(TSL.normalView, TSL.positionViewDirection).abs()), 1.3), br = sin(uT.mul(0.9)).mul(0.5).add(0.5);
    m.positionNode = positionLocal.add(normalLocal.mul(AURA_W));
    m.colorNode = mix(vec3(...AGE[0]), vec3(1.0, 0.36, 0.42), br.mul(0.6)).mul(1.1);
    m.opacityNode = float(1).sub(pow(fr, 3)).mul(0.62).mul(pres); m.depthNode = behind(); m.clippingPlanes = [ABOVE]; return m; };
  const carMats = new Set();   // every car's own materials, disposed with the piece

  // ---- the TYRE SMOKE (L361 smoke; the bench's &mtyre, which stood a curtain off the two rear tyres from the body's drift): one sheet a wheel, off its
  // contact patch along where the patch has been for SMK_AGE s (the trail's reach, so the smoke never runs past it): low and broad, its foot on the
  // patch's path and its far edge risen and spread out from the car with age (SMK_RISE, SMK_SPREAD: m, and m a second), each sample as much as that
  // wheel then slid (STEER.smoke of STEER.slip). A standard material under the world's own lights (the key from above, the gold from under, the place's
  // environment), so it takes the light it stands in, and it scatters the gold sun's light on toward the eye where the eye looks into that light (the
  // hub's camera does): it glows in the world's light, not grey fog. Dense at its foot, thinning to its edge and with age ----
  const SMK_AGE = REACH, SMK_N = 40, SMK_RISE = [0.15, 0.7], SMK_SPREAD = [0.3, 1.2], SMK_OP = 0.85;   // s; samples a sheet; m, m/s; m, m/s; the foot's opacity at full slide
  const SMK_GOLD = [1.0, 0.66, 0.16], SMK_SCATTER = 0.55;   // the world's gold (reflection.js GOLD); how much of it the smoke sends on at most
  let smkLit = null; const SMK_BELOW = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const smokeMat = (lightsNode, plane, pres) => { const m = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 1, metalness: 0 });
    const a = TSL.attribute('smk', 'vec2');   // x: how much shows at this vertex; y: its age, 0..1 of SMK_AGE
    // toward the gold light (reflection.js mkGold: from VIEW x 40 m ahead and 9 m under, onto the car), turned from the slot's frame to the world's
    const g = [VIEW[0] * 40, -9.6, VIEW[1] * 40], gl = Math.hypot(...g), L = g.map((v) => v / gl);
    const Lw = vec3(uFrame.z.mul(L[0]).add(uFrame.w.mul(L[2])), L[1], uFrame.z.mul(L[2]).sub(uFrame.w.mul(L[0])));
    const fwd = pow(max(dot(normalize(positionWorld.sub(cameraPosition)), Lw), 0), 6);   // the eye looking through the smoke into the gold
    m.lightsNode = lightsNode; m.clippingPlanes = [plane];
    m.colorNode = vec3(0.96, 0.94, 0.91); m.emissiveNode = vec3(...SMK_GOLD).mul(fwd.mul(SMK_SCATTER).mul(float(1).sub(a.y.mul(0.5)))).add(cKey.mul(0.06));
    m.opacityNode = a.x.mul(pres); return m; };
  // the sheets of one car, in its echo group (the slot's frame; shown with the car shown); a corner with no WHEEL_ dummy has none
  function smokeOf(cs, echo, pres) {
    if (typeof lit !== 'function') throw new Error('MIRROR: no light given for the tyre smoke (ctx.lit)');
    if (!smkLit) smkLit = lit();
    const smkUp = smokeMat(smkLit[0], ABOVE, pres), smkDn = smokeMat(smkLit[1], SMK_BELOW, pres);
    const twin = new THREE.Group(); twin.scale.y = -1; echo.add(twin); const strips = [];   // and its image under the water
    cs.C.forEach((c, q) => { if (!c.from) return;
      const g = new THREE.BufferGeometry(), n2 = SMK_N * 2, dyn = (name, n) => { const b = new THREE.BufferAttribute(new Float32Array(n2 * n), n); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, b); return b; };
      const pos = dyn('position', 3), nrm = dyn('normal', 3), smk = dyn('smk', 2), idx = [];
      for (let i = 0; i < SMK_N - 1; i++) { const o = i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } g.setIndex(idx);
      const up = new THREE.Mesh(g, smkUp), dn = new THREE.Mesh(g, smkDn); up.frustumCulled = dn.frustumCulled = false; up.renderOrder = 12; dn.renderOrder = 2;
      echo.add(up); twin.add(dn); strips.push({ q, side: Math.sign(c.w[0]) || 1, g, pos, nrm, smk, meshes: [up, dn] }); });
    return { strips, twin, mats: [smkUp, smkDn] };
  }
  // each sheet where its wheel's patch was, SMK_N samples back over SMK_AGE s (the slot's frame: as the echoes stand)
  function smokeStep(rec, m) {
    const tv = tvOf(rec);
    for (const st of m.smoke.strips) { const w = m.rs[st.q], P = st.pos.array, Nn = st.nrm.array, A = st.smk.array;
      for (let i = 0; i < SMK_N; i++) { const ag = (i / (SMK_N - 1)) * SMK_AGE, u = ag / SMK_AGE; past(rec, ag, PS); const c = Math.cos(PS[0]), s = Math.sin(PS[0]);
        const x = PS[1] - tv.x + w[0] * c + w[1] * s, z = PS[2] - tv.z - w[0] * s + w[1] * c, amt = STEER.smoke(PS[4 + st.q]);
        const k0 = 1 - Math.exp(-i * 0.8), h = amt * (SMK_RISE[0] + SMK_RISE[1] * ag) * k0, sp = amt * (SMK_SPREAD[0] + SMK_SPREAD[1] * ag) * k0;
        const ox = st.side * c, oz = -st.side * s, nl = Math.hypot(h, sp) || 1, nx = -h / nl, ny = sp / nl;   // the wheel's outward side then; the sheet's normal
        P.set([x - ox * sp * 0.25, 0.02, z - oz * sp * 0.25, x + ox * sp, 0.02 + h, z + oz * sp], i * 6); Nn.set([ox * nx, ny, oz * nx, ox * nx, ny, oz * nx], i * 6);
        A.set([amt * (1 - u) * Math.sqrt(1 - u) * SMK_OP, u, 0, u], i * 4); }
      st.pos.needsUpdate = st.nrm.needsUpdate = st.smk.needsUpdate = true; for (const s of st.meshes) s.visible = !capturing; }   // shown again each frame, as the echoes are (an env capture's cullAll can end on another car)
  }

  // ---- wear: a car group put on a slot (the core's wear, each skin and version). Its echoes and aura are built once a group; its wheels are found
  // from the car's own node tree. Returns the wheels' turn as a position function for the car's materials (or null) ----
  function wear(slot, group, rec) {
    if (rec.mir && rec.mir.group === group) return rec.mir.spin;
    if (rec.mir) unwear(rec);
    const meshes = group.children.filter((o) => o.isMesh);
    // THE WHEELS (L361 mirror2: his 16:05, 16:07, 16:13 and 16:32, "each t-180 has different wheel assembly to get correct for the wheels turning without
    // ruining the design of how they should turn"). Where each piece hangs is read from the car's own node tree, as AC animates it (kn5car.js
    // assemblyOf; world.js puts it on the geometry as aWheel and on the group as userData.assembly; his 17:13, "all wheels on all cars need to be redone
    // completely"): what hangs under a corner's WHEEL_ dummy spins about that dummy's own axle and turns with the corner's steer; what hangs under its
    // SUSP_ dummy (the swivel, the mount) turns with the steer and never spins; nothing else moves. A corner turns about the vertical line through its
    // WHEEL_ dummy's origin (the swivel hinge), so its pieces stay together. A corner with no WHEEL_ dummy stays still, and is named (cs.still); no
    // wheel is guessed from its shape. Each wheel has its own steer and roll (wheelsteer.js; set in tick), read by the car's materials, its twin, echoes and aura
    const cs = cornersOf(group, meshes);
    const pres = rec.pres || uP, uEA = TIMES.map(() => uniform(1));   // L361 two sets: this car's own presence and echo fades
    let spin = null, uSpin = null, uYaw = null; const ghostC = ghostMat(ABOVE, pres, uEA), auraC = auraMatOf(pres), uM = TIMES.map(() => uniform(new THREE.Matrix4()));
    if (cs) {
      uSpin = [0, 1, 2, 3].map(() => uniform(0)); uYaw = [0, 1, 2, 3].map(() => uniform(0));
      spin = wheelFn(cs, uSpin, uYaw);
      // an echo is drawn from the raw position, its wheels moved, then stood by its own matrix: three stands an instance BEFORE a material's position
      // function, so the wheels must be moved first (each of the K matrices is the instance's own, kept in uM by tick)
      const ii = float(instanceIndex), raw = spin(TSL.attribute('position', 'vec3'), false);
      const stood = uM.map((u) => u.mul(vec4(raw, 1)).xyz);
      ghostC.positionNode = stood.slice(0, -1).reduceRight((acc, p, k) => select(ii.lessThan(k + 0.5), p, acc), stood[stood.length - 1]);
      auraC.positionNode = spin(positionLocal.add(normalLocal.mul(AURA_W)));
    }
    // the trail: one instanced mesh per car mesh, K echoes, above the water
    const echo = new THREE.Group(); echo.visible = rec === at || leaving.has(rec); slot.sg.add(echo); const echoSets = [];
    for (const o of meshes) { const im = new THREE.InstancedMesh(o.geometry, ghostC, K); im.frustumCulled = false; im.renderOrder = 10; echo.add(im); echoSets.push(im); }
    // L361 near (his 07:02: "there should be the reflections of the trail and red streaks on the water"): each echo's image under the water, made
    // as the car's twin is (reflection.js wear): mirrored, kept below the water, swaying with the ripple (its wobbleAt), drawn before the floor
    // (renderOrder 2, as the smoke's image), which lays its reflectance over it. It shares the echoes' matrices and fades, and is in echoSets
    if (wobbleAt) { const ghostD = ghostMat(SMK_BELOW, pres, uEA, true), echoTw = new THREE.Group(); ghostD.positionNode = wobbleAt(ghostC.positionNode || positionLocal);
      echoTw.scale.y = -1; echo.add(echoTw); carMats.add(ghostD);
      for (const im of echoSets.slice()) { const tw = new THREE.InstancedMesh(im.geometry, ghostD, K); tw.instanceMatrix = im.instanceMatrix; tw.frustumCulled = false; tw.renderOrder = 2; echoTw.add(tw); echoSets.push(tw); } }
    const auraMeshes = []; if (AURA) for (const o of meshes) { const a = new THREE.Mesh(o.geometry, auraC); a.renderOrder = 11; o.add(a); auraMeshes.push(a); }
    const fwd = cs ? cs.fwd : 1, rs = cs ? cs.C.map((c) => [c.piv[0] + group.position.x, c.piv[1] + group.position.z]) : null;   // each corner's steer axis from the turn's centre
    const smoke = cs ? smokeOf(cs, echo, pres) : null;   // L361 smoke: off each wheel's patch (a car whose wheels are not found has none)
    for (const x of [ghostC, auraC, ...(smoke ? smoke.mats : [])]) carMats.add(x);
    // L361 near: the car's length (its longer level side, from its meshes' boxes in the group's frame), for the gate that keeps an echo off the body
    const bx = new THREE.Box3(), bo = new THREE.Box3(); for (const o of meshes) { o.updateMatrix(); o.geometry.computeBoundingBox(); bx.union(bo.copy(o.geometry.boundingBox).applyMatrix4(o.matrix)); }
    const len = bx.isEmpty() ? 4.5 : Math.max(bx.max.x - bx.min.x, bx.max.z - bx.min.z);
    rec.mir = { len, group, echo, echoSets, auraMeshes, cs, fwd, rs, spin, uSpin, uYaw, uM, uEA, ghostC, auraC, smoke, yaws: null, slips: [0, 0, 0, 0], thPrev: null, off: group.position.clone() };
    rec.trailT = rec.trailT || 0; rec.trail = [];
    return spin;
  }
  // the four corners (LF, RF, LR, RR), each from its own WHEEL_ dummy (kn5car.js assemblyOf): its centre w, axle (the dummy's own x, signed so every
  // wheel rolls one way), radius r, steer axis piv ([x, z], the vertical line through w: the swivel hinge) and from ('tree', or null: no WHEEL_
  // dummy, so its uniforms move nothing and the corner stays still); still, the names of those corners; fwd, the side the nose is on (+1 along +z).
  // null when no corner has a wheel, or the meshes carry no tags
  function cornersOf(group, meshes) {
    const as = group.userData.assembly, tree = Array.isArray(as) && as.length === 4 && meshes.length && meshes.every((o) => o.geometry.attributes.aWheel) ? as : null;
    if (!tree || tree.every((a) => !a || !a.wheel)) return null;
    const C = tree.map((a) => { if (!a || !a.wheel) return { w: [0, 0, 0], axis: [1, 0, 0], r: 1, piv: [0, 0], from: null };
      const ax = a.wheel.axis, sg = ax[0] < 0 ? -1 : 1, o = a.wheel.o;
      return { w: o.slice(), axis: ax.map((x) => x * sg), r: a.wheel.r, piv: [o[0], o[2]], from: 'tree' }; });
    const still = ['LF', 'RF', 'LR', 'RR'].filter((n, k) => !C[k].from);
    const z = (ks) => { const h = ks.filter((k) => C[k].from); return h.length ? h.reduce((s, k) => s + C[k].w[2], 0) / h.length : null; }, zf = z([0, 1]), zr = z([2, 3]);
    return { C, still, fwd: zf === null || zr === null || zf >= zr ? 1 : -1 };
  }
  // a car's wheels moved, as a position function: a wheel rolled about its own axle (through its centre), then a wheel and its mount turned about the
  // corner's vertical steer axis, each corner by its own uniforms. The normal is turned with it (normalLocal, as three's skinning does), unless
  // withNormal is false: a pod turned 150 degrees and lit by its old normals read as grey glass, and a rolled wheel kept its light where it was
  // (car#6's carrier, L361 mirror2). The echoes pass false: three has turned their normals by the instance already, and a wheel's turn after it
  // would be in the wrong frame
  function wheelFn(cs, uSpin, uYaw) {
    const Wc = cs.C.map((c) => vec3(...c.w)), Ax = cs.C.map((c) => vec3(...c.axis)), Pv = cs.C.map((c) => vec2(...c.piv)), aWheel = TSL.attribute('aWheel', 'float');
    const pick = (arr, q) => select(q.lessThan(0.5), arr[0], select(q.lessThan(1.5), arr[1], select(q.lessThan(2.5), arr[2], arr[3])));
    const corner = () => { const v = aWheel, mount = v.greaterThan(4.5), on = v.greaterThan(0.5), q = select(mount, v.sub(5), v.sub(1));
      return { mount, on, w: pick(Wc, q), ax: pick(Ax, q), pv: pick(Pv, q), a: pick(uSpin, q), y: pick(uYaw, q) }; };
    const roll = (d, ax, a) => { const ca = cos(a), sa = sin(a); return d.mul(ca).add(TSL.cross(ax, d).mul(sa)).add(ax.mul(dot(ax, d)).mul(float(1).sub(ca))); };
    const yawAbout = (d, y) => { const cy = cos(y), sy = sin(y); return vec3(d.x.mul(cy).add(d.z.mul(sy)), d.y, d.x.negate().mul(sy).add(d.z.mul(cy))); };
    const move = Fn(([p]) => { const c = corner();
      const rolled = select(c.on.and(c.mount.not()), roll(p.sub(c.w), c.ax, c.a).add(c.w), p), pv3 = vec3(c.pv.x, 0, c.pv.y);
      return select(c.on, yawAbout(rolled.sub(pv3), c.y).add(pv3), rolled); });
    const turnN = Fn(([n]) => { const c = corner(), rolled = select(c.on.and(c.mount.not()), roll(n, c.ax, c.a), n);
      return select(c.on, yawAbout(rolled, c.y), rolled); });
    return (p, withNormal = true) => (withNormal ? Fn(() => { const out = move(p).toVar(); normalLocal.assign(turnN(normalLocal)); return out; })() : move(p));
  }
  function unwear(rec) {
    const m = rec.mir; if (!m) return;
    m.echo.removeFromParent(); for (const im of m.echoSets) im.dispose();
    for (const x of [m.ghostC, m.auraC, ...(m.smoke ? m.smoke.mats : [])]) { x.dispose(); carMats.delete(x); }
    for (const a of m.auraMeshes) a.removeFromParent();
    if (m.smoke) for (const st of m.smoke.strips) st.g.dispose();
    rec.mir = null;
  }

  // ---- each frame: the travel, the place streamed past, the trail along the path ----
  const S1 = new THREE.Vector3(), PS = [0, 0, 0, 0, 0, 0, 0, 0], NO_SLIP = [0, 0, 0, 0];   // PS[4..7]: each wheel's slip then
  // the travel: each car's own (L361 two sets: the car left drives on along its own); tv is the car shown's, which streams the place
  const tvOf = (rec) => rec.tv || (rec.tv = { psi: null, x: 0, z: 0 });
  let tv = { psi: null, x: 0, z: 0 };
  const PC = new THREE.Vector3(), PE = new THREE.Vector3(), sm = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  // the car's state `ago` seconds back, from its own record [t, angle, x, z, travel, the four wheels' slips]; before the record began it went straight on
  const past = (rec, ago, o) => { const h = rec.trail, t = rec.trailT - ago, fw = rec.mir ? rec.mir.fwd : 1;
    if (t <= h[0][0]) { const e = h[0], b = e[0] - t, se = e[5] || NO_SLIP; o[0] = e[1]; o[1] = e[2] - SPEED * fw * Math.sin(e[4]) * b; o[2] = e[3] - SPEED * fw * Math.cos(e[4]) * b; o[3] = e[4];
      for (let k = 0; k < 4; k++) o[4 + k] = se[k]; return o; }
    let lo = 0, hi = h.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (h[m][0] > t) hi = m; else lo = m; }
    const p = h[lo], q = h[hi], f = q[0] === p[0] ? 1 : Math.min(1, (t - p[0]) / (q[0] - p[0])), sp = p[5] || NO_SLIP, sq = q[5] || NO_SLIP;
    for (let k = 0; k < 4; k++) o[4 + k] = sp[k] + (sq[k] - sp[k]) * f;
    o[0] = p[1] + (q[1] - p[1]) * f; o[1] = p[2] + (q[2] - p[2]) * f; o[2] = p[3] + (q[3] - p[3]) * f; o[3] = p[4] + (q[4] - p[4]) * f; return o; };
  let lastPsi = 0;
  // each wheel points along the way its own contact patch moves (the travel plus the car's turn, his drag included: omega is the drawn angle's rate),
  // slewed as the servo slews (wheelsteer.js), and rolls at its speed along where it points over its radius, uncapped; a still corner (no WHEEL_ dummy)
  // neither steers nor rolls
  function steerWheels(m, th, dt, tv) {
    const omega = m.thPrev === null ? 0 : (th - m.thPrev) / dt; m.thPrev = th; const lag = tv.psi - th, ys = m.yaws || [null, null, null, null];
    m.yaws = m.rs.map((r, q) => { if (!m.cs.C[q].from) { m.slips[q] = 0; return null; }
      const t = STEER.target({ speed: SPEED, fwd: m.fwd, lag, omega, r }), y = STEER.slew(ys[q], t.yaw, dt), a = y === null ? 0 : y;
      m.slips[q] = STEER.slip(y);   // L361 smoke: how far this wheel's own steer is off the car's line (how sideways this corner goes)
      m.uYaw[q].value = a; m.uSpin[q].value += m.fwd * (t.vx * Math.sin(a) + t.vz * Math.cos(a)) / m.cs.C[q].r * dt;
      return y; });
    m.omega = omega;
  }
  // one step of the car's travel at the drawn angle th: the travel, the wheels, the record (tick's, and prime's before an arrival's first frame)
  function advance(dt, th, rec) {
    const m = rec.mir, held = !(dt > 0), fw = m ? m.fwd : 1, tv = tvOf(rec);
    if (tv.psi === null) tv.psi = th;
    // his 00:41 (12-13): a right-drag made "some unnatural backwards turn": the course chased the drawn angle's whole unwound sum, so after a drag of
    // a turn or more it swept round through every heading. The course now turns the SHORT way to where the car points, as a car's does
    if (!held) { let dd = (th - tv.psi) % (2 * Math.PI); if (dd > Math.PI) dd -= 2 * Math.PI; else if (dd < -Math.PI) dd += 2 * Math.PI;
      tv.psi += dd * (1 - Math.exp(-dt / MLAG)); tv.x += SPEED * fw * Math.sin(tv.psi) * dt; tv.z += SPEED * fw * Math.cos(tv.psi) * dt;
      if (m && m.cs) steerWheels(m, th, dt, tv);
      rec.trailT += dt; }
    if (!held || !rec.trail.length) { rec.trail.push([rec.trailT, th, tv.x, tv.z, tv.psi, m ? m.slips.slice() : null]); const keep = Math.max(TIMES[K - 1], R_CARS / WAVE, 9.6) + 1;   /* 9.6 s: the wake's oldest age (reflection.js WAKE_AGES, his 00:41) */ while (rec.trail.length > 2 && rec.trail[1][0] < rec.trailT - keep) rec.trail.shift(); }
    else rec.trail[rec.trail.length - 1][1] = th;   // a still: the car stands at the angle it was set to
  }
  // L361 switchfx (his 18:43: "the FX also do not get put on the car fast enough"): an arrival's past, run before its first frame. The car has
  // turned at `rate` (rad/s, the slow turn it is given on arrival) for the trail's whole reach and a margin, its travel settled behind it by the
  // lag that turn holds (MLAG * rate), its wheels slewed onto their patches; so the echoes, the wheels' turn and the record are full at once
  const PRIME_MARGIN = 0.5, PRIME_DT = 1 / 60;   // s: past the trail's reach (the wheels' servo needs under 1 s to come round); one step
  function prime(slot, rec, rate) {
    if (!rec || rec !== at) throw new Error('MIRROR: prime a car that is not the one attached');
    if (!Number.isFinite(rate)) throw new Error(`MIRROR: prime at a turn rate that is not a number (${rate})`);
    const th1 = slot.angle; if (!Number.isFinite(th1)) throw new Error(`MIRROR: prime a car whose angle is not a number (${th1})`);
    const n = Math.ceil((TIMES[K - 1] + PRIME_MARGIN) / PRIME_DT);
    const tv = tvOf(rec); rec.trail = []; tv.psi = th1 - rate * (n * PRIME_DT + MLAG); if (rec.mir) rec.mir.thPrev = null;
    for (let j = n; j >= 0; j--) advance(j === n ? 0 : PRIME_DT, th1 - rate * j * PRIME_DT, rec);
    lastPsi = tv.psi;
  }
  // L361 two sets: the billows are a pool, one set a live car (the car shown, and each car being left), made together on the first frame and parked
  // empty in the shown car's echo group, so its compile under the intro (reflection.js compileCar) builds every set's pipeline (E's switch hand-back:
  // a set first drawn in a switch built it in that frame, 264-372 ms). Each set reads its own car's presence. A fourth live car (flown on twice in
  // one flight) takes the set of the faintest car being left
  const BILLOWS_N = 3; let bills = null;
  function billowsOf(rec) {
    if (!bills) { bills = Array.from({ length: BILLOWS_N }, () => { const pres = uniform(0); return { piece: billowsPiece({ THREE, TSL, uP: pres, KEY, HAZE, TOP }), pres, holder: null }; });
      for (const b of bills) b.piece.step(0, rec, rec.mir, past, tvOf(rec), capturing); }   // parked empty: hidden in an env capture (its target has no MRT to build against), shown again by cullAll(false) before the compile (a hidden mesh is not compiled)
    let b = bills.find((x) => x.holder === rec);
    if (!b && rec === at) { b = bills.find((x) => !x.holder || (x.holder !== at && !leaving.has(x.holder)))
        || bills.filter((x) => x.holder !== at).sort((p, q) => p.holder.pres.value - q.holder.pres.value)[0];
      if (b) b.holder = rec; }
    if (b) b.pres.value = rec.pres ? rec.pres.value : uP.value;
    return b ? b.piece : null;
  }
  // one car's own set, one frame: its travel, its echoes where it was, its smoke and billows
  function stepCar(dt, camera, slot, rec) {
    const m = rec.mir, tv = tvOf(rec);
    advance(dt, slot.angle, rec);
    // the trail: each echo where the car WAS in the place, at the angle it had then
    if (m && m.echoSets.length) { camera.updateMatrixWorld(); S1.set(0, 0.7, 0).applyMatrix4(slot.sg.matrixWorld); const dCar = S1.distanceTo(camera.position);
      // L361 trail: the fade is lifted. An echo fades where it would tangle, nearer than the car AND over it on screen, or within a few metres of the lens;
      // before, every echo 1.5 m nearer than the car went, which cut a trail running towards the camera a car length back.
      PC.set(0, 0.7, 0).applyMatrix4(slot.sg.matrixWorld).project(camera); const asp = camera.aspect || 1; const tanH = Math.tan((camera.fov || 30) * Math.PI / 360);
      for (let k = 1; k <= K; k++) { const s = 1 + GROW * TIMES[k - 1]; past(rec, TIMES[k - 1], PS);
        S1.set(PS[1] - tv.x, 0.7, PS[2] - tv.z).applyMatrix4(slot.sg.matrixWorld); const dE = S1.distanceTo(camera.position), pk = pushOf(TIMES[k - 1]), near = sm(pk - 1, pk + 0.5, dCar - dE);
        PE.copy(S1).project(camera); const sd = Math.hypot((PE.x - PC.x) * asp, PE.y - PC.y), rC = m.len * 0.5 / (dCar * tanH), rE = m.len * 0.5 * s / (Math.max(dE, 0.1) * tanH);
        // L361 near: 'over' is the echo's disc meeting the car's on the screen (each half its length across, at its distance), not only within a
        // quarter screen of the car's middle: an echo standing in front of the car's end (the drift's nearest, a030) drew over its tyre
        const over = Math.max(1 - sm(0.25, 0.5, sd), 1 - sm(rC + rE * 0.6, rC + rE * 1.1, sd));
        const clear = sm(NEAR_GATE[0] * m.len, NEAR_GATE[1] * m.len, Math.hypot(PS[1] - tv.x, PS[2] - tv.z));   // L361 near: clear of the body
        m.uEA[k - 1].value = clear * (1 - sm(TAIL[0], TAIL[1], TIMES[k - 1] / REACH)) * (1 - near * over) * sm(LENS[0], LENS[1], dE);
        M5.makeTranslation(PS[1] - tv.x, 0, PS[2] - tv.z).multiply(RY.makeRotationY(PS[0])).multiply(M4.makeScale(s, s, s)).multiply(OFF.makeTranslation(m.off.x, m.off.y, m.off.z));
        for (const im of m.echoSets) im.setMatrixAt(k - 1, M5); m.uM[k - 1].value.copy(M5); }
      for (const im of m.echoSets) { im.instanceMatrix.needsUpdate = true; im.visible = !capturing; } }
    if (m && m.smoke) smokeStep(rec, m);
    if (m) { const b = billowsOf(rec); if (b) b.step(dt, rec, m, past, tv, capturing); }   // the billows (smoke.js), gated on each wheel's slip
  }
  function tick(dt, camera, slot, rec) {
    if (!rec || !root || rec !== at) return; uP.value = rec.pres.value;
    // L361 two sets: each car being left steps its own set while it shows, and gives it up when its presence is gone (stepped before the car shown,
    // so the billows' bench reader, smoke.js current(), reads the shown car's)
    for (const [lr, ls] of leaving) { if (lr.pres && lr.pres.value > 0.002) stepCar(dt, camera, ls, lr); else { hideSet(lr); leaving.delete(lr); } }
    stepCar(dt, camera, slot, rec);
    // the place, streamed: the lattice stands where the travel puts it, modulo its own translations
    const [xr, zr] = reduce(tv.x, tv.z);
    root.position.set(-xr, 0, -zr); uShift.value.set(xr, zr);
    if (uFlow) { const c = Math.cos(slot.sg.rotation.y), s = Math.sin(slot.sg.rotation.y); uFlow.value.set(tv.x * c + tv.z * s, -tv.x * s + tv.z * c); }
    for (const { im, y0 } of glassIms) { let n = 0;
      for (const w of glassList) { if (Math.abs(w.off - (w.n[0] * xr + w.n[1] * zr)) > R_GLASS + 8) continue;
        Qt.setFromAxisAngle(Y, Math.atan2(w.n[0], w.n[1])); M5.compose(V0.set(w.n[0] * w.off, y0, w.n[1] * w.off), Qt, S0.set(w.len, 1, 1)); im.setMatrixAt(n++, M5); }
      im.count = n; im.instanceMatrix.needsUpdate = true; }
    lastPsi = tv.psi;
  }
  const setPresence = (v) => { wM.value = v; };

  // ---- the FEEDBACK: a screen-space loop. A trail buffer at half size: each frame it takes the last frame's coloured things (the car, its echoes;
  // not the white and grey of the place), and keeps the trail it had, moved with the place's travel, turned a little round the hue circle (towards the
  // cold end) and faded. The frame is laid over the trail: the trail shows only where this frame is not itself coloured ----
  const FADE = 4, HUE_RATE = 0.8, FB_AMT = 0.8;   // a 4 s life (his 17:54: a quarter of L361 trail's 16 s)
  // L361 reproj (his 18:58, the quieting vetoed: "finding the right calcualtions to make it look correct from all angles"): the trail keeps a DEPTH.
  // Each texel holds, beside its colour, how far from the eye the thing it shows stood: the scene's own depth where the colour was laid, carried
  // with it as it ages. The trail is kept in the eye the last frame was drawn from; each step lays that frame's colour in (the same eye, so texel
  // for texel) and takes the whole trail to the eye of now through its depth, as TAA does: from each texel of now, FB_ITER fixed-point steps find the
  // kept texel whose point, moved by the place's travel, lands on it. So the smear stays where the car was, seen from wherever the camera goes, at
  // any zoom, through a flight too. Where the trail is empty its depth is the plane through the car square to the view (before L361 reproj, the
  // one plane every texel was taken back onto). A texel whose kept point falls outside the kept frame keeps nothing.
  // THE FLOOR (C's w4: a hard-topped amber field at the car's roof line): the trail takes no colour from the floor's own pixels (the car's reflection
  // was laid in as a slab under the car). A pixel is the floor's where its ray meets the water (y = 0) before the scene's depth: the floor writes no
  // depth, so behind it the depth is its mirror world's or the sky's. FB_FLOOR = false takes the floor's colour again. The trail still passes in front
  // of the water where it stands above it; FB_OVER = true would also keep it off the floor's pixels, which from the usual eye is nearly all of it
  // L361 occlude (his 01:13: "the red streaks sometimes bug out by passing through the other side of the car likes its opaque"): the trail was laid
  // over every pixel of now not itself coloured, with no regard to depth, so the smear behind the car (and the echoes' trail, laid at their pushed
  // depth, well behind it) showed through the car's dark and white paint. Now, on the car's own pixels (those within FB_CAR of the car's middle,
  // neither sky nor water), the scene's depth was the test: the trail showed there only where it stood FB_OCC in front of the car, and PUSH more, as
  // the echoes stand behind it. And a texel laid with no depth of its own (the sky's, so laid on the plane through the car) carries that mark (hdep's
  // second channel, aged with its colour) and was never laid on the car's pixels. Since L361 afterimage no texel is laid on the car's pixels (feedback)
  const FB_ITER = 2, FLOOR_SOFT = 0.5, FB_FLOOR = true, FB_OVER = false, FB_REJECT = 1.5, FB_SKY = 0.999999, FB_TOP = 3, FB_OCC = 0.15, FB_CAR = 3, FB_STREAK = [0.6, 1.0], FB_FRONT = 0.5;   // (L361 streaks: m off the water, the band a low trail point leaves to the smoke; m, a puff nearer than a streak by this much covers it) fixed-point steps; texels: a miss the check forgives; the depth that is the sky; m: the highest a car's FX stands; m: in front by this much, or the scene hides it; m: the car's reach from its middle (a car's own pixels touch it)
  let fb = null;
  function feedback(scenePass, col) {
    const rt = () => { const t = new THREE.RenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false, count: 2 }); t.textures[0].name = 'output'; t.textures[1].name = 'hdep'; t.textures[1].minFilter = t.textures[1].magFilter = THREE.NearestFilter; return t; };
    const A = rt(), B = rt(), prev = TSL.texture(A.textures[0]), prevD = TSL.texture(A.textures[1]), show = TSL.texture(A.textures[0]), showD = TSL.texture(A.textures[1]);
    const src = TSL.texture(scenePass.getTexture('output')), dep = scenePass.getTextureNode('depth');
    const uKeep = uniform(1), uHueA = uniform(0), M4 = () => uniform(new THREE.Matrix4()), V3 = () => uniform(new THREE.Vector3());
    // the eyes: the kept one (the trail's and the last frame's), the one this step takes the trail to, and now's (the frame the trail is laid over);
    // uZ turns the depth buffer's 0..1 into clip z (WebGPU's 0..1, or WebGL's -1..1: set each step from the renderer's backend)
    const uHIVP = M4(), uHCam = V3(), uTVP = M4(), uTCam = V3(), uIVP = M4(), uCam = V3(), uZ = uniform(new THREE.Vector2(1, 0));
    const uPn = uniform(new THREE.Vector3(0, 0, 1)), uPc = V3(), uDel = V3(), uRes = uniform(new THREE.Vector2(2, 2));
    const uVP = M4();   // L361 near: now's eye (view-projection), for the trail's image in the water
    const uPc2 = uniform(new THREE.Vector3(0, -1e6, 0));   // L361 two sets: the middle of the car being left (far away when none), whose pixels are a car's too
    const ndc = (q) => vec2(q.x.mul(2).sub(1), float(1).sub(q.y.mul(2)));
    const ray = (ivp, cam, q) => { const w = ivp.mul(vec4(ndc(q), 0.5, 1)); return normalize(w.xyz.div(w.w).sub(cam)); };
    const sceneT = (ivp, cam, q) => { const w = ivp.mul(vec4(ndc(q), dep.sample(q).r.mul(uZ.x).add(uZ.y), 1)); return length(w.xyz.div(w.w).sub(cam)); };
    const waterOf = (d, cam, tS) => select(d.y.lessThan(-1e-4), smoothstep(0, FLOOR_SOFT, tS.sub(cam.y.div(d.y.negate().max(1e-4)))), float(0));
    const floorOf = (d, cam, tS) => !FB_FLOOR ? float(0) : waterOf(d, cam, tS);
    const toUV = (vp, P) => { const c = vp.mul(vec4(P, 1)); return vec2(c.x.div(c.w).mul(0.5).add(0.5), float(0.5).sub(c.y.div(c.w).mul(0.5))); };
    const satOf = (s) => { const hi = max(s.r, max(s.g, s.b)), lo = min(s.r, min(s.g, s.b)); return { hi, w: smoothstep(0.30, 0.65, float(1).sub(lo.div(hi.max(1e-3)))) }; };
    // the trail at a kept texel q with the last frame's colour laid in: its colour and strength, how much is new, and where its point stands now
    const kept = (q, ok = float(1)) => {
      const inside = TSL.step(0, q.x).mul(TSL.step(q.x, 1)).mul(TSL.step(0, q.y)).mul(TSL.step(q.y, 1));
      const h = prev.sample(q), d = ray(uHIVP, uHCam, q), s = src.sample(q).rgb, S = satOf(s), tS = sceneT(uHIVP, uHCam, q);
      const wF = S.w.mul(float(1).sub(floorOf(d, uHCam, tS))).mul(inside);
      const hD = prevD.sample(q), hd = hD.r, tE = dot(uPn, uPc.sub(uHCam)).div(dot(uPn, d)).clamp(0.1, 1e4), tH = select(hd.greaterThan(0.01), hd, tE), nH = select(hd.greaterThan(0.01), hD.g, float(1));
      // a colour with nothing behind it but the sky (the echoes, the aura and the smoke write no depth) is laid on the plane through the car, not at
      // the far plane, where it hung in the sky (read back mid-flight: kept points 12 km out)
      // and what stands higher than FB_TOP off the water is no car's and no car's FX: it is not laid (mid-flight a ghost hung 10 m up)
      const skyL = isSky(dep.sample(q).r, FB_SKY), tL = select(skyL, tE, tS), wT = float(1).sub(smoothstep(FB_TOP, FB_TOP + 1, uHCam.y.add(d.y.mul(tL))));
      const w = wF.mul(wT), na = max(h.a.mul(uKeep).mul(inside).mul(ok), w), f = w.div(na.max(1e-3)).clamp(0, 1);
      return { h, s, S, na, f, P: uHCam.add(d.mul(mix(tH, tL, f))).sub(uDel), nd: mix(nH, select(skyL, float(1), float(0)), f) }; };
    const uv = TSL.uv(); let q = uv;
    for (let i = 0; i < FB_ITER; i++) q = q.add(uv.sub(toUV(uTVP, kept(q).P)));
    // the check TAA makes: the kept texel found must land back on this one; where the steps did not meet (across a depth edge, or where the trail
    // was never seen) its point is another's, and the trail keeps nothing there rather than a ghost of somewhere else
    const k0 = kept(q), ok = float(1).sub(smoothstep(FB_REJECT, FB_REJECT * 2, length(uv.sub(toUV(uTVP, k0.P)).mul(uRes))));
    const k = kept(q, ok), ax = vec3(0.57735), c = cos(uHueA), sn = sin(uHueA), v = k.h.rgb;   // the hue turned about the grey axis
    const turned = v.mul(c).add(TSL.cross(ax, v).mul(sn)).add(ax.mul(dot(ax, v)).mul(float(1).sub(c))), sN = k.s.div(k.S.hi.max(1e-3)).clamp(0, 1);
    const mat = new THREE.NodeMaterial(); mat.fragmentNode = TSL.mrt({ output: vec4(mix(turned.max(0), sN, k.f), k.na), hdep: vec4(length(k.P.sub(uTCam)), k.nd, 0, 1) });
    const quad = new THREE.QuadMesh(mat);
    fb = { uVP, A, B, prev, prevD, show, showD, quad, mat, uKeep, uHueA, uHIVP, uHCam, uTVP, uTCam, uIVP, uCam, uZ, uPn, uPc, uPc2, uDel, uRes, kVP: null, kCam: new THREE.Vector3(), n: 0 };
    const tr = show.sample(TSL.screenUV), here = satOf(col.rgb).w, lum = dot(col.rgb, vec3(0.30, 0.59, 0.11));
    const onFloor = !FB_OVER ? float(0) : floorOf(ray(uIVP, uCam, TSL.screenUV), uCam, sceneT(uIVP, uCam, TSL.screenUV));
    const sUV = TSL.screenUV, trD = showD.sample(sUV), dN = ray(uIVP, uCam, sUV), tN = sceneT(uIVP, uCam, sUV), skyN = isSky(dep.sample(sUV).r, FB_SKY);
    // L361 streaks (his 02:52: "you remove the red streaks from the tires. You're supposed to make it so it doesn't pass through the car itself, not
    // remove them completely"): the smoke's cover wiped the trail wherever a puff was drawn, the puffs BEHIND the streak too, and the streak off the
    // tyres runs low through the plume, so none of it was left off the car. Now a trail texel with a depth of its own (not laid on the plane through
    // the car: nd 0) standing low (its point under FB_STREAK m off the water) is covered only by a puff FB_FRONT nearer the eye than it. The rest of
    // the trail (the gold field, and anything higher) is covered as before, so the smoke keeps its grey (his 02:51: not the trail through the smoke)
    const trH = uCam.y.add(dN.y.mul(trD.r)), streak = float(1).sub(trD.g).mul(float(1).sub(smoothstep(FB_STREAK[0], FB_STREAK[1], trH)));
    const cover = (o) => { const s = scenePass.getTextureNode('refl').sample(sUV.add(o)), behind = float(1).sub(smoothstep(0, 1, trD.r.sub(FB_FRONT).sub(s.r.mul(COVER_FAR))));
      return s.b.mul(float(1).sub(streak.mul(behind))); };
    const billow = cover(vec2(0, 0)).mul(0.4).add(cover(vec2(0.003, 0)).add(cover(vec2(-0.003, 0))).add(cover(vec2(0, 0.005))).add(cover(vec2(0, -0.005))).mul(0.15));   // L361 billow (C): the smoke's cover (smoke.js), where the trail is not laid; a cross of taps softens its edge
    // L361 occlude: on the car's own pixels the trail stands PUSH further back than the car, as the echoes do (the car's past is drawn behind it: the
    // past body carried back along the travel stands in front of the present one from some sides, and washed its dark and white paint in the trail's
    // colour), and a trail texel with no depth of its own is never laid there. The test is made on the car's pixels only: the water writes no depth
    // (behind it is its mirror world's, the car's image, which cut the trail above it into blocks), and the echoes and the aura write theirs pushed
    // back, faded ones too, which cut echo-shaped holes in the trail
    // (L361 two sets: the car being left keeps this too: from the flight's first frame uPc is the car reached's, and the trail washed the car left)
    const pN = uCam.add(dN.mul(tN)), nearCar = (c) => float(1).sub(smoothstep(FB_CAR, FB_CAR + 1, length(pN.sub(c))));
    const onCar = select(skyN, float(0), float(1).sub(waterOf(dN, uCam, tN)).mul(max(nearCar(uPc), nearCar(uPc2))));
    // L361 afterimage (his 03:25: "a trail after image on top of the cars, like on the same place like an outline, remove those"): the trail is not
    // laid on the car's own pixels at all. It showed there where it stood more than FB_OCC plus PUSH in front, and that was the car's own past (its path
    // turning toward the eye) laying the car's paint over the car: the red car's livery across its flank, a gold wing over the yellow one's
    // L361 near (his 07:05: "the red streaks ... dont appear on top of the car where they should be on top, made different so that it isnt visible
    // from the OTHER side ... its like its under hte body now"): a DEPTH TEST for the streaks on the car's pixels. A streak texel (its own depth, low:
    // `streak` above) is laid over the body where its point stands FB_OCC nearer the eye than the body's surface there (the near side's tyres), and
    // hidden where the body stands in front (the far side's, seen through the car). Every other trail texel stays off the car (the afterimage).
    // FB_LEAD (m) is that lead: more than a frame's travel (SPEED / 60, ~0.6 m), so the car's own last frames, laid just in front of it, never
    // ghost its livery onto it (seen at 0.15: the roundel doubled, drag d030)
    const FB_LEAD = [0.8, 1.2], FB_FLAT = 0.25;
    const front = smoothstep(FB_LEAD[0], FB_LEAD[1], tN.sub(trD.r)), shown = float(1).sub(onCar.mul(float(1).sub(streak.mul(front))));
    // L361 near (his 07:02: "there should be the reflections of the trail and red streaks on the water"): the trail's image in the water. A pixel of
    // the water (its ray meets y = 0 before the scene's depth) is reflected about the rippled floor's normal there (reflection.js slopeAt, as the
    // sky's mirror is), and the reflected ray is followed up to the trail: from the plane through the car, FB_ITER fixed-point steps each take the
    // trail texel the ray's point projects to and move along the ray to that texel's point; a texel whose point is off the ray gives nothing. The car's
    // image covers it as the car covers the trail (its own past never on the twin, a streak's image where it stands in front of the twin's surface).
    // Laid under the trail itself, by uWM of the trail's own weight (a uniform, so one frame can be drawn with it and without). Only on the water's pixels (If), each sample at level 0 (no derivatives there)
    const uWM = uniform(1.25), mirrored = !slopeAt ? vec4(0, 0, 0, 0) : Fn(() => {
      const o = vec4(0, 0, 0, 0).toVar(), wOn = waterOf(dN, uCam, tN);
      TSL.If(wOn.greaterThan(0.001), () => {
        const tW = uCam.y.div(dN.y.negate().max(1e-4)), Wp = uCam.add(dN.mul(tW)), sl = slopeAt(Wp.xz, tW, float(1));
        const rW = TSL.reflect(dN, normalize(vec3(sl.x.negate(), 1, sl.y.negate()))), onRay = (s) => toUV(uVP, Wp.add(rW.mul(s)));
        // ruled in part (13:48Z, too faint): a texel laid over the water took the water's own depth, so its point lay ON the water and had no image
        // (the trail over the water and the low streaks, the red car's most of all). Such a texel (its point under FB_FLAT m) is taken to stand on
        // the plane through the car, as a texel with no depth of its own is when it is laid; the streak test still reads its own height
        const tOf = (q) => { const h = showD.sample(q).level(0).r, d = ray(uIVP, uCam, q), tP = dot(uPn, uPc.sub(uCam)).div(dot(uPn, d)).clamp(0.1, 1e4);
          return select(uCam.y.add(d.y.mul(h)).lessThan(FB_FLAT), tP, h); };
        let s = dot(uPn, uPc.sub(Wp)).div(dot(uPn, rW).max(0.05)).clamp(0, 80), q = onRay(s);
        for (let i = 0; i < FB_ITER; i++) { s = dot(uCam.add(ray(uIVP, uCam, q).mul(tOf(q))).sub(Wp), rW).clamp(0, 80); q = onRay(s); }
        const hD = showD.sample(q).level(0), Pq = uCam.add(ray(uIVP, uCam, q).mul(tOf(q))), e = length(Pq.sub(Wp.add(rW.mul(s)))), tol = length(Pq.sub(uCam)).mul(0.01).add(0.25);
        const ok = float(1).sub(smoothstep(tol, tol.mul(2), e)).mul(smoothstep(0, 0.05, rW.y)).mul(smoothstep(-0.05, 0.05, Pq.y));
        const onTwin = select(skyN, float(0), nearCar(vec3(uPc.x, uPc.y.negate(), uPc.z)));
        const hY = uCam.y.add(ray(uIVP, uCam, q).y.mul(hD.r)), streakM = float(1).sub(hD.g).mul(float(1).sub(smoothstep(FB_STREAK[0], FB_STREAK[1], hY))), frontM = smoothstep(FB_LEAD[0], FB_LEAD[1], tN.sub(tW.add(s)));
        const trM = show.sample(q).level(0);
        o.assign(vec4(trM.rgb, trM.a.mul(ok).mul(wOn).mul(float(1).sub(onTwin.mul(float(1).sub(streakM.mul(frontM)))))));
      });
      return o; })();
    const under = mix(col.rgb, mirrored.rgb.mul(lum.min(1.2)), mirrored.a.mul(uWM).mul(FB_AMT).mul(float(1).sub(here)).mul(uP));
    return vec4(mix(under, tr.rgb.mul(lum.min(1.2)), tr.a.mul(FB_AMT).mul(float(1).sub(here)).mul(uP).mul(float(1).sub(onFloor)).mul(float(1).sub(billow)).mul(shown)), col.a);
  }
  const V2 = new THREE.Vector2(), P3 = new THREE.Vector3(), Q3 = new THREE.Vector3(), D3 = new THREE.Vector3(), VPn = new THREE.Matrix4(), CAMn = new THREE.Vector3();
  const FB_STEPS = 24, FB_TEXEL = 0.75;   // the most steps a frame; the longest step, in texels of the trail's buffer
  function feedbackStep(dt, camera, slot) {
    if (!fb || !(dt > 0) || capturing) return;
    renderer.getDrawingBufferSize(V2); const w = Math.max(2, V2.x >> 1), h = Math.max(2, V2.y >> 1);
    if (fb.A.width !== w || fb.A.height !== h) { fb.A.setSize(w, h); fb.B.setSize(w, h); } fb.uRes.value.set(w, h);
    P3.set(0, 0.7, 0).applyMatrix4(slot.sg.matrixWorld); fb.uPc.value.copy(P3);
    { let best = null, bp = 0.002; for (const [lr, ls] of leaving) if (lr.pres && lr.pres.value > bp) { bp = lr.pres.value; best = ls; }
      if (best) fb.uPc2.value.set(0, 0.7, 0).applyMatrix4(best.sg.matrixWorld); else fb.uPc2.value.set(0, -1e6, 0); }
    camera.updateMatrixWorld(); VPn.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); CAMn.setFromMatrixPosition(camera.matrixWorld);
    fb.uIVP.value.copy(VPn).invert(); fb.uCam.value.copy(CAMn); fb.uVP.value.copy(VPn);
    if (!fb.kVP) { fb.kVP = VPn.clone(); fb.kCam.copy(CAMn); }   // the first step: the trail is empty, kept in the eye of now
    fb.uHIVP.value.copy(fb.kVP).invert(); fb.uHCam.value.copy(fb.kCam);
    fb.uZ.value.set(...(renderer.coordinateSystem === THREE.WebGPUCoordinateSystem || renderer.reversedDepthBuffer === true ? [1, 0] : [2, -1]));
    fb.uPn.value.copy(fb.uPc.value).sub(CAMn).setY(0).normalize();
    // L361 mirror2 (his streaks, 16:14): the place's travel this frame, laid down in FB_STEPS at most, each under FB_TEXEL of the trail's buffer. One
    // step a frame moved the trail a few texels at once, so each frame left its own copy, a comb of fine lines where the travel should smear; in steps,
    // each one lays this frame's colour again a little further on, and the copies run together into one streak
    { const fw = at && at.mir ? at.mir.fwd : 1, c = Math.cos(slot.sg.rotation.y), s = Math.sin(slot.sg.rotation.y), ux = SPEED * fw * Math.sin(lastPsi) * dt, uz = SPEED * fw * Math.cos(lastPsi) * dt;
      D3.set(ux * c + uz * s, 0, -ux * s + uz * c); }
    P3.copy(fb.uPc.value).project(camera); Q3.copy(fb.uPc.value).add(D3).project(camera);
    const texels = Math.hypot((Q3.x - P3.x) * w / 2, (Q3.y - P3.y) * h / 2), n = Math.min(FB_STEPS, Math.max(1, Math.ceil(texels / FB_TEXEL)));
    fb.uDel.value.copy(D3).divideScalar(n); fb.uKeep.value = Math.exp(-dt / n / FADE); fb.uHueA.value = HUE_RATE * dt / n;
    // every step but the last keeps the trail in the kept eye (the last frame's colour is laid in each one, in that eye); the last takes it to now's
    const keep = renderer.getRenderTarget(), keepM = renderer.getMRT(); renderer.setMRT(null);
    for (let i = 0; i < n; i++) { const last = i === n - 1; fb.uTVP.value.copy(last ? VPn : fb.kVP); fb.uTCam.value.copy(last ? CAMn : fb.kCam);
      fb.prev.value = fb.A.textures[0]; fb.prevD.value = fb.A.textures[1]; renderer.setRenderTarget(fb.B); fb.quad.render(renderer); const t = fb.A; fb.A = fb.B; fb.B = t; }
    renderer.setRenderTarget(keep); renderer.setMRT(keepM); fb.show.value = fb.A.textures[0]; fb.showD.value = fb.A.textures[1]; fb.kVP.copy(VPn); fb.kCam.copy(CAMn); fb.n += n; fb.steps = n; fb.texels = texels;
  }
  function dispose() {
    for (const g of geos) g.dispose();
    for (const m of [glass, steel, crystal, ...carMats]) if (m) m.dispose(); carMats.clear();
    if (fb) { fb.A.dispose(); fb.B.dispose(); fb.mat.dispose(); }
    if (bills) { for (const b of bills) b.piece.dispose(); bills = null; }
  }
  return { sky, shaftOf: RAY === 'shaft' ? catchOf : null, setPresence, dress, attach, release, live: (rec) => leaving.has(rec), leaving: () => [...leaving.keys()], prime, setFrame, frame: () => uFrame.value.clone(), wear, tick, feedback, feedbackStep, dispose, at: () => at, atSlot: () => atSlot,
    cullAll: (on) => { capturing = on; if (at && at.mir) { for (const im of at.mir.echoSets) im.visible = !on; for (const a of at.mir.auraMeshes) a.visible = !on;
      if (at.mir.smoke) for (const st of at.mir.smoke.strips) for (const s of st.meshes) s.visible = !on; }
      if (bills) for (const b of bills) b.piece.show(!on); },   // the env capture: the walls, not the trail or the smoke (L361 two sets: every billows set, a parked one too)
    travel: () => tv, info: () => ({ travel: { speed: SPEED, lag: MLAG, psi: +(tv.psi || 0).toFixed(3), x: +tv.x.toFixed(1), z: +tv.z.toFixed(1) }, K, grow: GROW, smoke: at && at.mir && at.mir.smoke ? { sheets: at.mir.smoke.strips.length, slipDeg: at.mir.slips.map((s) => +(s * 180 / Math.PI).toFixed(1)) } : null, rIn: R_IN, span: SPAN, H, walls: nWalls, glass: glassIms.map((g) => g.im.count), psiDeg: +(PSI * 180 / Math.PI).toFixed(1) }) };
}
