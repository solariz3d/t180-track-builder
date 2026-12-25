// app/home/world/kept/pack.js: A VALUE AS ONE RUN OF BYTES, and back: numbers, words, lists, plain objects, Maps, and arrays of numbers (Float32Array and its like), which lie in
// it as they are, so a hundred megabytes of them cost a copy and no reading. Pure.
//   pack(value) -> Uint8Array         what cannot be brought back the same (a function, an instance of a class, a key that begins with $) is refused, by its place in the value
//   unpack(bytes) -> { value, buffers }   every array of numbers in a buffer of its own, so each can be handed over (buffers) and let go alone; one that stood in two places does so again
const KINDS = { Float32Array, Float64Array, Int8Array, Uint8Array, Int16Array, Uint16Array, Int32Array, Uint32Array }, ODD = { NaN, Infinity, '-Infinity': -Infinity, '-0': -0, undefined }, round8 = (n) => Math.ceil(n / 8) * 8;

export function pack(value) {
  const list = [], known = new Map(); let size = 0;
  const say = (v, at) => {
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
    if (typeof v === 'number') return Number.isFinite(v) && !Object.is(v, -0) ? v : { $odd: Object.is(v, -0) ? '-0' : String(v) };
    if (v === undefined) return { $odd: 'undefined' };
    if (Array.isArray(v)) return Array.from(v, (q, i) => say(q, `${at}[${i}]`));
    if (ArrayBuffer.isView(v)) { const kind = v.constructor.name; if (KINDS[kind] !== v.constructor) throw new Error(`pack: ${at} is a ${kind}`);
      if (!known.has(v)) { known.set(v, list.length); list.push({ v, kind, at: size }); size += round8(v.byteLength); } return { $array: known.get(v) }; }
    if (v instanceof Map) return { $map: [...v].map(([k, q], i) => [say(k, `${at} key ${i}`), say(q, `${at}.${String(k)}`)]) };
    if (typeof v === 'object' && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null)) { const o = {}; for (const k of Object.keys(v)) { if (k.startsWith('$') || k === '__proto__') throw new Error(`pack: ${at} has a key ${k}`); o[k] = say(v[k], `${at}.${k}`); } return o; }
    throw new Error(`pack: ${at} is a ${typeof v === 'object' ? (v.constructor && v.constructor.name) || 'thing' : typeof v} and cannot be kept`); };
  const told = say(value, 'the value'), head = new TextEncoder().encode(JSON.stringify({ value: told, size, arrays: list.map((q) => [q.kind, q.at, q.v.length]) })), from = round8(8 + head.length), out = new Uint8Array(from + size);
  new DataView(out.buffer).setUint32(0, head.length, true); out.set(head, 8);
  for (const { v, at } of list) out.set(new Uint8Array(v.buffer, v.byteOffset, v.byteLength), from + at);
  return out;
}

export function unpack(bytes) {
  if (!(bytes instanceof Uint8Array)) throw new Error('unpack: needs bytes');
  const long = bytes.length >= 8 ? new DataView(bytes.buffer, bytes.byteOffset, 4).getUint32(0, true) : -1; if (long < 0 || 8 + long > bytes.length) throw new Error('unpack: its head is cut short');
  const { value, size, arrays } = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + long))), from = round8(8 + long); if (bytes.length !== from + size) throw new Error(`unpack: ${bytes.length} bytes, not ${from + size}`);
  const made = arrays.map(([kind, at, n]) => { const K = KINDS[kind], a = from + at; return new K(bytes.slice(a, a + n * K.BYTES_PER_ELEMENT).buffer); });
  const hear = (v) => {
    if (v === null || typeof v !== 'object') return v; if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) v[i] = hear(v[i]); return v; }
    if ('$array' in v) return made[v.$array]; if ('$odd' in v) return ODD[v.$odd]; if ('$map' in v) return new Map(v.$map.map(([k, q]) => [hear(k), hear(q)]));
    for (const k in v) v[k] = hear(v[k]); return v; };
  return { value: hear(value), buffers: made.map((a) => a.buffer) };
}
