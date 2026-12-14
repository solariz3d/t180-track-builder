// geom.cjs (L365 part 7a, C, scratch): the one entry the hub loads through app/lib/cjs.js for the ribbons: the core's document -> path
// (src/core/adapter.js toPath) and the builder's mesh (src/geom/mesh.js buildMesh), the same code the preview and the export run.
'use strict';
module.exports = { AD: require('../../../../src/core/adapter.js'), MESH: require('../../../../src/geom/mesh.js') };
