-- plain.lua: the plainest look there is: white words high in the view, the menu as a list, the dark. It stands in wherever no look.lua lies beside it. What it is given: rules.lua.
local LOOK, W, H = { life = 4 }, 1024, 512
local canvas = ui.ExtraCanvas(vec2(W, H))
local pass = { blendMode = render.BlendMode.AlphaBlend, depthMode = render.DepthMode.Off, async = true, cacheKey = 1, textures = { txWords = canvas }, values = { gDark = 0, gWhite = 1 }, shader = [[
float4 main(PS_IN pin) {
  float2 at = (pin.Tex - float2(0.3, 0.06)) / float2(0.4, 0.36); float a = all(at > 0) && all(at < 1) ? txWords.SampleLevel(samLinear, at, 0).a : 0;
  return float4(gWhite.xxx * a, max(a, gDark)); }]] }
local function words(S)
  local y = 0 local function line(text, size, a) ui.dwriteDrawTextClipped(text, size, vec2(0, y), vec2(W, y + size * 1.5), ui.Alignment.Center, ui.Alignment.Center, false, rgbm(1, 1, 1, a)) y = y + size * 1.5 end
  if S.name then line(S.name.name, 64, math.min(1, S.name.age * 4, (S.name.life - S.name.age) * 2)) end if S.say then line(S.say.text, 30, 1) end if S.fuel then line(string.format('%.0f litres', S.fuel.litres), 30, 1) end
  if S.menu then for i, p in ipairs(S.menu.places) do line((i == S.menu.pick and '> ' or '') .. (p.name or '. . .') .. (p.busy and ', a car stands there' or ''), 20, p.found and 1 or 0.4) end end
end
function LOOK.draw(S) canvas:clear():update(function () words(S) end) pass.values.gDark, pass.values.gWhite = S.dark, sim.whiteReferencePoint render.fullscreenPass(pass) end
function LOOK.hit() return nil end
return LOOK
