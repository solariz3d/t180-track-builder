// app/home/world/walk/walker.js: THE BODY THAT WALKS ROUND THE HUB: walk, jog, crouch, jump, slide, steps. No three.js, no page, no knowledge of the hub.
// node --test app/test/hub-walk.test.js holds its path to a recorded one.
//
// It is told what there is to stand on as a list of plain solids (metres, y up; an angle is atan2(z, x)):
//   { kind: 'disc', x, z, r, y0, y1 }
//   { kind: 'ring', r0, r1, y0, y1, a0?, sweep? }    middle at 0, 0; without a0 all the way round; y0 and y1 may be (t) => height, t radians on from a0
//   { kind: 'box', x, z, hx, hz, a, y0, y1 }         half sizes along its own axes, the first at angle a
// A solid's top is a floor, its underside a ceiling, its sides a wall; `stand: false`: its top is no floor, and a body on it is moved out at the side.
//
//   createWalker(solids, { back, bound }) -> {
//     spawn({ x, y, z })   put on his feet there, at rest
//     tick(input)          one step of 1/240 s; input { wx, wz, forward, jump, crouch, sprint }: wx, wz the wished direction, length at most 1
//     state()              { x, y, z, vx, vy, vz, mode: 'ground' | 'air' | 'slide', height, crouched, topSpeed, jumps, landings, slides }, y at the feet
//     setSolids(list)
//   }
// bound: m from the middle, or [{ x, z, r }], circles that overlap: he may be wherever one of them has him, and the one that gives him the most room counts.
// Over the last EDGE metres before `bound` the way out grows slow, and he comes to stand there.
// Lost (y under LOST_Y, not a number, or further from the middle than `bound`): put at `back`, or where he was last spawned.
//
// THE ORDER INSIDE A TICK IS PART OF THE FEEL: a jump pressed just before landing goes off before friction has touched the speed; do not reorder.
// THE BODY is an upright cylinder kept PAD from everything, its rims rounded: near an edge the foot sinks round it by up to GLIDE, then lets go at FOOT.
// Two things follow from that and look like slips: standing up beside something needs a little less room than walking there, and the body is then
// moved the last 3 cm clear in one tick; and a step takes the body at least STEP_ON forward, however slowly it is walked up.

export const HZ = 240;
const DT = 1 / HZ, NEVER = 1 << 28;

export const NUM = Object.freeze({
  bodyRadius: 0.35, standHeight: 1.8, crouchHeight: 1.0, maxSlopeDeg: 50, stepHeight: 0.4, stepDown: 0.4,
  walkSpeed: 3, sprintSpeed: 7, sprintBuildTime: 0.6, sprintReleaseTime: 0.25, crouchSpeed: 1.8, groundAccel: 10, groundFriction: 6, stopSpeed: 2.5,
  softCapSpeed: 14, softCapDrag: 3, hardCapSpeed: 20,
  jumpApex: 1.2, jumpTimeToApex: 0.32, fallGravityMult: 1.6, jumpReleaseMult: 0.5, maxFallSpeed: 45, coyoteTime: 0.12, jumpBufferTime: 0.12,
  airWishSpeed: 0.8, airAccel: 2,
  slideMinSpeed: 5, slideBoost: 2, slideCooldown: 1.5, slideFatigueWindow: 3, slideDecelStart: 2, slideDecelEnd: 4, slideDecelRampTime: 2, slideSteerRate: 1.8, slideEndSpeed: 2,
});
const N = NUM, ticks = (s) => Math.round(s * HZ);
const RISE_G = 2 * N.jumpApex / N.jumpTimeToApex ** 2, FALL_G = RISE_G * N.fallGravityMult, JUMP_V = 2 * N.jumpApex / N.jumpTimeToApex;
const COYOTE = ticks(N.coyoteTime), BUFFER = ticks(N.jumpBufferTime), COOLDOWN = ticks(N.slideCooldown), FATIGUE = ticks(N.slideFatigueWindow);

