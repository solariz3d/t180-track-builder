// app/home/world/outside/stars.js: WHERE THE STARS STAND over the hub, by the hub's clock. Pure (no GPU), so node can check it; stars_draw.js draws them.
//
//   readStars(bytes)     assets/sky/stars.bin (made by tools/hub-stars.cjs) -> { n, dir, mag, bv }: each star's place as a unit vector in the sky's own frame
//                        (J2000: x toward right ascension 0, z toward the pole), its magnitude, and its colour as B - V. Brightest first
//   skyTurn(date)        the nine numbers (by rows) that take a place in the sky's frame to a direction in the world, for a date
//   tintOf(bv)           the colour of a star's light, linear, its brightest part 1
//   lightOf(mag)         { peak, wide }: how bright its middle is drawn, and how wide (the size of its soft edge in pixels, on a picture 1440 high)
//
// THE CLOCK as in themes/daylight.js: the PC's clock and date, no place read, so the hour on the clock is taken as Greenwich's hour and the latitude is LAT.
// The world's compass is daylight.js's too: south -z, west +x, up +y.
export const LAT = 45;   // deg north: themes/daylight.js LAT
const D = Math.PI / 180;

export function readStars(bytes) {
  const v = new DataView(bytes.buffer || bytes, bytes.byteOffset || 0, bytes.byteLength);
  if (v.byteLength < 8 || v.getUint32(0, true) !== 0x31525453) throw new Error('stars: not a star list');
  const n = v.getUint32(4, true); if (v.byteLength !== 8 + 6 * n) throw new Error(`stars: ${n} stars named, ${v.byteLength} bytes there`);
  const dir = new Float32Array(3 * n), mag = new Float32Array(n), bv = new Float32Array(n);
  for (let i = 0; i < n; i++) { const at = 8 + 6 * i, ra = v.getUint16(at, true) / 65536 * 360 * D, de = v.getInt16(at + 2, true) / 32767 * 90 * D;
    dir.set([Math.cos(de) * Math.cos(ra), Math.cos(de) * Math.sin(ra), Math.sin(de)], 3 * i); mag[i] = v.getUint8(at + 4) / 255 * 8 - 1.5; bv[i] = v.getUint8(at + 5) / 255 * 2.6 - 0.4; }
  return { n, dir, mag, bv };
}

const times = (a, b) => { const o = new Array(9); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[3 * r + c] = a[3 * r] * b[c] + a[3 * r + 1] * b[3 + c] + a[3 * r + 2] * b[6 + c]; return o; };
const aboutZ = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; }, aboutY = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; };
export function skyTurn(date) {
  if (!(date instanceof Date) || !Number.isFinite(date.getTime())) throw new Error(`stars: not a date (${date})`);
  const ms = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds()), days = (ms - Date.UTC(2000, 0, 1, 12)) / 86400000, T = days / 36525;
  // the pole's slow drift since 2000 (IAU 1976, its first terms): a third of a degree by now
  const sec = D / 3600, drift = times(aboutZ(2306.2181 * T * sec), times(aboutY(-2004.3109 * T * sec), aboutZ(2306.2181 * T * sec)));
  const st = ((280.46061837 + 360.98564736629 * days) % 360) * D, c = Math.cos(st), s = Math.sin(st), f = LAT * D, sf = Math.sin(f), cf = Math.cos(f);   // st: the right ascension that stands due south (sidereal time)
  // toward the meridian a = (c, s, 0), toward west b = (s, -c, 0), toward the pole p: west is +x, up is sin(lat) p + cos(lat) a, north is cos(lat) p - sin(lat) a
  return times([s, -c, 0, cf * c, cf * s, sf, -sf * c, -sf * s, cf], drift);
}

export function tintOf(bv) {
  const b = Math.max(-0.4, Math.min(2, bv)), K = 4600 * (1 / (0.92 * b + 1.7) + 1 / (0.92 * b + 0.62));   // Ballesteros' rule for the heat of a star
  const at = (nm) => 1 / (nm ** 5 * (Math.exp(1.4388e7 / (nm * K)) - 1)), sun = [610, 550, 465].map((nm) => 1 / (nm ** 5 * (Math.exp(1.4388e7 / (nm * 6500)) - 1))), c = [610, 550, 465].map((nm, i) => at(nm) / sun[i]), m = Math.max(...c); return c.map((v) => v / m);
}
// the eye's own range is wider than a screen's: the steps between magnitudes are drawn at 0.62 of their size, and the brightest grow a little instead
export function lightOf(mag) { return { peak: Math.min(3.4, 3 * 10 ** (-0.4 * 0.62 * mag)), wide: 0.72 + 0.62 * Math.max(0, Math.min(1, (2.6 - mag) / 4)) }; }
