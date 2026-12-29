-- carry.lua: THE TRACK'S OWN PIECES, NEAR AND FAR, stood while they can be seen from where one is and let go again. worldcarry.js took them out of the models and says how they lie; here their points are copied as they are.
-- Each piece is seen between two distances from its middle, both stretched with the field of view as the game stretches those of its own meshes (stretch). Near and far versions are asked by the same stretch in the same frame.
-- A file of pieces is read AHEAD metres before one of them is to be seen and let go KEEP metres after. It knows how far the camera may go before anything about it can change (wake), and until then it is not looked at.
-- The next one stands before the last one goes: while something that is to be seen is not there yet, nothing is hidden and nothing let go.
-- Buffers: the game never frees one a script made. So there is one for points and one for corners, filled again and again, and a mesh gets a copy. A list knows its length by a number of its own (_size), which is set for each piece; where
-- the patch no longer lets that be set, there is one buffer of each length in steps of STEP, and what is over is the last corner once more.
local clock, sim = os.preciseClock, ac.getSim()
local function say(text) ac.log('carry: ' .. text) end
local AHEAD, KEEP = 250, 350     -- m
local EASE, SOON, RUSH = 0.5, 1.5, 10   -- ms of a frame for making: usually; when something is due within half of AHEAD; when something is missing
local READS, FLYING = 6, 24e6    -- files and bytes being read at a time; four times that when something is missing
local MOST = 2                   -- the largest stretch: seen through a long lens all versions stay as if it were no longer than that
local STEP, ROW, HEAD = 1.1, 10, 3
local ALWAYS = math.huge

local X, Y, Z, LO, HI, AT, NV, NI, PAINT, KIND = {}, {}, {}, {}, {}, {}, {}, {}, {}, {}   -- of each piece
local FIRST, COUNT, BYTES = {}, {}, {}                                                      -- of each file of pieces
local state, wake, near, mesh, on = {}, {}, {}, {}, {}   -- state: nil, 'asked', 'reading', 'read', 'stands', 'broken'; near: metres until one of its pieces is seen, 0: now
local nFiles, paint, root, dir = 0, {}, nil, ac.dirname() .. '/carry/'
local asked, held = {}, {}                               -- files that are wanted and do not stand yet; what was read of them
local flying, inflight = 0, 0
local stands, bytes, most, lates, worst = 0, 0, 0, 0, 0

-- how much farther all is seen than it says
local function stretch() return 1 end

-- ---- buffers ----
local points, corners, exact = nil, nil, true
local lengths = { V = {}, I = {} }
local function stepped(kind, n, top) local size = 24; while size < n do size = math.ceil(size * STEP / 3) * 3 end; size = math.min(size, top); local own = lengths[kind]; if not own[size] then own[size] = kind == 'V' and ac.VertexBuffer(size) or ac.IndicesBuffer(size) end; return own[size], size end
local function filled(data, at, nv, ni)
  local from = ffi.cast('const char*', data) + at
  if exact then
    if not points then points = ac.VertexBuffer(65535) end; if not corners or corners.top < ni then corners = { top = math.max(ni, 200000) }; corners.list = ac.IndicesBuffer(corners.top) end
    ffi.copy(points.raw, from, nv * 44); ffi.copy(corners.list.raw, from + nv * 44, ni * 2); points._size, corners.list._size = nv, ni; return points, corners.list
  end
  local v, sv = stepped('V', nv, 65535); local i, si = stepped('I', ni, ALWAYS); ffi.copy(v.raw, from, nv * 44); ffi.copy(i.raw, from + nv * 44, ni * 2)
  for q = nv, sv - 1 do ffi.copy(v.raw + q, v.raw + (nv - 1), 44) end; for q = ni, si - 1 do i.raw[q] = nv - 1 end; return v, i
end

