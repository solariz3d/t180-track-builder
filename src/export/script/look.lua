-- look.lua: THE NAME OF A PLACE AND THE MENU OF PLACES, drawn. What there is to draw is told by rules.lua (its head says what S holds); PLACES and MAP (tools/world-map.cjs) lie before this file.
-- All lengths are in u: a 1080th of the height of the screen, x from its middle, y from its top. With three screens the middle one counts; on a narrow one the menu is made smaller as a whole. Times are seconds.
-- Two canvases, for a track's script has no flat screen: `strip` holds the name, a line of words and the pump, high in the view; `chart` holds the menu, opaque. Each is painted only while something on it moves. The pass at
-- the end lays them over the picture and makes the rest itself: the tint along the top edge, the menu's ink, the dark slab that crosses the view while the car is moved.
-- The strip is painted twice, over black and over white: how solid it is comes out of the difference, so it does not matter what the game keeps as a canvas's own solidity.
local TILT, WIDE, STRIP = math.tan(math.rad(12)), 1920, 300
local C = { ink = rgb(15, 18, 34), panel = rgb(26, 31, 58), edge = rgb(70, 79, 134), paper = rgb(245, 242, 234), dim = rgb(163, 170, 203), live = rgb(255, 45, 135), mine = rgb(21, 87, 217), act = rgb(255, 194, 26), water = rgb(62, 104, 176) }
for _, c in pairs(C) do c:scale(1 / 255) end
local FONT = { regular = 'places/BarlowCondensed-Regular.ttf', semibold = 'places/BarlowCondensed-SemiBold.ttf', bold = 'places/BarlowCondensed-Bold.ttf' }
do   -- a letter file that is not there is told once in the game's log, and its words are drawn in the system's own letters
  local lack = {} for font, plain in pairs({ regular = 'Segoe UI', semibold = 'Segoe UI;Weight=SemiBold', bold = 'Segoe UI;Weight=Bold' }) do if not io.fileExists(ac.dirname() .. '/' .. FONT[font]) then lack[#lack + 1] = FONT[font] FONT[font] = plain end end
  if #lack > 0 then table.sort(lack) ac.log('places: these letters are missing, the system\'s own stand in: ' .. table.concat(lack, ', ')) end
end
local LOOK = { life = 4 }

-- ---- curves ----
local function clamp(v) return math.max(0, math.min(1, v)) end
local function mix(a, b, t) return a + (b - a) * t end
local function out4(u) return 1 - math.pow(1 - u, 4) end
local function in3(u) return u * u * u end
local function both(u) if u < 0.5 then return 4 * u * u * u end return 1 - math.pow(-2 * u + 2, 3) / 2 end
local function span(t, a, b, curve) local u = clamp((t - a) / (b - a)) return curve and curve(u) or u end

-- ---- the pen ----
local K, X0, Y0 = 1, 960, 0   -- dots in one u; where x = 0 and y = 0 lie on the canvas, in u
local function at(x, y) return vec2((X0 + x) * K, (Y0 + y) * K) end
local function tone(c, a) return rgbm(c.r, c.g, c.b, clamp(a)) end
local function quad(a, b, c, d, e, f, g, h, colour, solid) ui.drawQuadFilled(at(a, b), at(c, d), at(e, f), at(g, h), tone(colour, solid)) end
local function slab(x, y, w, h, colour, solid) local k = h * TILT / 2 quad(x - w / 2 + k, y - h / 2, x + w / 2 + k, y - h / 2, x + w / 2 - k, y + h / 2, x - w / 2 - k, y + h / 2, colour, solid) end
local function box(x0, y0, x1, y1, colour, solid) ui.drawRectFilled(at(x0, y0), at(x1, y1), tone(colour, solid)) end
local function line(p, colour, solid, w, dx, dy) if #p < 4 then return end for i = 1, #p, 2 do ui.pathLineTo(at(p[i] + (dx or 0), p[i + 1] + (dy or 0))) end ui.pathStroke(tone(colour, solid), false, w * K) end
local function clipped(x0, y0, x1, y1, f) ui.pushClipRect(at(x0, y0), at(x1, y1), true) f() ui.popClipRect() end
-- a letter's foot is given, the game wants the top of its line. Which of the two heights the font file names is used is seen from the line's own height
local wides, rises = { regular = {}, semibold = {}, bold = {} }, {}
local function wide(s, font, size) local w = wides[font][s] if not w then ui.pushDWriteFont(FONT[font]) w = ui.measureDWriteText(s, 200).x / 200 ui.popDWriteFont() wides[font][s] = w end return w * size end
local function text(s, font, size, x, foot, colour, solid)
  if solid <= 0 or s == ' ' then return end ui.pushDWriteFont(FONT[font]) if not rises[font] then rises[font] = ui.measureDWriteText('H', 200).y / 200 > 1.27 and 1.075 or 1 end
  ui.dwriteDrawText(s, size * K, at(x, foot - size * rises[font]), tone(colour, solid)) ui.popDWriteFont()
end
-- where each letter stands: { letter, x from the first one's edge }, and how long all of it is
local function letters(s, font, size, track, space)
  local l, i, gaps = {}, 0, 0 for c in s:gmatch('[%z\1-\127\194-\244][\128-\191]*') do local so = s:sub(1, i + #c) l[#l + 1] = { c, wide(so, font, size) - wide(c, font, size) + #l * track + gaps * space } i = i + #c if c == ' ' then gaps = gaps + 1 end end
  return l, wide(s, font, size) + track * (#l - 1) + gaps * space
end
local function spaced(s, size, track, x, foot, colour, solid, middle) if solid <= 0 then return end local l, w = letters(s, 'semibold', size, track, 0) if middle then x = x - w / 2 end for _, c in ipairs(l) do text(c[1], 'semibold', size, x + c[2], foot, colour, solid) end end
local function shaded(s, size, track, foot, drop, solid) spaced(s, size, track, 0, foot + drop, C.ink, solid * 0.6, true) spaced(s, size, track, 0, foot, C.paper, solid, true) end
local function pump(x, y, h, colour, inside, solid)
  local w = h * 0.52 local l, t = x - w * 0.72, y - h / 2 box(l, t, l + w, t + h, colour, solid) box(l + w * 0.2, t + h * 0.13, l + w * 0.8, t + h * 0.42, inside, solid)
  line({ l + w, t + h * 0.55, l + w * 1.32, t + h * 0.55, l + w * 1.32, t + h * 0.88, l + w * 1.62, t + h * 0.88, l + w * 1.62, t + h * 0.3, l + w * 1.35, t + h * 0.12 }, colour, solid, h * 0.09)
end

-- ---- the piece of road a place lies on, seen from above and laid level: 48 points, x from 0 to 1, y the bend beside it. Taken longer until it has a bend worth seeing ----
local N = 48
local function nearest(p, x, z)   -- how far from the line p, and how far along it
  local best, where, s = math.huge, 0, 0 for i = 3, #p, 2 do local ax, az = p[i - 2], p[i - 1] local dx, dz = p[i] - ax, p[i + 1] - az local l2 = dx * dx + dz * dz local u = l2 > 0 and clamp(((x - ax) * dx + (z - az) * dz) / l2) or 0
    local ex, ez, l = x - ax - dx * u, z - az - dz * u, math.sqrt(l2) local d = ex * ex + ez * ez if d < best then best, where = d, s + l * u end s = s + l end
  return best, where, s
end
local pieces = {}
local function pieceOf(id)
  if pieces[id] then return pieces[id] end local place for _, p in ipairs(PLACES) do if p.id == id then place = p end end
  local road, mid, all = MAP.roads[MAP.of[id]], 0, 0 if road then local _ _, mid, all = nearest(road, place.x, place.z) else local best = math.huge for _, r in ipairs(MAP.roads) do local d, m, l = nearest(r, place.x, place.z) if d < best then best, road, mid, all = d, r, m, l end end end
  local seg, s = 3, 0 local function along(d)   -- the road's point d metres on; d only grows within one piece
    d = math.max(0, math.min(all, d)) while true do local l = math.sqrt((road[seg] - road[seg - 2]) ^ 2 + (road[seg + 1] - road[seg - 1]) ^ 2) if d <= s + l or seg + 2 > #road then local u = l > 0 and clamp((d - s) / l) or 0 return mix(road[seg - 2], road[seg], u), mix(road[seg - 1], road[seg + 1], u) end s, seg = s + l, seg + 2 end end
  local xs, ys = {}, {}
  for _, long in ipairs({ 1400, 2200, 3200 }) do
    local len = math.min(long, all * 0.6) local a, qx, qz = math.max(0, math.min(all - len, mid - len / 2)), {}, {} seg, s = 3, 0 for i = 1, N do qx[i], qz[i] = along(a + len * (i - 1) / (N - 1)) end
    local dx, dz = qx[N] - qx[1], qz[N] - qz[1] local l2, lo, hi = math.max(1, dx * dx + dz * dz), math.huge, -math.huge
    for i = 1, N do local ex, ez = qx[i] - qx[1], qz[i] - qz[1] xs[i], ys[i] = (ex * dx + ez * dz) / l2, (ex * dz - ez * dx) / l2 lo, hi = math.min(lo, ys[i]), math.max(hi, ys[i]) end
    for i = 1, N do ys[i] = ys[i] - (lo + hi) / 2 end if hi - lo > 0.12 then break end
  end
  for _ = 1, 6 do local q = {} for i = 1, N do q[i] = ys[i] end for i = 2, N - 1 do ys[i] = (q[i - 1] + 2 * q[i] + q[i + 1]) / 4 end end   -- no corners
  local most = 0 for i = 1, N do most = math.max(most, math.abs(ys[i])) end pieces[id] = { xs = xs, ys = ys, most = most } return pieces[id]
end

-- ---- the strip: the name of a place just found, one line of words, the pump ----
local SIZE, TRACK, SPACE, MOST, FOOT, FROM, LINE, OVER, TALL = 112, 9, -9, 1240, 158, 104, 176, 46, 62
local function drawName(n)
  local t, name = n.age, n.name:upper() local _, w0 = letters(name, 'semibold', SIZE, TRACK, SPACE) local k = math.min(1, MOST / w0) local size = SIZE * k local l, w = letters(name, 'semibold', size, TRACK * k, SPACE * k) local half = w / 2 + OVER
  clipped(-960, 0, 960, LINE - 2, function ()   -- the letters come up from behind the road, and go down behind it again
    for pass = 1, 2 do for i, c in ipairs(l) do
      local up, down = out4(clamp((t - 0.6 - (i - 1) * 0.022) / 0.4)), in3(clamp((t - 3.36 - (i - 1) * 0.011) / 0.3)) local y = FOOT + FROM * (1 - up) + FROM * down
      if up > 0 and down < 1 then if pass == 1 then text(c[1], 'semibold', size, c[2] - w / 2, y + 4, C.ink, 0.55) else text(c[1], 'semibold', size, c[2] - w / 2, y, C.paper, 1) end end end end
  end)
  -- the road: drawn along its bends, then level, then taken up from behind by the slab as it drives off
  local P = pieceOf(n.id) local low, bend = math.min(1, TALL / math.max(1e-6, P.most * 2 * half)), 1 - span(t, 0.3, 0.76, both) local to, from, mid = span(t, 0, 0.5, both), span(t, 3.34, 3.9, in3), LINE - TALL * bend
  local function on(u) local f = u * (N - 1) local i = math.min(N - 2, math.floor(f)) local g = f - i return mix(-half + 2 * half * u, -half + 2 * half * mix(P.xs[i + 1], P.xs[i + 2], g), bend), mid + mix(P.ys[i + 1], P.ys[i + 2], g) * 2 * half * low * bend end
  if to > from then local r = {} local function put(u) local x, y = on(u) r[#r + 1] = x r[#r + 1] = y end put(from) for i = 0, N - 1 do local u = i / (N - 1) if u > from and u < to then put(u) end end put(to) line(r, C.ink, 0.5, 4, 0, 3) line(r, C.paper, 1, 4) end
  if from < 1 then local u if from > 0 then u = math.max(mix(0.5, 1, clamp(from * 1.6)), from) elseif t < 0.5 then u = to else u = mix(1, 0.5, span(t, 0.5, 0.95, out4)) end local x, y = on(u) slab(x, y + 1, 32, 17, C.ink, 0.6) slab(x, y, 26, 12, C.live, 1) end
  if n.count then shaded(n.count:upper(), 30, 3, 216, 2, math.min(span(t, 0.85, 1.15), 1 - span(t, 3.3, 3.5))) end
end
local function sayAt(s) return math.min(span(s.age, 0, 0.2), 1 - span(s.age, s.life - 0.3, s.life)) end
local function drawFuel(f)
  local y, half = 262, 190 pump(-half - 34, y + 2, 38, C.ink, C.ink, 0.6) pump(-half - 34, y, 38, C.paper, C.ink, 1) slab(0, y + 2, 2 * half + 6, 20, C.ink, 0.7) slab(-half + half * f.at, y, 2 * half * f.at, 12, f.at >= 0.999 and C.paper or C.act, 1)
  local s = string.format('%.0f', f.litres) .. ' litres' text(s, 'semibold', 30, half + 22, y + 12, C.ink, 0.6) text(s, 'semibold', 30, half + 22, y + 10, C.paper, 1)
end

-- ---- the chart: the land from above, its roads spreading from the car, the places on it, and beside it the words of the one that is picked ----
local MX, MY, MAPW, LEAN, REACH, WEST = 390, 512, 1064, 0.07, 14000, 300
local ROAD = { { 'dirt', 1.3, 0.42 }, { 'road', 1.9, 0.8 }, { 'main', 2.6, 0.95 }, { 'track', 3.2, 1 } }
local UNDER, RIGHT = { hub = true }, { lastgas = true }   -- where a name stands below its mark, or right of it: the rule would lay it over another
local KIND, NEAR = { start = 'Start', station = 'Gas station', garage = 'Garage' }, 250
local GX, GY, GW, GH, TX = -870, 660, 250, 62, -870
local boxes, picked = {}, {}
local function sizeOf(p) if p.kind == 'station' and p.found then return 32, 25 end return 24, 17 end
local function followPick(m) if picked.of ~= m then picked = { of = m, now = m.pick, before = m.pick, from = 0 } elseif picked.now ~= m.pick then picked.before, picked.now, picked.from = picked.now, m.pick, m.age end return m.age - picked.from end
local function drawMenu(m, car, since)
  local t, z, l = m.age, MAPW / 2 / MAP.half, m.places local P, B = l[m.pick], l[picked.before] or l[m.pick] local g = both(clamp(since / 0.45)) local lx, lz = mix(B.x, P.x, g) * LEAN, mix(B.z, P.z, g) * LEAN
  local function X(x) return MX - (x - lx) * z end local function Y(v) return MY - (v - lz) * z end local reach = span(t, 0.12, 1.4, both) * REACH local function far(x, v) return math.sqrt((x - car.x) ^ 2 + (v - car.z) ^ 2) end
  ui.drawImage('places/map.dds', at(X(MAP.half), Y(MAP.half)), at(X(-MAP.half), Y(-MAP.half)), rgbm(1, 1, 1, span(t, 0.2, 0.7)))
  local function road(p, w, solid, colour)
    local run, b = {}, nil local function stop() line(run, colour, solid, w) run = {} end
    for i = 1, #p, 2 do local d = far(p[i], p[i + 1]) if b and (d <= reach) ~= (b <= reach) then local u = (reach - b) / (d - b) run[#run + 1] = X(mix(p[i - 2], p[i], u)) run[#run + 1] = Y(mix(p[i - 1], p[i + 1], u)) end
      if d <= reach then run[#run + 1] = X(p[i]) run[#run + 1] = Y(p[i + 1]) elseif #run > 0 then stop() end b = d end stop()
  end
  road(MAP.river, 6, 0.5, C.water) for _, k in ipairs(ROAD) do for _, r in ipairs(MAP.roads) do if r.kind == k[1] then road(r, k[2], k[3], C.paper) end end end
  ui.drawRectFilledMultiColor(at(-960, 0), at(-120, 1080), tone(C.ink, 0.94), tone(C.ink, 0), tone(C.ink, 0), tone(C.ink, 0.94))   -- ink under the words
  -- the places come when the roads have reached them
  local function come(p) return out4(clamp((reach - far(p.x, p.z)) / 1500)) end
  local function label(i, p, x, y, w, size, open, solid, colour, back)
    local h = size * 1.4 local long, k = (wide(p.name, 'semibold', size) + 18 + h * TILT) * open, h * TILT / 2 if long < 2 then return end local x0 = x + w / 2 + 6 if UNDER[p.id] then x0 = x - long / 2 y = y + w * 0.4 + h / 2 + 6 elseif p.x > WEST and not RIGHT[p.id] then x0 = x - w / 2 - 6 - long end
    quad(x0 + k, y - h / 2, x0 + long + k, y - h / 2, x0 + long - k, y + h / 2, x0 - k, y + h / 2, colour, solid * back) clipped(x0, 0, x0 + long, 1080, function () text(p.name, 'semibold', size, x0 + 9 + k, y + size * 0.35, C.paper, solid) end) boxes[i] = { x0, y - h / 2, x0 + long, y + h / 2 }
  end
  for i, p in ipairs(l) do local c, x, y, w, h = come(p), X(p.x), Y(p.z), sizeOf(p) p.sx, p.sy = x, y
    if c > 0 then if not p.name then slab(x, y, (w + 6) * c, (h + 6) * c, C.edge, 0.9) slab(x, y, w * c, h * c, C.ink, 1)
      else slab(x, y, (w + 7) * c, (h + 7) * c, C.ink, 1) slab(x, y, w * c, h * c, C.paper, 1) if p.kind == 'station' then pump(x, y, h * 0.74 * c, C.ink, C.paper, 1) end if i ~= m.pick then label(i, p, x, y, w, 24, 1, c, C.ink, 0.72) end end end end
  local c, u = come(P), out4(clamp(since / 0.24)) if c > 0 then local bw, bh = sizeOf(B) local pw, ph = sizeOf(P) local x, y, w, h = mix(X(B.x), X(P.x), u), mix(Y(B.z), Y(P.z), u), mix(bw, pw, u) * 1.35, mix(bh, ph, u) * 1.35
    slab(x, y, (w + 9) * c, (h + 9) * c, C.paper, 1) slab(x, y, w * c, h * c, C.mine, 1) if P.kind == 'station' then pump(x, y, h * 0.7 * c, C.paper, C.mine, u) end label(m.pick, P, x, y, w + 9, 31.2, u, c, C.mine, 1) end
  -- you: a pin over the ground, lifted over a place's mark when you are at one
  local here for i, p in ipairs(l) do if p.found and far(p.x, p.z) < NEAR then here = i break end end local x, y = X(here and l[here].x or car.x), Y(here and l[here].z or car.z) - (here and 20 + (here == m.pick and 5 or 0) or 0)
  local function pin(w, h, d, colour) ui.drawTriangleFilled(at(x - w / 2, y - h + d), at(x + w / 2, y - h + d), at(x, y + d), tone(colour, 1)) end pin(42, 35, 0, C.ink) pin(30, 26, -3, C.live)
  -- the words
  local n, km = 0, far(P.x, P.z) / 1000 for _, p in ipairs(l) do if p.found then n = n + 1 end end local function up(d) return out4(clamp((math.min(since, t - 0.15) - d) / 0.32)) end
  spaced(string.format('%d OF %d PLACES FOUND', n, #l), 30, 3, TX, 356, C.dim, span(t, 0.15, 0.4))
  local _, w = letters(P.name, 'semibold', 112, 3, 0) local size = 112 * math.min(1, 640 / w) clipped(-960, 360, 960, 496, function () spaced(P.name, size, 3, TX, 470 + 130 * (1 - up(0)), C.paper, 1) end)
  local b, row = up(0.06), 536 text(KIND[P.kind] or '', 'regular', 36, TX, row, C.dim, b) if km >= 0.25 then text(string.format('%.1f km away', km), 'regular', 36, TX + wide(KIND[P.kind] or '', 'regular', 36) + 28, row, C.dim, b) end
  if P.fuel then row = row + 50 pump(TX + 14, row - 12, 32, C.paper, C.ink, b) text('Fuel', 'regular', 36, TX + 44, row, C.paper, b) end
  local o, stays = span(t, 0.3, 0.5), P.busy and 'A car is there' or km < 0.25 and 'You are here' quad(GX + GH * TILT, GY, GX + GW + GH * TILT, GY, GX + GW, GY + GH, GX, GY + GH, stays and C.panel or C.act, o)
  text(stays or 'Go there', 'bold', 36, GX + 30, GY + GH / 2 + 12.6, stays and C.dim or C.ink, o) if not stays then text('Enter', 'regular', 25, GX + GW + 28, GY + GH / 2 + 8.75, C.dim, o) end
  text('Arrows   another place', 'regular', 25, TX, 962, C.dim, o) text((m.key or 'M') .. '   back to the road', 'regular', 25, TX, 998, C.dim, o)
end

-- ---- the pass: all of it over the picture ----
local strip, chart, stripOf, chartOf, stripK, chartK
local pass = { blendMode = render.BlendMode.BlendPremultiplied, depthMode = render.DepthMode.Off, async = true, cacheKey = 2, textures = { txStrip = false, txChart = false },
  values = { gInk = vec3(C.ink.r, C.ink.g, C.ink.b), gEdge = vec3(C.mine.r, C.mine.g, C.mine.b), gMid = vec2(0.5, 0.5), gSize = vec2(WIDE, 1080), gFit = 1, gNear = 1, gFace = 1, gTint = 0, gCover = 0, gStrip = 0, gChart = 0, gDark = 0, gFrom = 0, gTo = 0, gBand = 0, gWhite = 1, gLinear = 0 }, shader = [[
float4 over(float4 a, float4 b) { return a + b * (1.0 - a.a); }
float3 lit(float3 c) { return (gLinear > 0.5 ? pow(max(c, 0.0), float3(2.2, 2.2, 2.2)) : c) * gWhite; }
float4 main(PS_IN pin) {
  float2 at = float2((pin.Tex.x - gMid.x) * gSize.x, (pin.Tex.y - gMid.y) * gSize.y + 540.0);
  float t = gTint * saturate(1.0 - at.y / 300.0); float4 o = float4(lit(gInk) * t, t);
  float2 m = float2(at.x, at.y - 540.0) / (gFit * gNear);
  if (gCover > 0.0) {
    float3 c = gInk; float2 q = float2(m.x / 1920.0 + 0.5, m.y / 1080.0 + 0.5);
    if (gChart > 0.5 && q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) c = txChart.SampleLevel(samLinearClamp, q, 0.0).rgb;
    o = over(float4(lit(c) * gCover, gCover), o);
  }
  float2 s = float2(at.x / gNear / 1920.0 + 0.5, ((at.y - 540.0) / gNear + 540.0) / 300.0);
  if (gStrip > 0.5 && s.x > 0.0 && s.x < 1.0 && s.y > 0.0 && s.y < 0.995) {
    float3 b = txStrip.SampleLevel(samLinearClamp, float2(s.x, s.y * 0.5), 0.0).rgb; float3 w = txStrip.SampleLevel(samLinearClamp, float2(s.x, s.y * 0.5 + 0.5), 0.0).rgb;
    float a = saturate(1.0 - dot(w - b, float3(0.3334, 0.3333, 0.3333))); if (a > 0.004) o = over(float4(lit(saturate(b / a)) * a, a), o);
  }
  if (gFace < 0.5 || gDark >= 1.0) o = over(float4(lit(gInk) * gDark, gDark), o);
  else if (gTo > gFrom) {
    float x = at.x - 229.56 * (1.0 - at.y / 1080.0); float a = saturate(x - gFrom + 0.5) * saturate(gTo - x + 0.5); o = over(float4(lit(gInk) * a, a), o);
    float e = saturate(7.5 - abs(x - gBand)); o = over(float4(lit(gEdge) * e, e), o);
  }
  return o;
}]] }
local wasDark, opening = 0, false
-- how the view lies: u across it, and whether this face of three is the middle one. A headset's two eyes do not look through the middle of their pictures, so there the middle is asked for
local function view(v)
  local w, h = sim.windowWidth, sim.windowHeight if sim.isTripleMode then w = w / 3 end v.gMid.x, v.gMid.y, v.gNear, v.gFace = 0.5, 0.5, 1, 1
  if sim.isTripleMode or sim.isVRMode then local p = render.projectPoint(sim.cameraPosition + sim.cameraLook * 4) local there = p and math.abs(p.x - 0.5) < 0.35 and math.abs(p.y - 0.5) < 0.35
    if sim.isVRMode then local rt = render.getRenderTargetSize() if rt and rt.y > 0 then w, h = rt.x, rt.y end v.gNear = 0.55 if there then v.gMid.x, v.gMid.y = p.x, p.y end elseif p and not there then v.gFace = 0 end end
  return 540 * w / h, h
end
-- nothing on it moves: it is left as it is painted
local function still(S) local n, s, f = S.name, S.say, S.fuel return (n and n.id .. (n.age > 1.3 and n.age < 3.3 and '=' or string.format('%.3f', n.age)) or '') .. '/' .. (s and s.text .. string.format('%.3f', sayAt(s)) or '') .. '/' .. (f and string.format('%.1f', f.litres) or '') end
function LOOK.draw(S)
  local v = pass.values local half, high = view(v) local sharp, wall = math.min(1.5, math.max(0.5, high / 1080)), 2 * half
  v.gSize.x, v.gSize.y, v.gFit, v.gWhite, v.gLinear = wall, 1080, math.min(1, half / 960), sim.whiteReferencePoint, sim.isLinearColorSpaceActive and 1 or 0
  do
    local n, s, m = S.name, S.say, S.menu v.gStrip, v.gChart, v.gCover, v.gTint = 0, 0, 0, 0 pass.textures.txStrip, pass.textures.txChart = false, false
    if n or s or S.fuel then local key = still(S) v.gStrip = 1 if n then v.gTint = 0.62 * math.min(span(n.age, 0, 0.3), 1 - span(n.age, 3.5, 4)) end if s then v.gTint = math.max(v.gTint, 0.62 * sayAt(s)) end if sim.isVRMode then v.gTint = 0 end
      if stripK ~= sharp then if strip then strip:dispose() end strip, stripK, stripOf = ui.ExtraCanvas(vec2(WIDE * sharp, 2 * STRIP * sharp)), sharp, nil end pass.textures.txStrip = strip
      if key ~= stripOf then stripOf, K = key, sharp strip:clear(rgbm(0, 0, 0, 1)):update(function ()
        for i = 0, 1 do Y0 = i * STRIP if i == 1 then box(-960, 0, 960, STRIP, rgb(1, 1, 1), 1) end if n then drawName(n) end if s then if n then shaded(s.text, 30, 2, 250, 2, sayAt(s)) else shaded(s.text, 44, 2, 128, 3, sayAt(s)) end end if S.fuel then drawFuel(S.fuel) end end Y0 = 0 end) end
    end
    if m then local since = followPick(m) v.gChart, v.gCover = 1, m.leaving and 1 - clamp(m.leaving / 0.18) or span(m.age, 0, 0.22)
      if chartK ~= sharp then if chart then chart:dispose() end chart, chartK, chartOf = ui.ExtraCanvas(vec2(WIDE * sharp, 1080 * sharp)), sharp, nil end pass.textures.txChart = chart
      local busy = {} for i, p in ipairs(m.places) do busy[i] = p.busy and 1 or 0 end local key = table.concat(busy) .. m.pick .. '/' .. ((m.leaving or m.age > 1.5 and since > 0.6) and '=' or m.age)
      if key ~= chartOf then chartOf, K, Y0, boxes = key, sharp, 0, {} chart:clear(tone(C.ink, 1)):update(function () drawMenu(m, S.car, since) end) end
    end
  end
  if v.gFace == 0 then v.gStrip, v.gChart = 0, 0 end   -- the two screens beside the middle one have the tint and the ink, and no words
  -- the dark: a slab of ink at the one angle comes over from the left and leaves to the right
  if S.dark < wasDark then opening = true elseif S.dark > wasDark then opening = false end wasDark = S.dark v.gDark = S.dark
  local lean = 1080 * TILT local left, all = -half - lean, 2 * half + 2 * lean if opening then v.gFrom, v.gTo, v.gBand = left + all * out4(1 - S.dark), left + all, left + all * out4(1 - S.dark) else v.gFrom, v.gTo, v.gBand = left, left + all * in3(S.dark), left + all * in3(S.dark) end if S.dark == 0 then v.gTo = v.gFrom end
  render.fullscreenPass(pass)
end
-- which place lies under the mouse (dots of the window); over the yellow button it is the one that is picked
function LOOK.hit(x, y, S)
  local m, k = S.menu, sim.windowHeight / 1080 if not m or #boxes == 0 and not m.places[1].sx then return nil end local w = sim.isTripleMode and sim.windowWidth / 3 or sim.windowWidth local fit = math.min(1, w / k / WIDE) x, y = (x - sim.windowWidth / 2) / k / fit, (y / k - 540) / fit + 540
  if x > GX and x < GX + GW + GH * TILT and y > GY and y < GY + GH then return m.pick end
  for i, p in ipairs(m.places) do if p.found and p.sx then local a, b = sizeOf(p) local q = boxes[i] if math.abs(x - p.sx) < a / 2 + 8 and math.abs(y - p.sy) < b / 2 + 8 or q and x > q[1] and x < q[3] and y > q[2] and y < q[4] then return i end end end
end
return LOOK
