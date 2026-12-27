-- rules.lua: WHAT HAPPENS AT THE PLACES: a place is found by driving in, a menu takes the car to one that was found, a car that stands at a pump is filled. It draws nothing: it keeps S, and LOOK draws from S.
-- PLACES and LOOK are laid before this file by worldscript.js, which says what they hold. What LOOK is given:
--   S.name = { id, name, kind, count ('6 of 12 found'), age, life }      S.say = { text, age, life }      S.dark = 0..1      S.fuel = { at, litres, most }      S.car = { x, z, hx, hz }
--   S.menu = { age, leaving, pick, key (what opens it), places = { { id, name (nil: not found), kind, found, x, z, heading, fuel, busy } } }      all but dark and car are nil when nothing is up
local STILL, ROLLING = 3, 15                    -- km/h: under the first a car may be moved and the menu opened, over the second the menu shuts by itself
local OUT, THERE, BACK = 0.35, 0.45, 0.5        -- s: the view goes dark, stays so while the car is set down, and comes back
local NEAR, OVER = 7, 4                         -- m: a car closer than this to a spot, and no higher or lower than that, stands on it
local WAIT, FILL, STEP = 1, 6, 0.1              -- s: at rest before a pump runs, from empty to full, from one drop to the next
local LEAVE, LIFE = 0.25, 4                     -- s: the menu goes away; a word stays
local TIMED = { [ac.SessionType.Race] = true, [ac.SessionType.Qualify] = true, [ac.SessionType.Hotlap] = true, [ac.SessionType.TimeAttack] = true, [ac.SessionType.Drag] = true }

local S = { dark = 0, car = { x = 0, z = 0, hx = 0, hz = 1 } }
local kept, found, waiting, looked, going, tail = nil, {}, {}, 0, nil, true
do local layout = {} for i, p in ipairs(PLACES) do layout[p.id] = false end kept = ac.storage(layout, 'places.')
  -- only a plain yes counts: a list from an older world, or one that is broken, leaves a place to be found and stops nothing
  for i, p in ipairs(PLACES) do local ok, v = pcall(function () return kept[p.id] end) found[i] = ok and v == true end end

local broken = false   -- the drawing has stopped: the words go to the game's own line
local function say(text) if broken then return ac.setMessage(text, '') end S.say = { text = text, age = 0, life = LIFE } end
local function watched() return sim.isReplayActive or sim.isReplayOnlyMode end
local function timed() return TIMED[sim.raceSessionType] == true end
local function shut()
  if timed() then return 'The menu stays shut while laps are timed' end
  if not physics.allowed() then return sim.isOnlineRace and 'This server does not let the map move a car' or 'The map may not move a car here' end
  if car.speedKmh > STILL then return 'Stop, then open the menu' end
end
local function reachable(i) return found[i] or PLACES[i].open end
local function count() local n = 0 for i = 1, #PLACES do if reachable(i) then n = n + 1 end end return string.format('%d of %d found', n, #PLACES) end
local function busy(p)
  for _, c in ac.iterateCars() do
    if c.index ~= 0 and c.isConnected and c.isActive then local dx, dz = c.position.x - p.x, c.position.z - p.z if dx * dx + dz * dz < NEAR * NEAR and math.abs(c.position.y - p.y) < OVER then return true end end
  end
  return false
end

