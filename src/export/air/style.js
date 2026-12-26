// style.js: THE HUB'S AIR AS A WEATHER STYLE OF THE SHADERS PATCH: its sun, sky, haze, low dust and tone, in a folder of its own for extension/weather/<name>.
//
//   gather()          -> what the hub's own files say (table.js), as one object
//   styleOf(said)     -> [{ name, data }]   weather.lua, air.lua (the numbers), sky.fx, haze.fx, tone.fx, manifest.ini
//   shaders(said)     -> { air, sky, haze, tone }   the shader texts; air is what sky and haze share. Written so that a page can draw them too: nothing in air but sums
//
// A STYLE IS THE PLAYER'S OWN SETTING (cfg/extension/weather_fx.ini, [BASIC] IMPLEMENTATION), read when the game starts; a track cannot ask for one. Whoever opens the world with it sets that one
// value and puts it back. The player's picture filter is left as it is: a style may do its own last pass (ac.onPostProcessing), and this one does.
// EVERYTHING IS IN THE HUB'S OWN MEASURE OF LIGHT: the scene's brightness is left at 1, so what the last pass reads is what the hub's own last pass would read. The game's shaders take AMBIENT of the sky
// and DIFFUSE of the sun (look/rules.js), so both are handed over that much stronger.
// THE HAZE is laid by a pass of our own over the finished track, from the depth of the picture, by the hub's own sum (outside/desert.js hazeOnly, outside/dust.js). The patch's own fog is put out.
'use strict';
const fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');
const T = require('./table.js'), { AMBIENT, DIFFUSE } = require('../look/rules.js'), WORLD = path.join(__dirname, '../../../app/home/world');

