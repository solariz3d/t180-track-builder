// hub-sound-music.test.js: node --test app/test/hub-sound-music.test.js. What nobody would hear in time: music that goes on, or begins, once the player has left the hub.
// The controller is the real one; the speakers only write down what they were told. No sound is made and no file is opened.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHomeController } = require('../home/controller.js'), { makeMusic } = require('../home/world/sound/music.js');
const settled = () => new Promise((r) => setImmediate(r));

function hub({ slow = false } = {}) {
  let come = null; const room = { plays: false, song: null, gone: false }, files = ['a.mp3', 'b.mp3'];
  const home = createHomeController({ invoke: async (c) => { if (c === 'music_folder') return { folder: 'C:/m', base: 'x:', files, skipped: [] }; if (c === 'launch_race') return { ok: true }; throw new Error(c); }, store: null, now: () => 0 });
  const made = { load: (url) => { room.song = url; }, play: () => { room.plays = true; }, hold: () => { room.plays = false; }, clear: () => { room.song = null; }, listen() {}, dip() {}, volume() {}, dispose: () => { room.gone = true; room.plays = false; } };
  const music = makeMusic({ N: 14, song: home.song, volume: () => 0.3, ended: () => home.nextTune(), failed: home.tuneFailed, open: slow ? () => new Promise((r) => { come = () => r(made); }) : async () => made });
  home.subscribe(() => music.tell()); return { home, music, room, come: () => come() };
}

test('no music plays once the player has left the hub, whatever was on its way', async () => {
  const h = hub(); await settled(); assert.equal(h.room.plays, false, 'nor before it is asked for'); await h.home.playTunes(); await settled(); assert.equal(h.room.plays, true, 'it plays in the hub');
  h.music.here(false); assert.equal(h.room.plays, false, 'another page over the hub'); h.home.nextTune(); await settled(); assert.equal(h.room.plays, false, 'a song chosen there waits');
  h.music.here(true); assert.equal(h.room.plays, true, 'back, it goes on'); assert.equal(h.room.song, 'x:b.mp3');
  h.music.here(false); h.home.stopTunes(); h.music.here(true); await settled(); assert.equal(h.room.plays, false, 'stopped meanwhile, it stays off');
  await h.home.playTunes(); await settled(); h.music.dispose(); await h.home.playTunes(); h.home.nextTune(); h.music.here(true); await settled(); assert.ok(h.room.gone && !h.room.plays, 'the hub closed');
  const late = hub({ slow: true }); await late.home.playTunes(); late.music.here(false); late.come(); await settled(); assert.equal(late.room.plays, false, 'left while the speakers were opening');
  const shut = hub({ slow: true }); await shut.home.playTunes(); shut.music.dispose(); shut.come(); await settled(); assert.ok(shut.room.gone && !shut.room.plays, 'closed while they were opening');
  const race = hub(); await race.home.playTunes(); await settled(); const s = race.home.state; assert.equal(s.tunes.on, true); race.home.drive(); if (race.home.spec()) assert.equal(race.home.state.tunes.on, false);
});
