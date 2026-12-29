// app/home/card.js: DOES THIS OPENING HAVE THE GRAPHICS CARD, and what is done when it has not. Asked at the page's first moment (loaded in its head), before the window is shown. node --test app/test/home-card.test.js
//
// Now and then the browser comes up without its graphics: every request for the card is refused at once, by WebGPU and WebGL alike, though the browser calls both of them ready. It stays so for as long as that browser runs: asked
// later, in a page loaded anew, in a second page and in a page with a new process, the answer is the same. So nothing in the page can mend it. The program ends that browser and starts itself again (src-tauri/src/store.rs open_again),
// as often as that file allows; after that the page says so and offers a button (page.js worldGone).
//
//   const card = createCard({ adapter, webgl, again })
//     adapter() -> Promise   a WebGPU adapter, or null;   webgl() -> whether a WebGL 2 drawing can be made (the renderer draws with it where there is no WebGPU, so such a machine has a card)
//     again(asked, back) -> Promise<boolean>   the program starts itself again: true when it does, false when its tries are used up. asked: the tries count anew. back: what the next one is to come back to (comeback.js), or null
//     brought   what this page itself was to come back to, where it is such a return: a browser that comes up without the card then too hands it on to the next
//   card.has()             whether there is a card now
//   card.openAgain(asked, back)  -> Promise<boolean>: true when the program is on its way out. Two that ask at once are one
//   card.look()            the question with its consequence: true (a card), 'leaving' (the program starts again) or false (no card, and no more tries). Asked at the page's first moment and once more before the window is shown,
//                          for the browser loses the card while the window takes its size, about half a second after it began
//   card.missing           no card was found: the window is not shown before it is settled whether the program leaves
(function () {
'use strict';

function createCard({ adapter, webgl, again, brought = null, onError = (e) => console.error(`the program could not start again: ${(e && e.message) || e}`) }) {
  for (const [k, f] of Object.entries({ adapter, webgl, again })) if (typeof f !== 'function') throw new Error(`HOME_CARD: needs ${k}()`);
  let leaving = null;
  const card = {
    missing: false,
    async has() {
      let a = null; try { a = await adapter(); } catch (e) { a = null; }
      if (a) return true;
      try { return !!webgl(); } catch (e) { return false; }
    },
    openAgain(asked = false, back = null) {
      if (!leaving) leaving = Promise.resolve().then(() => again(asked, back || brought)).then((r) => r === true, (e) => { onError(e); return false; }).then((r) => { if (!r) leaving = null; return r; });
      return leaving;
    },
    async look() {
      if (await card.has()) return true;
      card.missing = true;
      return (await card.openAgain()) ? 'leaving' : false;
    },
  };
  return card;
}

if (typeof module !== 'undefined' && module.exports) { module.exports = { createCard }; return; }
const core = window.__TAURI__ && window.__TAURI__.core;
window.T180Card = createCard({
  brought: typeof window.__T180_RETURN__ === 'string' ? window.__T180_RETURN__ : null,
  adapter: async () => (navigator.gpu ? navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }) : null),
  webgl: () => document.createElement('canvas').getContext('webgl2'),
  again: (asked, back) => (core ? core.invoke('open_again', { asked, back }) : false),
});
window.T180Card.look();
})();
