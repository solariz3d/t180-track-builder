// style.js: THE HUB'S AIR AS A WEATHER STYLE OF THE SHADERS PATCH: its sun, sky, haze, low dust and tone, in a folder of its own for extension/weather/<name>.
//
//   gather()          -> what the hub's own files say (table.js), as one object
//   styleOf(said)     -> [{ name, data }]   weather.lua, air.lua (the numbers), sky.fx, haze.fx, tone.fx, manifest.ini, stars.dds (starfield.js), milkyway.dds and soft.dds (the hub's own), credits.txt
//   shaders(said)     -> { air, night, sky, haze, tone }   the shader texts; air is what sky and haze share, night the moon and the stars. Written so that a page can draw them too: nothing in either but sums, and
//                        STAR_AT(x, y) and MILKY_AT(uv), which whoever draws them says
//
// A STYLE IS THE PLAYER'S OWN SETTING (cfg/extension/weather_fx.ini, [BASIC] IMPLEMENTATION), read when the game starts; a track cannot ask for one. Whoever opens the world with it sets that one
// value and puts it back. The player's picture filter is left as it is: a style may do its own last pass (ac.onPostProcessing), and this one does.
// EVERYTHING IS IN THE HUB'S OWN MEASURE OF LIGHT: the scene's brightness is left at 1, so what the last pass reads is what the hub's own last pass would read. The game's shaders give back litBy(ambient)
// of the sky's light and litBy(diffuse) of the sun's (look/rules.js), so both are handed over that much weaker.
// THE HAZE is laid by a pass of our own over the finished track, from the depth of the picture, by the hub's own sum (outside/desert.js hazeOnly, outside/dust.js). The patch's own fog is put out.
'use strict';
const fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');
const T = require('./table.js'), { fieldOf, SIDE } = require('./starfield.js'), { WORLD: WORN, GLOW, LAMPS, litBy } = require('../look/rules.js'), WORLD = path.join(__dirname, '../../../app/home/world');

async function gather() {
  const S = await import(pathToFileURL(path.join(WORLD, 'outside/sky.js')).href), text = (f) => fs.readFileSync(path.join(WORLD, f), 'utf8'), from = (t, word) => { const i = t.indexOf(word); if (i < 0) throw new Error(`air: no ${word}`); return t.slice(i, t.indexOf('\n', i) + 1); };
  const stars = await import(pathToFileURL(path.join(WORLD, 'outside/stars.js')).href), drawn = text('outside/stars_draw.js'), asset = (f) => fs.readFileSync(path.join(WORLD, 'assets/sky', f)), glow = text('roadside/index.js'), sky = text('outside/sky.js'), desert = from(text('outside/desert.js'), 'export const HAZE_H'), dust = from(text('outside/dust.js'), 'export const DUST'), veil = from(sky, 'VEIL = {'), day = text('themes/daylight.js'), sun = from(text('hub/sun.js'), 'NIGHT_EV = '), n = T.numbersIn;
  if (!/FINISH_PICK = 'none'/.test(text('themes/og.js'))) throw new Error('air: the hub has a finish now, which this curve has not');   // its last pass is the plain curve: no bloom, no grade
  return { sky: T.airOf(S), moon: S.MOON, stars: S.STARS, dusk: S.TODS.dusk.night, ground: n(from(sky, 'const GROUND'), 'GROUND'), spill: n(from(sky, 'SPILL = '), 'SPILL'), veilDusk: n(veil, 'dusk'), veilNight: n(veil, 'night'), hazeH: n(desert, 'HAZE_H'), haze: n(desert, 'HAZE'),
    dust: Object.fromEntries(['high', 'thick', 'near', 'plain', 'sand', 'size', 'far'].map((k) => [k, n(dust, k)])), lat: n(day, 'LAT'), synodic: n(day, 'SYNODIC'), newMoon: n(day, 'NEW_MOON_JD'), nightEv: n(sun, 'NIGHT_EV'), milky: n(from(drawn, 'MILKY = '), 'MILKY'), softTop: n(from(drawn, 'SOFT_TOP = '), 'SOFT_TOP'), lampPower: n(from(glow, 'const POWER = '), 'POWER'),
    field: fieldOf(stars, asset('stars.bin')), milkyway: asset('milkyway.dds'), soft: asset('soft.dds'), credit: JSON.parse(asset('manifest.json')).files.map((q) => `${q.file.replace('stars.bin', 'stars.dds')}: ${q.author}, ${q.licence}, ${q.source}${q.changes ? ' (' + q.changes + ')' : ''}`) };
}

