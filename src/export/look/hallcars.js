// hallcars.js: THE PLAYER'S OWN CARS AS PROPS, on the hall's tables and in the ring over the drive. The track's script takes them out of the player's own game while it runs; nothing of a car is in any file of the track.
//
//   scriptOf(stands) -> text       stands: worldhall.js carStands, in the order the cars are dealt to them. The names are the nodes' that worldfx.js writes: node(i) turns, plain(i) begins every mesh of the plain car in it
//
// A PROP. No car we know has a light version in its folder; one that has (a name with lod_b in it) is read instead of the whole. Of a car's pieces those are kept that rays from all round it meet, the most met first, so what is
// inside, under or behind is never drawn: LEVELS says how much of that view is kept at which distance. The wheels stay at all of them. One piece throws the shadow, and on a table only near by. Past the last level our plain car stands there.
// THE WAY BACK is the plain car: it is in the file and seen until the player's own stands ready, and again if anything here fails. Then the script stops for good, so no error comes twice.
'use strict';
const SCRIPT = 'hall_cars.lua', SPIN = 0.36;   // rad/s: the hub's own slow turn (app/home/world/turn.js BASE)
const LEVELS = [[45, 0.97], [90, 0.9], [160, 0.8]], SHADE = 20;   // m from the eye, told at life size; the share of the view of it that is kept. At 0.8 a wing hangs free and the wheels' covers are gone, which shows at 40 m: so the whole hall has the first. SHADE: m, nearer than this a car on a table throws a shadow
const RAYS = { round: 12, wide: 10, high: 5, frame: 6 }, WAKE = 400;   // rays about a car, and how many in one frame; m: nearer than this the cars are fetched, one at a time
const node = (i) => `FX_CAR_${i}`, plain = (i) => `PLAINCAR_${i}`;
const word = (w) => { if (!/^[a-z0-9]+$/.test(w)) throw new Error(`hallcars: "${w}" is no word to look for`); return `'${w}'`; }, num = (v) => { if (!Number.isFinite(v)) throw new Error(`hallcars: ${v} is not a number`); return +v.toFixed(4); };
function scriptOf(stands) {
  const row = (s, i) => `  { name = '${node(i)}', plain = 'FX_${plain(i)}_?', at = vec3(${s.at.map(num).join(', ')}), scale = ${num(s.scale)}, ${s.want ? `want = { ${s.want.map(word).join(', ')} }, stone = rgbm(${s.stone.map(num).join(', ')}, 1), raise = ${num(s.raise || 0)}` : `spin = ${SPIN}`} },`;
  return `-- written by the track builder: the player's own cars as props, read out of the player's own game. Without them, or if anything here fails, the plain cars stand
local SIZE = 1          -- 1: life size; 0.9: a tenth smaller. The cost is the same
local LEVELS = { ${LEVELS.map(([d, s]) => `{ ${d}, ${s} }`).join(', ')} }
local spots = {
${stands.map(row).join('\n')}
}
local root, dead, busy = ac.getFolder(ac.FolderID.ContentCars), false, nil
local low = function(a, b) return a:lower() < b:lower() end

-- the cars that say in their folder's name what they are. An active version is the same car as the one it belongs to
local function installed()
  local ids, known, out = {}, {}, {}
  for _, id in ipairs(io.scanDir(root, '*')) do
    if id:lower():find('t180', 1, true) and io.dirExists(root .. '/' .. id) then ids[#ids + 1] = id; known[id:lower()] = true end
  end
  table.sort(ids, low)
  for _, id in ipairs(ids) do
    local stem, main, light, most = id:lower():match('^(.*)_active$'), nil, nil, 0
    if not (stem and known[stem]) then
      for _, f in ipairs(io.scanDir(root .. '/' .. id, '*.kn5')) do
        local name, size = f:lower(), io.fileSize(root .. '/' .. id .. '/' .. f)
        if name:find('lod_?b') then light = f elseif not name:find('collider', 1, true) and not name:find('lod_?[c-f]') and size > most then main, most = f, size end
      end
      if main then out[#out + 1] = { id = id, main = main, light = light } end
    end
  end
  return out
end
-- a stand with words of its own takes the car they name, by the end of its folder's name first; the others are dealt out in order
local function deal(cars)
  local flat, nth = function(c) return (c.id:lower():gsub('[%s_-]', '')) end, 0
  for _, s in ipairs(spots) do
    if s.want then
      for _, w in ipairs(s.want) do
        for _, c in ipairs(cars) do if not s.car and flat(c):sub(-#w - 4) == 't180' .. w then s.car = c end end
        for _, c in ipairs(cars) do if not s.car and flat(c):find(w, 1, true) then s.car = c end end
      end
    else nth = nth + 1; s.car = cars[nth] end
  end
end

local function show(s, level)
  if s.level == level then return end
  s.level = level
  for i, m in ipairs(s.meshes) do m:setVisible(level ~= nil and (s.first == nil or s.keep[i] == true or s.first[i] <= LEVELS[level][2])) end
  s.plainly:setVisible(level == nil)
end
local function fail(s, own) if own then own:dispose() end; s.plainly:setVisible(true); s.car, s.meshes, busy = nil, nil, nil end

local function stand(s, own)
  local lo, hi = own:getLocalAABB()
  local size, all = hi - lo, own:findMeshes('?')
  if #all == 0 or size.z < 3 or size.z > 9 or size.x < 1 or size.x > 4 or size.y < 0.4 or size.y > 3 then return fail(s, own) end
  lo.y = 0   -- a car's model stands on its own ground; the box may leave out its wheels, which hang in nodes of their own
  s.lo, s.hi, s.own, s.meshes = lo, hi, own, {}
  own:getTransformationRaw():set(mat4x4(vec4(SIZE, 0, 0, 0), vec4(0, SIZE, 0, 0), vec4(0, 0, SIZE, 0), vec4(-(lo.x + hi.x) / 2 * SIZE, s.raise or 0, -(lo.z + hi.z) / 2 * SIZE, 1)))
  all:setShadows(false):excludeFromCubemap(true)
  if s.stone then all:ensureUniqueMaterials()
  else
    local skins = io.scanDir(root .. '/' .. s.car.id .. '/skins', '*'); table.sort(skins, low)
    if skins[1] then all:applySkin(root .. '/' .. s.car.id .. '/skins/' .. skins[1]) end
  end
  for i = 1, #all do
    local m = all:at(i); s.meshes[i] = m
    if s.stone then m:setMaterialTexture('txDiffuse', all:isTransparent(i) and rgbm(0.02, 0.02, 0.02, 1) or s.stone) end
  end
  show(s, 1); s.wait = 3
end
local function fetch(s)
  busy = s
  local own, dir = s.turn:createNode(s.name .. '_OWN', false), 'content/cars/' .. s.car.id .. '/'
  local got = function(err) if dead then own:dispose() elseif err then ac.log('a car stays plain: ' .. tostring(err)); fail(s, own) else local ok, why = pcall(stand, s, own); if not ok then ac.log('a car stays plain: ' .. tostring(why)); fail(s, own) end end end
  if s.car.light then own:loadKN5LODAsync({ filename = dir .. s.car.light, filter = '{ ! renderable:no }' }, dir .. s.car.main, got)
  else own:loadKN5Async({ filename = dir .. s.car.main, filter = '{ ! renderable:no }' }, got) end
end

-- which of its pieces can be seen at all: rays from ${RAYS.round} sides, a few in each frame. What is clear lets the ray through, and what stands behind it counts half
local function look(s)
  if s.wait > 0 then s.wait = s.wait - 1; return end
  s.ray, s.hits, s.met = s.ray or 0, s.hits or {}, s.met or {}
  local w, half, mid = s.own:getWorldTransformationRaw(), (s.hi - s.lo) * 0.5, (s.hi + s.lo) * 0.5
  for _ = 1, ${RAYS.frame} do
    if s.ray >= ${RAYS.round * RAYS.wide * RAYS.high} then break end
    local side, i, j = math.floor(s.ray / ${RAYS.wide * RAYS.high}), math.floor(s.ray / ${RAYS.high}) % ${RAYS.wide}, s.ray % ${RAYS.high}
    local turn, down = (side + 0.5) * 2 * math.pi / ${RAYS.round}, side % 2 == 0 and 0.1 or 0.55
    local dir = vec3(-math.cos(turn) * math.cos(down), -math.sin(down), -math.sin(turn) * math.cos(down))
    local across = vec3(-math.sin(turn), 0, math.cos(turn))
    local up = vec3(-math.cos(turn) * math.sin(down), math.cos(down), -math.sin(turn) * math.sin(down))
    local from = mid - dir * 12 + across * (((i + 0.5) / ${RAYS.wide / 2} - 1) * (math.abs(across.x) * half.x + math.abs(across.z) * half.z)) + up * (((j + 0.5) / ${RAYS.high / 2} - 1) * (half.y * math.cos(down) + math.sin(down) * 1.6))
    local way, met = w:transformVector(dir), {}
    local long = way:length()
    local ray = render.createRay(w:transformPoint(from), way / long)
    for k, m in ipairs(s.meshes) do local d = m:raycast(ray); if d >= 0 then met[#met + 1] = { d, k } end end
    table.sort(met, function(a, b) return a[1] < b[1] end)
    local part = 1
    for _, h in ipairs(met) do
      local k, p = h[2], from + dir * (h[1] / long)
      s.hits[k] = (s.hits[k] or 0) + part
      if p.y < s.lo.y + 0.45 * (s.hi.y - s.lo.y) and math.abs(p.x - mid.x) > 0.5 * half.x and math.abs(p.z - mid.z) > 0.3 * half.z then
        local c = (p.x > mid.x and 1 or 0) + (p.z > mid.z and 2 or 0); s.met[c] = s.met[c] or {}; s.met[c][k] = (s.met[c][k] or 0) + part
      end
      if not s.meshes[k]:isTransparent() then break end
      part = 0.5
    end
    s.ray = s.ray + 1
  end
  if s.ray < ${RAYS.round * RAYS.wide * RAYS.high} then return end
  local order, sum, run = {}, 0, 0
  s.first, s.keep = {}, {}
  for k, m in ipairs(s.meshes) do order[k], s.first[k] = k, 2; sum = sum + (s.hits[k] or 0) end
  if sum < 50 then   -- the rays met nothing: then by size, the largest first
    sum = 0; for k, m in ipairs(s.meshes) do local _, r = m:boundingSphere(); s.hits[k] = (r or 0) ^ 2; sum = sum + s.hits[k] end
    if sum <= 0 then error('its pieces have no size') end
  end
  table.sort(order, function(a, b) local p, q = s.hits[a] or 0, s.hits[b] or 0; if p == q then return a < b end return p > q end)
  for _, k in ipairs(order) do if s.hits[k] then s.first[k] = run / sum; run = run + s.hits[k] end end
  for _, met in pairs(s.met) do   -- in each corner the two small pieces met most: a tyre and its rim
    for _ = 1, 2 do local best; for k, n in pairs(met) do local _, r = s.meshes[k]:boundingSphere(); if (r or 9) < 0.7 and not s.keep[k] and (not best or n > met[best]) then best = k end end; if best then s.keep[best] = true end end
  end
  s.body, s.shade = s.meshes[order[1]], false
  local level = s.level; s.level = false; show(s, level); busy = nil
end

local function step()
  local sim, next, nearest = ac.getSim(), nil, ${WAKE}
  for _, s in ipairs(spots) do
    local far = sim.cameraPosition:distance(s.at); local d, level = far / s.scale, nil
    if s.spin and d < 2 * LEVELS[#LEVELS][1] then s.turn:setRotation(vec3(0, 1, 0), (sim.gameTime * s.spin) % (2 * math.pi)) end
    if s.meshes then
      for i = #LEVELS, 1, -1 do if d < LEVELS[i][1] * ((s.level and s.level <= i) and 1.1 or 1) then level = i end end
      show(s, level)
      local shade = s.stone ~= nil or d < ${SHADE}
      if s.body and s.shade ~= shade then s.shade = shade; s.body:setShadows(shade) end
    elseif s.car and not s.asked and far < nearest then next, nearest = s, far end
  end
  if busy then if busy.meshes then look(busy) end elseif next then next.asked = true; fetch(next) end
end
local function giveUp(why)
  dead = true; ac.log('the plain cars stand: ' .. tostring(why))
  for _, s in ipairs(spots) do pcall(function() if s.own then s.own:dispose() end end); pcall(function() s.plainly:setVisible(true) end) end
end
local ready, why = pcall(function()
  for _, s in ipairs(spots) do s.turn, s.plainly = ac.findNodes(s.name), ac.findMeshes(s.plain); if #s.turn == 0 or #s.plainly == 0 then error(s.name .. ' is not in the track') end end
  deal(installed())
end)
if not ready then giveUp(why) end
function script.update(dt)
  if dead then return end
  local ok, bad = pcall(step); if not ok then giveUp(bad) end
end
`;
}
module.exports = { scriptOf, node, plain, SCRIPT, SPIN, LEVELS, SHADE, RAYS };
