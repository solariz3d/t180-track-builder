// app/home/world/outside/sizes.js: THE RULER, and every desert prop's size in it. The one file to edit for scale.
// His rule: the cars are the real-life reference for size, and a prop must read true going past it at 400-900 km/h (no grass up to the knee, no
// trees the size of towers). So every size here is a real object's, written in car lengths, and turned to metres by the one constant CL.
//
//   CL        one car length in metres: the T-180 cars on disk, the median of 13 models' body boxes (5.20-6.61 m; width 2.36, height 1.27).
//             Change it and every prop scales with it.
//   a size    [min, max] in car lengths (a range: each prop draws its own size in it); `src` names where the real size was read.
//
// An ES module with no imports: desert.js draws from it, and node requires it for the checks.
export const CL = 5.60;   // m

export const SIZES = {
  // the power tower and its heliostats: a molten-salt plant of the Crescent Dunes kind (Tonopah, Nevada). Tower 195 m with its 30.5 m receiver;
  // 10,347 heliostats of about 116 m2 each, 37 x 34 ft (11.3 x 10.4 m). src: NREL SolarPACES project page; the plant's brochure (UNLV archive)
  tower: { h: [34.8, 34.8], receiver: [5.45, 5.45], foot: [2.5, 2.5], top: [1.6, 1.6], src: 'solarpaces.nrel.gov/project/crescent-dunes-solar-energy-project' },
  heliostat: { w: [2.02, 2.02], h: [1.86, 1.86], pivot: [1.07, 1.07], post: [0.07, 0.07], src: 'solarpaces.nrel.gov/project/crescent-dunes-solar-energy-project' },
  // the pivot (the mirror's centre, 6 m up) is inferred: a 10.4 m mirror must clear the ground when it tilts.
  // the field: rings round the tower, about two mirror widths apart along a ring and five car lengths across, out to 1.43 km, so the count comes near
  // the plant's 10,347 (inferred spacing: the plant's own layout was not read)
  field: { spacing: [3.9, 3.9], ringStep: [5.0, 5.0], inner: [27, 27], outer: [255, 255] },
  // creosote bush, the commonest shrub of the Mojave: 1-3 m, rarely 4; in sparse desert stands mostly 1-1.5 m. src: en.wikipedia.org/wiki/Larrea_tridentata;
  // NPS Sonoran Desert Network, Saguaro vegetation map report
  creosote: { h: [0.16, 0.36], wOverH: [1.1, 1.6], src: 'en.wikipedia.org/wiki/Larrea_tridentata' },
  // Joshua tree: typically 4-9 m, rarely over 10-12. src: USDA Fire Effects Information System (Yucca brevifolia); RHS 4-8 m
  joshua: { h: [0.72, 1.6], src: 'fs.usda.gov/database/feis/plants/tree/yucbre/all.html' },
  // boulders on the flats, knee to roof height (inferred: no read source; kept under the car's own height but for a few)
  boulder: { h: [0.05, 0.3], src: 'inferred' },
  // a ranch fence: posts about 1.2 m, 3-6 m apart (farm and ranch fencing practice). Here it marks the plant's boundary
  fencePost: { h: [0.21, 0.21], spacing: [0.65, 0.65], src: 'inferred: common ranch fencing' },
  // mesas and buttes on the far ground (inferred: a desert butte's 60-200 m relief; they stand 3-7 km out, where only their outline matters)
  mesa: { h: [11, 36], w: [29, 105], src: 'inferred' },
};

// metres for one size key: m('creosote', 'h') -> [min, max] in metres
export function m(prop, key) {
  const p = SIZES[prop]; if (!p || !Array.isArray(p[key])) throw new Error(`sizes: no ${prop}.${key}`);
  return [p[key][0] * CL, p[key][1] * CL];
}
// one size drawn in its range by a random in [0, 1)
export const pick = (prop, key, r) => { const [a, b] = m(prop, key); return a + (b - a) * r; };

