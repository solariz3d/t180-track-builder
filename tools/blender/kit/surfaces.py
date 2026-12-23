# tools/blender/kit/surfaces.py: THE KIT's SCANNED SURFACES. Turns CC0 photo scans (Poly Haven, ambientCG; 2K JPG sets) into the two DDS files per
# surface that the world tiles over its kit pieces, with surfaces.json (metres per repeat, mean colour, mean roughness) and manifest.json (sources).
#
#   blender -b --factory-startup -P tools/blender/kit/surfaces.py -- <outDir> <dlDir> [name ...]
#
# <dlDir>/<id>/ holds one scan's maps, by either site's file names (diff|Color, nor|nor_gl|NormalGL, rough|Roughness, ao|AmbientOcclusion). With no
# names it makes all ten, in four Blender processes at once, then writes the two JSON files; with names it makes only those DDS files.
#
#   <name>_c.dds  BC7, every block mode 6.  RGB = sRGB albedo with half-strength ambient occlusion in it, A = roughness (linear)
#   <name>_n.dds  BC3 (DXT5).               A = normal.x, G = normal.y (OpenGL: +Y is up the picture), R = B = 0; z is rebuilt in the shader
# Both are 1024 x 1024 with all 11 mips, the picture's top row first. The world reads them with app/home/world/ddstex.js.
import json, os, re, struct, subprocess, sys
import bpy
import numpy as np

SIDE = 1024
PH, ACG = 'https://polyhaven.com/a/', 'https://ambientcg.com/a/'
# name: (scan id, site, author as the site's API gives it, metres per repeat). Poly Haven states the size; ambientCG gives none for these two
# (and no author), so theirs are judged by eye.
SURFACES = {
    'sandstone': ('Rock029', ACG, 'ambientCG', 2.5),
    'sand': ('red_sand', PH, 'Rohit Seervi', 3.0),
    'gravel': ('gravelly_sand', PH, 'Dario Barresi', 2.48),
    'clay': ('mud_cracked_dry_03', PH, 'Dario Barresi, Dimitrios Savva', 1.5),
    'concrete': ('wood_textured_concrete', PH, 'Dimitrios Savva', 1.8),
    'steel': ('Rust007', ACG, 'ambientCG', 2.0),
    'painted': ('green_metal_rust', PH, 'Rob Tuytel', 1.0),
    'asphalt': ('asphalt_01', PH, 'Dario Barresi, Charlotte Baglioni', 2.08),
    'adobe': ('clay_plaster', PH, 'Amal Kumar', 2.0),
    'timber': ('old_planks_02', PH, 'Rob Tuytel', 2.0),
}
REPAINT = {'painted': 0.5}   # this scan's paint is dark green: it is brought to a neutral grey of this linear value, for the world to tint
MAPS = {'color': r'diff|Color', 'normal': r'nor|nor_gl|NormalGL', 'rough': r'rough|Roughness', 'ao': r'ao|AmbientOcclusion'}


# ---- reading a scan ----

def load(folder, kind):
    """One map as float32 (h, w, 3), top row first, its stored 0..1 values untouched; None when the scan has no such map."""
    pat = re.compile(r'(.*_)?(%s)(_2k)?\.(jpg|png)' % MAPS[kind])
    hit = [f for f in sorted(os.listdir(folder)) if pat.fullmatch(f)]
    if not hit:
        return None
    img = bpy.data.images.load(os.path.join(folder, hit[0]))
    img.colorspace_settings.name = 'Non-Color'
    w, h = img.size
    px = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    return px.reshape(h, w, 4)[::-1, :, :3]   # Blender keeps the bottom row first


def to_linear(s): return np.where(s <= 0.04045, s / 12.92, ((s + 0.055) / 1.055) ** 2.4)
def to_srgb(v): return np.where(v <= 0.0031308, v * 12.92, 1.055 * np.maximum(v, 1e-9) ** (1 / 2.4) - 0.055)
def half(a): return (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4
def unit(n): return n / np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-6)


