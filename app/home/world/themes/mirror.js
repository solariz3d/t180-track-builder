// app/home/world/themes/mirror.js (L361 A, the port; his pick "i think C is the best?" 07:24): MIRROR's SURROUND for the Reflection Point world
// (themes/reflection.js). Carried from B's bench, variant C (lighthouse exo_memory/carry/mirror_c_2026-12-12/mirror.js, sha256 0d4527ec8fbcb59c…), with
// every value at C's defaults. The bench's switches that were off in C (the car's images in the mirrors, the smoke in the mirrors, the tyre smoke, the
// echoes under the water, the mullions, the still place) are not carried; their ids are in the hand-back (handback/p-l361-mirror-A_2026-12-12.md).
//
//   - THE SURROUND: three mirror walls, 16 m tall, close the arrival space into a triangular well round the car. Three mirrors at 60 degrees tile the
//     plane, so the walls run on in three families of parallel glass to the horizon, with steel bars along their tops and crystal seams where they meet.
//   - THE TRAVEL: the car stays still in the frame and the place streams past it at 20 m/s; its travel turns toward where the car points a beat behind
//     (a lag of 3 s), which is the drift. The wheels turn with the travel.
//   - THE SKY: the field of light folded by the same three mirrors (a slow pale kaleidoscope, a prismatic seam where the sky meets its reflection).
//   - THE TRAIL: the car's own past stood where it was, three echoes at 0.15, 0.4 and 0.75 s back (variant B since L361 mirror2), coloured by their age (gold, rose, violet, a cold
//     blue), and an aura round the present car; a screen-space feedback (no zoom, a 1.6 s life) carries the colour of the car's past on the frame.
//
// ONE SURROUND FOR THE WORLD, NOT ONE A CAR (the port's one change of shape): the bench stood MIRROR at one piece in three, and its module kept one
// surround's state. In the hub every car stands in MIRROR, so the walls, the sky's frame and the feedback are built once and stand at the car shown
// (attach(slot, rec), called by reflection.js at the flight's white-out, when neither car is shown); each car keeps its own echoes, aura, wheels and
// past (rec.mir), worn again whenever the core puts another skin or version on it.
//
// mirrorPiece(ctx) -> { sky(d), setPresence(v), dress(slot, rec), attach(slot, rec, fresh), setFrame(x, z, rotY), frame(), wear(slot, group, rec) -> spin,
//   tick(dt, camera, slot, rec), feedback(scenePass, col), feedbackStep(dt, camera, slot), cullAll(on), at(), atSlot(), travel(), info(), dispose() }
import * as STEER from './wheelsteer.js';   // L361 mirror2: where each wheel points (his 16:13)

