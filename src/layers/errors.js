// errors.js: the layer engine's one error type. Every refusal names its reason in `code` and says what and where in the
// message, so a page can show it and a test can match it:
//   BAD_FILE       not a layer file, or a broken one (cut short, changed, or holding something no engine wrote)
//   BAD_VERSION    a file from a newer engine
//   BAD_PARAM      a value of the wrong kind or out of its range, or a key the layer does not have
//   BAD_SIZE       a picture side that is not a whole number from 1 to 8192, or bytes that do not fit the size said
//   TOO_MANY       more layers, or groups deeper in one another, than the engine takes
//   NO_LAYER       no layer with that id
//   WRONG_KIND     the layer cannot do this (a brush on a text, a group into itself)
//   NO_GLYPH       the font has no outline for a letter of the text
//   BAD_FONT       not a font this reader takes
//   BUSY           an edit while a brush stroke is still down
'use strict';

class LayerError extends Error {
  constructor(code, message) { super(message); this.name = 'LayerError'; this.code = code; }
}
const bad = (code, message) => { throw new LayerError(code, message); };

module.exports = { LayerError, bad };
