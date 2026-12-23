// app/home/world/areas/nuclear/steam.js: THE THIN STEAM over the fan towers: soft sheets that face the eye, drift with one wind, thin as they climb and are
// gone by 90 m. Desert air drinks it: it is a veil that softens the rim, never a cloud. World metres; one mesh, one draw.
export function steam({ THREE, TSL, light, towers, wind = [0.82, -0.57], per = 12 }) {
  const { Fn, float, vec2, vec3, vec4, attribute, cameraWorldMatrix, mx_noise_float, smoothstep, mix, time, fract, length, varying, dot, pow, normalize, cameraPosition } = TSL, U = light.U;
  const pos = [], cor = [], idx = []; let n = 0;
  towers.forEach(({ x, y, z }, i) => { for (let k = 0; k < per; k++) { const seed = (i * 7.31 + k * 3.77) % 10, a = k * 2.4 + i, r = 30 * Math.sqrt((k + 0.5) / per);
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x + r * Math.cos(a), y, z + r * Math.sin(a)); cor.push(u, v, k / per, seed); }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aPuff', new THREE.Float32BufferAttribute(cor, 4)); g.setIndex(idx);
  g.computeBoundingSphere(); g.boundingSphere.radius += 130;
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.name = 'plant-steam'; m.setupEnvironment = () => null;
  const p = attribute('aPuff', 'vec4'), age = fract(time.mul(0.021).add(p.z)), life = varying(age, 'vLife'), uvw = varying(vec3(p.xy, p.w), 'vPuff'), size = mix(float(12), float(44), age), rise = age.mul(84).add(3);
  const centre = varying(attribute('position', 'vec3').add(vec3(rise.mul(wind[0] * 0.55), rise, rise.mul(wind[1] * 0.55))), 'vMid');
  m.positionNode = centre.add(cameraWorldMatrix[0].xyz.mul(p.x.mul(size))).add(cameraWorldMatrix[1].xyz.mul(p.y.mul(size)));
  const q = uvw.xy, rag = mx_noise_float(vec3(q.mul(1.4).add(uvw.z.mul(7)), time.mul(0.12))).mul(0.55).add(mx_noise_float(vec3(q.mul(3.6).add(uvw.z.mul(3)), time.mul(0.2))).mul(0.3));
  m.opacityNode = Fn(() => smoothstep(1.0, 0.1, length(q).add(rag.mul(0.6))).mul(smoothstep(0, 0.12, life)).mul(pow(float(1).sub(life), float(1.6))).mul(0.13).mul(float(1).sub(light.haze(centre))))();
  // lit from all round, brighter against the sun
  m.colorNode = Fn(() => { const v = normalize(centre.sub(cameraPosition)), fwd = pow(dot(v, vec3(U.toSun)).max(0), float(6)), sun = vec3(U.sunCol).mul(U.oSun).mul(light.shadeOf(centre).x); return vec3(0.82).mul(vec3(U.oAmb).mul(1.1).add(sun.mul(fwd.mul(0.9).add(0.42)))).add(vec3(1, 0.74, 0.5).mul(pow(float(1).sub(life), float(3)).mul(0.07).add(0.012)).mul(U.night)); })();
  const mesh = new THREE.Mesh(g, m); mesh.name = 'plant-steam'; mesh.renderOrder = 5; mesh.userData.noShadow = true;
  return { mesh, dispose() { g.dispose(); m.dispose(); } };
}
