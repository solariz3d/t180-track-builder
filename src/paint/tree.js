// tree.js: a car's triangles in boxes in boxes, so that a ray or a design asks a few hundred of them and not all.
//
//   treeOf(pos, idx) -> tree        pos: x, y, z a point; idx: three points a triangle
//   within(tree, planes, each)      each(triangle) for every triangle whose box is not wholly outside one of the planes
//                                   (planes: [nx, ny, nz, d, ...], inside where n.p + d >= 0)
//   along(tree, eye, dir, each)     each(triangle) for every triangle whose box the ray meets, `each` gives back how far it still matters
'use strict';
const LEAF = 8;

function treeOf(pos, idx) {
  const n = idx.length / 3, order = new Uint32Array(n), mid = new Float32Array(n * 3), box = new Float32Array(n * 6);
  for (let t = 0; t < n; t++) {
    order[t] = t;
    for (let k = 0; k < 3; k++) {
      const a = pos[idx[3 * t] * 3 + k], b = pos[idx[3 * t + 1] * 3 + k], c = pos[idx[3 * t + 2] * 3 + k];
      box[6 * t + k] = Math.min(a, b, c); box[6 * t + 3 + k] = Math.max(a, b, c); mid[3 * t + k] = (a + b + c) / 3;
    }
  }
  const boxes = [], kids = [];   // kids: [first child or start in order, 0 or count]; a node's second child is its first + 1
  const put = () => { boxes.push(0, 0, 0, 0, 0, 0); kids.push(0, 0); return kids.length / 2 - 1; };
  const work = [[put(), 0, n]];
  while (work.length) {
    const [at, from, to] = work.pop(), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], ml = lo.slice(), mh = hi.slice();
    for (let i = from; i < to; i++) for (let t = order[i], k = 0; k < 3; k++) {
      if (box[6 * t + k] < lo[k]) lo[k] = box[6 * t + k]; if (box[6 * t + 3 + k] > hi[k]) hi[k] = box[6 * t + 3 + k];
      const m = mid[3 * t + k]; if (m < ml[k]) ml[k] = m; if (m > mh[k]) mh[k] = m;
    }
    for (let k = 0; k < 3; k++) { boxes[6 * at + k] = lo[k]; boxes[6 * at + 3 + k] = hi[k]; }
    let axis = 0; for (let k = 1; k < 3; k++) if (mh[k] - ml[k] > mh[axis] - ml[axis]) axis = k;
    const cut = (ml[axis] + mh[axis]) / 2; let i = from, j = to - 1;
    if (to - from > LEAF && mh[axis] > ml[axis]) while (i <= j) { if (mid[3 * order[i] + axis] < cut) i++; else { const s = order[i]; order[i] = order[j]; order[j--] = s; } }
    if (i === from || i === to) { kids[2 * at] = from; kids[2 * at + 1] = to - from; continue; }   // few enough, or all in one spot
    const a = put(); const b = put(); kids[2 * at] = a; kids[2 * at + 1] = 0; work.push([a, from, i], [b, i, to]);
  }
  return { order, boxes: Float32Array.from(boxes), kids: Uint32Array.from(kids) };
}

function within(tree, planes, each) {
  const { order, boxes, kids } = tree, stack = [0];
  if (!order.length) return;
  next: while (stack.length) {
    const at = stack.pop(), o = 6 * at;
    for (let p = 0; p < planes.length; p += 4) {
      const x = planes[p], y = planes[p + 1], z = planes[p + 2];
      if (x * boxes[o + (x > 0 ? 3 : 0)] + y * boxes[o + (y > 0 ? 4 : 1)] + z * boxes[o + (z > 0 ? 5 : 2)] + planes[p + 3] < 0) continue next;
    }
    const n = kids[2 * at + 1], s = kids[2 * at];
    if (n) for (let i = s; i < s + n; i++) each(order[i]); else stack.push(s, s + 1);
  }
}

function along(tree, eye, dir, each) {
  const { order, boxes, kids } = tree, stack = [0]; let far = Infinity;
  if (!order.length) return;
  while (stack.length) {
    const at = stack.pop(), o = 6 * at; let near = 0, end = far;
    for (let k = 0; k < 3; k++) {
      if (dir[k] === 0) { if (eye[k] < boxes[o + k] || eye[k] > boxes[o + 3 + k]) end = -1; continue; }
      const a = (boxes[o + k] - eye[k]) / dir[k], b = (boxes[o + 3 + k] - eye[k]) / dir[k];
      near = Math.max(near, Math.min(a, b)); end = Math.min(end, Math.max(a, b));
    }
    if (near > end + 1e-6) continue;
    const n = kids[2 * at + 1], s = kids[2 * at];
    if (n) for (let i = s; i < s + n; i++) far = Math.min(far, each(order[i])); else stack.push(s, s + 1);
  }
}

module.exports = { treeOf, within, along };
