// slotname.js: what a track's slot calls a texture (src/doc/textures.js NAME_RE), whatever the person calls it. By itself, so that the Track Builder needs no more than this.
'use strict';

function slotName(name) {
  let h = 0x811c9dc5; for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 0x01000193) >>> 0;
  const plain = name.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^[-_]+|-+$/g, '').slice(0, 48);
  return `${plain || 'texture'}-${h.toString(16).padStart(8, '0')}`;
}

module.exports = { slotName };
