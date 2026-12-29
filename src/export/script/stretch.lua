-- stretch.lua: HOW FAR OFF THE TRACK'S PIECES CHANGE OVER, FOR A TRACK WHOSE FILES COME AND GO. The game draws a piece much farther than it says: INSIDE times as far from the car's own cameras, FREE times from the free one, and below LENS
-- degrees more by LENS / fov (tried with a row of boxes). The Shaders Patch lets a piece go at 1.6 times what it says. Between the two there was nothing: holes in the cliffs, roads in the air. So the game is told to stretch no more than WIDE,
-- just inside what the patch still has there, whatever the camera and the lens. worldstream.js puts this beside the settings.
local WIDE, INSIDE, FREE, LENS = 1.5, 16, 31, 50
local sim, last = ac.getSim(), nil
function script.update(dt)
  local m = WIDE / ((sim.cameraMode == 6 and FREE or INSIDE) * math.max(1, LENS / math.max(1, sim.cameraFOV)))
  if m ~= last then last = m; ac.overrideLODMultiplier(m) end
end