-- ---- the list ----
local function open()
  local t0 = clock(); local data = io.load(dir .. 'carry.list'); if not data then error('the list is not there') end; local byte, floor = string.byte, math.floor
  local function f(i) local a, b, c, d = byte(data, 4 * i + 1, 4 * i + 4); local e = (d % 128) * 2 + floor(c / 128); if e == 0 then return 0 end; local v = (1 + ((c % 128) * 65536 + b * 256 + a) / 8388608) * 2 ^ (e - 127); return d > 127 and -v or v end
  local nPaints, n, nPieces = f(0), f(1), f(2); if #data ~= 4 * (3 + HEAD * n + ROW * nPieces) then error('the list is cut off') end
  for k = 1, n do local o = 3 + HEAD * (k - 1); FIRST[k], COUNT[k], BYTES[k], wake[k] = floor(f(o)) + 1, floor(f(o + 1)), f(o + 2), 0 end; local rows = 3 + HEAD * n
  for i = 1, nPieces do local o = rows + ROW * (i - 1); X[i], Y[i], Z[i], LO[i], HI[i], AT[i], NV[i], NI[i], PAINT[i], KIND[i] = f(o), f(o + 1), f(o + 2), f(o + 3), f(o + 4), f(o + 5), f(o + 6), f(o + 7), f(o + 8), f(o + 9) end
  local track = ac.findNodes('trackRoot:yes'); local all, lost = track:findMeshes('CARRIES_?'), 0; for i = 1, #all do local m = all:at(i); paint[tonumber(m:name():match('%d+$'))] = { m = m, name = m:materialName(1) } end; all:setVisible(false)
  for i = 0, nPaints - 1 do if not paint[i] then lost = lost + 1 end end; root = track:createNode('CARRY_STAND', false); nFiles = n
  return string.format('%d pieces in %d files, %d of %d paints lost; read in %.0f ms', nPieces, n, lost, nPaints, (clock() - t0) * 1000)
end

