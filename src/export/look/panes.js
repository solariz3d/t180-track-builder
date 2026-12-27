// panes.js: SHOP WINDOWS ONE SEES THROUGH, in the game: dusty glass before a room that is there (areas/town_streets/fronthands.js), more of a mirror the flatter one looks along it. The hub draws what they mirror by a formula
// (areas/town_streets/worn.js clearpane, props/eco_look.js pane); the game mirrors its own sky and street.
//   IS, wear(look, piece)      look is index.js openLook's
'use strict';
const PIC = require('./pictures.js');
const IS = /^(town|eco)-clearpane$/, NAME = 'look_clearpane', DUST = [168, 150, 132, 26];   // the dust's colour, and of 255 how much of it hides what is behind
function wear(look, p) { const { make, need, say } = look.own; make(NAME, 'ksPerPixelReflection', 1, { ksSpecular: 0.5, ksSpecularEXP: 220, fresnelC: 0.1, fresnelEXP: 5, fresnelMaxLevel: 0.9, isAdditive: 0 }, [['txDiffuse', need(PIC.plainOf('look_clearpane.dds', ...DUST))[0]]], { alphaBlend: 1, depthMode: 1 });
  say(NAME, `[SHADER_REPLACEMENT_...]\nMATERIALS = ${NAME}\nCAST_SHADOWS = 0\n`); return { ...p, materialKey: NAME }; }
module.exports = { IS, wear };