def levels(a, fix=lambda x: x):
    """The mip chain from SIDE to 1, each level the box average of the one above; `fix` is applied to every level."""
    while a.shape[0] > SIDE:
        a = half(a)
    out = [fix(a)]
    while out[-1].shape[0] > 1:
        out.append(fix(half(out[-1])))
    return out


def repaint(lin, grey):
    """The paint (the median colour) becomes a neutral grey. Rust and bare metal keep their hue against it, held to a little above its brightness."""
    r = lin / np.median(lin, axis=(0, 1))
    return grey * r / np.maximum(r.max(axis=2, keepdims=True) / 1.3, 1)


def surface(dl, name):
    """The mips of both files, as 0..255 floats: colour + roughness (h, w, 4), and normal x, y (h, w, 2). Colour is averaged in linear light."""
    folder = os.path.join(dl, SURFACES[name][0])
    color, normal, rough, ao = (load(folder, k) for k in MAPS)
    lin = to_linear(color)
    if name in REPAINT:
        lin = repaint(lin, REPAINT[name])
    if ao is not None:
        lin = lin * (0.5 + 0.5 * ao[:, :, :1])
    cr = levels(np.concatenate([lin, rough[:, :, :1]], axis=2))
    nm = levels(normal * 2 - 1, unit)
    color_mips = [np.concatenate([to_srgb(m[:, :, :3]), m[:, :, 3:]], axis=2).clip(0, 1) * 255 for m in cr]
    normal_mips = [(m[:, :, :2] * 0.5 + 0.5).clip(0, 1) * 255 for m in nm]
    return color_mips, normal_mips, cr[-1][0, 0]


# ---- block compression ----

