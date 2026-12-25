// app/home/world/areas/solartower/pixel.js: PAINTED LINES THAT KNOW HOW LARGE A PIXEL IS, for a grid drawn inside a shape (the mirrors' panels, the receiver's tubes). A line
// finer than a pixel beats against the screen's own grid and crawls; the smoothing of shapes' edges does not reach inside a shape. So a line covers its share of the pixel, and where
// the grid itself comes down to two pixels only what it does on the average is left.
//
//   pixelOf(TSL) -> { line, gone, every }        f everywhere: a pixel's size in the unit of the first number (fwidth, taken where nothing has branched yet)
//     line(d, a, b, f)      the share of a line at d >= 0 from its middle: whole to a, nothing from b
//     gone(f, step)         0 while a step of the grid is five pixels or more, 1 from two on
//     every(d, a, b, f, step)   a line at every step, d the way to the nearest: its share, and its average once the grid is gone
export function pixelOf({ float, max, min, smoothstep, mix }) {
  const line = (d, a, b, f) => { const c = (a + b) / 2, h = max(f, float(b - a)).mul(0.5); return min(d.add(h), float(c)).sub(max(d.sub(h), float(-c))).max(0).div(h.mul(2)); };
  const gone = (f, step) => smoothstep(0.2, 0.5, f.div(step));
  const every = (d, a, b, f, step) => mix(line(d, a, b, f), float((a + b) / step), gone(f, step));
  return { line, gone, every };
}
