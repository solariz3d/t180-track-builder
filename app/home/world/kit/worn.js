// app/home/world/kit/worn.js: ONE SHADER'S GRAPH FOR EVERY MATERIAL THAT SAYS THE SAME. three writes a shader's text anew for each graph it meets and knows two graphs apart by who made them, not by what
// they say: the painted steel of fifty places was fifty graphs, two hundred writings and twenty texts, and the writing is the page's longest work while the places come in. So what tells two such materials
// apart (which row of the kit's numbers, which place's shadow, what colour) is not in the graph: the graph asks the material that is being drawn, by its `worn`, a plain object put on it as it is made.
//
//   wornBy(m, worn) -> m                  what the graphs below read of the material m
//   wornAs(m, base) -> m                 for a material of your own that takes a kit material's colorNode into its own: it must wear what that one wears
//   ofWorn(first, type, (worn) => value)  a uniform that is asked for before each thing is drawn. first: a value of its kind
//   pictureOf(first, (worn) => texture)   -> { base, ask }: a texture that is the material's own. first: a picture of the same kind; ask: a uniform's node to be used beside it (it sets the picture)
//   openShadowRows() -> { enter(S) -> row, reader() -> { at(P, N), lampsOn(P, N, U) }, dispose }     every place's shadow and lamps in one list on the card (shadow.js), and the one reading of it
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';

export const wornBy = (m, worn) => { m.worn = { ...(m.worn || {}), ...worn }; return m; };
export const wornAs = (m, base) => { if (!base.worn) throw new Error(`kit: ${base.name || 'the material'} wears nothing to hand on`); return wornBy(m, base.worn); };
// a material that wears nothing would be drawn in the numbers of whatever was drawn before it: it says so, once
const bare = new WeakSet(), asked = (material, get) => { if (material && material.worn) return get(material.worn); if (material && !bare.has(material)) { bare.add(material); console.error(`kit: the material "${material.name || material.type}" is drawn by a kit surface's graph and wears none of its numbers: give it wornAs(it, that surface) (kit/worn.js)`); } return undefined; };
export const ofWorn = (first, type, get) => { const u = TSL.uniform(first, type).onObjectUpdate(({ material }) => asked(material, get)); u.ofMaterial = true; return u; };   // ofMaterial: it goes by the material alone (replay.js)

// is a shadow read from the list? Only while its readings are the kit's own: a place may put other lamps in their stead, on the shadow or on a copy of it, and then what wears it has a graph of its own
export const listed = (S) => !!S && Number.isInteger(S.row) && !!S.plain && S.at === S.plain.at && S.lampsOn === S.plain.lampsOn;

// ROW vec4 for a place: 0-3 the matrix to its picture; 4 toward the sun (xyz) and whether it is on; 5 a texel in metres, the picture's size, how many lamps, whether one of them burns by day; then two for each lamp
export const ROW = 30, PLACES = 128;
export function openShadowRows({ readAt, readLamps }) {
  const a = new THREE.StorageBufferAttribute(new Float32Array(PLACES * ROW * 4), 4), of = TSL.storage(a, 'vec4', PLACES * ROW).toReadOnly(); let used = 0, reader = null;
  // a picture of the kind every place has, for the graph to be written with; what is drawn puts its own there first. It has a render target as theirs do: one without is taken for a picture of as
  // many samples as the window has, and the shader is written without its sampler
  const none = new THREE.DepthTexture(1, 1, THREE.FloatType); none.compareFunction = THREE.LessEqualCompare; none.magFilter = none.minFilter = THREE.LinearFilter; const target = new THREE.RenderTarget(1, 1, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthTexture: none, generateMipmaps: false });
  // S: what shadow.js tells of a place: { depth, rows() -> its ROW * 4 numbers, onRows(f) }. Its row, or null when the list is full: such a place keeps a graph of its own
  const enter = (S) => { if (used === PLACES) return (S.row = null); const row = used++, put = () => { a.array.set(S.rows(), row * ROW * 4); a.addUpdateRange(row * ROW * 4, ROW * 4); a.needsUpdate = true; }; S.onRows(put); put(); S.plain = { at: S.at, lampsOn: S.lampsOn }; S.row = row; return row; };
  const make = () => { const base = TSL.texture(none), row = ofWorn(0, 'uint', (w) => { if (!w.shadow) return undefined; base.value = w.shadow.depth; return w.shadowRow * ROW; }), at = (i) => of.element(row.add(i));
    return { at: (P, N) => readAt(P, N, () => { const sun = at(4).toVar(), size = at(5).toVar(); return { toSun: sun.xyz, on: sun.w, texel: size.x, size: size.y, M: TSL.mat4(at(0), at(1), at(2), at(3)), picture: base }; }),
      lampsOn: (P, N, U) => readLamps(P, N, U, () => { const size = at(5).toVar(); return { n: size.z.toUint(), always: size.w, lamp: (i) => at(i.add(6)) }; }) }; };
  return { enter, reader: () => (reader ||= make()), dispose: () => { a.dispose(); target.dispose(); none.dispose(); }, none, numbers: a.array };
}
