// app/home/intro/draw.js: WHAT THE HUB'S INTRO DRAWS, one frame of it: three lines resolving into one, and a light running along that. The name under it is the page's own text (intro.js).
// A classic script with no page in it: the worker draws with it (worker.js), and the page itself for the still frame and where no worker can.
//   T180IntroDraw.frame(g, { W, H, dpr, el, still, C })   g a 2D context; W, H in CSS px; el ms since it began; C { text, dim, accent } the look's colours
(function (root) {
'use strict';
const RESOLVE_MS = 1100;   // the three lines resolve into one and it is drawn across
const LAP_MS = 1400;       // then a light runs along it, once a lap, until the load is done
const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
// three lines, apart (frequency, phase, offset) at the start and one line at the end, as the signal intro's 1:2:3 waves align
const STARTS = [[1.6, 0.9, -0.55], [2.7, 2.3, 0.15], [3.9, 4.1, 0.6]];
const TARGET = [2.2, 0.4, 0];

function frame(g, { W, H, dpr, el, still = false, C }) {
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  const p = still ? 1 : smooth(el / RESOLVE_MS), y0 = H * 0.44, amp = Math.min(H * 0.09, 40), drift = still ? 0 : el * 0.0004;
  const lines = STARTS.map((a) => a.map((v, k) => v + (TARGET[k] - v) * p));
  const yAt = (l, u) => y0 + (l[2] + 0.75 * Math.sin(2 * Math.PI * l[0] * u + l[1] + drift) + 0.25 * Math.sin(2 * Math.PI * 2 * l[0] * u + l[1] * 1.7)) * amp;
  // the three, fading as they become one
  g.lineWidth = 1; g.strokeStyle = C.dim;
  for (const l of lines) {
    g.globalAlpha = 0.55 * (1 - p) + 0.12;
    g.beginPath(); for (let x = 0; x <= W; x += 3) { const y = yAt(l, x / W); x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
  }
  // the one line, drawn across as it resolves (the racing line, in the look's accent)
  const reach = W * p;
  g.globalAlpha = 1; g.strokeStyle = C.accent; g.lineWidth = 2.2; g.shadowColor = C.accent; g.shadowBlur = 12;
  g.beginPath(); for (let x = 0; x <= reach; x += 2) { const y = yAt(TARGET, x / W); x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
  // the light running along it, once it is drawn (never in the still frame)
  if (!still && el > RESOLVE_MS) {
    const u = ((el - RESOLVE_MS) % LAP_MS) / LAP_MS;
    g.fillStyle = C.text; g.shadowColor = C.text; g.shadowBlur = 14;
    g.beginPath(); g.arc(u * W, yAt(TARGET, u), 3.5, 0, Math.PI * 2); g.fill();
  }
  g.shadowBlur = 0;
}

const api = { frame, smooth, RESOLVE_MS, LAP_MS };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.T180IntroDraw = api;
})(typeof self !== 'undefined' ? self : this);
