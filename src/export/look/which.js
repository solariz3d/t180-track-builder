// which.js: WHICH OF THE LOOKS ARE WRITTEN. One word each, for a look that costs more than it shows: put it to false and write the parts it stands in again; the others stay as they are.
//   In a finished track beams and lamps also go without writing: take the two lines [SCRIPT_...] and SCRIPT = beams.lua (lamps.lua) out of extension/ext_config.ini. Without its script the tower lamps are dark and the fire's tongues stand still, unlit by day: false here is the clean way
'use strict';
module.exports = {
  wear: true,     // dirt, streaks, rust, dust and rubbed edges (worn.js wear): every file of the world but the land's
  slabs: true,    // the hall's floor in slabs with joints (worn.js floor): hub
  blocks: true,   // the ring's marble in blocks (pictures.js marbled): ring
  beams: true,    // the sun in the hall's air (beams.js): the effects, tools/world-fx.cjs
  rooms: true,    // the farms' rooms behind their doors (rooms.js): the effects
  lamps: true,    // the camp fire and the pulse of the tower lamps (lamps.js): the effects
};
