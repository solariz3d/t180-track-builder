-- shapes.lua: WHAT STANDS MANY TIMES IS MADE HERE, and only near: each shape's points, laid where the list says and welded by square, wearing the shape's own paint. worldlaid.js works the list out and says how it lies.
-- Near and far: a square is shown between its two distances; where small squares and a wide one hold the same things, the wide one's distance (its gate) decides for both at once.
-- Made and let go: a hidden mesh costs the card as much as a shown one. So a square is made AHEAD metres before it is to be seen and let go KEEP metres after; the room between the two is there so that nothing is made and dropped
-- again and again at an edge. The making is cut into slices of a frame (EASE); only when something that is to be seen now is missing, as after a jump of the camera, does it take more (RUSH), the nearest first.
-- Buffers: the game never frees one, neither when nothing names it any more nor when it is emptied, and one that was given away to a mesh is lost with it (tried: 300 meshes of 40,000 points left 0.65 GB behind each round, copied out
-- of one and the same buffer they left nothing). None can change its length either. So there is one of each length in steps of STEP, used again and again, and a mesh gets a copy; what is over is its last point and corner once more.
local PARTS = { --[[PARTS]] }
local ROW, clock, sim = 14, os.preciseClock, ac.getSim()
local function say(text) ac.log('shapes: ' .. text) end
local SLICE = 4                  -- frames until every square was looked at again
local AHEAD, KEEP = 250, 400     -- m
local EASE, RUSH = 0.4, 10       -- ms of a frame
local JUMP = 60                  -- m in one frame: no car does that
local STEP = 1.1                -- from one length of buffer to the next

local groups, queue, bin = {}, {}, {}   -- queue: squares to be made, the most urgent last; bin: meshes to be let go
local weld, limit = nil, math.huge      -- limit: until when a slice may work
local buffers = { VertexBuffer = {}, IndicesBuffer = {} }
local function buffer(kind, n, most)
  local size = 24; while size < n do size = math.ceil(size * STEP / 3) * 3 end; size = math.min(size, most); local own = buffers[kind]
  if not own[size] then own[size] = ac[kind](size) end; return own[size].raw, size, own[size]
