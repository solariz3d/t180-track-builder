// num.js: the few functions the engine needs beyond + − × ÷ and sqrt, made from those alone. The language leaves the last bits of
// Math.sin, Math.exp and Math.log to each engine; a saved picture must be the same bytes in every one.
'use strict';

/** [sin, cos] of an angle in degrees; exact at every quarter turn. */
function sincos(deg) {
  let d = deg % 360; if (d < 0) d += 360;
  const q = Math.floor((d + 45) / 90) % 4, x = (d - 90 * Math.floor((d + 45) / 90)) * 0.017453292519943295, x2 = x * x;
  let s = 0, c = 0;
  for (let k = 10; k >= 1; k--) { s = (1 + s) * (-x2 / ((2 * k) * (2 * k + 1))); c = (1 + c) * (-x2 / ((2 * k - 1) * (2 * k))); }
  s = x * (1 + s); c = 1 + c;
  return q === 0 ? [s, c] : q === 1 ? [c, -s] : q === 2 ? [-s, -c] : [-c, s];
}
const LN2 = 0.6931471805599453;
function ln(x) {
  let e = 0; while (x < 0.75) { x *= 2; e--; } while (x >= 1.5) { x /= 2; e++; }
  const t = (x - 1) / (x + 1), t2 = t * t; let s = 0;
  for (let k = 41; k >= 1; k -= 2) s = s * t2 + 1 / k;
  return 2 * t * s + e * LN2;
}
function exp(x) {
  const k = Math.round(x / LN2), r = x - k * LN2; let s = 1;
  for (let i = 18; i >= 1; i--) s = 1 + (s * r) / i;
  for (let i = 0; i < Math.abs(k); i++) s = k > 0 ? s * 2 : s / 2;
  return s;
}
/** x to the power p, for x from 0 to 1 and p over 0. */
const pow = (x, p) => (x <= 0 ? 0 : x >= 1 ? 1 : Math.min(1, exp(p * ln(x))));

module.exports = { sincos, pow };
