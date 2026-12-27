# tools/blender/trees/surfaces.py: WHAT THE TREES WEAR UP CLOSE: two barks and a sheet of leaves, CC0 photo scans made into the kit's own two files each (tools/blender/kit/surfaces.py says
# how they are packed).
#   blender -b --factory-startup -P tools/blender/trees/surfaces.py -- <outDir> <dlDir>
#   bark, palm    a bark that repeats, the limb's length up the picture
#   leaf          four leaves in a square of two by two: three oval ones, and at the lower right a heart. Each fills its cell from edge to edge: its middle vein is the cell's middle, its rim the
#                 cell's two sides, its foot below and its tip above, so a leaf cut to any outline wears it whole. Colour over the leaf's own mean, laid round GREY. Its relief is at half the size
import json, os, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'kit'))
import numpy as np
import surfaces as kit

BARKS = {'bark': ('japanese_camphor_bark', 'Charlotte Baglioni', 1.8), 'palm': ('palm_tree_bark', 'Dimitrios Savva, Rico Cilliers', 1.3)}
TALL = {'palm': 2}   # how many times taller than wide a scan is
# sheet, its share across and down that holds the leaf (left, top, right, bottom), and whether it lies on its side, tip to the right
LEAVES = [('LeafSet024', (0.36, 0, 0.64, 0.32), False), ('LeafSet024', (0.69, 0, 0.97, 0.32), False), ('LeafSet024', (0.03, 0.335, 0.31, 0.655), False), ('LeafSet023', (0.0, 0.35, 0.49, 0.65), True)]
GREY, INSET = 0.4, 0.06   # inset: how far inside the rim the picture stops, for the scan's own rim is pale


def pick(a, y, x):
    """a at places between its points."""
    h, w, _ = a.shape
    y, x = np.clip(y, 0, h - 1.001), np.clip(x, 0, w - 1.001)
    j, i = y.astype(int), x.astype(int)
    b, c = (y - j)[..., None], (x - i)[..., None]
    return (a[j, i] * (1 - c) + a[j, i + 1] * c) * (1 - b) + (a[j + 1, i] * (1 - c) + a[j + 1, i + 1] * c) * b


def fold(load):
    """A scan twice as tall as it is wide is folded to a square; its row in the table says how tall it was (tall)."""
    def square(folder, kind):
        a = load(folder, kind)
        return a if a is None or a.shape[0] == a.shape[1] else (a[::2] + a[1::2]) / 2
    return square


def smooth(v, n):
    k = np.ones(2 * n + 1) / (2 * n + 1)
    return np.convolve(np.pad(v, n, 'edge'), k, 'valid')


def leaf(dl, sheet, box, lies, side):
    """One leaf stretched to a square: colour over its mean (linear) with roughness, and its normal."""
    folder = os.path.join(dl, sheet)
    maps = {}
    for k in ('Color', 'NormalGL', 'Roughness', 'Opacity'):
        img = kit.bpy.data.images.load(os.path.join(folder, '%s_2K-JPG_%s.jpg' % (sheet, k)))
        img.colorspace_settings.name = 'Non-Color'
        w, h = img.size
        px = np.empty(w * h * 4, np.float32)
        img.pixels.foreach_get(px)
        a = px.reshape(h, w, 4)[::-1, :, :3]
        l, t, r, b = box
        a = a[int(t * h):int(b * h), int(l * w):int(r * w)]
        maps[k] = np.rot90(a) if lies else a   # tip to the right -> tip up
    nrm = maps['NormalGL'] * 2 - 1
    if lies:
        nrm = np.stack([-nrm[:, :, 1], nrm[:, :, 0], nrm[:, :, 2]], 2)
    solid = maps['Opacity'][:, :, 0] > 0.5
    wide = solid.sum(1)
    rows = np.nonzero(wide > wide.max() * 0.10)[0]
    top, foot = rows[0], rows[-1]
    if lies:   # a heart's foot is where its stalk comes in, between its two lobes
        gap = [j for j in range(foot - int(0.3 * len(rows)), foot) if (np.diff(solid[j].astype(int)) == 1).sum() + solid[j, 0] > 1]
        foot = gap[0] if gap else foot
    stalk = np.nonzero(solid[min(foot + 8, solid.shape[0] - 1)])[0] if not lies else np.nonzero(solid[solid[:].any(1).nonzero()[0][-1] - 4])[0]
    tip = np.nonzero(solid[top])[0].mean()
    lo = np.array([np.nonzero(solid[j])[0][0] for j in range(top, foot + 1)], float)
    hi = np.array([np.nonzero(solid[j])[0][-1] for j in range(top, foot + 1)], float)
    lo, hi = smooth(lo, 6), smooth(hi, 6)
    mid = np.linspace(tip, stalk.mean() if len(stalk) else tip, foot + 1 - top)
    v = (np.arange(side) + 0.5) / side * (foot - top)
    u = ((np.arange(side) + 0.5) / side * 2 - 1) * (1 - INSET)
    at = lambda q: np.interp(v, np.arange(len(q)), q)[:, None]
    x = np.where(u < 0, at(mid) + u * (at(mid) - at(lo)), at(mid) + u * (at(hi) - at(mid)))
    y = np.repeat((top + v)[:, None], side, 1)
    lin = pick(kit.to_linear(maps['Color']), y, x)
    print('LEAF %s %s foot %d top %d' % (sheet, box, foot, top), flush=True)
    return np.concatenate([GREY * lin / lin.mean((0, 1)), pick(maps['Roughness'], y, x)[:, :, :1]], 2), kit.unit(pick(nrm, y, x))


