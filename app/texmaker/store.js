// store.js: the textures as the app keeps them (src-tauri/src/textures.rs), as promises. By itself, so that the Track Builder, which only puts them on tracks, loads no more.
'use strict';

const TRACK = 'eq-';   // the builder's tracks are kept under this prefix (app/core/coreshell.js); the names people see are without it

function createStore(invoke) {
  return {
    list: () => invoke('textures_list'),
    read: async (name) => new Uint8Array(await invoke('texture_read', { name })),
    save: (name, bytes, replace = false) => invoke('texture_save', bytes, { headers: { 'T180-Name': name, 'T180-Replace': replace ? '1' : '0' } }),
    rename: (from, to) => invoke('texture_rename', { from, to }),
    remove: (name) => invoke('texture_remove', { name }),
    tracks: async () => (await invoke('list_tracks')).filter((n) => n.startsWith(TRACK)).map((n) => n.slice(TRACK.length)),
    onTracks: () => invoke('textures_on_tracks'),
    putOn: (track, name) => invoke('texture_put_on', { track, name }),
  };
}

module.exports = { createStore };