const f = (v) => { const s = String(v); return /[.e]/.test(s) ? s : s + '.0'; }, v3 = (a) => `float3(${a.map(f).join(', ')})`;
function shaders(A) {
  const D = A.dust;
  // what the hub's outside/sky.js airNodes, desert.js skyWith and dust.js say, sum for sum. The clouds are of the hub's kind and spread, on a noise of our own: they do not stand where the hub's stand
  const air = `
float a_hash(float3 p) { p = frac(p * 0.1031); p += dot(p, p.yzx + 33.33); return frac((p.x + p.y) * p.z); }
float a_noise(float3 p) { float3 i = floor(p), q = p - i; q = q * q * (float3(3.0, 3.0, 3.0) - 2.0 * q);
  float a = lerp(lerp(a_hash(i), a_hash(i + float3(1.0, 0.0, 0.0)), q.x), lerp(a_hash(i + float3(0.0, 1.0, 0.0)), a_hash(i + float3(1.0, 1.0, 0.0)), q.x), q.y);
  float b = lerp(lerp(a_hash(i + float3(0.0, 0.0, 1.0)), a_hash(i + float3(1.0, 0.0, 1.0)), q.x), lerp(a_hash(i + float3(0.0, 1.0, 1.0)), a_hash(i + float3(1.0, 1.0, 1.0)), q.x), q.y);
  return lerp(a, b, q.z) * 2.0 - 1.0; }
float3 a_glow(float3 d) { float cs = max(dot(d, gSky), 0.0); return gGlow * (pow(cs, 9.0) * 0.55 + pow(cs, 90.0) * 1.4); }
float3 a_plain(float3 d) { float3 veil = lerp(${v3(A.veilDusk)} * min(gNight, ${f(A.dusk)}), ${v3(A.veilNight)}, max(gNight - ${f(A.dusk)}, 0.0) / ${f(1 - A.dusk)});
  return lerp(gHor, gHorSun, pow(saturate(dot(d, gSky) * 0.5 + 0.5), 4.0)) + veil * exp(max(d.y, 0.0) * -14.0); }
float3 a_hor(float3 d) { return a_plain(d) + a_glow(d); }
float3 a_dustColour(float3 d) { float c = max(dot(d, gSky), 0.0); return ${v3(D.sand)} * (gAmb * 0.85 + gSun * (0.13 + pow(c, 6.0) * 0.42)); }
float a_toward(float3 d) { return pow(saturate(dot(d, gSky) * 0.5 + 0.5), 3.0) * 0.9 + 0.65; }
float3 a_dustSky(float3 c, float3 d, float eyeY) { float way = min(${f(D.high)} / max(d.y, 0.0005), ${f(D.far)}); return lerp(c, a_dustColour(d), 1.0 - exp(way * exp(max(eyeY, -15.0) / -${f(D.high)}) * -${f(D.thick)} * a_toward(d))); }
float3 a_sky(float3 d, float eyeY, float3 band) {
  float el = d.y, cs = max(dot(d, gSky), 0.0), nK = smoothstep(0.6, 1.0, gNight);
  float3 c = lerp(a_plain(d), gZen, pow(smoothstep(0.0, 0.55, el), 0.7)) + a_glow(d) + gGlow * (smoothstep(0.99975, 0.9999, cs) * gDisc);
  float2 q = float2(d.x, d.z) / (max(el, 0.0) + 0.09) * 0.55;
  float n = a_noise(float3(q * 1.1, 1.7)) * 0.55 + a_noise(float3(q * 2.7, 4.1)) * 0.3 + a_noise(float3(q * 6.3, 8.3)) * 0.15;
  float cover = smoothstep(0.38, 0.62, n) * smoothstep(0.01, 0.12, el) * 0.85, rim = (1.0 - smoothstep(0.2, 0.5, n)) * pow(cs, 3.0);
  float3 cloud = lerp(gCShade, gCLit, cs * 0.6 + 0.4) + gGlow * (rim * 0.8);
  c = lerp(c, lerp(cloud, float3(0.012, 0.016, 0.026), nK), cover) + band * (smoothstep(0.02, 0.3, el) * (1.0 - cover) * nK);
  c = lerp(c, a_hor(d), 1.0 - smoothstep(0.0, 0.012, el));
  return a_dustSky(c, d, eyeY); }
float a_between(float y0, float y1) { float dy = y1 - y0; return abs(dy) < 0.01 ? exp(-y0) : (exp(-y0) - exp(-y1)) / dy; }
float4 a_haze(float3 eye, float3 to) {
  float way = length(to); float3 d = to / max(way, 0.001), P = eye + to;
  float hK = a_between(max(eye.y, 0.0) / ${f(A.hazeH)}, max(P.y, 0.0) / ${f(A.hazeH)}) * ${f(A.haze)} * ${f(D.plain)}, h = 1.0 - exp(-way * gFogK * hK), k = 0.0;
  if (way > ${f(D.near)}) { float2 q = P.xz / ${f(D.size)}; float n = a_noise(float3(q * 4.0, 2.0)) * 0.325 + a_noise(float3(q * 9.0, 5.0)) * 0.175 + 0.5, thick = smoothstep(0.36, 0.66, n) * 1.5 + 0.30;
    k = 1.0 - exp(-a_between(max(eye.y, -15.0) / ${f(D.high)}, max(P.y, -15.0) / ${f(D.high)}) * (way - ${f(D.near)}) * ${f(D.thick)} * thick * a_toward(d)); }
  return float4(a_hor(d) * (h * (1.0 - k)) + a_dustColour(d) * k, 1.0 - (1.0 - h) * (1.0 - k)); }
`;
  // the moon in its phase (hub/sun.js moonOn), and the stars: a soft dot of so many pixels each, in the light of stars.js. gStarX, Y, Z: the three ways of the sky's own frame, told in the world
  const night = `
float3 a_frame(float3 d) { return float3(dot(gStarX, d), dot(gStarY, d), dot(gStarZ, d)); }
float2 a_spot(float3 q) { return float2(atan2(q.y, q.x) / 6.2831853, acos(clamp(q.z, -1.0, 1.0)) / 3.1415927); }
float3 a_moon(float3 c, float3 d) {
  float cm = dot(d, gMoon); float3 o = d - gMoon * cm; float rho = length(o) / 0.012, disc = (1.0 - smoothstep(0.92, 1.0, rho)) * step(0.0, cm);
  float3 n = o / 0.012 - gMoon * sqrt(max(1.0 - rho * rho, 0.0)); float lit = smoothstep(-0.03, 0.08, dot(n, gSky)), up = smoothstep(-0.02, 0.03, d.y) * (1.0 - gDay * 0.8), seas = a_noise(n * 2.1) * 0.22 + 0.9, near = max(cm, 0.0);
  return c + (float3(0.85, 0.88, 0.95) * ((lit * seas * 1.7 + 0.02) * disc) + float3(0.42, 0.5, 0.7) * ((pow(near, 1400.0) * 0.22 + pow(near, 60.0) * 0.02) * gIllum * (1.0 - disc))) * up; }
float3 a_dots(float3 q, float3 ex, float3 ey, float wider) {
  float3 a = abs(q); float side = 0.0; float2 at; float m;
  if (a.x >= a.y && a.x >= a.z) { side = q.x > 0.0 ? 0.0 : 1.0; m = a.x; at = q.yz; } else if (a.y >= a.z) { side = q.y > 0.0 ? 2.0 : 3.0; m = a.y; at = q.xz; } else { side = q.z > 0.0 ? 4.0 : 5.0; m = a.z; at = q.xy; }
  float2 cell = floor((at / m * 0.5 + 0.5) * ${f(SIDE)} + 0.5); float3 sum = float3(0.0, 0.0, 0.0); float xx = max(dot(ex, ex), 1e-12), yy = max(dot(ey, ey), 1e-12);
  for (int k = 0; k < 4; k++) { float4 box = STAR_AT(int(side) * ${SIDE + 2} + int(cell.x) + (k == 1 || k == 3 ? 1 : 0), int(cell.y) + (k > 1 ? 1 : 0)); int first = int(box.x), many = int(box.y);
    for (int i = 0; i < many; i++) { int t = (first + i) * 2; int row = t / ${A.field.width}; int col = t - row * ${A.field.width}; float4 s = STAR_AT(col, row), look = STAR_AT(col + 1, row); float3 way = s.xyz - q; float2 px = float2(dot(way, ex) / xx, dot(way, ey) / yy); float w = s.w * wider; sum += look.xyz * exp(-dot(px, px) / (2.0 * w * w)); } }
  return sum; }
float a_clear(float3 d) { float2 q = float2(d.x, d.z) / (max(d.y, 0.0) + 0.09) * 0.55; float n = a_noise(float3(q * 1.1, 1.7)) * 0.55 + a_noise(float3(q * 2.7, 4.1)) * 0.3 + a_noise(float3(q * 6.3, 8.3)) * 0.15; return (1.0 - smoothstep(0.38, 0.62, n) * smoothstep(0.01, 0.12, d.y) * 0.85) * smoothstep(0.6, 1.0, gNight); }
`;
  const curve = `
float3 a_tone(float3 c) {
  c = c * (gExposure / 0.6);
  c = float3(dot(c, float3(0.59719, 0.35458, 0.04823)), dot(c, float3(0.07600, 0.90834, 0.01566)), dot(c, float3(0.02840, 0.13383, 0.83777)));
  c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
  c = saturate(float3(dot(c, float3(1.60475, -0.53108, -0.07367)), dot(c, float3(-0.10208, 1.10813, -0.00605)), dot(c, float3(-0.00327, -0.07276, 1.07602))));
  float3 low = c * 12.92, up = 1.055 * pow(max(c, float3(0.0031308, 0.0031308, 0.0031308)), float3(0.4166667, 0.4166667, 0.4166667)) - 0.055, s = step(float3(0.0031308, 0.0031308, 0.0031308), c);
  return lerp(low, up, s); }
`;
  return { air, night, curve,
    sky: `${air}
#define STAR_AT(x, y) txStars.Load(int3(x, y, 0))
#define MILKY_AT(uv) txMilky.SampleLevel(samLinearSimple, uv, 0).rgb
${night}
float4 main(PS_IN pin) { float3 d = normalize(mul(float4(pin.Tex, 1, 1), gTexToCamera).xyz), q = a_frame(d), ex = ddx(q), ey = ddy(q), band = 0;
  if (gNight > 0.6) band = MILKY_AT(a_spot(q)) * gMilky;
  float3 c = a_moon(a_sky(d, gEye.y, band), d);
  if (gNight > 0.6 && gSharp > 0) c += a_dots(q, ex, ey, gSharp) * (a_clear(d) * smoothstep(0.03, 0.25, d.y) * (1.0 - smoothstep(0.9984, 0.99988, dot(d, gKey))));
  return float4(c, 1.0); }
`,
    haze: `${air}
float4 main(PS_IN pin) { float depth = pin.GetDepth(); if (depth == 1) discard; float4 at = mul(float4(pin.Tex, depth, 1), gTexToCamera); return a_haze(gEye, at.xyz / at.w); }
`,
    tone: `${curve}
float4 main(PS_IN pin) { return float4(a_tone(max(txInput.SampleLevel(samPointClamp, pin.Tex, 0).rgb, 0)) + pin.GetDithering(), 1.0); }
` };
}

