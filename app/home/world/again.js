// app/home/world/again.js: A FILE ASKED FOR AGAIN WHERE THE ASKING ITSELF FAILED. A fetch that never got an answer (the browser too busy, a connection dropped) says nothing about the file, and one such
// left a whole place out of the world. An answer, whatever it says, is handed on as it is: a file that is not there is not there. No DOM.
//   askFor(url, { tries, wait, ask, nap }) -> Promise of the response     wait: ms before the second try, twice that before the third
export async function askFor(url, { tries = 3, wait = 250, ask = fetch, nap = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  for (let n = 1; ; n++) { try { return await ask(url); } catch (e) { if (n >= tries) throw e; console.warn(`${String(url).split('/').pop()} is asked for again: ${e && e.message || e}`); await nap(wait * n); } }
}
