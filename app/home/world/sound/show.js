// app/home/world/sound/show.js: WHEN AN ENGINE BANGS, AND HOW HARD ITS TURBINE BURNS, as sums. For engine.js, which sounds both and hands both on (heard), so a flame drawn from
// them falls with its bang. Nothing else works out either. No sound, no DOM: node --test app/test/hub-sound-show.test.js.
//
//   makeShow({ kind, jets }, random) -> { step(dt, { state, rpm, idle, top, want, foot, cut }), burn, bang, fresh, clear() }
//     want, foot   where the foot is going and where it is, 0 to 1; cut: whether the limiter holds the fire back at this moment
//     burn         0 to 1. Beside an engine the turbine lights once the car has been held near its limit for a moment, and dies away as the foot lifts
//     bang         { n, loud }: the bangs so far, never counted back, and how loud the last was, 0 to 1; fresh: whether that one fell in this step
//     clear        what is still to come does not come (the engine is switched off, or started again)
//
// THE BANG: fuel that went through unburnt and lights in the hot pipe. So it comes as the foot lifts from high revs, one bang and then a crackle that thins out, and now and then as the
// limiter cuts; not every time, and never at low revs. How often, how many and how far apart are guesses, drawn afresh each time.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const HIGH = 0.58;                       // of the limit: under this a lift is only a lift
const NEAR = 0.9, LATE = 0.35;           // of the limit from where the turbine may light; s it is held there first
const APART = 0.24;                      // s at least between two bangs at the limiter
const SILENT = ['jet', 'electric', 'turbine'];      // no cylinder, no bang

export function makeShow({ kind = 'piston', jets = 0 } = {}, random = Math.random) {
  let burn = 0, held = 0, wanted = 0, cutting = false, since = 9, bang = { n: 0, loud: 0 }, fresh = false, coming = [];
  const bangs = !SILENT.includes(kind), hit = (loud) => { bang = { n: bang.n + 1, loud: clamp(loud, 0.05, 1) }; fresh = true; since = 0; };
  return {
    get burn() { return burn; }, get bang() { return bang; }, get fresh() { return fresh; }, clear() { coming = []; },
    step(dt, { state, rpm, idle, top, want, foot, cut }) {
      fresh = false; since += dt; const on = state === 'running', high = rpm / top;
      // ---- the turbine ----
      held = on && jets > 0 && high > NEAR && foot > 0.8 ? held + dt : 0;
      const to = kind === 'jet' || kind === 'turbine' ? (on ? clamp((rpm - idle) / (top - idle), 0, 1) ** 1.4 : 0) : kind !== 'electric' && held > LATE ? 1 : 0;
      burn += (to - burn) * (1 - Math.exp(-dt / (to > burn ? 0.22 : 0.4))); if (!to && burn < 0.004) burn = 0;
      // ---- the bangs ----
      if (!on || !bangs) { coming = []; wanted = want; cutting = cut; return; }
      if (wanted > 0.3 && want === 0 && high > HIGH) {
        const hot = clamp((high - HIGH) / (0.95 - HIGH), 0, 1);
        if (random() < 0.45 + 0.45 * hot) { let t = 0.05 + 0.13 * random(), loud = 0.55 + 0.25 * hot + 0.2 * random(); coming.push([t, loud]);
          for (let k = Math.floor((2 + 6 * hot) * random() + 0.6); k > 0; k--) { t += 0.045 + 0.2 * random() ** 2; loud *= 0.72 + 0.2 * random(); coming.push([t, loud * (0.45 + 0.5 * random())]); } }
      } else if (want > 0.3) coming = [];                                  // the foot is down again: it burns where it should
      if (cut && !cutting && since > APART && random() < 0.3) hit(0.4 + 0.4 * random());
      wanted = want; cutting = cut;
      for (const c of coming) c[0] -= dt; if (!fresh && coming.length && coming[0][0] <= 0) hit(coming.shift()[1]);
    },
  };
}