const PAD = 0.02, RIM = 0.02 + PAD;                       // the air kept round the body; how round its rims are, that air included
const R = N.bodyRadius + PAD, CORE = R - RIM;             // how near a wall his middle comes; the flat of the foot
const STEEP = N.maxSlopeDeg * Math.PI / 180, GLIDE = RIM * (1 - Math.cos(STEEP)), FOOT = CORE + RIM * Math.sin(STEEP);
const SLACK = 1e-4, STEP_ON = 0.02, TOUCH = 0.001, PUSH = 0.05, FIT = 0.01;   // an overlap not worth a push; least way onto a step; near enough to stand; most a tick pushes out beyond its own way; overlap allowed when standing up
export const LOST_Y = -3;
const EDGE = 8;   // m

const TAU = 2 * Math.PI, turn = (a) => a - TAU * Math.floor(a / TAU), num = (v, t) => (typeof v === 'function' ? v(t) : v);
const sag = (d) => (d <= CORE ? 0 : RIM - Math.sqrt(Math.max(0, RIM * RIM - (d - CORE) ** 2)));       // how far the foot sinks round an edge d from his middle
const reach = (k) => (k >= RIM ? R : k <= 0 ? 0 : CORE + Math.sqrt(RIM * RIM - (RIM - k) ** 2));     // the body's half width k in from its rim

// The nearest side of a solid seen from (x, z): D metres away (under 0: inside), (NX, NZ) the way out, T the angle its heights are read at.
let D = 0, NX = 0, NZ = 0, T = 0;
function look(s, x, z) {
  if (s.kind === 'box') {
    const c = Math.cos(s.a), n = Math.sin(s.a), dx = x - s.x, dz = z - s.z, u = dx * c + dz * n, v = -dx * n + dz * c;
    const eu = Math.abs(u) - s.hx, ev = Math.abs(v) - s.hz, su = u < 0 ? -1 : 1, sv = v < 0 ? -1 : 1;
    let nu = 0, nv = 0;
    if (eu > 0 && ev > 0) { D = Math.hypot(eu, ev); nu = su * eu / D; nv = sv * ev / D; } else if (eu > ev) { D = eu; nu = su; } else { D = ev; nv = sv; }
    NX = nu * c - nv * n; NZ = nu * n + nv * c; T = 0;
  } else if (s.kind === 'disc') {
    const dx = x - s.x, dz = z - s.z, l = Math.hypot(dx, dz);
    D = l - s.r; NX = l > 0 ? dx / l : 1; NZ = l > 0 ? dz / l : 0; T = 0;
  } else {
    const l = Math.hypot(x, z), ux = l > 0 ? x / l : 1, uz = l > 0 ? z / l : 0;
    const out = l - s.r1, inn = s.r0 > 0 ? s.r0 - l : -Infinity;
    if (out >= inn) { D = out; NX = ux; NZ = uz; } else { D = inn; NX = -ux; NZ = -uz; }
    T = 0;
    if (s.a0 === undefined || s.sweep >= TAU) { if (s.a0 !== undefined) T = turn(Math.atan2(z, x) - s.a0); return; }
    const t = turn(Math.atan2(z, x) - s.a0), past = t > s.sweep, last = past ? t - s.sweep < TAU - t : t > s.sweep / 2;   // which end is nearer
    T = past ? (last ? s.sweep : 0) : t;
    const e = s.a0 + (last ? s.sweep : 0), ex = Math.cos(e), ez = Math.sin(e), side = (last ? 1 : -1) * (z * ex - x * ez), along = x * ex + z * ez;   // side > 0: beyond that end
    if (past) {   // the nearest point of the end's face
      const q = Math.max(s.r0, Math.min(s.r1, along)), px = x - q * ex, pz = z - q * ez;
      D = Math.hypot(px, pz); const f = last ? 1 : -1;
      if (D > 1e-9) { NX = px / D; NZ = pz / D; } else { NX = -ez * f; NZ = ex * f; }
    } else if (along > 0 && D < 0 && side > D) { D = side; const f = last ? 1 : -1; NX = -ez * f; NZ = ex * f; }
  }
}

