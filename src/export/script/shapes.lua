-- shapes.lua: WHAT STANDS MANY TIMES IS MADE HERE, while the track loads: each shape's points, laid where the list says and welded by square, wearing the shape's own paint. worldlaid.js works the list out and says how it lies.
-- Near and far: a square is shown between its two distances; where small squares and a wide one hold the same things, the wide one's distance (its gate) decides for both at once.
local PARTS = { --[[PARTS]] }
local ROW, clock, sim = 14, os.preciseClock, ac.getSim()
local function say(text) ac.log('shapes: ' .. text) end
local SLICE = 4   -- frames until every square was looked at again

local groups, meshes = {}, {}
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

  local points, faces, failed = 0, 0, 0
  local function weld(k, run, runs, source)
    local nv, ni = 0, 0; for e = run, run + runs - 1 do local p = part[at(R + 2 * e)]; if p then nv, ni = nv + p.nv, ni + p.ni end end
    if nv == 0 then return nil end; if nv > 65535 then error(nv .. ' points in one mesh') end
    local vb, ib = ac.VertexBuffer(nv), ac.IndicesBuffer(ni); local dv, di, v, x = vb.raw, ib.raw, 0, 0
    for e = run, run + runs - 1 do local p = part[at(R + 2 * e)]; if p then
      local r = rows + ROW * at(R + 2 * e + 1); local px, py, pz, a, b, c, d, sx, sy, sz, pu, pv, rise = at(r), at(r + 1), at(r + 2), at(r + 3), at(r + 4), at(r + 5), at(r + 6), at(r + 7), at(r + 8), at(r + 9), at(r + 11), at(r + 12), at(r + 13)   -- rise: metres up for a metre along the shape's own x
      local r0, r1, r2, r3, r4, r5, r6, r7, r8 = 1 - 2 * (b * b + c * c), 2 * (a * b - c * d), 2 * (a * c + b * d), 2 * (a * b + c * d), 1 - 2 * (a * a + c * c), 2 * (b * c - a * d), 2 * (a * c - b * d), 2 * (b * c + a * d), 1 - 2 * (a * a + b * b)
      local sv, si = p.sv, p.si
      for q = 0, p.nv - 1 do
        local f, g = sv[q], dv[v + q]; local fp, fn = f.pos, f.normal; local x1, y1, z1, nx, ny, nz = fp.x * sx, fp.y * sy, fp.z * sz, fn.x / sx, fn.y / sy, fn.z / sz; y1, nx = y1 + rise * x1, nx - rise * ny
        g.pos:set(px + r0 * x1 + r1 * y1 + r2 * z1, py + r3 * x1 + r4 * y1 + r5 * z1, pz + r6 * x1 + r7 * y1 + r8 * z1)
        local mx, my, mz = r0 * nx + r1 * ny + r2 * nz, r3 * nx + r4 * ny + r5 * nz, r6 * nx + r7 * ny + r8 * nz; local len = math.max(1e-9, math.sqrt(mx * mx + my * my + mz * mz)); g.normal:set(mx / len, my / len, mz / len)
        g.uv:set(f.uv); g.uv.x, g.uv.y = g.uv.x + pu, g.uv.y - pv   -- (a file's v runs the other way than the list's)
      end
      for q = 0, p.ni - 1 do di[x + q] = si[q] + v end; v, x = v + p.nv, x + p.ni
    end end
    -- the paint's own name first, and then the paint: given in any other way it stays black
    local mesh = root:createMesh('SHAPES_' .. k, source.paint, vb, ib, false, true); if not mesh then error('no mesh came back') end
    mesh:setMaterialsFrom(source.m); points, faces = points + nv, faces + ni / 3; return mesh
  end

  local run = 0
  for k = 0, nMeshes - 1 do
    local o = M + 11 * k; local runs, source = at(o + 8), part[at(o + 7)]; local first = run; run = run + runs
    if source then
      local ok, mesh = pcall(weld, k, first, runs, source)
      if ok and mesh then mesh:setShadows(at(o + 6) == 1); mesh:setVisible(false); meshes[k] = { mesh = mesh, x = at(o), y = at(o + 1), z = at(o + 2), lo = at(o + 3), hi = at(o + 4), side = at(o + 5), on = false } elseif not ok then failed = failed + 1; if failed < 4 then say('a square stays empty: ' .. tostring(mesh)) end end
    end
  end
  for g = 0, nGroups - 1 do local o = G + 6 * g; local own = { x = at(o), y = at(o + 1), z = at(o + 2), gate = at(o + 3) }; local first = at(o + 4); for k = first, first + at(o + 5) - 1 do if meshes[k] then own[#own + 1] = meshes[k] end end; groups[#groups + 1] = own end
  say(string.format('%d copies stand in %d meshes, %d points, %d triangles, %.0f ms; %d shapes lost, %d squares empty', nRows, nMeshes - failed, points, faces, (clock() - t0) * 1000, lost, failed))
end

local function look(first, step)
  local e = sim.cameraPosition; local ex, ey, ez, sqrt = e.x, e.y, e.z, math.sqrt
  for i = first, #groups, step do
    local g = groups[i]; local far = g.gate > 0 and sqrt((ex - g.x) ^ 2 + (ey - g.y) ^ 2 + (ez - g.z) ^ 2) >= g.gate
    for k = 1, #g do local m = g[k]; local on = false; if m.side ~= (far and 1 or 2) then local d = sqrt((ex - m.x) ^ 2 + (ey - m.y) ^ 2 + (ez - m.z) ^ 2); on = d >= m.lo and d < m.hi end; if on ~= m.on then m.on = on; m.mesh:setVisible(on) end end
  end
end

local ok, err = pcall(stand); if not ok then say('FAILED, nothing in the list stands: ' .. tostring(err)) end
pcall(look, 1, 1)
local turn = 0
function script.update(dt) turn = turn % SLICE + 1; look(turn, SLICE) end
