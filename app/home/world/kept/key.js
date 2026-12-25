// app/home/world/kept/key.js: WHAT A KEPT COPY WAS MADE FROM, AS ONE WORD. Not a build's number, which can stay the same while the work changes: the word is taken over every source file the work reads, found by
// following their own imports from the first on, and over the data files it reads. One letter changed in any of them is another word, and the kept copy is of another build.
//   keyOf({ code, data, more, get }) -> Promise of the word     code: [URL] where to begin; data: [[name, bytes]]; more: anything JSON can say (what the work was asked for); get(url) -> Promise of a file's bytes, null if there is none
//   importsOf(text)    the files a source names, as it names them (one named in a comment too: it can only make the word stricter)
const digest = async (bytes) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (x) => x.toString(16).padStart(2, '0')).join('');
export const importsOf = (text) => [...text.matchAll(/\b(?:from|import)\s*\(?\s*(['"])(\.{1,2}\/[^'"\n]+)\1/g)].map((m) => m[2]);
const fetched = async (url) => { const r = await fetch(url); return r.ok ? new Uint8Array(await r.arrayBuffer()) : null; };

export async function keyOf({ code, data = [], more = null, get = fetched }) {
  const seen = new Map(), base = new URL('.', code[0]).href;
  const visit = (url) => { if (seen.has(url)) return null; seen.set(url, null); return (async () => { const b = await get(url); seen.set(url, b ? await digest(b) : 'none'); if (b) await Promise.all([...new Set(importsOf(new TextDecoder().decode(b)))].map((s) => visit(new URL(s, url).href))); })(); };
  await Promise.all(code.map((u) => visit(new URL(u).href)));
  if (seen.get(new URL(code[0]).href) === 'none') throw new Error(`the kept world: ${code[0]} could not be read`);
  // told by their place beside the first, so the word is the same wherever the app stands
  const near = (url) => { const a = new URL(base).pathname.split('/').slice(0, -1), b = new URL(url).pathname.split('/'); let i = 0; while (i < a.length && a[i] === b[i]) i++; return [...a.slice(i).map(() => '..'), ...b.slice(i)].join('/'); };
  const lines = [...seen].map(([u, s]) => `${near(u)} ${s}`).sort(); for (const [name, bytes] of data) lines.push(`${name} ${await digest(bytes)}`);
  return digest(new TextEncoder().encode(`${lines.join('\n')}\n${JSON.stringify(more)}`));
}
