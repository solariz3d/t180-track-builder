// app/home/world/themes/daylight.js (L365 O, plan part 6: exo_memory/loop/plan_showroom_carpark_build_2026-12-13.md "Amended on L"): THE SUN AND THE MOON
// BY HIS CLOCK, for the open car park (solar_carpark.js). His 00:32: "day and night cycle for showroom depending on users time". Only the PC's local clock
// and date are read: no location, so the latitude is one constant (LAT) and the clock's hour is taken as the sun's hour (no time zone or longitude
// correction). The moon's age comes from the date alone (a mean synodic month from a known new moon); it is put in the sky by lagging the sun's hour by
// its age, so its lit side faces the sun as the real one does and the phase drawn follows from where the two stand.
// The world's compass (fixed, chosen so the car park's first sun, about 11 deg up in the morning, came in through its -x and -z sides): south -z, west +x,
// north +z, east -x.
//   lightAt(date)  -> { toSun: [x, y, z] unit, elev deg, az deg (from south toward west), day 0..1, sunUp 0..1, low 0..1,
//                       moon: { toMoon, elev, age 0..1, illum 0..1 } }
//   day: 0 at night (the sun 6 deg under), 1 by day (3 deg up); sunUp: the disc itself over the horizon; low: 1 for a sun under 5 deg, 0 over 35 (its warmth)
// A Date that is not a date throws: a sky from NaN would draw black with no word why.
(function () {
'use strict';
const LAT = 45;                       // deg north: a fixed constant (no location is read); the mid-latitudes, where the sun's height swings with the year
const SYNODIC = 29.530588853;         // days, the mean synodic month
const NEW_MOON_JD = 2451550.1;        // 2000-01-06 14:24 UTC, a new moon (Meeus's epoch)
const D = Math.PI / 180;
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function check(date) {
  if (!(date instanceof Date) || !Number.isFinite(date.getTime())) throw new Error(`daylight: not a date (${date})`);
}
// the day of the year, local (0 on 1 January)
function dayOfYear(date) {
  const a = new Date(date.getFullYear(), 0, 1), b = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round((b - a) / 86400000);
}
// a body at hour angle H (deg, 0 at its highest, + after) and declination dec (deg), from LAT: its direction in the world and its height
function place(H, dec) {
  const f = LAT * D, h = H * D, d = dec * D;
  const sinE = Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(h), e = Math.asin(Math.max(-1, Math.min(1, sinE)));
  const A = Math.atan2(Math.sin(h), Math.cos(h) * Math.sin(f) - Math.tan(d) * Math.cos(f));   // from south, + toward west
  const c = Math.cos(e);
  return { dir: [c * Math.sin(A), Math.sin(e), -c * Math.cos(A)], elev: e / D, az: A / D };
}
function moonAge(date) {   // 0 new, 0.5 full
  check(date);
  const jd = date.getTime() / 86400000 + 2440587.5, a = ((jd - NEW_MOON_JD) / SYNODIC) % 1;
  return a < 0 ? a + 1 : a;
}
function lightAt(date) {
  check(date);
  const decAt = (doy) => -23.44 * Math.cos((2 * Math.PI / 365) * (doy + 10)), doy = dayOfYear(date), dec = decAt(doy);
  const hours = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600, H = 15 * (hours - 12);
  const s = place(H, dec), age = moonAge(date), m = place(H - 360 * age, decAt(doy + 365.25 * age));   // the moon on the ecliptic, 360*age ahead of the sun
  return {
    toSun: s.dir, elev: s.elev, az: s.az,
    day: sm(-6, 3, s.elev), sunUp: sm(-0.5, 2.5, s.elev), low: 1 - sm(5, 35, s.elev),
    moon: { toMoon: m.dir, elev: m.elev, age, illum: (1 - Math.cos(2 * Math.PI * age)) / 2 },
  };
}

const api = { LAT, lightAt, moonAge, dayOfYear };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof self !== 'undefined') self.T180Daylight = api;
})();
