// app/home/world/themes/wheelsteer.js (L361 A): where each of a T-180's four wheels points, for the Reflection Point (themes/mirror.js). Pure numbers,
// no three. His 16:13: "the wheels should follow the auto spin, but also in real time to the users right click turn, making the wheels move relative to
// where the car is going and where the wheels turn too". How a T-180's wheels work (the lighthouse research note on how the car works, 2026-11-27
// "How it turns"): each hub hangs from its own swivel body, the servo allows -180 to +180 degrees a wheel and slews at 200 degrees a second, and each
// wheel is held along its own slip, so each points the way its own contact patch moves. So the steer is PER WHEEL:
//
//   in the car's own frame (x across, z along the nose's axis; the turn about +y), a wheel at r = (rx, rz) from the turn's centre moves at
//     v = the travel (speed along the travel, which lags the body by `lag` = travel - body angle) + omega x r = (s sin lag + omega rz, s cos lag - omega rx)
//   (s = speed x fwd, fwd the side the nose is on: +1 when it points along +z, -1 along -z), and it points along v: yaw = atan2(fwd vx, fwd vz), the
//   angle a turn about +y takes the nose's direction (0, fwd) onto v. Under HOLD_SPEED it keeps the angle it had; it slews at SLEW at most, wrapped to
//   [-pi, pi).
//
//   target({ speed, fwd, lag, omega, r }) -> { yaw, v, vx, vz } one wheel's aim, its velocity in the car's frame and its speed (m/s); yaw null when v is under HOLD_SPEED
//   slew(cur, to, dt) -> yaw                                  the servo: from cur toward to, at most SLEW * dt, the short way; cur null takes to at once
//   step(yaws, { speed, fwd, lag, omega, rs, dt }) -> yaws    all four, each held when it has nowhere to point (rs: the four centres from the turn's)
//   wrap(a)                                                   a in [-pi, pi)
export const SLEW = 200 * Math.PI / 180;   // rad/s: the servo's slew (as the car's own steering script sets it)
export const HOLD_SPEED = 0.5;             // m/s: slower than this, a wheel has no way it is going, and keeps its angle

export const wrap = (a) => a - 2 * Math.PI * Math.floor((a + Math.PI) / (2 * Math.PI));

export function target({ speed, fwd, lag, omega, r }) {
  for (const [k, x] of Object.entries({ speed, fwd, lag, omega, rx: r && r[0], rz: r && r[1] })) if (!Number.isFinite(x)) throw new Error(`WHEEL_STEER: ${k} is not a number`);
  const s = speed * fwd, vx = s * Math.sin(lag) + omega * r[1], vz = s * Math.cos(lag) - omega * r[0], v = Math.hypot(vx, vz);
  return { yaw: v < HOLD_SPEED ? null : wrap(Math.atan2(fwd * vx, fwd * vz)), v, vx, vz };
}

export function slew(cur, to, dt) {
  if (to === null || to === undefined) return cur;
  if (cur === null || cur === undefined) return wrap(to);
  const d = wrap(to - cur), m = SLEW * Math.max(0, dt);
  return wrap(cur + Math.max(-m, Math.min(m, d)));
}

export function step(yaws, { speed, fwd, lag, omega, rs, dt }) {
  return rs.map((r, q) => { const t = target({ speed, fwd, lag, omega, r }); return slew(yaws ? yaws[q] : null, t.yaw, dt); });
}
