// world-lost.test.js: node --test app/test/world-lost.test.js. The hub's return from a lost graphics device (app/home/world/lost.js), and one new size when a window's edge is let go
// (app/home/world/pixels.js whenStill). The clock, the card and the building of a world are the boundary, so they are stand-ins here.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createReturn, dark, BOUNDS } = require('../home/world/lost.js');
const { whenStill } = require('../home/world/pixels.js');

const turn = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
function clock() {
  let t = 0, n = 0; const due = new Map();
  return { now: () => t, after: (f, ms) => { due.set(++n, { f, at: t + ms }); return n; }, cancel: (id) => due.delete(id), waiting: () => due.size,
    async go(ms) { const end = t + ms; await turn();
      for (;;) { const next = [...due].filter(([, d]) => d.at <= end).sort((a, b) => a[1].at - b[1].at)[0]; if (!next) break; due.delete(next[0]); t = next[1].at; next[1].f(); await turn(); }
      t = end; } };
}
function bench({ card = async () => true, may = () => true, ...more } = {}) {
  const c = clock(), builds = [], said = []; let gaveUp = 0;
  const back = createReturn({ card, may, ...more, giveUp: () => { gaveUp++; }, stands: (x) => said.push(x), now: c.now, after: c.after, cancel: c.cancel,
    build: () => new Promise((ok, no) => builds.push({ ok, no })) });
  return { c, back, builds, said, gaveUp: () => gaveUp };
}

test('a lost device starts one new world', async () => {
  const b = bench(); b.back.lost(); await b.c.go(BOUNDS.wait);
  assert.equal(b.builds.length, 1);
});
test('the seconds from the loss until the hub stands are told, with the number of the try', async () => {
  const b = bench(); b.back.lost(); await b.c.go(BOUNDS.wait); await b.c.go(7000); b.builds[0].ok(); await turn();
  assert.deepEqual(b.said, [{ tries: 1, ms: BOUNDS.wait + 7000 }]);
});
test('a card that is lost again and again is tried so many times and no more', async () => {
  const b = bench();
  for (let i = 0; i < BOUNDS.tries + 5; i++) { b.back.lost(); await b.c.go(5000); }
  assert.equal(b.builds.length, BOUNDS.tries); assert.equal(b.gaveUp(), 1);
});
test('a world that fails to open counts as a try', async () => {
  const b = bench(); b.back.lost();
  for (let i = 0; i < BOUNDS.tries; i++) { await b.c.go(5000); b.builds[i].no(new Error('no')); await turn(); }
  await b.c.go(60000); assert.equal(b.builds.length, BOUNDS.tries); assert.equal(b.gaveUp(), 1);
});
test('while there is no card nothing is built, and it gives up in the end', async () => {
  const b = bench({ card: async () => false }); b.back.lost(); await b.c.go(120000);
  assert.equal(b.builds.length, 0); assert.equal(b.gaveUp(), 1);
});
test('asking for the card may fail: that is no card', async () => {
  const b = bench({ card: () => { throw new Error('gone'); } }); b.back.lost(); await b.c.go(120000);
  assert.equal(b.gaveUp(), 1);
});
test('the button starts the count anew', async () => {
  const b = bench(); for (let i = 0; i <= BOUNDS.tries; i++) { b.back.lost(); await b.c.go(5000); }
  b.back.again(); await b.c.go(5000);
  assert.equal(b.builds.length, BOUNDS.tries + 1);
});
test('a hub that stood long enough has all its tries again', async () => {
  const b = bench();
  for (let i = 0; i < BOUNDS.tries * 2; i++) { b.back.lost(); await b.c.go(5000); b.builds.at(-1).ok(); await b.c.go(BOUNDS.steady + 1); }
  assert.equal(b.builds.length, BOUNDS.tries * 2); assert.equal(b.gaveUp(), 0);
});
test('put away or held for the game, it waits, and comes when it may', async () => {
  let may = false; const b = bench({ may: () => may }); b.back.lost(); await b.c.go(600000);
  assert.equal(b.builds.length, 0); assert.equal(b.gaveUp(), 0);
  may = true; b.back.look(); await b.c.go(5000); assert.equal(b.builds.length, 1);
});
test('put away while the card is asked for, it still waits', async () => {
  let may = true, answer; const b = bench({ may: () => may, card: () => new Promise((r) => { answer = r; }) });
  b.back.lost(); await b.c.go(BOUNDS.wait); may = false; answer(true); await turn(); assert.equal(b.builds.length, 0);
  may = true; b.back.look(); await b.c.go(BOUNDS.wait); answer(true); await turn(); assert.equal(b.builds.length, 1);
});
test('looking again while one is being built starts no second', async () => {
  const b = bench(); b.back.lost(); await b.c.go(5000); b.back.look(); b.back.look(); await b.c.go(5000);
  assert.equal(b.builds.length, 1);
});
test('the end of a world lost while it opened does not count as the next one standing', async () => {
  const b = bench(); b.back.lost(); await b.c.go(5000); b.back.lost(); b.builds[0].ok(); await turn(); assert.deepEqual(b.said, []);
  await b.c.go(5000); b.builds[1].ok(); await turn(); assert.equal(b.said.length, 1); assert.equal(b.said[0].tries, 2);
});
test('another world picked meanwhile ends the wait', async () => {
  const b = bench(); b.back.lost(); b.back.drop(); await b.c.go(60000);
  assert.equal(b.builds.length, 0); assert.equal(b.c.waiting(), 0);
});