-- ---- names ----
local function find()
  local at, new = car.position, {}
  for i, p in ipairs(PLACES) do if not found[i] then local dx, dz = at.x - p.ring.x, at.z - p.ring.z local far = (dx * dx + dz * dz) / (p.ring.r * p.ring.r) if far < 1 then new[#new + 1] = { i = i, far = far } end end end
  table.sort(new, function (a, b) return a.far < b.far end)
  for _, n in ipairs(new) do found[n.i] = true kept[PLACES[n.i].id] = true waiting[#waiting + 1] = n.i end
end
local function names(dt)
  if S.name then S.name.age = S.name.age + dt if S.name.age >= S.name.life then S.name = nil end
  elseif #waiting > 0 and S.dark == 0 then local p = PLACES[table.remove(waiting, 1)] if broken then return ac.setMessage(p.name, '') end S.name = { id = p.id, name = p.name, kind = p.kind, count = count(), age = 0, life = LOOK.life or LIFE } end
end

-- ---- the menu ----
local menuKey = ac.ControlButton('T-180 World/Places menu', { keyboard = { key = ui.KeyIndex.M } })
local nextKey, backKey, goKey = ac.ControlButton('T-180 World/Places, next'), ac.ControlButton('T-180 World/Places, back'), ac.ControlButton('T-180 World/Places, go')
local mouseX, mouseY = -1, -1
local function close() if S.menu and not S.menu.leaving then S.menu.leaving = 0 end end
local function open()
  local l, pick, best = {}, nil, nil
  for i, p in ipairs(PLACES) do
    l[i] = { id = p.id, name = reachable(i) and p.name or nil, kind = p.kind, found = reachable(i), x = p.x, z = p.z, heading = p.heading, fuel = p.fuel ~= nil, busy = busy(p) }
    if reachable(i) then local dx, dz = p.x - car.position.x, p.z - car.position.z local far = dx * dx + dz * dz if not best or far < best then pick, best = i, far end end
  end
  if not pick then return say('No place has been found yet') end
  mouseX, mouseY = ac.getUI().mousePos.x, ac.getUI().mousePos.y
  S.say, S.menu = nil, { age = 0, pick = pick, key = menuKey:boundTo(), places = l }
end
local function toward(x, z)   -- the found place that lies that way, near ones first. The map has north (+z) up and west (+x) left, so left on the screen is +x and up is +z
  local from, best, at = PLACES[S.menu.pick], nil, nil
  for i, p in ipairs(PLACES) do if i ~= S.menu.pick and reachable(i) then local dx, dz = p.x - from.x, p.z - from.z local along, off = dx * x + dz * z, math.abs(dx * z - dz * x) if along > off * 0.6 then local cost = along + off * 2 if not best or cost < best then best, at = cost, i end end end end
  if at then S.menu.pick = at end
end
local function along(step) local i = S.menu.pick for _ = 1, #PLACES do i = (i - 1 + step) % #PLACES + 1 if reachable(i) then S.menu.pick = i return end end end
local function go(i)
  local why = shut() if why then close() return say(why) end
  if busy(PLACES[i]) then S.menu.places[i].busy = true return say('A car stands at ' .. PLACES[i].name) end
  going = { p = PLACES[i], step = 'out', t = 0 } physics.lockUserControlsFor(OUT + THERE + BACK) close()
end
local function menu(dt)
  if menuKey:pressed() and not going then
    if S.menu and not S.menu.leaving then close() else local why = shut() if why then say(why) else open() return end end
  end
  local m = S.menu if not m then return end
  if m.leaving then m.leaving = m.leaving + dt if m.leaving >= LEAVE then S.menu = nil end return end
  m.age = m.age + dt
  if timed() or car.speedKmh > ROLLING then return close() end
  for i, p in ipairs(m.places) do p.busy = busy(PLACES[i]) end
  if ac.isKeyPressed(ui.KeyIndex.Left) then toward(1, 0) elseif ac.isKeyPressed(ui.KeyIndex.Right) then toward(-1, 0) elseif ac.isKeyPressed(ui.KeyIndex.Up) then toward(0, 1) elseif ac.isKeyPressed(ui.KeyIndex.Down) then toward(0, -1) elseif nextKey:pressed() then along(1) elseif backKey:pressed() then along(-1) end
  local u = ac.getUI() local x, y = u.mousePos.x, u.mousePos.y local moved, click = x ~= mouseX or y ~= mouseY, u.isMouseLeftKeyClicked
  if moved or click then mouseX, mouseY = x, y local i = LOOK.hit(x, y, S) if i and reachable(i) then m.pick = i if click then return go(i) end end end
  if ac.isKeyPressed(ui.KeyIndex.Return) or goKey:pressed() then go(m.pick) end
end

-- ---- the car is set down: in the dark, and only if all is still as it was when the place was picked ----
local function setDown(g)
  local p, at = g.p, vec3() if physics.raycastTrack(vec3(p.x, p.y + 2, p.z), vec3(0, -1, 0), 3, at) < 0 then ac.log('places: there is no floor at ' .. p.id) return 'There is no ground at ' .. p.name end
  local way = tail and -1 or 1 physics.setCarPosition(0, at, vec3(p.hx * way, 0, p.hz * way)) physics.setCarVelocity(0, vec3())
end
local function move(dt)
  local g = going if not g then return end g.t = g.t + dt
  if g.step == 'out' then local seen = S.dark == 1 S.dark = math.min(1, g.t / OUT)
    if seen then local why = shut() or (busy(g.p) and 'A car stands at ' .. g.p.name) or setDown(g) if why then say(why) g.step = 'back' else g.step = 'there' end g.t = 0 end
  elseif g.step == 'there' then   -- the car was moved a frame after the view went wholly dark, so the jump is not seen
    if not g.seen and g.t > 0.15 then g.seen = true
      local dx, dz = car.position.x - g.p.x, car.position.z - g.p.z
      if dx * dx + dz * dz > 100 then say('The car could not be moved') ac.log('places: the car is not at ' .. g.p.id)
      elseif car.look.x * g.p.hx + car.look.z * g.p.hz < 0 and not g.turned then tail = not tail g.turned, g.seen, g.t = true, false, 0 if not busy(g.p) then setDown(g) end end   -- which end the game means by a direction is said nowhere: it is looked at, and put right once
    end
    if g.t >= THERE then g.step, g.t = 'back', 0 end
  else S.dark = math.max(0, 1 - g.t / BACK) if S.dark == 0 then going = nil end end
end

-- ---- the pump ----
local still, full, sound = 0, false, nil
local function atPump()
  local at = car.position
  for i, p in ipairs(PLACES) do local f = p.fuel if f and math.abs(at.y - p.y) < 3 then local dx, dz = at.x - f.x, at.z - f.z if math.abs(dx * f.ax + dz * f.az) <= f.d / 2 and math.abs(dx * f.az - dz * f.ax) <= f.w / 2 then return true end end end
  return false
end
local function hush() if sound then sound:stop() end end
local function pump(dt)
  if car.speedKmh > 1 or going then if S.fuel then hush() end S.fuel, still = nil, 0 if car.speedKmh > STILL then full = false end return end
  if S.fuel and S.fuel.done then S.fuel.done = S.fuel.done + dt if S.fuel.done > 1.5 then S.fuel = nil end return end
  local most = car.maxFuel if full or not (most > 0) then return end
  if not S.fuel then
    still = still + dt if still < WAIT then return end still = 0
    if car.fuel > most - 0.5 or timed() or not physics.allowed() or not atPump() then return end
    S.fuel = { at = car.fuel / most, litres = car.fuel, most = most, since = 0 }
    if not sound then sound = ac.AudioEvent.fromFile({ filename = ac.dirname() .. '/places/pump.wav', use3D = true, loop = true, minDistance = 3, maxDistance = 60 }, false) sound.cameraInteriorMultiplier = 0.7 end
    sound:setPosition(car.position, car.look, car.up, vec3()) sound:start() return
  end
  if timed() or not physics.allowed() then hush() S.fuel = nil return end
  local f = S.fuel f.since = f.since + dt if f.since < STEP then return end
  f.litres = math.min(most, math.max(f.litres, car.fuel) + most / FILL * f.since) f.at, f.since = f.litres / most, 0 physics.setCarFuel(0, f.litres)
  if f.litres >= most then full, f.done = true, 0 hush() end
end

local function drop() if S.fuel then hush() end S.name, S.menu, S.say, S.fuel, S.dark, going, still = nil, nil, nil, nil, 0, nil, 0 end
function script.update(dt)
  if watched() then drop() return end
  if sim.isPaused or sim.isInMainMenu then return end
  dt = math.min(dt, 0.1) S.car.x, S.car.z, S.car.hx, S.car.hz = car.position.x, car.position.z, car.look.x, car.look.z
  looked = looked + dt if looked >= 0.1 then looked = 0 if not timed() then find() end end
  if timed() then S.name = nil else names(dt) end if S.say then S.say.age = S.say.age + dt if S.say.age >= S.say.life then S.say = nil end end
  menu(dt) move(dt) pump(dt)
end
function script.draw3D()
  if broken or watched() or not (S.name or S.menu or S.say or S.fuel or S.dark > 0) then return end
  local ok, why = pcall(LOOK.draw, S) if not ok then broken = true ac.log('places: the drawing stopped: ' .. tostring(why))   -- the rules go on, and the words go to the game's own line
    if S.name then ac.setMessage(S.name.name, '') end if S.say then ac.setMessage(S.say.text, '') end end
end
