// worldrace.js: OUR WORLD IS FOR DRIVING. Its roads and circuits are the player's; opponents race on tracks made for T-180 racing (our Track Builder's, other makers'). So the world never has a driving line,
// and it says so itself: the hub reads the note to a player who asks for a race there (src-tauri/src/raceline.rs).
//
//   layNote(out)     writes ai/no_line.txt into the world's folder `out`
'use strict';
const fs = require('node:fs'), path = require('node:path');

const NOTE = 'These roads are for driving. Opponents race on tracks made for T-180 racing.';   // one line: the hub reads the first, 300 letters at most

function layNote(out) { fs.mkdirSync(path.join(out, 'ai'), { recursive: true }); fs.writeFileSync(path.join(out, 'ai/no_line.txt'), NOTE + '\n'); }

module.exports = { layNote };
