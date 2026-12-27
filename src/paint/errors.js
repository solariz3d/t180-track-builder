'use strict';
class PaintError extends Error { constructor(code, message) { super(message); this.name = 'PaintError'; this.code = code; } }
module.exports = { PaintError };