// the game's script. LAMPS brings a lamp of the written tracks to the hub's lamp: with it the ground right under a street lamp has the same light in both (look/rules.js, off a picture of the game by night).
// A track written before its lamps were given in this measure (COLOR ..., 12) is some four times too bright under them. The glow of lit glass is the patch's own base style's, brought to a scene of brightness 1
const SCRIPT = `-- written by the track builder: the hub's own sun, sky, haze and tone. The numbers are in air.lua, the sums in sky.fx, haze.fx and tone.fx
local A = require 'air'
local Sim = ac.getSim()
local LAMPS, GLOW_NIGHT, GLOW_DAY = ${+LAMPS.toFixed(4)}, ${f(GLOW.night)}, ${f(GLOW.day)}   -- LAMPS: worked out in the builder's look/rules.js from a picture of the game by night

ac.useLinearColorSpace(true, 100)
ac.setBrightnessMult(1)
ac.setOverallSkyBrightnessMult(1)
ac.setSkyBrightnessMult(1)
ac.setHDRToLDRConversionHints(1, 0.4545, 1)
ac.setWhiteReferencePoint(1)
ac.setLambertGamma(1)
ac.setFresnelGamma(1)
ac.setReflectionEmissiveBoost(1)
ac.setWeatherLightsRangeFactor(1)
ac.setWeatherLightsMultiplier(1)
ac.setBaseAmbientColor(rgb(0, 0, 0))
ac.adjustTrackVAO(1, 0, 1)
ac.setFogAlgorithm(ac.FogAlgorithm.New)
ac.setFogBlend(0)
ac.setSkyFogMultiplier(0)
ac.setCloudShadowMaps(false)
ac.setTrackHeatFactor(0)
ac.setShadows(ac.ShadowsState.On)

local function smooth(a, b, x) local t = math.min(1, math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) end

-- a body's place in the sky, by the hub's rule: the clock's hour is the sun's hour, one latitude, south -z and west +x
local function place(hour, dec)
  local f, h, d = math.rad(A.lat), math.rad(hour), math.rad(dec)
  local e = math.asin(math.max(-1, math.min(1, math.sin(f) * math.sin(d) + math.cos(f) * math.cos(d) * math.cos(h))))
  local a = math.atan2(math.sin(h), math.cos(h) * math.sin(f) - math.tan(d) * math.cos(f))
  return { math.cos(e) * math.sin(a), math.sin(e), -math.cos(e) * math.cos(a) }, math.deg(e)
end
-- the whole day since 1970 by the clock of the game, its place in its own year, and the days since noon of 1 January 2000
local function dayOf(seconds, stamp)
  local n = math.floor((stamp - seconds) / 86400 + 0.5)
  local y = math.floor(1970 + n / 365.2425)
  local function first(year) local a = year - 1; return 365 * (year - 1970) + math.floor(a / 4) - math.floor(a / 100) + math.floor(a / 400) - 477 end
  if n < first(y) then y = y - 1 elseif n >= first(y + 1) then y = y + 1 end
  return n - first(y), n + seconds / 86400 - 10957.5
end
-- the sky's own frame over the hub, by the hub's rule (outside/stars.js skyTurn): the world's three ways, told in that frame
local function times(a, b) local o = {}; for r = 0, 2 do for c = 0, 2 do o[3 * r + c + 1] = a[3 * r + 1] * b[c + 1] + a[3 * r + 2] * b[c + 4] + a[3 * r + 3] * b[c + 7] end end; return o end
local function aboutZ(a) local c, s = math.cos(a), math.sin(a); return { c, -s, 0, s, c, 0, 0, 0, 1 } end
local function aboutY(a) local c, s = math.cos(a), math.sin(a); return { c, 0, s, 0, 1, 0, -s, 0, c } end
function SkyTurn(days)
  local sec, T = math.rad(1) / 3600, days / 36525
  local drift = times(aboutZ(2306.2181 * T * sec), times(aboutY(-2004.3109 * T * sec), aboutZ(2306.2181 * T * sec)))
  local st = math.rad((280.46061837 + 360.98564736629 * days) % 360)
  local c, s, sf, cf = math.cos(st), math.sin(st), math.sin(math.rad(A.lat)), math.cos(math.rad(A.lat))
  return times({ s, -c, 0, cf * c, cf * s, sf, -sf * c, -sf * s, cf }, drift)
end
local function decAt(day) return -23.44 * math.cos((2 * math.pi / 365) * (day + 10)) end

-- the sky's numbers for a height of the sun, straight between two rows
local function airAt(el)
  local u = math.min(#A.rows - 1, math.max(0, (el - A.from) / A.step))
  local i = math.min(#A.rows - 2, math.floor(u))
  local t, a, b, out, o = u - i, A.rows[i + 1], A.rows[i + 2], {}, 0
  for _, q in ipairs(A.fields) do
    local v = {}
    for k = 1, q[2] do v[k] = a[o + k] * (1 - t) + b[o + k] * t end
    out[q[1]] = q[2] == 1 and v[1] or v
    o = o + q[2]
  end
  return out
end

-- the light of an hour: which body gives it, how strong, and what the sky adds. seconds of the day, and the game's count of seconds for the day and the moon's age
function LightOf(seconds, stamp)
  local day, days = dayOf(seconds, stamp)
  local hour = 15 * (seconds / 3600 - 12)
  local sunDir, el = place(hour, decAt(day))
  local age = ((stamp / 86400 + 2440587.5 - A.newMoon) / A.synodic) % 1
  local moonDir, moonEl = place(hour - 360 * age, decAt(day + 365.25 * age))
  local full = (1 - math.cos(2 * math.pi * age)) / 2 * smooth(0, 10, moonEl)
  local k, light, dir = airAt(el), {}, sunDir
  if el > -1 then
    local up = smooth(-0.5, 2.5, el)
    for i = 1, 3 do light[i] = k.sunCol[i] * k.oSun * up end
  else
    local s = full * smooth(-1, -8, el)
    for i = 1, 3 do light[i] = A.moon[i] * s end
    dir = moonDir
    local dark = (1 - full) * smooth(-1, -8, el)
    for i = 1, 3 do k.oAmb[i] = k.oAmb[i] + A.stars[i] * dark end
  end
  return { el = el, sun = sunDir, dir = dir, light = light, sky = k, day = smooth(-6, 3, el), moon = moonDir, illum = (1 - math.cos(2 * math.pi * age)) / 2, date = day, days = days, lamps = smooth(0.35, 0.8, k.night) }
end

local shared = { gSky = vec3(0, 1, 0), gSun = rgb(), gHor = rgb(), gHorSun = rgb(), gZen = rgb(), gGlow = rgb(), gAmb = rgb(), gCLit = rgb(), gCShade = rgb(), gDisc = 0, gFogK = 0, gNight = 0, gEye = vec3() }
local night = { gMoon = vec3(0, 1, 0), gKey = vec3(0, 1, 0), gStarX = vec3(1, 0, 0), gStarY = vec3(0, 1, 0), gStarZ = vec3(0, 0, 1), gIllum = 0, gDay = 1, gMilky = A.milky, gSharp = 1 }
for k, v in pairs(shared) do night[k] = v end
local skyPass = { blendMode = render.BlendMode.Opaque, depthMode = render.DepthMode.ReadOnly, depth = 1e4, shader = 'sky.fx', textures = { txStars = 'stars.dds', txMilky = 'milkyway.dds' }, values = night, async = true, cacheKey = 1 }
local hazePass = { blendMode = render.BlendMode.BlendPremultiplied, depthMode = render.DepthMode.Off, shader = 'haze.fx', values = shared, async = true, cacheKey = 2 }
local tonePass = { blendMode = render.BlendMode.Opaque, depthMode = render.DepthMode.Off, shader = 'tone.fx', textures = { txInput = 'dynamic::pp::hdr' }, values = { gExposure = 1 }, async = true, cacheKey = 3 }

local last, told = -1e9, false
local function set(c, v, by) c:set(v[1] * by, v[2] * by, v[3] * by) end
local sunLight, below, above, toward = rgb(), rgb(), rgb(), vec3()
local function follow()
  local now = ac.getDaySeconds()
  if math.abs(now - last) < 10 then return end
  last = now
  local L = LightOf(now, Sim.timestamp)
  local k, back = L.sky, {}
  -- the ground's light from below: in the shade, where it counts, little of the ground close by is in the sun
  for i = 1, 3 do back[i] = A.ground[i] * (L.light[i] * math.max(L.dir[2], 0) * A.spill + k.oAmb[i]) end
  set(sunLight, L.light, 1 / A.diffuse)
  -- the hub gives a face the sky's light by how far it looks up and the ground's by how far down, half of each to one that stands. The game gives any face the first light here, three quarters of it to
  -- one that stands, and the second by how far up it looks: so the first is two thirds of both, never more than the sky, and what looks up gets the sky whole
  local round, over = {}, {}
  for i = 1, 3 do round[i] = math.min(k.oAmb[i], (k.oAmb[i] + back[i]) * 2 / 3); over[i] = k.oAmb[i] - round[i] end
  set(below, round, 1 / A.ambient)
  set(above, over, 1 / A.ambient)
  toward:set(L.dir[1], math.max(L.dir[2], 0.02), L.dir[3])
  ac.setLightDirection(toward)
  ac.setLightColor(sunLight)
  ac.setSpecularColor(sunLight)
  ac.setSunSpecularMultiplier(1)
  ac.setAmbientColor(below)
  ac.setDistantAmbientColor(below, 20000)
  ac.setExtraAmbientColor(above)
  ac.setExtraAmbientDirection(vec3(0, 1, 0))
  ac.setEmissiveMultiplier(GLOW_NIGHT + (GLOW_DAY - GLOW_NIGHT) * L.day)
  ac.setAiHeadlightsSuggestion(1 - L.day)
  shared.gSky:set(L.sun[1], L.sun[2], L.sun[3])
  set(shared.gSun, L.light, 1)
  for to, from in pairs({ gHor = 'hor', gHorSun = 'horSun', gZen = 'zen', gGlow = 'glow', gAmb = 'oAmb', gCLit = 'cLit', gCShade = 'cShade' }) do set(shared[to], k[from], 1) end
  shared.gDisc, shared.gFogK, shared.gNight = k.disc, k.fogK, k.night
  night.gDisc, night.gFogK, night.gNight, night.gIllum, night.gDay = k.disc, k.fogK, k.night, L.illum, L.day
  night.gMoon:set(L.moon[1], L.moon[2], L.moon[3])
  night.gKey:set(L.dir[1], L.dir[2], L.dir[3])
  -- a colour's way through the sky's frame: the columns of the turn
  local t = SkyTurn(L.days)
  night.gStarX:set(t[1], t[4], t[7]); night.gStarY:set(t[2], t[5], t[8]); night.gStarZ:set(t[3], t[6], t[9])
  ac.setWeatherLightsMultiplier2(LAMPS * A.lampPower * L.lamps)
  tonePass.values.gExposure = 2 ^ (A.nightEv * (1 - L.day))
  if not told then
    told = true
    ac.log(string.format('t180b air: day %d (the game says %d), %.2f h, the sun at %.2f degrees, the moon at %.2f and %.2f full, lamps %.3f', L.date, ac.getDayOfTheYear(), now / 3600, L.el, math.deg(math.asin(L.moon[2])), L.illum, LAMPS * A.lampPower * L.lamps))
  end
end

function script.update(dt) follow() end
-- the window has sharp stars; what mirrors the sky has them soft, as in the hub: sharp dots would break up in it
function script.renderSky(pass)
  local main = pass == render.PassID.Main
  night.gEye:set(Sim.cameraPosition)
  night.gSharp = main and math.max(1, Sim.windowHeight / 1440) or 0
  night.gMilky = main and A.milky or A.milky * A.softTop
  skyPass.textures.txMilky = main and 'milkyway.dds' or 'soft.dds'
  render.fullscreenPass(skyPass)
end
function script.renderTrack() shared.gEye:set(Sim.cameraPosition); render.fullscreenPass(hazePass) end
ac.enableRenderCallback(render.PassID.All, render.PassID.None, render.PassID.Main)
-- the last pass, in place of the player's picture filter while this style runs. Until its shader is ready the filter does the picture, as it would without us
ac.onPostProcessing(function () return render.fullscreenPass(tonePass) and true or nil end)
follow()
`;
const MANIFEST = `[ABOUT]
NAME = T-180 hub air
AUTHOR = T-180 Track Builder
VERSION = 0.3
DESCRIPTION = The hub's own sun, sky, haze and tone, for the hub's world.

[CORE]
LINEAR_COLOR_SPACE_HINT = 1
LINEAR_COLOR_SPACE_SHOWROOM = 0
LINEAR_COLOR_SPACE_PREVIEWS = 0
LINEAR_COLOR_SPACE_WITHOUT_POSTPROCESSING = 0

[COMPATIBILITY]
DISABLE_WHITE_REF_POINT_FIX = 1
`;
function styleOf(A) {
  const S = shaders(A), { sky } = A, L = T.luaOf;
  const numbers = `-- written by the track builder out of the hub's own files\nreturn {\n  from = ${L(sky.from)}, step = ${L(sky.step)}, fields = ${L(Object.entries(sky.fields).map(([k, n]) => [k, n]))},\n  lat = ${L(A.lat)}, synodic = ${L(A.synodic)}, newMoon = ${L(A.newMoon)}, nightEv = ${L(A.nightEv)}, milky = ${L(A.milky)}, softTop = ${L(A.softTop)}, lampPower = ${L(A.lampPower)}, moon = ${L(A.moon)}, stars = ${L(A.stars)}, ground = ${L(A.ground)}, spill = ${L(A.spill)},\n  ambient = ${L(+litBy(WORN.ambient).toFixed(4))}, diffuse = ${L(+litBy(WORN.diffuse).toFixed(4))},\n  rows = {\n${sky.rows.map((r) => '    ' + L(r)).join(',\n')}\n  }\n}\n`;
  return [['weather.lua', SCRIPT], ['air.lua', numbers], ['sky.fx', S.sky], ['haze.fx', S.haze], ['tone.fx', S.tone], ['manifest.ini', MANIFEST], ['stars.dds', A.field.data], ['milkyway.dds', A.milkyway], ['soft.dds', A.soft], ['credits.txt', A.credit.join('\r\n') + '\r\n']].map(([name, data]) => ({ name, data }));
}
module.exports = { gather, styleOf, shaders };
