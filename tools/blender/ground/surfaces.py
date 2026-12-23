# tools/blender/ground/surfaces.py: THE CANYON'S ROCK, the one scan the land has of its own (its sand and gravel are the kit's): a CC0 photo scan of a bedded,
# cracked cliff, made into the kit's own two files and table (tools/blender/kit/surfaces.py says how they are packed). The land lays it on at several sizes at
# once, so what is broad in the picture (a shaded half, a pale corner) is taken out of it first: only the beds, the cracks and the grain are left to repeat.
#   blender -b --factory-startup -P tools/blender/ground/surfaces.py -- <outDir> <dlDir>
import json, os, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'kit'))
import numpy as np
import surfaces as kit

SCAN, AUTHOR, SIZE = 'cliff_side', 'James Ray Cock, Jenelle van Heerden, Dario Barresi', 1.83
NAME = 'cliff'
BROAD, HUE = 0.09, 0.45   # what is broader than this share of the picture is levelled; how much of the scan's own hue is kept (the land has its colour)


def level(lin):
    h, w, _ = lin.shape
    lum = lin @ np.array([0.2126, 0.7152, 0.0722])
    fy, fx = np.fft.fftfreq(h)[:, None] * h, np.fft.rfftfreq(w)[None, :] * w
    broad = np.fft.irfft2(np.fft.rfft2(np.log(lum + 1e-3)) * np.exp(-(fx * fx + fy * fy) * (BROAD ** 2) * 2 * np.pi ** 2 / 4), s=(h, w))   # round the picture's edges, so it still repeats
    even = lin * np.exp(broad.mean() - broad)[:, :, None]
    grey, mean = (even @ np.array([0.2126, 0.7152, 0.0722]))[:, :, None], even.mean(axis=(0, 1))
    return even * HUE + grey / grey.mean() * mean * (1 - HUE)


def main(out, dl):
    kit.SURFACES[NAME] = (SCAN, kit.PH, AUTHOR, SIZE)
    was = kit.to_linear
    kit.to_linear = lambda s: level(was(s))
    color, normal, mean = kit.surface(dl, NAME)
    kit.write_dds(os.path.join(out, NAME + '_c.dds'), b'DX10', kit.bc7, color)
    kit.write_dds(os.path.join(out, NAME + '_n.dds'), b'DXT5', kit.bc3, normal)
    kit.write_json(os.path.join(out, 'surfaces.json'), json.dumps({NAME: {'size': SIZE, 'mean': [round(float(v), 4) for v in mean[:3]], 'rough': round(float(mean[3]), 4)}}) + '\n')


if __name__ == '__main__': main(*sys.argv[sys.argv.index('--') + 1:][:2])