export function mirrorPiece(ctx) {
  const { THREE, TSL, uT, uFlash, VIEW, GOLD_LOCAL, ABOVE, uFlow, wM, renderer } = ctx;
  const SPEED = 20, MLAG = 3;                                           // m/s; s
  const { Fn, uniform, vec2, vec3, vec4, float, positionWorld, cameraPosition, normalize, dot, length, exp, pow, sin, cos, acos, atan, abs,
    smoothstep, mix, fract, max, min, select, clamp, varying, instanceIndex, positionLocal, normalLocal, positionView, viewZToPerspectiveDepth, cameraNear, cameraFar } = TSL;
  // the trail and the aura stand BEHIND the car in depth (moved along the eye's own ray, so on the screen they are exactly where they stand): the car
  // always covers them, and they show only outside its outline
  const PUSH = 4, behind = (more = 0) => viewZToPerspectiveDepth(positionView.z.sub(more === 0 ? PUSH : more.add(PUSH)), cameraNear, cameraFar);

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
    const sx = min(x, float(W60).sub(x)), sw = el.mul(0.004).add(0.0025);                                // the fold seams, split like light at a mirror's edge
    const seam = vec3(exp(sx.div(sw).pow(2).negate()), exp(sx.sub(0.0035).div(sw).pow(2).negate()), exp(sx.sub(0.007).div(sw).pow(2).negate()));
    col.addAssign(cHue.mul(seam).mul(0.5).mul(smoothstep(0.01, 0.12, el)).mul(float(1).sub(smoothstep(0.5, 0.9, el))));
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
  function dress(slot, rec) { if (!root) build(); rec.mir = null; rec.trail = []; rec.trailT = 0; }
  // the surround stands at this car: in its holder (shown with its presence), the sky and the glass read in its frame (the caller starts its past
  // again on an arrival; an environment capture attaches for a moment and keeps it)
  function attach(slot, rec, fresh = false) {
    if (!root) build();
    if (at && at.mir) at.mir.echo.visible = false;
    const sg = slot.sg; rec.holder.add(root); at = rec; atSlot = slot;
    if (rec.mir) rec.mir.echo.visible = true;
    setFrame(sg.position.x, sg.position.z, sg.rotation.y);
    if (fresh) { rec.trail = []; tv.psi = null; if (rec.mir) rec.mir.thPrev = null; }   // an arrival: the car's past starts here, and its travel from where it points (and its wheels' turn from now)
  }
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
  // one echo every SPACING seconds out to REACH seconds back (7.5 s, 150 m at 20 m/s). His next 'more' or 'less' is one of these two numbers.
  // GROW is the growth an echo, now 0.012 so the last of the 50 is 1.6x, B's growth a second (0.02 at 0.25 s) carried to the new reach.
  const SPACING = 0.15, REACH = 7.5;
  const TIMES = Array.from({ length: Math.round(REACH / SPACING) }, (_, k) => +(SPACING * (k + 1)).toFixed(3)), K = TIMES.length, GROW = 0.012, WAVE = 30;
  const uEA = TIMES.map(() => uniform(1));   // each echo's own fade: one that comes nearer the camera than the car fades, so a long trail cannot tangle over the car facing away
  const ghostMat = (plane) => { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: true, side: THREE.FrontSide });
    const t = varying(float(instanceIndex)).div(Math.max(1, K - 1)), rim = pow(float(1).sub(dot(TSL.normalView, TSL.positionViewDirection).abs()), 1.6);
    m.colorNode = ramp(t).mul(mix(0.70, 1.10, rim));
    const ii = varying(float(instanceIndex)); let ea = float(0); uEA.forEach((u, k) => { ea = ea.add(u.mul(float(1).sub(abs(ii.sub(k)).min(1)))); });
    m.opacityNode = mix(0.78, 0.34, t).mul(rim.mul(0.55).add(0.45)).mul(uP).mul(ea);
    m.depthNode = behind(t.mul(Math.max(1, K - 1) * 1.5).add(1));   // each echo behind the one newer than it: they stack outward by age, the newest nearest the car
    m.clippingPlanes = plane ? [plane] : null; return m; };
  const ghost = ghostMat(ABOVE);
  // the AURA on the present car: a shell a hand's width out, behind it in depth (so a band round its outline), warm, breathing slowly between gold and rose
  const AURA_W = 0.10;
  const auraMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: true });
  { const fr = pow(float(1).sub(dot(TSL.normalView, TSL.positionViewDirection).abs()), 1.3), br = sin(uT.mul(0.9)).mul(0.5).add(0.5);
    auraMat.positionNode = positionLocal.add(normalLocal.mul(AURA_W));
    auraMat.colorNode = mix(vec3(...AGE[0]), vec3(1.0, 0.36, 0.42), br.mul(0.6)).mul(1.1);
    auraMat.opacityNode = float(1).sub(pow(fr, 3)).mul(0.62).mul(uP); auraMat.depthNode = behind(); auraMat.clippingPlanes = [ABOVE]; }

  // ---- wear: a car group put on a slot (the core's wear, each skin and version). Its echoes and aura are built once a group; its wheels are found
  // from the car's own node tree. Returns the wheels' turn as a position function for the car's materials (or null) ----
  function wear(slot, group, rec) {
    if (rec.mir && rec.mir.group === group) return rec.mir.spin;
    if (rec.mir) unwear(rec);
    const meshes = group.children.filter((o) => o.isMesh);
    // THE WHEELS (L361 mirror2: his 16:05, 16:07, 16:13 and 16:32, "each t-180 has different wheel assembly to get correct for the wheels turning without
    // ruining the design of how they should turn"). Where each piece hangs is read from the car's own node tree, as AC animates it (kn5car.js
    // assemblyOf; world.js puts it on the geometry as aWheel and on the group as userData.assembly): what hangs under a corner's WHEEL_ dummy spins about
    // that dummy's own axle and turns with the corner's steer; what hangs under its SUSP_ or HUB_ dummy (the swivel, the mount) turns with the steer and
    // never spins; the body does neither. A corner turns about one vertical axis, through its hub's origin (else its suspension's, else its wheel's), so
    // its pieces stay together. A corner with no WHEEL_ dummy falls back to the drum rule (classify, from the tyres) for that corner only, and says so
    // (corners[k].from). Each wheel has its own steer and roll (wheelsteer.js; set in tick), read by the car's materials, its twin, echoes and aura
    const cs = cornersOf(group, meshes);
    let spin = null, uSpin = null, uYaw = null, ghostC = ghost, auraC = auraMat; const uM = TIMES.map(() => uniform(new THREE.Matrix4()));
    if (cs) {
      uSpin = [0, 1, 2, 3].map(() => uniform(0)); uYaw = [0, 1, 2, 3].map(() => uniform(0));
      spin = wheelFn(cs, uSpin, uYaw);
      // an echo is drawn from the raw position, its wheels moved, then stood by its own matrix: three stands an instance BEFORE a material's position
      // function, so the wheels must be moved first (each of the K matrices is the instance's own, kept in uM by tick)
      ghostC = ghost.clone(); const ii = float(instanceIndex), raw = spin(TSL.attribute('position', 'vec3'), false);
      const stood = uM.map((u) => u.mul(vec4(raw, 1)).xyz);
      ghostC.positionNode = stood.slice(0, -1).reduceRight((acc, p, k) => select(ii.lessThan(k + 0.5), p, acc), stood[stood.length - 1]);
      auraC = auraMat.clone(); auraC.positionNode = spin(positionLocal.add(normalLocal.mul(AURA_W)));
    }
    // the trail: one instanced mesh per car mesh, K echoes, above the water
    const echo = new THREE.Group(); echo.visible = rec === at; slot.sg.add(echo); const echoSets = [];
    for (const o of meshes) { const im = new THREE.InstancedMesh(o.geometry, ghostC, K); im.frustumCulled = false; im.renderOrder = 10; echo.add(im); echoSets.push(im); }
    const auraMeshes = []; for (const o of meshes) { const a = new THREE.Mesh(o.geometry, auraC); a.renderOrder = 11; o.add(a); auraMeshes.push(a); }
    const fwd = cs ? cs.fwd : 1, rs = cs ? cs.C.map((c) => [c.piv[0] + group.position.x, c.piv[1] + group.position.z]) : null;   // each corner's steer axis from the turn's centre
    rec.mir = { group, echo, echoSets, auraMeshes, cs, fwd, rs, spin, uSpin, uYaw, uM, ghostC, auraC, yaws: null, thPrev: null, off: group.position.clone() };
    rec.trailT = rec.trailT || 0; rec.trail = [];
    return spin;
  }
  // the four corners (LF, RF, LR, RR from the tree; the drum's quadrants when the car has no tree): each its wheel's centre w, axle, radius r, steer
  // axis piv ([x, z]) and where it came from ('tree', 'drum', or null: nothing hangs there, and its uniforms move nothing); fwd, the side the nose is
  // on (+1 along +z); diag, the drum rule's sorting when it ran. null when nothing turns
  function cornersOf(group, meshes) {
    const as = group.userData.assembly, tree = Array.isArray(as) && as.length === 4 && meshes.length && meshes.every((o) => o.geometry.attributes.aWheel) ? as : null;
    const C = [0, 1, 2, 3].map((k) => { const a = tree && tree[k]; if (!a || !a.wheel) return null; const ax = a.wheel.axis, sg = ax[0] < 0 ? -1 : 1;   // every axle one way, so every wheel rolls one way
      return { w: a.wheel.o.slice(), axis: ax.map((x) => x * sg), r: a.wheel.r, piv: [a.pivot[0], a.pivot[2]], from: 'tree' }; });
    let wh = null, diag = null;
    const missing = [0, 1, 2, 3].filter((k) => !C[k]);
    if (missing.length) {
      wh = findWheels(meshes);
      if (wh) {   // the tyres' quadrants the tree's wheels stand in are taken; each corner with no WHEEL_ dummy takes one that is left
        const used = new Set(); for (const c of C) if (c) { let best = -1, bd = Infinity; wh.C.forEach((d, q) => { const x = Math.hypot(d.c[0] - c.w[0], d.c[2] - c.w[2]); if (x < bd) { bd = x; best = q; } }); used.add(best); }
        const free = [0, 1, 2, 3].filter((q) => !used.has(q)), map = [-1, -1, -1, -1];
        missing.forEach((k, i) => { const q = free[i]; if (q === undefined) return; map[q] = k; const d = wh.C[q], a = tree && tree[k];   // a carrier the tree has keeps its own pivot
          C[k] = { w: d.c.slice(), axis: [1, 0, 0], r: d.r, piv: a && a.pivot ? [a.pivot[0], a.pivot[2]] : [d.c[0], d.c[2]], from: 'drum' }; });
        diag = meshes.map((o) => classify(o.geometry, wh, map));
      }
    }
    if (C.every((c) => !c)) return null;
    for (let k = 0; k < 4; k++) if (!C[k]) C[k] = { w: [0, 0, 0], axis: [1, 0, 0], r: 1, piv: [0, 0], from: null };
    const fwd = tree ? ((C[0].w[2] + C[1].w[2]) / 2 >= (C[2].w[2] + C[3].w[2]) / 2 ? 1 : -1) : wh.fwd;
    return { C, fwd, diag };
  }
  // the four wheels from the tyres (the core gives a tyre roughness 0.88): per quadrant the axle's centre, radius and half width; the narrower pair is
  // the front, which gives the nose's side (fwd). null when the car has no four. Only for a corner with no WHEEL_ dummy
  function findWheels(meshes) {
    const tyres = meshes.filter((o) => o.material && o.material.roughness === 0.88); if (!tyres.length) return null;
    const P = []; for (const o of tyres) { const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i++) P.push([a.getX(i), a.getY(i), a.getZ(i)]); }
    const mid = (k) => { let lo = Infinity, hi = -Infinity; for (const p of P) { lo = Math.min(lo, p[k]); hi = Math.max(hi, p[k]); } return (lo + hi) / 2; }, mx = mid(0), mz = mid(2);
    const C = [0, 1, 2, 3].map((q) => { const b = [[Infinity, -Infinity], [Infinity, -Infinity], [Infinity, -Infinity]]; let n = 0;
      for (const p of P) if ((p[0] > mx) === !!(q & 1) && (p[2] > mz) === !!(q & 2)) { n++; for (let k = 0; k < 3; k++) { b[k][0] = Math.min(b[k][0], p[k]); b[k][1] = Math.max(b[k][1], p[k]); } }
      return n ? { c: b.map((x) => (x[0] + x[1]) / 2), r: (b[1][1] - b[1][0]) / 2, hw: (b[0][1] - b[0][0]) / 2, n } : null; });
    if (!C.every(Boolean)) return null;
    const wFront = C[2].hw + C[3].hw, wBack = C[0].hw + C[1].hw;   // q & 2: the +z pair
    return { C, mx, mz, fwd: wFront < wBack ? 1 : (wFront > wBack ? -1 : 1), key: JSON.stringify(C.map((c) => [...c.c, c.r, c.hw].map((x) => +x.toFixed(4)))) };
  }
  // THE DRUM RULE, for a corner with no WHEEL_ dummy: each vertex's part in the wheels, into the attribute aWheel (1 + k the wheel of corner k, 5 + k its
  // mount), for the tyre quadrants map names (map[q] = k, or -1 to leave): a piece wholly inside the quadrant's drum is the wheel; a small piece partly
  // inside it, beside the wheel, its mount. Pieces are the geometry's connected parts (by its triangles, and by vertices at one place, which a mesh
  // splits at its seams). A piece the tree placed in a wheel, or in another corner, is left as it is; one the tree hung under this corner's carrier may
  // be its wheel (a car with SUSP_xx and no WHEEL_xx hangs the wheel there), and is kept the carrier when it is not. Kept on the geometry, once a set
  // of wheels and a map
  const DRUM_X = 0.03, DRUM_R = 0.02, MOUNT_PAD = 0.25, MOUNT_UP = 3;   // m; m; m round the wheel a mount stays within; its top, in radii above the axle
  function classify(geo, wh, map) {
    const key = wh.key + '|' + map.join(',');
    if (geo.userData.aWheelOf === key) return geo.userData.aWheelDiag;
    const pos = geo.attributes.position, n = pos.count, idx = geo.index, par = new Int32Array(n), had = geo.attributes.aWheel ? geo.attributes.aWheel.array : null;
    for (let i = 0; i < n; i++) par[i] = i;
    const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; }, join = (a, b) => { a = find(a); b = find(b); if (a !== b) par[a] = b; };
    if (idx) for (let t = 0; t + 2 < idx.count; t += 3) { join(idx.getX(t), idx.getX(t + 1)); join(idx.getX(t), idx.getX(t + 2)); }
    else for (let t = 0; t + 2 < n; t += 3) { join(t, t + 1); join(t, t + 2); }
    const at = new Map(); for (let i = 0; i < n; i++) { const k = Math.round(pos.getX(i) * 1e4) + ',' + Math.round(pos.getY(i) * 1e4) + ',' + Math.round(pos.getZ(i) * 1e4); const j = at.get(k); if (j === undefined) at.set(k, i); else join(i, j); }
    const parts = new Map();
    for (let i = 0; i < n; i++) { const r = find(i); let p = parts.get(r); if (!p) parts.set(r, p = { lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity], n: 0, all: true, any: false, placed: false });
      const v = [pos.getX(i), pos.getY(i), pos.getZ(i)]; p.n++; if (had && had[i]) (p.tags || (p.tags = new Set())).add(had[i]); for (let k = 0; k < 3; k++) { p.lo[k] = Math.min(p.lo[k], v[k]); p.hi[k] = Math.max(p.hi[k], v[k]); } }
    for (const p of parts.values()) { const cx = (p.lo[0] + p.hi[0]) / 2, cz = (p.lo[2] + p.hi[2]) / 2; p.q = (cx > wh.mx ? 1 : 0) + (cz > wh.mz ? 2 : 0);
      p.placed = !!p.tags && [...p.tags].some((h) => h < 4.5 || map[p.q] !== h - 5); }
    const drum = (i, C) => { const dy = pos.getY(i) - C.c[1], dz = pos.getZ(i) - C.c[2], R = C.r + DRUM_R; return Math.abs(pos.getX(i) - C.c[0]) <= C.hw + DRUM_X && dy * dy + dz * dz <= R * R; };
    for (let i = 0; i < n; i++) { const p = parts.get(find(i)), inside = drum(i, wh.C[p.q]); p.all = p.all && inside; p.any = p.any || inside; }
    const near = (p) => { const C = wh.C[p.q]; return p.lo[0] >= C.c[0] - C.hw - MOUNT_PAD && p.hi[0] <= C.c[0] + C.hw + MOUNT_PAD && p.lo[2] >= C.c[2] - C.r - MOUNT_PAD && p.hi[2] <= C.c[2] + C.r + MOUNT_PAD
      && p.lo[1] >= C.c[1] - C.r - DRUM_R && p.hi[1] <= C.c[1] + MOUNT_UP * C.r; };
    const d = { n, wheel: 0, mount: 0, refused: [] };
    for (const p of parts.values()) { const k = map[p.q]; p.cls = null; if (p.placed || k < 0) continue;
      p.cls = p.all ? 1 + k : (p.any && near(p) ? 5 + k : null); if (p.cls) { if (p.cls > 4) d.mount++; else d.wheel++; }
      else if (p.any) { const C = wh.C[p.q], f = (a, b) => [+a.toFixed(2), +b.toFixed(2)];   // touched a drum, too big or too far to be its mount: kept on the car, and listed
        d.refused.push({ q: p.q, n: p.n, x: f(p.lo[0] - C.c[0], p.hi[0] - C.c[0]), y: f(p.lo[1] - C.c[1], p.hi[1] - C.c[1]), z: f(p.lo[2] - C.c[2], p.hi[2] - C.c[2]), r: +C.r.toFixed(2) }); } }
    const cls = new Float32Array(n); for (let i = 0; i < n; i++) { const c = parts.get(find(i)).cls; cls[i] = c === null ? (had ? had[i] : 0) : c; }
    geo.setAttribute('aWheel', new THREE.BufferAttribute(cls, 1)); geo.userData.aWheelOf = key; geo.userData.aWheelDiag = d;
    return d;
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
    if (m.ghostC !== ghost) m.ghostC.dispose(); if (m.auraC !== auraMat) m.auraC.dispose();
    for (const a of m.auraMeshes) a.removeFromParent();
    rec.mir = null;
  }

  // ---- each frame: the travel, the place streamed past, the trail along the path ----
  const S1 = new THREE.Vector3(), PS = [0, 0, 0, 0], tv = { psi: null, x: 0, z: 0 };
  const PC = new THREE.Vector3(), PE = new THREE.Vector3(), sm = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  const WMAX = 14;   // rad/s: the wheels' cap (a 30 fps clip strobes above it)
  // the car's state `ago` seconds back, from its own record [t, angle, x, z, travel]; before the record began it went straight on
  const past = (rec, ago, o) => { const h = rec.trail, t = rec.trailT - ago, fw = rec.mir ? rec.mir.fwd : 1;
    if (t <= h[0][0]) { const e = h[0], b = e[0] - t; o[0] = e[1]; o[1] = e[2] - SPEED * fw * Math.sin(e[4]) * b; o[2] = e[3] - SPEED * fw * Math.cos(e[4]) * b; o[3] = e[4]; return o; }
    let lo = 0, hi = h.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (h[m][0] > t) hi = m; else lo = m; }
    const p = h[lo], q = h[hi], f = q[0] === p[0] ? 1 : Math.min(1, (t - p[0]) / (q[0] - p[0]));
    o[0] = p[1] + (q[1] - p[1]) * f; o[1] = p[2] + (q[2] - p[2]) * f; o[2] = p[3] + (q[3] - p[3]) * f; o[3] = p[4] + (q[4] - p[4]) * f; return o; };
  let lastPsi = 0;
  // each wheel points along the way its own contact patch moves (the travel plus the car's turn, his drag included: omega is the drawn angle's rate),
  // slewed as the servo slews (wheelsteer.js), and rolls at its speed along where it points
  function steerWheels(m, th, dt) {
    const omega = m.thPrev === null ? 0 : (th - m.thPrev) / dt; m.thPrev = th; const lag = tv.psi - th, ys = m.yaws || [null, null, null, null];
    m.yaws = m.rs.map((r, q) => { const t = STEER.target({ speed: SPEED, fwd: m.fwd, lag, omega, r }), y = STEER.slew(ys[q], t.yaw, dt), a = y === null ? 0 : y;
      m.uYaw[q].value = a; m.uSpin[q].value += Math.max(-WMAX, Math.min(WMAX, m.fwd * (t.vx * Math.sin(a) + t.vz * Math.cos(a)) / m.cs.C[q].r)) * dt;
      return y; });
    m.omega = omega;
  }
  function tick(dt, camera, slot, rec) {
    if (!rec || !root || rec !== at) return; uP.value = rec.pres.value; const m = rec.mir;
    const held = !(dt > 0), th = slot.angle, fw = m ? m.fwd : 1;
    if (tv.psi === null) tv.psi = th;
    if (!held) { tv.psi += (th - tv.psi) * (1 - Math.exp(-dt / MLAG)); tv.x += SPEED * fw * Math.sin(tv.psi) * dt; tv.z += SPEED * fw * Math.cos(tv.psi) * dt;
      if (m && m.cs) steerWheels(m, th, dt);
      rec.trailT += dt; }
    if (!held || !rec.trail.length) { rec.trail.push([rec.trailT, th, tv.x, tv.z, tv.psi]); const keep = Math.max(TIMES[K - 1], R_CARS / WAVE) + 1; while (rec.trail.length > 2 && rec.trail[1][0] < rec.trailT - keep) rec.trail.shift(); }
    else rec.trail[rec.trail.length - 1][1] = th;   // a still: the car stands at the angle it was set to
    // the place, streamed: the lattice stands where the travel puts it, modulo its own translations
    const [xr, zr] = reduce(tv.x, tv.z);
    root.position.set(-xr, 0, -zr); uShift.value.set(xr, zr);
    if (uFlow) { const c = Math.cos(slot.sg.rotation.y), s = Math.sin(slot.sg.rotation.y); uFlow.value.set(tv.x * c + tv.z * s, -tv.x * s + tv.z * c); }
    for (const { im, y0 } of glassIms) { let n = 0;
      for (const w of glassList) { if (Math.abs(w.off - (w.n[0] * xr + w.n[1] * zr)) > R_GLASS + 8) continue;
        Qt.setFromAxisAngle(Y, Math.atan2(w.n[0], w.n[1])); M5.compose(V0.set(w.n[0] * w.off, y0, w.n[1] * w.off), Qt, S0.set(w.len, 1, 1)); im.setMatrixAt(n++, M5); }
      im.count = n; im.instanceMatrix.needsUpdate = true; }
    // the trail: each echo where the car WAS in the place, at the angle it had then
    if (m && m.echoSets.length) { camera.updateMatrixWorld(); S1.set(0, 0.7, 0).applyMatrix4(slot.sg.matrixWorld); const dCar = S1.distanceTo(camera.position);
      // L361 trail: the fade is lifted. An echo fades where it would tangle, nearer than the car AND over it on screen, or within a few metres of the lens;
      // before, every echo 1.5 m nearer than the car went, which cut a trail running towards the camera a car length back.
      PC.set(0, 0.7, 0).applyMatrix4(slot.sg.matrixWorld).project(camera); const asp = camera.aspect || 1;
      for (let k = 1; k <= K; k++) { const s = 1 + GROW * k; past(rec, TIMES[k - 1], PS);
        S1.set(PS[1] - tv.x, 0.7, PS[2] - tv.z).applyMatrix4(slot.sg.matrixWorld); const dE = S1.distanceTo(camera.position), near = sm(1.5, 4.5, dCar - dE);
        PE.copy(S1).project(camera); const over = 1 - sm(0.25, 0.5, Math.hypot((PE.x - PC.x) * asp, PE.y - PC.y));
        uEA[k - 1].value = (1 - near * over) * sm(2, 6, dE);
        M5.makeTranslation(PS[1] - tv.x, 0, PS[2] - tv.z).multiply(RY.makeRotationY(PS[0])).multiply(M4.makeScale(s, s, s)).multiply(OFF.makeTranslation(m.off.x, m.off.y, m.off.z));
        for (const im of m.echoSets) im.setMatrixAt(k - 1, M5); m.uM[k - 1].value.copy(M5); }
      for (const im of m.echoSets) { im.instanceMatrix.needsUpdate = true; im.visible = !capturing; } }
    lastPsi = tv.psi;
  }
  const setPresence = (v) => { wM.value = v; };

  // ---- the FEEDBACK: a screen-space loop. A trail buffer at half size: each frame it takes the last frame's coloured things (the car, its echoes;
  // not the white and grey of the place), and keeps the trail it had, moved with the place's travel, turned a little round the hue circle (towards the
  // cold end) and faded. The frame is laid over the trail: the trail shows only where this frame is not itself coloured ----
  const ZR = 0, FADE = 16, HUE_RATE = 0.8, FB_AMT = 0.8;   // variant B: no zoom, a 16 s life since L361 trail (his 17:09 '10x further'; B's was 1.6 s, his 16:04 'the recursive trail is too spread out'; C's was 2.6 s); rad/s hue; strength
  let fb = null;
  function feedback(scenePass, col) {
    const rt = () => new THREE.RenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false });
    const A = rt(), B = rt(), prev = TSL.texture(A.texture), src = TSL.texture(scenePass.getTexture('output')), show = TSL.texture(A.texture);
    const uZoom = uniform(1), uKeep = uniform(1), uHueA = uniform(0), uC = uniform(new THREE.Vector2(0.5, 0.5));
    // the trail streams with the place. Each pixel is taken back onto a plane through the car square to the view, moved by the place's travel this
    // frame, and projected again: there the trail was a frame ago (toward the camera it grows, away it shrinks, across it slides)
    const uVP = uniform(new THREE.Matrix4()), uIVP = uniform(new THREE.Matrix4()), uCam = uniform(new THREE.Vector3()), uPn = uniform(new THREE.Vector3(0, 0, 1)), uPc = uniform(new THREE.Vector3()), uDel = uniform(new THREE.Vector3());
    const reproj = (q) => { const w = uIVP.mul(vec4(q.x.mul(2).sub(1), float(1).sub(q.y.mul(2)), 0.5, 1)), dir = w.xyz.div(w.w).sub(uCam), t = dot(uPn, uPc.sub(uCam)).div(dot(uPn, dir));
      const c = uVP.mul(vec4(uCam.add(dir.mul(t)).add(uDel), 1)); return vec2(c.x.div(c.w).mul(0.5).add(0.5), float(0.5).sub(c.y.div(c.w).mul(0.5))); };
    const satOf = (s) => { const hi = max(s.r, max(s.g, s.b)), lo = min(s.r, min(s.g, s.b)); return { hi, w: smoothstep(0.30, 0.65, float(1).sub(lo.div(hi.max(1e-3)))) }; };
    const step = Fn(() => {
      const uv = TSL.uv(), old = prev.sample(uC.add(reproj(uv).sub(uC).mul(uZoom))).toVar();
      const ax = vec3(0.57735), c = cos(uHueA), sn = sin(uHueA), v = old.rgb;   // the hue turned about the grey axis
      const turned = v.mul(c).add(TSL.cross(ax, v).mul(sn)).add(ax.mul(dot(ax, v)).mul(float(1).sub(c)));
      const s = src.sample(uv).rgb, S = satOf(s), sN = s.div(S.hi.max(1e-3)).clamp(0, 1), a = old.a.mul(uKeep), na = max(a, S.w);
      return vec4(mix(turned.max(0), sN, S.w.div(na.max(1e-3)).clamp(0, 1)), na); })();
    const mat = new THREE.NodeMaterial(); mat.fragmentNode = step; const quad = new THREE.QuadMesh(mat);
    fb = { A, B, prev, show, quad, mat, uZoom, uKeep, uHueA, uC, uVP, uIVP, uCam, uPn, uPc, uDel, n: 0 };
    const tr = show.sample(TSL.screenUV), here = satOf(col.rgb).w, lum = dot(col.rgb, vec3(0.30, 0.59, 0.11));
    return vec4(mix(col.rgb, tr.rgb.mul(lum.min(1.2)), tr.a.mul(FB_AMT).mul(float(1).sub(here)).mul(uP)), col.a);
  }
  const V2 = new THREE.Vector2(), P3 = new THREE.Vector3(), Q3 = new THREE.Vector3(), D3 = new THREE.Vector3();
  const FB_STEPS = 24, FB_TEXEL = 0.75;   // the most steps a frame; the longest step, in texels of the trail's buffer
  function feedbackStep(dt, camera, slot) {
    if (!fb || !(dt > 0) || capturing) return;
    renderer.getDrawingBufferSize(V2); const w = Math.max(2, V2.x >> 1), h = Math.max(2, V2.y >> 1);
    if (fb.A.width !== w || fb.A.height !== h) { fb.A.setSize(w, h); fb.B.setSize(w, h); }
    P3.set(0, 0.7, 0).applyMatrix4(slot.sg.matrixWorld); fb.uPc.value.copy(P3); P3.project(camera); fb.uC.value.set(P3.x * 0.5 + 0.5, 0.5 - P3.y * 0.5);
    camera.updateMatrixWorld(); fb.uVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); fb.uIVP.value.copy(fb.uVP.value).invert(); fb.uCam.value.setFromMatrixPosition(camera.matrixWorld);
    fb.uPn.value.copy(fb.uPc.value).sub(fb.uCam.value).setY(0).normalize();
    // L361 mirror2 (his streaks, 16:14): the place's travel this frame, laid down in FB_STEPS at most, each under FB_TEXEL of the trail's buffer. One
    // step a frame moved the trail a few texels at once, so each frame left its own copy, a comb of fine lines where the travel should smear; in steps,
    // each one lays this frame's colour again a little further on, and the copies run together into one streak
    { const fw = at && at.mir ? at.mir.fwd : 1, c = Math.cos(slot.sg.rotation.y), s = Math.sin(slot.sg.rotation.y), ux = SPEED * fw * Math.sin(lastPsi) * dt, uz = SPEED * fw * Math.cos(lastPsi) * dt;
      D3.set(ux * c + uz * s, 0, -ux * s + uz * c); }
    P3.copy(fb.uPc.value).project(camera); Q3.copy(fb.uPc.value).add(D3).project(camera);
    const texels = Math.hypot((Q3.x - P3.x) * w / 2, (Q3.y - P3.y) * h / 2), n = Math.min(FB_STEPS, Math.max(1, Math.ceil(texels / FB_TEXEL)));
    fb.uDel.value.copy(D3).divideScalar(n); fb.uZoom.value = Math.exp(-ZR * dt / n); fb.uKeep.value = Math.exp(-dt / n / FADE); fb.uHueA.value = HUE_RATE * dt / n;
    const keep = renderer.getRenderTarget();
    for (let i = 0; i < n; i++) { fb.prev.value = fb.A.texture; renderer.setRenderTarget(fb.B); fb.quad.render(renderer); const t = fb.A; fb.A = fb.B; fb.B = t; }
    renderer.setRenderTarget(keep); fb.show.value = fb.A.texture; fb.n += n; fb.steps = n; fb.texels = texels;
  }
  function dispose() {
    for (const g of geos) g.dispose();
    for (const m of [glass, steel, crystal, ghost, auraMat]) m.dispose();
    if (fb) { fb.A.dispose(); fb.B.dispose(); fb.mat.dispose(); }
  }
  return { sky, setPresence, dress, attach, setFrame, frame: () => uFrame.value.clone(), wear, tick, feedback, feedbackStep, dispose, at: () => at, atSlot: () => atSlot,
    cullAll: (on) => { capturing = on; if (at && at.mir) { for (const im of at.mir.echoSets) im.visible = !on; for (const a of at.mir.auraMeshes) a.visible = !on; } },   // the env capture: the walls, not the trail
    travel: () => tv, info: () => ({ travel: { speed: SPEED, lag: MLAG, psi: +(tv.psi || 0).toFixed(3), x: +tv.x.toFixed(1), z: +tv.z.toFixed(1) }, K, grow: GROW, rIn: R_IN, span: SPAN, H, walls: nWalls, glass: glassIms.map((g) => g.im.count), psiDeg: +(PSI * 180 / Math.PI).toFixed(1) }) };
}