export function createWalker(solids, { back = null, bound = Infinity } = {}) {
  const rings = Array.isArray(bound) ? bound : bound < Infinity ? [{ x: 0, z: 0, r: bound }] : [];
  let list = [], near = [], home = back;
  let x = 0, y = 0, z = 0, vx = 0, vy = 0, vz = 0, mode = 'air', grounded = false, h = N.standHeight, gx = 0, gz = 0, under = null;   // gx, gz: how the floor underfoot rises; under: the solid it is
  let wasJump = false, wasCrouch = false, airAge = 0, coyote = false, jumpAge = NEVER, canCut = false, justLanded = false, sprint = 0;
  let slideAge = 0, cooldown = 0, sinceBoost = NEVER, tired = 0, jumps = 0, landings = 0, slides = 0;

  // --- the solids round the body ---

  // within WIDE of where he was when they were last sought, and of those the ones a tick can reach: the first is sought again only after a few steps
  const WIDE = 4, REACH = 1;
  let wide = null, wx0 = 0, wz0 = 0;
  const within = (from, m) => from.filter((s) => { look(s, x, z); return D < R + m; });
  function gather() {
    if (!wide || !(Math.hypot(x - wx0, z - wz0) < WIDE - REACH)) { wide = within(list, WIDE); wx0 = x; wz0 = z; }
    near = within(wide, REACH);
  }
  // how deep the body, feet at fy, stands in s from the side; in the air a head just under s is no side: headroom stops it
  let K = 0;
  function depth(s, px, pz, fy, inAir) {
    look(s, px, pz);
    if (D >= R) return 0;
    const top = num(s.y1, T), bot = num(s.y0, T), feet = top - fy, head = fy + h + 2 * PAD - bot;
    if (feet <= (s.stand === false ? 0 : GLIDE) || head <= (inAir ? 0 : GLIDE)) return 0;
    const deep = reach(Math.min(feet, head)) - D;
    if (inAir && head < deep && bot > fy + h / 2) return 0;
    K = feet;
    return Math.max(0, deep);
  }
  // out of every solid, the deepest first; what was met goes into `met`
  const met = [];
  let ox = 0, oz = 0;
  function pushOut(px, pz, fy, inAir, most) {
    let left = most; met.length = 0;
    for (let i = 0; i < 6 && left > 0; i++) {
      let deep = SLACK, nx = 0, nz = 0, k = 0;
      for (const s of near) { const d = depth(s, px, pz, fy, inAir); if (d > deep) { deep = d; nx = NX; nz = NZ; k = K; } }
      if (deep <= SLACK) break;
      const go = Math.min(deep, left); px += nx * go; pz += nz * go; left -= go;
      met.push({ nx, nz, low: k <= N.stepHeight + 1e-6 });
    }
    ox = px; oz = pz;
  }
  const worst = (px, pz, fy, inAir) => near.reduce((m, s) => Math.max(m, depth(s, px, pz, fy, inAir)), 0);
  // the highest floor under the foot between lo and hi, or null; F is the solid
  let F = null;
  function floorAt(px, pz, hi, lo) {
    let best = null; F = null;
    for (const s of near) {
      if (s.stand === false) continue;
      look(s, px, pz);
      if (D >= FOOT) continue;
      const top = num(s.y1, T) - sag(D);
      if (top <= hi && top >= lo && (best === null || top > best)) { best = top; F = s; }
    }
    return best;
  }
  // how far the body can rise at (px, pz): the lowest underside over his middle
  function headroom(px, pz, fy) {
    let room = Infinity;
    for (const s of near) {
      look(s, px, pz);
      const bot = num(s.y0, T);
      if (D < FOOT && bot > fy + h / 2) room = Math.min(room, bot + sag(D) - (fy + h + 2 * PAD));
    }
    return room;
  }
  function slopeOf(s) {
    gx = gz = 0; under = s;
    if (!s || typeof s.y1 !== 'function') return;
    look(s, x, z);
    const e = 1e-4, a = Math.max(0, T - e), b = Math.min(s.sweep ?? TAU, T + e), l2 = x * x + z * z;
    if (!(b > a) || !(l2 > 0)) return;
    const k = (s.y1(b) - s.y1(a)) / (b - a) / l2;
    gx = -z * k; gz = x * k;
  }
  function posture(tall) {
    const want = tall ? N.standHeight : N.crouchHeight;
    if (want > h) {
      for (const s of near) {
        look(s, x, z);
        if (Math.min(N.bodyRadius - D, y + PAD + want - num(s.y0, T), num(s.y1, T) - y - PAD) > FIT) return;   // no room: he stays low
      }
    }
    h = want;
  }

  // --- the speed ---

  const speed = () => Math.hypot(vx, vz), scale = (k) => { vx *= k; vz *= k; };
  const topSpeed = () => N.walkSpeed + (N.sprintSpeed - N.walkSpeed) * sprint;
  function accelerate(dx, dz, wished, accel, most = wished) {   // speed is only held down along the wished way
    const add = most - (vx * dx + vz * dz);
    if (add > 0) { const k = Math.min(accel * wished * DT, add); vx += dx * k; vz += dz * k; }
  }
  function friction() {
    const v = speed();
    if (v > 0) scale(Math.max(v - Math.max(v, N.stopSpeed) * N.groundFriction * DT, 0) / v);
  }
  function airSteer(dx, dz, wished) {
    const before = speed();
    accelerate(dx, dz, wished, N.airAccel, Math.min(wished, N.airWishSpeed));
    const after = speed(), most = Math.max(before, N.airWishSpeed);
    if (after > most) scale(most / after);
  }
  function jump() {
    vy = JUMP_V; mode = 'air'; coyote = false; canCut = true; jumpAge = NEVER; grounded = false; airAge = 0; jumps++;
  }
  function startSlide() {
    mode = 'slide'; slideAge = 0; posture(false); slides++;
    if (cooldown > 0) return;
    tired = sinceBoost <= FATIGUE ? Math.min(tired + 1, 16) : 0;
    const v = speed();
    if (v > 0) scale((v + N.slideBoost / 2 ** tired) / v);
    cooldown = COOLDOWN; sinceBoost = 0;
  }
  function slide(dx, dz, len) {
    slideAge++;
    let v = speed();
    if (v > 0) {
      let hx = vx / v, hz = vz / v;
      if (len > 0.1) {
        const m = N.slideSteerRate * DT, k = Math.max(-m, Math.min(m, hz * dx - hx * dz)), tx = hx + hz * k, tz = hz - hx * k, l = Math.hypot(tx, tz);
        hx = tx / l; hz = tz / l;
      }
      v = Math.max(v - (N.slideDecelStart + (N.slideDecelEnd - N.slideDecelStart) * Math.min(slideAge * DT / N.slideDecelRampTime, 1)) * DT, 0);
      const g = RISE_G * DT / (1 + gx * gx + gz * gz);   // gravity along the slope
      vx = hx * v - gx * g; vz = hz * v - gz * g;
    }
  }

  // --- the move ---

  function wallsTake(all) {   // speed into a wall is gone; a riser he is carried over takes none
    for (const m of met) { if (!all && m.low) continue; const into = vx * m.nx + vz * m.nz; if (into < 0) { vx -= m.nx * into; vz -= m.nz * into; } }
  }
  function settle(px, pz, inAir) {   // px, pz after pushOut; a place worse than the one he had is not taken
    if (worst(px, pz, y, inAir) > Math.max(2 * TOUCH, worst(x, z, y, inAir))) return;
    x = px; z = pz;
  }
  function moveOnGround() {
    let mx = vx * DT, mz = vz * DT;
    const up = (mx * gx + mz * gz) / (1 + gx * gx + gz * gz);
    if (up > 0) { mx -= up * gx; mz -= up * gz; }   // uphill part of the way goes into the height
    if (under) {   // so does the way on to an edge, while the rim of his foot still climbs it
      look(under, x, z);
      const s = Math.max(0, Math.min(1, (D - CORE) / RIM)), into = mx * NX + mz * NZ;
      if (s > 0 && into < 0) { mx -= into * s * s * NX; mz -= into * s * s * NZ; }
    }
    const asked = Math.hypot(mx, mz), x0 = x, z0 = z, y0 = y;
    pushOut(x + mx, z + mz, y, false, asked + PUSH);
    settle(ox, oz, false);
    if (asked > 0 && met.some((m) => m.low && vx * m.nx + vz * m.nz < 0)) {
      const got = Math.max(0, ((x - x0) * mx + (z - z0) * mz) / asked);
      if (got + 1e-4 < asked && stepUp(mx / asked, mz / asked, Math.max(STEP_ON, asked - got)) && y > y0 + 0.005) { grounded = true; return; }
    }
    wallsTake(Math.hypot(x - x0, z - z0) < 0.5 * asked);
    const f = floorAt(x, z, y + GLIDE, y - N.stepDown);
    if (f !== null) { y = f; slopeOf(F); grounded = true; return; }
    mode = 'air'; grounded = false; airAge = 0; coyote = true; canCut = false; slopeOf(null);
  }
  function stepUp(dx, dz, far) {   // up, on, and down again: onto what he walked into
    let most = Math.cos(75 * Math.PI / 180), sx = dx, sz = dz;
    for (const m of met) { const c = -(m.nx * dx + m.nz * dz); if (c > most) { most = c; sx = -m.nx; sz = -m.nz; } }
    const up = Math.min(N.stepHeight, headroom(x, z, y));
    if (up <= 0) return false;
    const kept = met.slice(), restore = () => { met.length = 0; met.push(...kept); return false; };
    pushOut(x + sx * far, z + sz * far, y + up, false, far + PUSH);
    if ((ox - x) * sx + (oz - z) * sz < 0.05 * far || worst(ox, oz, y + up, false) > 2 * TOUCH) return restore();
    const f = floorAt(ox, oz, y + up + 1e-6, y);
    if (f === null || f < y + 1e-4) return restore();
    x = ox; z = oz; y = f; slopeOf(F);
    return true;
  }
  function moveInAir(my) {
    const mx = vx * DT, mz = vz * DT;
    pushOut(x + mx, z + mz, y, true, Math.hypot(mx, mz) + PUSH);
    settle(ox, oz, true);
    wallsTake(true);
    let to = y + my * DT;
    const room = headroom(x, z, y);
    if (to - y > room) { to = y + room; if (vy > 0) vy = 0; }
    const f = floorAt(x, z, y + GLIDE, -Infinity);
    if (f !== null && vy <= 0 && to <= f + TOUCH) {
      y = f; slopeOf(F); vy = 0; mode = 'ground'; grounded = justLanded = true; landings++;
    } else { y = to; grounded = false; }
  }

  // --- the tick ---

  function step({ wx = 0, wz = 0, forward = false, jump: jumpKey = false, crouch = false, sprint: sprintKey = false } = {}) {
    const newJump = jumpKey && !wasJump, newCrouch = crouch && !wasCrouch;
    wasJump = !!jumpKey; wasCrouch = !!crouch;
    const l = Math.hypot(wx, wz), len = Math.min(l, 1) || 0, dx = len > 0 ? wx / l : 0, dz = len > 0 ? wz / l : 0;
    jumpAge = newJump ? 0 : jumpAge + 1; sinceBoost++;
    if (cooldown > 0) cooldown--;
    airAge = grounded ? 0 : airAge + 1;
    const landed = justLanded; justLanded = false;
    sprint = sprintKey && forward && !(mode === 'ground' && h < N.standHeight) ? Math.min(sprint + DT / N.sprintBuildTime, 1) : Math.max(sprint - DT / N.sprintReleaseTime, 0);
    gather();

    if (mode !== 'air' && !grounded) mode = 'air';
    if (mode === 'ground') {
      if (jumpAge <= BUFFER) jump();
      else if (crouch && (newCrouch || landed) && speed() >= N.slideMinSpeed) startSlide();
    } else if (mode === 'slide') {
      if (jumpAge <= BUFFER) jump();
      else if (!crouch || speed() < N.slideEndSpeed) mode = 'ground';
    }
    if (mode === 'air' && newJump && coyote && airAge <= COYOTE) jump();

    let my = 0;
    if (mode === 'ground') {
      posture(!crouch);
      friction();
      const limit = h < N.standHeight ? N.crouchSpeed : topSpeed(), carried = speed();
      accelerate(dx, dz, limit * len, N.groundAccel);
      const v = speed(), most = Math.max(carried, limit);   // a turn never makes him faster than his legs
      if (v > most) scale(most / v);
    } else if (mode === 'slide') slide(dx, dz, len);
    else {
      posture(true);
      if (canCut && vy > 0 && !jumpKey) { vy *= N.jumpReleaseMult; canCut = false; }
      if (len > 0) airSteer(dx, dz, topSpeed() * len);
      const before = vy;
      vy = Math.max(vy - (vy > 0 ? RISE_G : FALL_G) * DT, -N.maxFallSpeed);
      my = (before + vy) / 2;   // the mean of the two makes the height exact
    }
    const v = speed();
    if (v > N.softCapSpeed) scale(Math.min(v - (v - N.softCapSpeed) * N.softCapDrag * DT, N.hardCapSpeed) / v);

    if (rings.length) { const b = roomiest(), ux = x - b.x, uz = z - b.z, l = Math.hypot(ux, uz), out = l > 0 ? (vx * ux + vz * uz) / l : 0, most = Math.max(0, b.r - 1 - l) * N.softCapSpeed / EDGE; if (out > most) { vx -= ux / l * (out - most); vz -= uz / l * (out - most); } }
    if (mode === 'air') moveInAir(my); else moveOnGround();
  }

  const roomiest = () => rings.reduce((a, b) => (b.r - Math.hypot(x - b.x, z - b.z) > a.r - Math.hypot(x - a.x, z - a.z) ? b : a));
  const lost = () => !(y >= LOST_Y) || (rings.length > 0 && !rings.some((b) => Math.hypot(x - b.x, z - b.z) <= b.r)) || !Number.isFinite(vx + vy + vz);
  const w = {
    spawn(p) {
      x = p.x; y = p.y; z = p.z; vx = vy = vz = 0; h = N.standHeight; slopeOf(null);
      wasJump = wasCrouch = coyote = canCut = justLanded = false; airAge = 0; jumpAge = sinceBoost = NEVER; sprint = 0; slideAge = cooldown = tired = 0;
      if (!back) home = { x, y, z };
      gather();
      const f = floorAt(x, z, y + GLIDE, y - TOUCH);
      mode = f === null ? 'air' : 'ground'; grounded = f !== null;
      if (grounded) { y = f; slopeOf(F); }
    },
    tick(input) { step(input); if (lost() && home) w.spawn(home); },
    state: () => ({ x, y, z, vx, vy, vz, mode, height: h, crouched: h < N.standHeight, topSpeed: topSpeed(), jumps, landings, slides }),
    setSolids(l) { list = l.slice(); wide = null; },
  };
  w.setSolids(solids);
  return w;
}
