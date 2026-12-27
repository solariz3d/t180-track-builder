// app/home/world/outside/stores_line.js: WHERE THE FOUR GREEN STORES STAND (areas/stores). Each has level ground beside a road: a row says which road, how far along it and on which side, and the rest follows from the road.
// Another s moves the store, its ground, its tar, its spot in spots.js and all that belongs to it; then the land is baked anew (node tools/hub-land.cjs) and hub/roads_yards.js YARDS may want another outline.
//
//   STORES                      { id: { flat, name, on, s, side, w, d, y } }   flat: its ground's name in network.js FLATS. s: metres along the road; side 1: the left of who goes along it. y: the height the ground is cut to, 0.2 to 0.3 m under the road: its verge falls away 2 in 100 for 14 m (tools/land/earthwork.cjs), and there it has to meet the court
//   storeFlats(ROADS, runs)     its rows for FLATS: +z looks at the road, +x is to the left of who looks out
const OFF = 4, BLEND = 14;   // m: from the tar's edge to the level ground; over how many it goes over into the land as it lies

export const STORES = {
  store_north: { flat: 'store north', name: 'North Road', on: 'the north-east road', s: 430, side: 1, w: 80, d: 50, y: 6.12 },   // past the mine and the last houses, before three and a half kilometres of nothing
  store_south: { flat: 'store south', name: 'South Gap', on: 'the south loop', s: 3710, side: -1, w: 80, d: 50, y: 5.75 },          // where the road into the south gap leaves the loop
  store_east: { flat: 'store east', name: 'East Loop', on: 'the south loop', s: 11430, side: 1, w: 80, d: 50, y: 5.15 },          // on the long straight past the river, half way from the race circuit to the hub
  store_west: { flat: 'store west', name: 'West Climb', on: 'to the west climb', s: 1770, side: -1, w: 80, d: 50, y: 6.32 },      // the last level ground before the climb to the west rim
};

export const storeFlats = (roads, runs) => Object.values(STORES).map(({ flat, name, on, s, side, w, d, y }) => {
  const R = roads.find((r) => r.name === on); if (!R) throw new Error(`stores: there is no road called "${on}"`); const len = runs(R.p), end = len[len.length - 1]; if (!(s > w / 2 && s < end - w / 2)) throw new Error(`stores: "${name}" would stand off the end of ${on} (${s} of ${Math.round(end)} m)`);
  const at = (m) => { let k = 1; while (k < len.length - 1 && len[k] < m) k++; const t = (m - len[k - 1]) / (len[k] - len[k - 1] || 1), a = R.p[k - 1], b = R.p[k]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  const a = at(s - w / 2), b = at(s + w / 2), m = at(s), l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l * side, (b[0] - a[0]) / l * side], out = R.w / 2 + OFF + d / 2;
  return { name: flat, x: m[0] + n[0] * out, z: m[1] + n[1] * out, y, heading: Math.atan2(-n[1], -n[0]) * 180 / Math.PI, w, d, blend: BLEND, beside: on };
});
