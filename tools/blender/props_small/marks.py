# tools/blender/props_small/marks.py: WHAT THINGS LEAVE ON THE GROUND, one picture the land's own colour is times: white leaves it as it is. app/home/world/props/marks.js lays them.
#   node tools/hub-assets.cjs props_small marks        writes marks_c.dds (BC7, 1024 px, four squares of 512): under a thing, a patch of oil, oil that dripped and was walked about, tyre prints
import math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import numpy as np
import hubkit as hk

out = hk.args()[0]; N = 512; S = hk._surfaces()
v, u = (np.mgrid[0:N, 0:N] + .5) / N


def noise(scale, seed, octaves=5):
    """Soft noise, 0 to 1, that repeats over the square."""
    r = np.random.default_rng(seed); a = np.zeros((N, N)); k = 1.0; top = 0
    for o in range(octaves):
        n = scale * 2 ** o; g = r.random((n, n)); x, y = u * n, v * n; i, j = x.astype(int), y.astype(int); f, h = x - i, y - j; f, h = f * f * (3 - 2 * f), h * h * (3 - 2 * h)
        a += k * ((g[j % n, i % n] * (1 - f) + g[j % n, (i + 1) % n] * f) * (1 - h) + (g[(j + 1) % n, i % n] * (1 - f) + g[(j + 1) % n, (i + 1) % n] * f) * h); top += k; k *= .55
    return a / top


step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mul = lambda k, c: 1 - k[..., None] * (1 - np.array(c))   # the land times c, by the share k
rim = step(0, .06, np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)))   # nothing reaches a square's edge

# under a thing: dark within its foot (the middle half), gone at the edge. marks.js stretches the middle and never the border
d = np.hypot(np.maximum(np.abs(u - .5) - .22, 0), np.maximum(np.abs(v - .5) - .22, 0)) / .27
under = mul(np.clip(1 - d, 0, 1) ** 1.7 * .78 * rim, (.20, .17, .15))

# oil: soaked black in the middle, brown where it crept on through the sand, its edge eaten
q = np.hypot((u - .5) * 1.05, v - .5) * 2 + (noise(4, 3) - .5) * 1.15; soaked, crept = step(.62, .40, q), step(.86, .60, q); grain = .82 + .36 * noise(48, 5, 3)
oil = mul(crept * rim * .62, (.50, .40, .33)) * mul(np.clip(soaked * grain, 0, 1) * rim * .86, (.13, .11, .10))

# drips: a few pools, drops flung from them, and a trail where somebody stepped in it
r = np.random.default_rng(11); k = np.zeros((N, N)); w = (noise(9, 7) - .5) * .05
for _ in range(110):
    a, b = r.normal(.5, .15, 2); s = .006 + .055 * r.random() ** 5; k = np.maximum(k, step(s, s * .6, np.hypot(u - a, (v - b)) + w * min(1, s * 25)))
for i in range(7): a, b = .30 + .06 * i, .66 - .05 * i + (.018 if i % 2 else -.018); k = np.maximum(k, step(1, .7, np.hypot((u - a) / .030, (v - b) / .013) + (noise(30, 8) - .4)) * (.75 - .09 * i))
drips = mul(np.clip(k * (.7 + .5 * noise(40, 9, 3)), 0, 1) * rim * .8, (.17, .14, .12))

# a tyre's print along v: blocks aslant, both shoulders, broken where the ground was hard. Repeats along v; its sides run out
x = np.abs(u - .5) * 2; lug = np.sin((v * 22 + np.sign(u - .5) * x * 3.0) * 2 * math.pi); print_ = step(-.1, .35, lug) * step(.80, .72, x) * step(.03, .07, x) * (1 - .8 * step(.36, .40, x) * step(.46, .42, x)); hard = step(.40, .56, noise(7, 21))
prints = mul(step(.92, .6, x) * .20, (.55, .48, .42)) * mul(print_ * hard * .55, (.42, .36, .32))

m = np.vstack([np.hstack([under, oil]), np.hstack([drips, prints])]).astype(np.float32); S.SIDE = 2 * N
S.write_dds(os.path.join(out, 'marks_c.dds'), b'DX10', S.bc7, [np.dstack([a, np.ones(a.shape[:2])]).clip(0, 1) * 255 for a in S.levels(m)])
if os.environ.get('HUB_LOOK'):
    import bpy
    im = bpy.data.images.new('marks', 2 * N, 2 * N); im.pixels.foreach_set(np.dstack([m, np.ones(m.shape[:2])])[::-1].astype(np.float32).ravel()); im.filepath_raw = os.path.join(os.environ['HUB_LOOK'], 'marks.png'); im.file_format = 'PNG'; im.save()