async function gather() {
  const S = await import(pathToFileURL(path.join(WORLD, 'outside/sky.js')).href), text = (f) => fs.readFileSync(path.join(WORLD, f), 'utf8'), from = (t, word) => { const i = t.indexOf(word); if (i < 0) throw new Error(`air: no ${word}`); return t.slice(i, t.indexOf('\n', i) + 1); };
  const sky = text('outside/sky.js'), desert = from(text('outside/desert.js'), 'export const HAZE_H'), dust = from(text('outside/dust.js'), 'export const DUST'), veil = from(sky, 'VEIL = {'), day = text('themes/daylight.js'), sun = from(text('hub/sun.js'), 'NIGHT_EV = '), n = T.numbersIn;
  if (!/FINISH_PICK = 'none'/.test(text('themes/og.js'))) throw new Error('air: the hub has a finish now, which this curve has not');   // its last pass is the plain curve: no bloom, no grade
  return { sky: T.airOf(S), moon: S.MOON, stars: S.STARS, dusk: S.TODS.dusk.night, ground: n(from(sky, 'const GROUND'), 'GROUND'), spill: n(from(sky, 'SPILL = '), 'SPILL'), veilDusk: n(veil, 'dusk'), veilNight: n(veil, 'night'), hazeH: n(desert, 'HAZE_H'), haze: n(desert, 'HAZE'),
    dust: Object.fromEntries(['high', 'thick', 'near', 'plain', 'sand', 'size', 'far'].map((k) => [k, n(dust, k)])), lat: n(day, 'LAT'), synodic: n(day, 'SYNODIC'), newMoon: n(day, 'NEW_MOON_JD'), nightEv: n(sun, 'NIGHT_EV') };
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
float3 a_sky(float3 d, float eyeY) {
  float el = d.y, cs = max(dot(d, gSky), 0.0), nK = smoothstep(0.6, 1.0, gNight);
  float3 c = lerp(a_plain(d), gZen, pow(smoothstep(0.0, 0.55, el), 0.7)) + a_glow(d) + gGlow * (smoothstep(0.99975, 0.9999, cs) * gDisc);
  float2 q = float2(d.x, d.z) / (max(el, 0.0) + 0.09) * 0.55;
  float n = a_noise(float3(q * 1.1, 1.7)) * 0.55 + a_noise(float3(q * 2.7, 4.1)) * 0.3 + a_noise(float3(q * 6.3, 8.3)) * 0.15;
  float cover = smoothstep(0.38, 0.62, n) * smoothstep(0.01, 0.12, el) * 0.85, rim = (1.0 - smoothstep(0.2, 0.5, n)) * pow(cs, 3.0);
  float3 cloud = lerp(gCShade, gCLit, cs * 0.6 + 0.4) + gGlow * (rim * 0.8);
  c = lerp(c, lerp(cloud, float3(0.012, 0.016, 0.026), nK), cover);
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
  const curve = `
float3 a_tone(float3 c) {
  c = c * (gExposure / 0.6);
  c = float3(dot(c, float3(0.59719, 0.35458, 0.04823)), dot(c, float3(0.07600, 0.90834, 0.01566)), dot(c, float3(0.02840, 0.13383, 0.83777)));
  c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
  c = saturate(float3(dot(c, float3(1.60475, -0.53108, -0.07367)), dot(c, float3(-0.10208, 1.10813, -0.00605)), dot(c, float3(-0.00327, -0.07276, 1.07602))));
  float3 low = c * 12.92, up = 1.055 * pow(max(c, float3(0.0031308, 0.0031308, 0.0031308)), float3(0.4166667, 0.4166667, 0.4166667)) - 0.055, s = step(float3(0.0031308, 0.0031308, 0.0031308), c);
  return lerp(low, up, s); }
`;
  return { air, curve,
    sky: `${air}
float4 main(PS_IN pin) { float3 d = normalize(mul(float4(pin.Tex, 1, 1), gTexToCamera).xyz); return float4(a_sky(d, gEye.y), 1.0); }
`,
    haze: `${air}
float4 main(PS_IN pin) { float depth = pin.GetDepth(); if (depth == 1) discard; float4 at = mul(float4(pin.Tex, depth, 1), gTexToCamera); return a_haze(gEye, at.xyz / at.w); }
`,
    tone: `${curve}
float4 main(PS_IN pin) { return float4(a_tone(max(txInput.SampleLevel(samPointClamp, pin.Tex, 0).rgb, 0)) + pin.GetDithering(), 1.0); }
` };
}

// the game's script. LAMPS and GLOW are the patch's own base style's night values, brought to a scene of brightness 1: both are first guesses, to be read off the game
const SCRIPT = `-- written by the track builder: the hub's own sun, sky, haze and tone. The numbers are in air.lua, the sums in sky.fx, haze.fx and tone.fx
local A = require 'air'
local Sim = ac.getSim()
local LAMPS, GLOW_NIGHT, GLOW_DAY = 0.09, 1.6, 0.13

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
ac.setWeatherLightsMultiplier2(LAMPS)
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

-- the light of an hour: which body gives it, how strong, and what the sky adds. seconds of the day, day of the year from 0, and the clock's own count for the moon's age
function LightOf(seconds, day, stamp)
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
  return { el = el, sun = sunDir, dir = dir, light = light, sky = k, day = smooth(-6, 3, el) }
end

local shared = { gSky = vec3(0, 1, 0), gSun = rgb(), gHor = rgb(), gHorSun = rgb(), gZen = rgb(), gGlow = rgb(), gAmb = rgb(), gCLit = rgb(), gCShade = rgb(), gDisc = 0, gFogK = 0, gNight = 0, gEye = vec3() }
local skyPass = { blendMode = render.BlendMode.Opaque, depthMode = render.DepthMode.ReadOnly, depth = 1e4, shader = 'sky.fx', values = shared, async = true, cacheKey = 1 }
local hazePass = { blendMode = render.BlendMode.BlendPremultiplied, depthMode = render.DepthMode.Off, shader = 'haze.fx', values = shared, async = true, cacheKey = 2 }
local tonePass = { blendMode = render.BlendMode.Opaque, depthMode = render.DepthMode.Off, shader = 'tone.fx', textures = { txInput = 'dynamic::pp::hdr' }, values = { gExposure = 1 }, async = true, cacheKey = 3 }

local last, told = -1e9, false
local function set(c, v, by) c:set(v[1] * by, v[2] * by, v[3] * by) end
local sunLight, below, above, toward = rgb(), rgb(), rgb(), vec3()
local function follow()
  local now = ac.getDaySeconds()
  if math.abs(now - last) < 10 then return end
  last = now
  local L = LightOf(now, ac.getDayOfTheYear(), Sim.timestamp)
  local k, back = L.sky, {}
  -- the ground's light from below: in the shade, where it counts, little of the ground close by is in the sun
  for i = 1, 3 do back[i] = A.ground[i] * (L.light[i] * math.max(L.dir[2], 0) * A.spill + k.oAmb[i]) end
  set(sunLight, L.light, 1 / A.diffuse)
  set(below, back, 1 / A.ambient)
  set(above, { k.oAmb[1] - back[1], k.oAmb[2] - back[2], k.oAmb[3] - back[3] }, 1 / A.ambient)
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
  tonePass.values.gExposure = 2 ^ (A.nightEv * (1 - L.day))
  if not told then
    told = true
    ac.log(string.format('t180b air: day %d, %.2f h, the sun at %.2f degrees', ac.getDayOfTheYear(), now / 3600, L.el))
  end
end

function script.update(dt) follow() end
function script.renderSky() shared.gEye:set(Sim.cameraPosition); render.fullscreenPass(skyPass) end
function script.renderTrack() shared.gEye:set(Sim.cameraPosition); render.fullscreenPass(hazePass) end
ac.enableRenderCallback(render.PassID.All, render.PassID.None, render.PassID.Main)
-- the last pass, in place of the player's picture filter while this style runs. Until its shader is ready the filter does the picture, as it would without us
ac.onPostProcessing(function () return render.fullscreenPass(tonePass) and true or nil end)
follow()
`;
const MANIFEST = `[ABOUT]
NAME = T-180 hub air
AUTHOR = T-180 Track Builder
VERSION = 0.1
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
  const numbers = `-- written by the track builder out of the hub's own files\nreturn {\n  from = ${L(sky.from)}, step = ${L(sky.step)}, fields = ${L(Object.entries(sky.fields).map(([k, n]) => [k, n]))},\n  lat = ${L(A.lat)}, synodic = ${L(A.synodic)}, newMoon = ${L(A.newMoon)}, nightEv = ${L(A.nightEv)}, moon = ${L(A.moon)}, stars = ${L(A.stars)}, ground = ${L(A.ground)}, spill = ${L(A.spill)},\n  ambient = ${L(AMBIENT)}, diffuse = ${L(DIFFUSE)},\n  rows = {\n${sky.rows.map((r) => '    ' + L(r)).join(',\n')}\n  }\n}\n`;
  return [['weather.lua', SCRIPT], ['air.lua', numbers], ['sky.fx', S.sky], ['haze.fx', S.haze], ['tone.fx', S.tone], ['manifest.ini', MANIFEST]].map(([name, data]) => ({ name, data }));
}
module.exports = { gather, styleOf, shaders };