def main(out, dl):
    kit.load = fold(kit.load)
    table, rows = {}, [{'file': 'surfaces.json', 'source': 'made here', 'licence': 'own', 'author': 'T-180'}]
    for name, (scan, author, size) in BARKS.items():
        kit.SURFACES[name] = (scan, kit.PH, author, size)
        color, normal, mean = kit.surface(dl, name)
        kit.write_dds(os.path.join(out, name + '_c.dds'), b'DX10', kit.bc7, color)
        kit.write_dds(os.path.join(out, name + '_n.dds'), b'DXT5', kit.bc3, normal)
        table[name] = {'size': size, 'tall': TALL.get(name, 1), 'mean': [round(float(v), 4) for v in mean[:3]], 'rough': round(float(mean[3]), 4)}
        rows += [{'file': name + e, 'source': kit.PH + scan, 'licence': 'CC0-1.0', 'author': author} for e in ('_c.dds', '_n.dds')]
    cells = [leaf(dl, *l, kit.SIDE // 2) for l in LEAVES]
    square = lambda k: np.concatenate([np.concatenate([cells[0][k], cells[1][k]], 1), np.concatenate([cells[2][k], cells[3][k]], 1)], 0)
    cr = kit.levels(square(0))
    kit.write_dds(os.path.join(out, 'leaf_c.dds'), b'DX10', kit.bc7, [np.concatenate([kit.to_srgb(m[:, :, :3]), m[:, :, 3:]], 2).clip(0, 1) * 255 for m in cr])
    kit.SIDE = kit.SIDE // 2
    kit.write_dds(os.path.join(out, 'leaf_n.dds'), b'DXT5', kit.bc3, [(m[:, :, :2] * 0.5 + 0.5).clip(0, 1) * 255 for m in kit.levels(square(1), kit.unit)])
    table['leaf'] = {'size': 1, 'mean': [round(float(v), 4) for v in cr[-1][0, 0][:3]], 'rough': round(float(cr[-1][0, 0][3]), 4)}
    rows += [{'file': 'leaf' + e, 'source': kit.ACG + 'LeafSet024, ' + kit.ACG + 'LeafSet023', 'licence': 'CC0-1.0', 'author': 'ambientCG'} for e in ('_c.dds', '_n.dds')]
    kit.write_json(os.path.join(out, 'surfaces.json'), '{\n' + ',\n'.join('  %s: %s' % (json.dumps(n), json.dumps(t)) for n, t in table.items()) + '\n}\n')
    kit.write_json(os.path.join(out, 'manifest.json'), '{\n  "area": "trees",\n  "caps": {"fileBytes":8000000,"videoBytes":8000000},\n  "files": [\n' + ',\n'.join('    ' + json.dumps(r, ensure_ascii=False) for r in rows) + '\n  ]\n}\n')


if __name__ == '__main__': main(*sys.argv[sys.argv.index('--') + 1:][:2])
