// app/home/world/areas/lines/wires.js: THE WIRES. Each hangs in a parabola between two points and is drawn one pixel wide, as faint as it is thin: a cable of a few
// centimetres seen from 300 m covers a tenth of a pixel, and drawn solid it would be a black rope.
export const SAG = 0.034;   // m of sag for each metre of span: about 6 m in 180

// the points where the wires meet a pylon (own frame: x along its arms), and a wire's thickness as seen: a bundle of two for the live ones
export const LIVE = [[-11.5, 26.5], [0, 30.5], [11.5, 26.5]], EARTH = [[-8, 40.5], [8, 40.5]];
// ahead: metres along the line from the pylon's middle (at a bend the strings lie along the wires, 3.5 m each way)
export function hooks({ x, y, z, yaw }, pts, ahead = 0) { const c = Math.cos(yaw), s = Math.sin(yaw); return pts.map(([a, h]) => [x + a * c + ahead * s, y + h, z - a * s + ahead * c]); }
// a wire from a to b as points
export function hang(a, b, sag = SAG, n = 14) { const L = Math.hypot(b[0] - a[0], b[2] - a[2]), out = []; for (let i = 0; i <= n; i++) { const t = i / n; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * L * t * (1 - t), a[2] + (b[2] - a[2]) * t]); } return out; }

// spans: [{ a, b, d, sag }], d the thickness in metres. One mesh in tiles, so what is behind the eye is not drawn
export function wires({ THREE, TSL, light, spans, tile = 900 }) {
  const { Fn, float, vec3, attribute, positionWorld, cameraPosition, cameraProjectionMatrix, screenSize, length, smoothstep, clamp } = TSL;
  const m = new THREE.LineBasicNodeMaterial({ transparent: true, depthWrite: false }); m.name = 'wires'; m.setupEnvironment = () => null;
  m.colorNode = Fn(() => light.fog(light.lit(vec3(0.16, 0.155, 0.15), vec3(0, 1, 0), positionWorld), positionWorld))();
  m.opacityNode = Fn(() => { const px = length(positionWorld.sub(cameraPosition)).mul(2).div(cameraProjectionMatrix[1].y.abs().mul(screenSize.y)); return clamp(attribute('aThick', 'float').div(px), 0, 1).pow(float(0.6)).mul(smoothstep(4200, 1800, length(positionWorld.sub(cameraPosition)))); })();
  const group = new THREE.Group(), by = new Map(), owned = [m]; group.name = 'wires';
  for (const s of spans) { const k = `${Math.floor((s.a[0] + s.b[0]) / 2 / tile)},${Math.floor((s.a[2] + s.b[2]) / 2 / tile)}`; if (!by.has(k)) by.set(k, []); by.get(k).push(s); }
  for (const list of by.values()) { const p = [], w = []; for (const s of list) { const h = hang(s.a, s.b, s.sag ?? SAG); for (let i = 1; i < h.length; i++) { p.push(...h[i - 1], ...h[i]); w.push(s.d, s.d); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aThick', new THREE.Float32BufferAttribute(w, 1)); g.computeBoundingSphere(); owned.push(g);
    const l = new THREE.LineSegments(g, m); l.renderOrder = 4; l.userData.noShadow = true; group.add(l); }
  return { group, dispose() { owned.forEach((o) => o.dispose()); } };
}
