// haze.js: THE HUB'S HAZE AND THE HUB'S PLACE UNDER THE SKY, GIVEN BY THE TRACK ITSELF, so that every player has them in whatever weather style they run. (style.js is the hub's whole air, and a player has to choose it.)
//
//   placeIni(said)   -> the settings' lines that say where on the earth the track lies and which way north is
//   hazeOf(said)     -> { ini, files: [{ name, data }] }   the settings' line and the script that lays the haze over the finished track       said: style.js gather()
//   rowsOf(said)     -> [[fogK, horSun / hor, dust / hor, dust toward the sun / hor], ...] a row each STEP degrees of the sun's height from LOW on: the hub's haze as so many times its own horizon's colour
//
// THE PLACE. A track that says nothing lies on the equator with north toward -z: at noon in December the sun stood 66 degrees up in +z. The hub has it 22 up in -z (themes/daylight.js: LAT, south -z, west +x), so what is lit there
// lay in shade here, and the light thrown back that is painted into the rock (look/light.js) lay on the wrong faces. HEADING_ANGLE turns the sky about the upright; at 180 its sign does not matter.
// THE HAZE is style.js's own sum, but its COLOUR IS THE WEATHER'S: pin.GetFogColor(), looked at away from the sun, for toward it the patch adds sunlight that is meant for a far thinner fog. Of that colour the hub's own shares are
// taken, so the far rock goes pale toward the sky that stands behind it, by day, at sunset and under cloud. The patch's base style gives out half of its horizon's light as fog (weather/base/src/weather_application.lua ApplyFog): HALF
// brings back most of it. Laid over five pictures of the game at noon, by distances over the land, far rock then has some nine tenths of the light it has in the hub; at 2 the longest view had half too much.
// It is put out by night, and where our own style runs, which lays its own.
'use strict';
const T = require('./table.js'), LOW = -4, HIGH = 20, STEP = 2, HALF = 1.6, MOST = 2.5, SCRIPT = 'haze.lua';

const placeIni = (A) => { if (!Number.isFinite(A.lat)) throw new Error('air: the hub lies nowhere'); return `[WEATHER_FX]\r\nLATITUDE = ${A.lat}\r\nLONGITUDE = 0\r\nHEADING_ANGLE = 180\r\n`; };

function rowsOf(A) {
  const rows = []; for (let el = LOW; el <= HIGH; el += STEP) { const k = T.at(A.sky, el), sun = k.sunCol.map((c) => c * k.oSun), of = (v) => v.map((x, i) => +Math.min(MOST, x / Math.max(k.hor[i], 1e-3)).toFixed(3));
    rows.push([k.fogK, ...of(k.horSun), ...of(A.dust.sand.map((s, i) => s * (k.oAmb[i] * 0.85 + sun[i] * 0.13))), ...of(A.dust.sand.map((s, i) => s * sun[i] * 0.42))]); }
  if (!rows.flat().every(Number.isFinite)) throw new Error('air: a number of the haze is missing'); return rows;
}

const f = (v) => { const s = String(v); return /[.e]/.test(s) ? s : s + '.0'; };
// the sums of style.js a_haze; the dust lies evenly, for its drifting patches cost two noises a dot and are seen only while they move
const shaderOf = ({ dust: D, haze, hazeH }) => `float h_between(float y0, float y1) { float dy = y1 - y0; return abs(dy) < 0.01 ? exp(-y0) : (exp(-y0) - exp(-y1)) / dy; }
float4 main(PS_IN pin) {
  float depth = pin.GetDepth(); if (depth == 1) discard;
  float4 at = mul(float4(pin.Tex, depth, 1), gTexToCamera); float3 to = at.xyz / at.w;
  float way = length(to); float3 d = to / max(way, 0.001); float y = gEye.y + to.y, c = dot(d, gSun), t = saturate(c * 0.5 + 0.5);
  float plain = 1.0 - exp(-way * gFogK * ${f(+(haze * D.plain).toFixed(5))} * h_between(max(gEye.y, 0.0) / ${f(hazeH)}, max(y, 0.0) / ${f(hazeH)}));
  float low = 1.0 - exp(-h_between(max(gEye.y, -15.0) / ${f(D.high)}, max(y, -15.0) / ${f(D.high)}) * max(way - ${f(D.near)}, 0.0) * ${f(D.thick)} * (t * t * t * 0.9 + 0.65));
  float share = 1.0 - (1.0 - plain) * (1.0 - low);
  pin.PosC = gSun * -1000.0;
  float3 colour = lerp(1.0, gToward, t * t * t * t) * (plain * (1.0 - low)) + (gDust + gDustToward * pow(max(c, 0.0), 6.0)) * low;
  return float4(pin.GetFogColor() * colour * (gGain / max(share, 0.0001)), share * gDay); }`;

const luaOf = (A) => `-- written by the track builder: the hub's haze over far rock, in the colour of whatever weather runs
local style = tostring(ac.INIConfig.cspModule(ac.CSPModuleID.WeatherFX):get('BASIC', 'IMPLEMENTATION', 'base'))
if style:find('t180b_', 1, true) then return end   -- our own air lays its own
local rows = {
${rowsOf(A).map((r) => '  ' + T.luaOf(r)).join(',\n')}
}
local values = { gSun = vec3(0, 1, 0), gEye = vec3(), gFogK = 0, gDay = 0, gGain = style == 'base' and ${HALF} or 1, gToward = vec3(1, 1, 1), gDust = vec3(), gDustToward = vec3() }
local pass = { blendMode = render.BlendMode.AlphaBlend, depthMode = render.DepthMode.ReadOnly, depth = ${A.dust.near}, async = true, cacheKey = 1, values = values, shader = [[
${shaderOf(A)}
]] }
local function follow()
  local sun = ac.getSkyFeatureDirection(ac.SkyFeature.Sun)
  if sun:length() < 0.5 then values.gDay = 0 return end
  values.gSun:set(sun)
  local el = math.deg(math.asin(math.max(-1, math.min(1, sun.y))))
  values.gDay = math.saturate((el - ${LOW}) / ${-LOW + 4})
  local u = math.min(#rows - 1, math.max(0, (el - ${LOW}) / ${STEP}))
  local i = math.min(#rows - 2, math.floor(u))
  local t, a, b = u - i, rows[i + 1], rows[i + 2]
  local function at(k) return a[k] * (1 - t) + b[k] * t end
  values.gFogK = at(1)
  values.gToward:set(at(2), at(3), at(4))
  values.gDust:set(at(5), at(6), at(7))
  values.gDustToward:set(at(8), at(9), at(10))
end
local since = 1
function script.update(dt)
  since = since + dt
  if since > 0.5 then since = 0 follow() end
end
render.on('main.track.transparent', function ()
  if values.gDay <= 0 then return end
  values.gEye:set(ac.getSim().cameraPosition)
  render.fullscreenPass(pass)
end)
`;
const hazeOf = (A) => ({ ini: `[SCRIPT_...]\r\nSCRIPT = ${SCRIPT}\r\n`, files: [{ name: SCRIPT, data: Buffer.from(luaOf(A)) }] });
module.exports = { placeIni, hazeOf, rowsOf, shaderOf, SCRIPT, LOW, STEP };