test('a window pulled for two seconds gets one new size, after it is let go', async () => {
  const c = clock(); let n = 0; const s = whenStill(() => n++, 150, c);
  for (let i = 0; i < 125; i++) { s.again(); await c.go(16); }
  assert.equal(n, 0); await c.go(150); assert.equal(n, 1); await c.go(5000); assert.equal(n, 1);
});
test('a world that is closed gets no size any more', async () => {
  const c = clock(); let n = 0; const s = whenStill(() => n++, 150, c); s.again(); s.stop(); await c.go(1000); s.again(); await c.go(1000);
  assert.equal(n, 0);
});

// ---- the browser itself lost the card: no page of it can draw again (the hub that stayed white after a drag to another screen) ----
const gone = (more = {}) => { const asked = []; let has = true, race = false; const b = bench({ card: async () => has, anew: async (o) => { asked.push(o); return true; }, mayGo: () => !race, ...more });
  return { ...b, asked, set has(v) { has = v; }, set race(v) { race = v; } }; };
test('a browser without a card has the program begin itself again within the second, once', async () => {
  const b = gone(); b.has = false; b.back.lost(); await b.c.go(1000);
  assert.equal(b.asked.length, 1); await b.c.go(120000); b.back.look(); await b.c.go(5000); assert.equal(b.asked.length, 1); assert.equal(b.builds.length, 0); assert.equal(b.gaveUp(), 0);
});
test('a card that is away for one question only is no reason to go', async () => {
  const b = gone(); b.has = false; b.back.lost(); await b.c.go(BOUNDS.wait); b.has = true; await b.c.go(BOUNDS.ask); assert.equal(b.asked.length, 0); assert.equal(b.builds.length, 1);
});
test('a hidden hub, or one under the builder, goes all the same when the browser has no card', async () => {
  const b = gone({ may: () => false }); b.has = false; b.back.lost(); await b.c.go(1000); assert.equal(b.asked.length, 1);
});
test('while a race is out the program stays, and goes when it is over', async () => {
  const b = gone(); b.has = false; b.race = true; b.back.lost(); await b.c.go(60000); assert.equal(b.asked.length, 0);
  b.race = false; b.back.look(); await b.c.go(1000); assert.equal(b.asked.length, 1);
});
test('a loss after a minute of standing is a new one, one soon after the opening is not', async () => {
  const soon = gone(); soon.has = false; soon.back.lost(); await soon.c.go(1000); assert.equal(soon.asked[0].fresh, false);
  const late = gone(); await late.c.go(BOUNDS.steady); late.has = false; late.back.lost(); await late.c.go(1000); assert.equal(late.asked[0].fresh, true);
});
test('a program that may not begin again leaves the page with its words', async () => {
  const b = gone({ anew: async () => false }); b.has = false; b.back.lost(); await b.c.go(1000); assert.equal(b.gaveUp(), 1);
});

// ---- what covers the stage meanwhile ----
const stage = () => { const box = [], doc = { heard: 0, addEventListener() { doc.heard++; }, removeEventListener() { doc.heard--; }, defaultView: { setTimeout: (f) => f() },
  createElement: () => { const e = { style: {}, setAttribute() {}, remove() { box.splice(box.indexOf(e), 1); } }; return e; } }; return { box, doc, host: { ownerDocument: doc, append: (e) => box.push(e) } }; };
test('a hub that comes back is covered by plain dark until it stands, and also where it does not come', async () => {
  for (const how of ['ok', 'no']) {
    const s = stage(); let end; const gone = dark(s.host, new Promise((ok, no) => { end = { ok, no }[how]; })); await turn();
    assert.equal(s.box.length, 1); assert.equal(s.box[0].className, 'hub-dark'); assert.equal(s.box[0].children, undefined); assert.equal(s.doc.heard, 1);
    end(); await gone; assert.equal(s.box.length, 0, how); assert.equal(s.doc.heard, 0);
  }
});
