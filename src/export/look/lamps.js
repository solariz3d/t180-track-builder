// lamps.js: LIGHTS THAT DO NOT BURN EVENLY, for the game: the slow red lamps on what is tall (app/home/world/areas/solartower/glow.js) and the camp fire at the motel (areas/stops/motel_more.js). A script brings them up after dusk
// and gives them the hub's own beat; the settings of the Shaders Patch switch a light on or off and know no pulse of ours.
//
//   scriptOf({ pulses, tongues }) -> text     pulses: [{ material, colour }]: what glows by night in that beat; tongues: [{ node, at, tall }]: a tongue of the fire, a node that stands at `at`, `tall` as the hub has it: its shape is written TALLEST times that, as tall as it ever is, and sinks from there
//   beat(t), tongue(i, t)                     the two sums, as the hub has them: 0.15 to 1, and how tall a tongue is, about 1
'use strict';
const TALLEST = 1.42, SCRIPT = 'lamps.lua', beat = (t) => 0.15 + 0.85 * (0.5 + 0.5 * Math.sin(1.9 * t)) ** 2, tongue = (i, t) => 1 + 0.28 * Math.sin(t * (7 + i * 1.3) + i * 2) + 0.14 * Math.sin(t * 17 + i);
const num = (v) => { if (!Number.isFinite(v)) throw new Error(`lamps: ${v} is not a number`); return +v.toFixed(4); }, word = (w) => { if (!/^\w+$/.test(w)) throw new Error(`lamps: "${w}" is no name`); return w; };
const scriptOf = ({ pulses = [], tongues = [] }) => `-- written by the track builder: the lamps that pulse and the fire that burns, after dusk
local pulses = {
${pulses.map((p) => `  { mesh = ac.findMeshes('{ material:${word(p.material)} }'), colour = vec3(${p.colour.map(num).join(', ')}), now = vec3() },`).join('\n')}
}
local tongues = {
${tongues.map((t) => `  { node = ac.findNodes('${word(t.node)}'), at = vec3(${t.at.map(num).join(', ')}), tall = ${num(t.tall)}, now = vec3() },`).join('\n')}
}
local lit
function script.update(dt)
  local night = math.saturate((ac.getSunAngle() - 87) / 2)
  if night == 0 and lit == false then return end
  local was = lit
  lit = night > 0
  if lit ~= was then for _, q in ipairs(tongues) do q.node:setVisible(lit) end end
  local t = ac.getSim().gameTime
  local k = night * (0.15 + 0.85 * (0.5 + 0.5 * math.sin(1.9 * t)) ^ 2) ^ ${num(1 / 2.2)}
  for _, p in ipairs(pulses) do p.mesh:setMaterialProperty('ksEmissive', p.now:set(p.colour):scale(k)) end
  if not lit then return end
  -- a tongue grows and shrinks by standing deeper or less deep among its stones
  for n, q in ipairs(tongues) do
    local i = n - 1
    local tall = 1 + 0.28 * math.sin(t * (7 + i * 1.3) + i * 2) + 0.14 * math.sin(t * 17 + i)
    q.now:set(q.at)
    q.now.y = q.at.y + (tall - ${TALLEST}) * q.tall
    q.node:setPosition(q.now)
  end
end
`;
module.exports = { TALLEST, SCRIPT, scriptOf, beat, tongue };
