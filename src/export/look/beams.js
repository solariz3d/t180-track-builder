// beams.js: THE SUN IN THE HALL'S AIR, for the game. The hub walks through small cells of lit air (app/home/world/hub/sun_beams.js); a track's script has a pixel's own sum and no more, so here the lit air is a shape with a known
// answer: what stands in the light that falls through the round opening of the slab, and in the light that comes in low from past the lower ring. How long a line of sight is inside that is worked out, not walked.
//
//   hallOf(sizes)      -> { open, band, edge, ceil, deck, ring: [r0, r1, y] }     out of hub/sizes.js hubSizes, for scriptOf
//   scriptOf(hall)     -> the text of SCRIPT: one pass over the picture, by day, only while the eye is near and the hall in view
//   litWay({ eye, to, sun, hall })  -> metres of lit air between two points: the shader's own sum in plain numbers, for a test to hold the shader to
//
// NOT KEPT: the shafts between leaves and round the spiral, for which the shadow itself would have to be asked at every step.
// HOW BRIGHT: the hub's own number, AIR for each metre, times its fall round the sun. A white wall in the sun is as bright as the game's own lightColor, as it is there.
'use strict';
const SCRIPT = 'beams.lua', AIR = 0.025, NEAR = 220;   // AIR: hub/sun.js SUN_AIR. NEAR: m from the hall's edge; from further off it is less than can be seen under the roof
const f = (v) => { if (!Number.isFinite(v)) throw new Error(`beams: ${v} is not a number`); const s = String(+v.toFixed(4)); return /[.e]/.test(s) ? s : `${s}.0`; };
const hallOf = (S) => ({ open: S.openR, band: S.lower.r1, edge: S.edge, ceil: S.ceil, deck: S.deckY, ring: [S.ring.r0, S.ring.r1, S.ring.y0 + S.ring.h / 2] });

// the way along which a line a + b t lies within r of the middle, as [from, to]; from > to where it never does
const within = (a, b, r) => { const A = b[0] * b[0] + b[1] * b[1], B = a[0] * b[0] + a[1] * b[1], C = a[0] * a[0] + a[1] * a[1] - r * r; if (A < 1e-9) return C < 0 ? [-1e9, 1e9] : [1, 0]; const q = B * B - A * C; if (q <= 0) return [1, 0]; const s = Math.sqrt(q); return [(-B - s) / A, (-B + s) / A]; };
const both = (p, q) => [Math.max(p[0], q[0]), Math.min(p[1], q[1])], long = (p) => Math.max(0, p[1] - p[0]);
function litWay({ eye, to, sun, hall: H }) {
  const way = Math.hypot(...to.map((v, k) => v - eye[k])), d = to.map((v, k) => (v - eye[k]) / way), up = Math.max(sun[1], 0.02), lean = [sun[0] / up, sun[2] / up];
  // where the light on its way to a point passes a height: the point, moved by so much
  const at = (y) => [[eye[0] + lean[0] * (y - eye[1]), eye[2] + lean[1] * (y - eye[1])], [d[0] - lean[0] * d[1], d[2] - lean[1] * d[1]]], disc = (y, r) => within(...at(y), r);
  const dy = Math.abs(d[1]) < 1e-5 ? 1e-5 : d[1], y0 = -eye[1] / dy, y1 = (H.ceil - eye[1]) / dy, room = both(both([0, way], [Math.min(y0, y1), Math.max(y0, y1)]), within([eye[0], eye[2]], [d[0], d[2]], H.edge));
  if (!long(room)) return 0; const hole = both(both(room, disc(H.ceil, H.open)), disc(H.deck, H.open)), past = (w) => { const s = both(room, disc(H.ceil, H.band)); return long(w) - long(s); };
  // the upper ring stands in the way of a low sun
  const shade = Math.max(0, long(both(hole, disc(H.ring[2], H.ring[1]))) - long(both(hole, disc(H.ring[2], H.ring[0])))); return long(hole) - shade + past(room);
}
const shaderOf = (H) => `float2 within(float2 a, float2 b, float r) { float A = max(dot(b, b), 1e-9), B = dot(a, b), q = B * B - A * (dot(a, a) - r * r); if (q <= 0) return float2(1, 0); q = sqrt(q); return float2(-B - q, q - B) / A; }
float2 both(float2 p, float2 q) { return float2(max(p.x, q.x), min(p.y, q.y)); }
float len(float2 p) { return max(0.0, p.y - p.x); }
float4 main(PS_IN pin) {
  float4 at = mul(float4(pin.Tex, pin.GetDepth(), 1), gTexToCamera); float3 to = at.xyz / at.w; float way = length(to); float3 d = to / max(way, 0.001);
  float dy = abs(d.y) < 1e-5 ? 1e-5 : d.y; float y0 = -gEye.y / dy, y1 = (${f(H.ceil)} - gEye.y) / dy;
  float2 room = both(both(float2(0, way), float2(min(y0, y1), max(y0, y1))), within(gEye.xz, d.xz, ${f(H.edge)}));
  if (room.y <= room.x) discard;
  float2 b = d.xz - gLean * d.y;
  #define DISC(high, wide) within(gEye.xz + gLean * ((high) - gEye.y), b, wide)
  float2 hole = both(both(room, DISC(${f(H.ceil)}, ${f(H.open)})), DISC(${f(H.deck)}, ${f(H.open)}));
  float lit = len(hole) - max(0.0, len(both(hole, DISC(${f(H.ring[2])}, ${f(H.ring[1])}))) - len(both(hole, DISC(${f(H.ring[2])}, ${f(H.ring[0])})))) + len(room) - len(both(room, DISC(${f(H.ceil)}, ${f(H.band)})));
  if (lit <= 0.02) discard;
  float c = max(dot(d, gSun), 0.0);
  return float4(gLight * (lit * gPower * (0.35 + 0.6 * c + 1.6 * pow(c, 6.0))), 1); }`;
const scriptOf = (H) => `-- written by the track builder: the sun in the air of the hub's hall
local values = { gSun = vec3(0, 1, 0), gEye = vec3(), gLean = vec2(), gLight = rgb(), gPower = 0 }
local pass = { blendMode = render.BlendMode.BlendAdd, depthMode = render.DepthMode.Off, async = true, cacheKey = 1, values = values, shader = [[
${shaderOf(H)}
]] }
local middle, up = vec3(0, ${f(H.ceil / 2)}, 0), 0
local since = 1
function script.update(dt)
  since = since + dt
  if since < 0.5 then return end
  since = 0
  local sun = ac.getSkyFeatureDirection(ac.SkyFeature.Sun)
  up = sun:length() > 0.5 and math.saturate((sun.y - 0.03) / 0.06) or 0
  values.gSun:set(sun)
  values.gLean:set(sun.x / math.max(sun.y, 0.02), sun.z / math.max(sun.y, 0.02))
  values.gPower = ${f(AIR)} * up
end
render.on('main.track.transparent', function ()
  if up <= 0 then return end
  local sim = ac.getSim()
  local eye = sim.cameraPosition
  local off = eye:distance(middle)
  if off > ${f(H.edge + NEAR)} then return end
  -- behind the eye there is nothing to draw
  if off > ${f(H.edge + 5)} and (middle - eye):dot(sim.cameraLook) < -${f(H.edge)} then return end
  values.gEye:set(eye)
  values.gLight:set(sim.lightColor)
  render.fullscreenPass(pass)
end)
`;
module.exports = { SCRIPT, AIR, hallOf, scriptOf, shaderOf, litWay };