-- ---- what is seen from here ----
local path, k = 0, 1        -- the way the camera has gone; the stretch
local missing = 0           -- files of which something is to be seen now, or by the next frames, and does not stand
local function look(p, e)
  local room, slack, st = ALWAYS, ALWAYS, state[p]; local there = st == 'stands'; local hold = missing > 0
  for i = FIRST[p], FIRST[p] + COUNT[p] - 1 do
    local dx, dy, dz = e.x - X[i], e.y - Y[i], e.z - Z[i]; local d = math.sqrt(dx * dx + dy * dy + dz * dz); local lo, hi = LO[i] * k, HI[i] * k
    local gap = d < lo and lo - d or d >= hi and d - hi or 0; if gap < room then room = gap end
    if there then
      local now = gap == 0; local m = mesh[i]; slack = math.min(slack, math.abs(d - lo), math.abs(d - hi))
      if m and now ~= on[i] then if now or not hold then on[i] = now; m:setVisible(now) else slack = 0 end end
    end
  end
  near[p] = room
  if there then if room > KEEP then if hold then slack = 0 else return 'go' end else slack = math.min(slack, KEEP - room) end; wake[p] = path + slack
  elseif st == nil then if room <= AHEAD then state[p] = 'asked'; asked[#asked + 1] = p; wake[p] = path else wake[p] = path + room - AHEAD end
  else wake[p] = st == 'broken' and ALWAYS or path end   -- on its way: looked at in every frame
end

local gone = {}
local function drop(p) for i = FIRST[p], FIRST[p] + COUNT[p] - 1 do if mesh[i] then gone[#gone + 1] = mesh[i]; mesh[i], on[i] = nil, nil end end; state[p] = nil; wake[p] = path; stands = stands - 1; bytes = bytes - BYTES[p] end

local told = 0
local function make(p, e)
  local data = held[p]; local i = data.next or FIRST[p]
  local src = paint[PAINT[i]]
  if src then
    local v, x = filled(data.text, AT[i], NV[i], NI[i]); local ok, m = pcall(function() return root:createMesh('CARRY_' .. i, src.name, v, x, false, false) end)
    if ok and m then
      if exact and told == 0 then local was = m:getVertices(); if not was or was:size() ~= NV[i] then exact = false; say('a buffer has only the length it was made with'); m:dispose(); return end end
      m:setMaterialsFrom(src.m); m:setShadows(KIND[i] % 2 == 1); if KIND[i] >= 2 then m:setTransparent(true) end
      local d = math.sqrt((e.x - X[i]) ^ 2 + (e.y - Y[i]) ^ 2 + (e.z - Z[i]) ^ 2); on[i] = d >= LO[i] * k and d < HI[i] * k; m:setVisible(on[i]); mesh[i] = m
    elseif told < 4 then say('a piece stays empty: ' .. tostring(m)) end; told = told + 1
  end
  if i + 1 < FIRST[p] + COUNT[p] then data.next = i + 1 else held[p] = nil; state[p] = 'stands'; stands = stands + 1; bytes = bytes + BYTES[p]; most = math.max(most, bytes); wake[p] = path end
end

local function got(p, text)
  flying, inflight = flying - 1, inflight - BYTES[p]
  if state[p] ~= 'reading' then return end   -- nobody wants it any more
  if not text or #text ~= BYTES[p] then state[p] = 'broken'; say(string.format('file %d could not be read: its pieces stay empty', p - 1)); return end
  held[p] = { text = text }; state[p] = 'read'
end
local function fileOf(p) return string.format('%s%05d.bin', dir, p - 1) end

local ok, said = pcall(open); say(ok and said or 'FAILED, the pieces do not stand: ' .. tostring(said))
local last, start, since, seen = nil, true, nil, 0
local function first(a, b) return near[a] < near[b] end
function script.update(dt)
  if nFiles == 0 then return end
  local e, t0 = sim.cameraPosition, clock(); local s = math.min(MOST, stretch()); local step = last and math.sqrt((e.x - last.x) ^ 2 + (e.y - last.y) ^ 2 + (e.z - last.z) ^ 2) or 0; last = last or {}; last.x, last.y, last.z = e.x, e.y, e.z; path = path + step
  local anew = s ~= k; k = s
  if anew or step > AHEAD / 4 then   -- a jump, or another lens: what is to be seen now may not have been asked for yet, so nothing is hidden before that is known
    missing = math.max(missing, 1) end
  for p = 1, nFiles do if anew or path >= wake[p] then if look(p, e) == 'go' then drop(p) end end end
  -- what is wanted and does not stand: the nearest first. What is out of reach by now is left out
  local n, late = 0, 0; for i = 1, #asked do local p = asked[i]; local st = state[p]
    if st == 'stands' or st == 'broken' then asked[i] = nil elseif near[p] > KEEP then state[p], held[p] = nil, nil; wake[p] = path; asked[i] = nil else n = n + 1; asked[i] = nil; asked[n] = p; if near[p] <= 3 * step then late = late + 1 end end end
  if late > 0 and not since then since, seen = t0, late elseif late > 0 then seen = math.max(seen, late) end
  missing = late; if n > 1 then table.sort(asked, first) end
  local much = late > 0 and 4 or 1
  for i = 1, n do local p = asked[i]
    if start and near[p] == 0 then if state[p] == 'asked' then state[p] = 'reading'; flying, inflight = flying + 1, inflight + BYTES[p]; got(p, io.load(fileOf(p))) end
    elseif not start and state[p] == 'asked' then if flying >= READS * much or inflight >= FLYING * much then break end
      state[p] = 'reading'; flying, inflight = flying + 1, inflight + BYTES[p]; io.loadAsync(fileOf(p), function(err, text) got(p, not err and text or nil) end) end end
  local limit = start and ALWAYS or clock() + (late > 0 and RUSH or n > 0 and near[asked[1]] < AHEAD / 2 and SOON or EASE) / 1000
  for i = 1, n do local p = asked[i]; while state[p] == 'read' and clock() < limit do make(p, e) end; if clock() >= limit then break end end
  if missing > 0 then local left = 0; for i = 1, n do local p = asked[i]; if near[p] <= 3 * step and state[p] ~= 'stands' and state[p] ~= 'broken' then left = left + 1 end end; missing = left end
  if since and missing == 0 then lates = lates + 1; local ms = (clock() - since) * 1000; worst = math.max(worst, ms); if lates < 30 then say(string.format('%s: %d files stood after %.0f ms; %d files, %.0f MB there', start and 'at the start' or 'late', seen, ms, stands, bytes / 1e6)) end; since = nil end
  for _ = 1, math.min(#gone, 24) do table.remove(gone):dispose() end; start = false
end