end
local function breathe() if clock() > limit then coroutine.yield() end end
local function stand()
  local t0, dir = clock(), ac.dirname(); local data = io.load(dir .. '/shapes/shapes.list'); if not data then error('the list is not there') end
  local byte, floor = string.byte, math.floor
  local function at(i) local a, b, c, d = byte(data, 4 * i + 1, 4 * i + 4); local e = (d % 128) * 2 + floor(c / 128); if e == 0 then return 0 end; local v = (1 + ((c % 128) * 65536 + b * 256 + a) / 8388608) * 2 ^ (e - 127); return d > 127 and -v or v end
  local nGroups, nMeshes, nRuns, nRows = at(0), at(1), at(2), at(3); if #data ~= 4 * (4 + 6 * nGroups + 11 * nMeshes + 2 * nRuns + ROW * nRows) then error('the list is cut off') end
  local G, M = 4, 4 + 6 * nGroups; local R = M + 11 * nMeshes; local rows = R + 2 * nRuns

  local root = ac.findNodes('trackRoot:yes'):createNode('SHAPES_STAND', false); local own = root:createNode('SHAPES_ONCE', false); own:loadKN5('shapes/shapes.kn5'); own:setVisible(false)
  -- by their names, in one go: the game may list them in another order than the file
  local all, named, part, lost = own:findMeshes('?'), {}, {}, 0; for i = 1, #all do local m = all:at(i); named[m:name()] = m end
  for i, name in ipairs(PARTS) do
    local m = named[name]; local V, I = m and m:getVertices(), m and m:getIndices()
    if V and I then part[i - 1] = { m = m, paint = m:materialName(1), V = V, I = I, nv = V:size(), ni = I:size(), sv = V.raw, si = I.raw } else lost = lost + 1; say(name .. ' is not in the file: its places stay empty') end
  end

  function weld(k, run, runs, source)
    local nv, ni = 0, 0; for e = run, run + runs - 1 do local p = part[at(R + 2 * e)]; if p then nv, ni = nv + p.nv, ni + p.ni end end
    if nv == 0 then return nil end; if nv > 65535 then error(nv .. ' points in one mesh') end
    local dv, mv, vb = buffer('VertexBuffer', nv, 65535); local di, mi, ib = buffer('IndicesBuffer', ni, math.huge); local v, x = 0, 0
    for e = run, run + runs - 1 do local p = part[at(R + 2 * e)]; if p then
      local r = rows + ROW * at(R + 2 * e + 1); local px, py, pz, a, b, c, d, sx, sy, sz, pu, pv, rise = at(r), at(r + 1), at(r + 2), at(r + 3), at(r + 4), at(r + 5), at(r + 6), at(r + 7), at(r + 8), at(r + 9), at(r + 11), at(r + 12), at(r + 13)   -- rise: metres up for a metre along the shape's own x
      local r0, r1, r2, r3, r4, r5, r6, r7, r8 = 1 - 2 * (b * b + c * c), 2 * (a * b - c * d), 2 * (a * c + b * d), 2 * (a * b + c * d), 1 - 2 * (a * a + c * c), 2 * (b * c - a * d), 2 * (a * c - b * d), 2 * (b * c + a * d), 1 - 2 * (a * a + b * b)
      local sv, si = p.sv, p.si
      for from = 0, p.nv - 1, 1000 do for q = from, math.min(from + 999, p.nv - 1) do
        local f, g = sv[q], dv[v + q]; local fp, fn = f.pos, f.normal; local x1, y1, z1, nx, ny, nz = fp.x * sx, fp.y * sy, fp.z * sz, fn.x / sx, fn.y / sy, fn.z / sz; y1, nx = y1 + rise * x1, nx - rise * ny
        g.pos:set(px + r0 * x1 + r1 * y1 + r2 * z1, py + r3 * x1 + r4 * y1 + r5 * z1, pz + r6 * x1 + r7 * y1 + r8 * z1)
        local mx, my, mz = r0 * nx + r1 * ny + r2 * nz, r3 * nx + r4 * ny + r5 * nz, r6 * nx + r7 * ny + r8 * nz; local len = math.max(1e-9, math.sqrt(mx * mx + my * my + mz * mz)); g.normal:set(mx / len, my / len, mz / len)
        g.uv:set(f.uv); g.uv.x, g.uv.y = g.uv.x + pu, g.uv.y - pv   -- (a file's v runs the other way than the list's)
      end breathe() end
      for q = 0, p.ni - 1 do di[x + q] = si[q] + v end; v, x = v + p.nv, x + p.ni
    end end
    local z = dv[nv - 1]; for q = nv, mv - 1 do local g = dv[q]; g.pos:set(z.pos); g.normal:set(z.normal); g.uv:set(z.uv) end; for q = ni, mi - 1 do di[q] = nv - 1 end
    -- the paint's own name first, and then the paint: given in any other way it stays black
    local mesh = root:createMesh('SHAPES_' .. k, source.paint, vb, ib, false, false); if not mesh then error('no mesh came back') end
    mesh:setMaterialsFrom(source.m); return mesh
  end

  local run, squares = 0, {}
  for k = 0, nMeshes - 1 do
    local o = M + 11 * k; local runs, source = at(o + 8), part[at(o + 7)]
    if source then squares[k] = { k = k, run = run, runs = runs, source = source, shade = at(o + 6) == 1, x = at(o), y = at(o + 1), z = at(o + 2), lo = at(o + 3), hi = at(o + 4), side = at(o + 5), on = false } end
    run = run + runs
  end
  for g = 0, nGroups - 1 do
    local o = G + 6 * g; local own = { x = at(o), y = at(o + 1), z = at(o + 2), gate = at(o + 3) }; local first = at(o + 4)
    for k = first, first + at(o + 5) - 1 do if squares[k] then squares[k].group = own; own[#own + 1] = squares[k] end end
    groups[#groups + 1] = own
  end
  return string.format('%d copies in %d squares, %d shapes lost; read in %.0f ms', nRows, nMeshes, lost, (clock() - t0) * 1000)
end

local function apart(e, m) return math.sqrt((e.x - m.x) ^ 2 + (e.y - m.y) ^ 2 + (e.z - m.z) ^ 2) end
-- is a square to be seen from here, or from somewhere up to `room` metres away? far: how far its group is, d: how far it is itself
local function due(m, far, d, room)
  if m.side == 1 and far >= m.group.gate + room or m.side == 2 and far < m.group.gate - room then return false end
  return d >= m.lo - room and d < m.hi + room
end

local fresh = false   -- something new is in the queue
local function look(first, step)
  local e = sim.cameraPosition
  for i = first, #groups, step do
    local g = groups[i]; local far = apart(e, g)
    for k = 1, #g do
      local m = g[k]; local d = apart(e, m)
      if m.mesh then
        local on = due(m, far, d, 0); if on ~= m.on then m.on = on; m.mesh:setVisible(on) end
        if not on and not due(m, far, d, KEEP) then bin[#bin + 1] = m.mesh; m.mesh = nil end
      elseif not m.queued and not m.empty and due(m, far, d, AHEAD) then m.queued = true; queue[#queue + 1] = m; fresh = true end
    end
  end
end

-- what is to be seen now comes first and of that the nearest, then what will be seen soonest. What is out of reach by now is left out
local LATER = 1e6
local function sorted()
  local e, l = sim.cameraPosition, {}
  for i = 1, #queue do
    local m = queue[i]; local far, d = apart(e, m.group), apart(e, m)
    if due(m, far, d, KEEP) then m.wait = due(m, far, d, 0) and d or LATER + math.max(m.lo - d, d - m.hi, m.side == 1 and far - m.group.gate or 0, m.side == 2 and m.group.gate - far or 0); l[#l + 1] = m else m.queued = false end
  end
  table.sort(l, function(a, b) return a.wait > b.wait end); queue, fresh = l, false
end
local function missing() local m = queue[#queue]; return m and m.wait and m.wait < LATER end

local made, failed = 0, 0
local function make(m)
  local ok, mesh = pcall(weld, m.k, m.run, m.runs, m.source); m.queued = false
  if not ok or not mesh then m.empty = true; if not ok then failed = failed + 1 end; if not ok and failed < 4 then say('a square stays empty: ' .. tostring(mesh)) end; return end
  local e = sim.cameraPosition; mesh:setShadows(m.shade); m.mesh, m.on, made = mesh, due(m, apart(e, m.group), apart(e, m), 0), made + 1; mesh:setVisible(m.on)
end
local function work() while true do if #queue == 0 then coroutine.yield() else make(table.remove(queue)); breathe() end end end

local ok, said = pcall(stand); say(ok and said or 'FAILED, nothing in the list stands: ' .. tostring(said))
local turn, last, hand, busy = 0, nil, coroutine.create(work), false
local since, before, jumps = nil, 0, 0   -- a jump whose squares do not all stand yet; the log is told of the first few
function script.update(dt)
  local e = sim.cameraPosition; local jumped = not last or apart(e, last) > JUMP; local start, t0 = not last, clock(); last = { x = e.x, y = e.y, z = e.z }
  if jumped then since, before = t0, made; look(1, 1) else turn = turn % SLICE + 1; look(turn, SLICE) end
  if fresh or jumped or turn == 1 and #queue > 0 then sorted() end
  local rush = missing(); if #queue > 0 or busy then
    limit = start and rush and math.huge or clock() + (rush and RUSH or EASE) / 1000
    repeat local fine, why = coroutine.resume(hand); if not fine then say('the making stopped: ' .. tostring(why)); hand = coroutine.create(work) end until not start or not missing()
    busy = true; if #queue == 0 and clock() < limit then busy = false end
  end
  if since and not missing() then jumps = jumps + 1; if jumps < 20 then say(string.format('%d squares stood %.0f ms after a jump', made - before, (clock() - since) * 1000)) end; since = nil end
  for _ = 1, math.min(#bin, rush and 20 or 4) do table.remove(bin):dispose() end
end