def blocks(a):
    """(h, w, c) to (blocks, 16, c), texels in row order; a level under 4 texels repeats its edge to fill the block."""
    h, w, c = a.shape
    a = np.pad(a, ((0, -h % 4), (0, -w % 4), (0, 0)), 'edge')
    h, w, _ = a.shape
    return a.reshape(h // 4, 4, w // 4, 4, c).swapaxes(1, 2).reshape(-1, 16, c)


def refit(x, t):
    """Least-squares endpoints (e0, e1) for texels x (n, 16, c) that sit at fractions t (n, 16) between them; steady when all t are equal."""
    a, b = 1 - t, t
    aa, bb, ab = (a * a).sum(1) + 1e-4, (b * b).sum(1) + 1e-4, (a * b).sum(1)
    ax, bx = np.einsum('nk,nkc->nc', a, x), np.einsum('nk,nkc->nc', b, x)
    det = (aa * bb - ab * ab)[:, None]
    return (ax * bb[:, None] - bx * ab[:, None]) / det, (bx * aa[:, None] - ax * ab[:, None]) / det


W4 = np.array([0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64])   # BC7's 4-bit index weights, of 64
NEAREST = np.abs(np.arange(1025)[:, None] / 16 - W4).argmin(1)                 # a fraction (of 1024) to its nearest index


def bc7(a):
    """BC7 mode 6: endpoints along the block's principal axis, two least-squares refits, all four p-bit pairs tried each time, the best kept."""
    x = blocks(a).astype(np.float32)
    n = len(x)
    mid = x.mean(1, keepdims=True)
    d = x - mid
    axis = np.linalg.eigh(np.einsum('nki,nkj->nij', d, d))[1][:, :, 3]
    s = np.einsum('nkc,nc->nk', d, axis)
    e0, e1 = mid[:, 0] + axis * s.min(1)[:, None], mid[:, 0] + axis * s.max(1)[:, None]
    best = np.full(n, np.inf, np.float32)
    ends, pbits, index = np.zeros((n, 2, 4), np.uint64), np.zeros((n, 2), np.uint64), np.zeros((n, 16), np.uint64)
    for step in range(3):
        tried = np.full(n, np.inf, np.float32)
        fit = np.zeros((n, 16), np.float32)
        for p0, p1 in ((0, 0), (0, 1), (1, 0), (1, 1)):
            q0, q1 = (np.clip(np.round((e - p) / 2), 0, 127) for e, p in ((e0, p0), (e1, p1)))
            v0, v1 = q0 * 2 + p0, q1 * 2 + p1
            dv = v1 - v0
            t = np.einsum('nkc,nc->nk', x - v0[:, None], dv) / np.maximum((dv * dv).sum(1), 1e-6)[:, None]
            i = NEAREST[(t.clip(0, 1) * 1024).astype(np.int32)]
            w = W4[i][:, :, None]
            err = ((np.floor((v0[:, None] * (64 - w) + v1[:, None] * w + 32) / 64) - x) ** 2).sum((1, 2))
            m = err < tried
            tried[m], fit[m] = err[m], W4[i[m]] / 64
            m = err < best
            best[m], index[m], pbits[m] = err[m], i[m], (p0, p1)
            ends[m, 0], ends[m, 1] = q0[m], q1[m]
        e0, e1 = refit(x, fit)
    # texel 0's index is stored without its top bit: where that bit is set, the ends change places
    turn = index[:, 0] >= 8
    index[turn], ends[turn], pbits[turn] = 15 - index[turn], ends[turn][:, ::-1], pbits[turn][:, ::-1]
    # low word: mode (7 bits), then R0 R1 G0 G1 B0 B1 A0 A1 (7 each), P0; high word: P1, then the indices (3 bits, then 4 each)
    lo, hi = np.full(n, 1 << 6, np.uint64), pbits[:, 1].copy()
    for c in range(4):
        for e in range(2):
            lo |= ends[:, e, c] << np.uint64(7 + 14 * c + 7 * e)
    lo |= pbits[:, 0] << np.uint64(63)
    hi |= index[:, 0] << np.uint64(1)
    for k in range(1, 16):
        hi |= index[:, k] << np.uint64(4 * k)
    return np.stack([lo, hi], 1).astype('<u8').tobytes()


def line(x, steps, top):
    """One channel (n, 16) on a line of steps + 1 even levels between two ends of 0..top: the ends (high, low) and each texel's level from the high end."""
    e0, e1 = x.max(1), x.min(1)
    best = np.full(len(x), np.inf)
    ends, index = np.zeros((len(x), 2), np.uint64), np.zeros((len(x), 16), np.int64)
    for step in range(3):
        q = np.clip(np.round(np.stack([e0, e1], 1) * top / 255), 0, top)
        v = q * 255 / top
        dv = v[:, 1:] - v[:, :1]
        i = np.round(np.clip((x - v[:, :1]) / np.where(dv == 0, 1, dv), 0, 1) * steps)
        err = ((v[:, :1] + dv * i / steps - x) ** 2).sum(1)
        m = err < best
        best[m], ends[m], index[m] = err[m], q[m], i[m]
        r0, r1 = refit(x[:, :, None], i / steps)
        e0, e1 = r0[:, 0], r1[:, 0]
    turn = ends[:, 0] < ends[:, 1]
    ends[turn], index[turn] = ends[turn][:, ::-1], steps - index[turn]
    index[ends[:, 0] == ends[:, 1]] = 0
    return ends, index


def bc3(a):
    """BC3 with normal.x in the alpha block (8 levels, 8-bit ends) and normal.y in green (4 levels, 6-bit ends)."""
    x = blocks(a).astype(np.float64)
    ea, ia = line(x[:, :, 0], 7, 255)
    eg, ig = line(x[:, :, 1], 3, 63)
    ia = np.array([0, 2, 3, 4, 5, 6, 7, 1], np.uint64)[ia]   # both formats store the two ends as 0 and 1, the steps between after them
    ig = np.array([0, 2, 3, 1], np.uint64)[ig]
    alpha = ea[:, 0] | ea[:, 1] << np.uint64(8)
    color = eg[:, 0] << np.uint64(5) | eg[:, 1] << np.uint64(21)
    for k in range(16):
        alpha |= ia[:, k] << np.uint64(16 + 3 * k)
        color |= ig[:, k] << np.uint64(32 + 2 * k)
    return np.stack([alpha, color], 1).astype('<u8').tobytes()


def write_dds(path, fourcc, encode, mips):
    data = [encode(m) for m in mips]
    flags = 0x1 | 0x2 | 0x4 | 0x1000 | 0x20000 | 0x80000   # caps, height, width, pixel format, mip count, linear size
    head = struct.pack('<4s7I44x', b'DDS ', 124, flags, SIDE, SIDE, len(data[0]), 0, len(mips))
    head += struct.pack('<2I4s5I', 32, 0x4, fourcc, 0, 0, 0, 0, 0) + struct.pack('<5I', 0x401008, 0, 0, 0, 0)
    if fourcc == b'DX10':
        head += struct.pack('<5I', 98, 3, 0, 1, 0)   # BC7_UNORM, a 2D texture, one of it
    with open(path, 'wb') as f:
        f.write(head + b''.join(data))


# ---- the run ----

def make(dl, out, name):
    color, normal, mean = surface(dl, name)
    write_dds(os.path.join(out, name + '_c.dds'), b'DX10', bc7, color)
    write_dds(os.path.join(out, name + '_n.dds'), b'DXT5', bc3, normal)
    info = {'size': SURFACES[name][3], 'mean': [round(float(v), 4) for v in mean[:3]], 'rough': round(float(mean[3]), 4)}
    print('SURFACE ' + json.dumps([name, info]), flush=True)


def make_all(dl, out):
    names, quiet = list(SURFACES), getattr(subprocess, 'CREATE_NO_WINDOW', 0)
    runs = [subprocess.Popen([bpy.app.binary_path, '-b', '--factory-startup', '--python-exit-code', '1', '-P', os.path.abspath(__file__), '--', out, dl,
                              *names[i::4]], stdout=subprocess.PIPE, text=True, creationflags=quiet) for i in range(4)]
    text = ''.join([r.communicate()[0] for r in runs])
    got = dict(json.loads(row[8:]) for row in text.splitlines() if row.startswith('SURFACE '))
    if set(got) != set(names):
        sys.exit('not made: %s\n%s' % (sorted(set(names) - set(got)), text))
    rows = [{'file': 'surfaces.json', 'source': 'made here', 'licence': 'own', 'author': 'T-180'}]
    for name, (scan, site, author, _) in SURFACES.items():
        rows += [{'file': name + end, 'source': site + scan, 'licence': 'CC0-1.0', 'author': author} for end in ('_c.dds', '_n.dds')]
    listing = os.path.join(out, 'manifest.json')
    if os.path.exists(listing):   # the folder's other files keep their rows
        with open(listing, encoding='utf-8') as f:
            rows += [r for r in json.load(f)['files'] if r['file'] not in {m['file'] for m in rows}]
    write_json(os.path.join(out, 'surfaces.json'), '{\n' + ',\n'.join('  %s: %s' % (json.dumps(n), json.dumps(got[n])) for n in names) + '\n}\n')
    write_json(listing, '{\n  "area": "kit",\n  "caps": { "fileBytes": 30000000, "videoBytes": 30000000 },\n  "files": [\n'
               + ',\n'.join('    ' + json.dumps(r, ensure_ascii=False) for r in rows) + '\n  ]\n}\n')


def write_json(path, text):
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        f.write(text)


if __name__ == '__main__':
    out_dir, dl_dir, *only = sys.argv[sys.argv.index('--') + 1:]
    os.makedirs(out_dir, exist_ok=True)
    if only:
        for n in only:
            make(dl_dir, out_dir, n)
    else:
        make_all(dl_dir, out_dir)
