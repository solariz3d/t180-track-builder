# tools/blender/town_homes/_panels.py: THE HOUSES' SHEET: every kind of wall, roof and board made in full, each board, shingle and stone a shape of its own, and baked flat into its rectangle (areas/town_streets/panels.js says which).
#   PANELS                         name -> (x, y, w, h, W, H, up), read from that file
#   sheet = make(only=None)        all of them (or those named) on a new hk.Sheet
# Where there is paint the colour is a grey of about 0.5 with its wear in it. Lengths in metres; a panel lies in Blender's x (along) and z (up), looking to -y.
import json, math, os, random, re
import bpy
import numpy as np
from mathutils import Vector, noise
import hubkit as hk
from hubkit import Look

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = open(os.path.join(HERE, '../../../app/home/world/areas/town_streets/panels.js'), encoding='utf8').read()
PANELS = json.loads(re.search(r'PANELS = (\{.*?\n\});', SRC, re.S).group(1))
rnd = random.Random(7)
EARTH = (.30, .185, .115)


def wood(name, worn, bare=(.17, .115, .075), along='x', dark=.5, paint=1.0, low=.35, big=1.0, dirt=.5, shine=.62):
    """Sawn boards, painted once. worn: how much of the paint is gone, 0 to 1.2; it goes first at the boards' lower edges and ends, low on the wall, and by whole boards."""
    k = Look(name); x, y, z = k.xyz(); n = k.part(); s = {'x': (1.6, 60, 60), 'z': (60, 60, 1.6)}[along]
    grain, long_, mid, blot = k.noise(1, 6, k.at(s, n)), k.noise(1, 4, k.at(tuple(v * .22 for v in s), n)), k.noise(11, 5), k.noise(.8, 3); near, ed = k.open(.035), k.edge(.006)
    b = k.mix(tuple(v * dark for v in bare), tuple(v * 1.55 for v in bare), k.step(.3, .72, grain)); b = k.shade(b, k.add(.72, k.mul(n, .5))); b = k.mix(b, (.23, .20, .17), k.mul(k.step(.45, .7, long_), .45))
    off = k.add(k.mul(long_, .34), k.mul(mid, .26), k.mul(grain, .2), k.mul(blot, .34 * big), k.mul(k.do('PINGPONG', k.mul(n, 7.3), 1.0), .16), k.mul(ed, .07), k.mul(k.step(.9, 0, z), .10 * low / .35)); line = .93 - .46 * worn
    gone = k.step(line, line + .035, off); curl = k.mul(k.step(line - .035, line, off), k.less(gone))
    g = k.add(.44, k.mul(mid, .07), k.mul(n, .07), k.mul(long_, .05)); g = k.mul(g, k.less(k.mul(k.step(.62, .7, k.noise(1, 5, k.at(tuple(v * .7 for v in s), n))), .22)))
    c = k.mix(k.grey(k.add(g, k.mul(curl, .05))), b, gone) if paint else b; dust = k.mul(k.step(.75, 0, z), k.step(.35, .7, blot), dirt); c = k.mix(c, EARTH, dust)
    h = k.add(k.mul(grain, .0011), k.mul(gone, -.0007)) if paint else k.mul(grain, .0016)
    return k.out(k.shade(c, k.add(.30, k.mul(k.open(.25), .14), k.mul(k.do('POWER', near, 2.4), .56))), k.add(shine, k.mul(gone, .9 - shine)) if paint else .9, k.mul(k.less(gone), k.less(dust)) if paint else 0.0, h, .003).name


def stone(name, tone, joints=(.33, .27, .20), cell=None, rough=.004, stained=.35):
    """Cut blocks (each loose part a stone), or with `cell` stones of that size laid as they came, in mortar."""
    k = Look(name); x, y, z = k.xyz(); mid, fine, big = k.noise(7, 6), k.noise(48, 5), k.noise(1.1, 4)
    if cell:
        warp = k.node('VectorMath', {0: k.at((1 / cell, 1, 1.35 / cell)), 1: k.node('VectorMath', {0: k.node('TexNoise', {'Vector': k.at(), 'Scale': 5.0, 'Detail': 3.0}, out='Color'), 1: (.55, .0, .55)}, operation='MULTIPLY')}, operation='ADD')
        flat = k.node('VectorMath', {0: warp, 1: (1, 0, 1)}, operation='MULTIPLY'); d = k.node('TexVoronoi', {'Vector': flat, 'Scale': 1.0, 'Randomness': .85}, out='Distance', feature='DISTANCE_TO_EDGE'); n = k.node('SeparateXYZ', [k.node('TexVoronoi', {'Vector': flat, 'Scale': 1.0, 'Randomness': .85}, out='Color')]); body = k.step(.045, .105, k.add(d, k.mul(k.add(mid, -.5), .07)))
        h = k.add(k.mul(k.step(.02, .30, d), .032), k.mul(mid, .012), k.mul(fine, .003))
    else: n = k.part(); body = None; h = k.add(k.mul(mid, rough * 2.2), k.mul(fine, rough * .7), k.mul(k.noise(16, 3), rough))
    c = k.shade(tone, k.add(.55, k.mul(n, .55), k.mul(mid, .35))); c = k.mix(c, k.shade((tone[0] * .86, tone[1] * .93, tone[2] * 1.12), k.add(.7, k.mul(mid, .5))), k.step(.55, .8, k.do('FRACT', k.mul(n, 7.7)))); c = k.shade(c, k.add(.8, k.mul(fine, .4)))
    if body is not None: c = k.mix(k.shade(joints, k.add(.7, k.mul(fine, .6))), c, body)
    run = k.mul(k.step(.52, .75, k.noise(1, 4, k.at((7, 7, .45)))), stained); c = k.shade(c, k.less(k.mul(run, .5))); c = k.mix(c, EARTH, k.mul(k.step(.6, 0, z), k.step(.3, .7, big), .5)); c = k.mix(c, (.055, .045, .035), k.mul(k.step(.66, .8, k.add(k.mul(big, .5), k.mul(mid, .5))), .5))
    return k.out(k.shade(c, k.add(.25, k.mul(k.open(.2), .25), k.mul(k.open(.04), .50))), .93, 0.0, h, .006 if not cell else .002).name


def plaster(name, tone=None, cracks=.8, patch=.5):
    """Lime plaster on adobe, or poured concrete: hair cracks, water runs, places where it has fallen off. tone None: it takes the paint."""
    k = Look(name); x, y, z = k.xyz(); big, mid, fine = k.noise(.9, 4), k.noise(5, 6), k.noise(60, 4); flat = k.node('VectorMath', {0: k.at((1.6, 0, 1.6)), 1: k.node('VectorMath', {0: k.node('TexNoise', {'Vector': k.at(), 'Scale': 3.0, 'Detail': 4.0}, out='Color'), 1: (.5, 0, .5)}, operation='MULTIPLY')}, operation='ADD')
    d = k.node('TexVoronoi', {'Vector': flat, 'Scale': 1.0}, out='Distance', feature='DISTANCE_TO_EDGE'); crack = k.mul(k.step(.012, .003, d), k.step(.48, .60, big), cracks); fell = k.mul(k.step(.655, .675, k.add(k.mul(big, .62), k.mul(mid, .38), k.mul(k.step(.8, 0, z), .06))), patch)
    run = k.step(.52, .78, k.noise(1, 4, k.at((9, 9, .4)))); g = k.add(.42, k.mul(mid, .12), k.mul(big, .10)); g = k.mul(g, k.less(k.mul(run, .24)), k.less(k.mul(crack, .6)))
    c = k.mix(k.grey(g) if tone is None else k.shade(tone, k.mul(g, 2.0)), k.shade((.27, .175, .115), k.add(.6, k.mul(fine, .8))), fell); dirt = k.mul(k.step(.8, 0, z), k.step(.3, .65, big), .65); c = k.mix(c, EARTH, dirt)
    return k.out(k.shade(c, k.add(.35, k.mul(k.open(.12), .65))), .92, k.mul(k.less(fell), k.less(dirt)) if tone is None else 0.0, k.add(k.mul(mid, .006), k.mul(fine, .0022), k.mul(fell, -.012), k.mul(crack, -.004)), .004).name


def iron(name):
    """Roofing iron, once galvanised, once painted: rust from the laps and nails downward, whole sheets of it gone brown."""
    k = Look(name); x, y, z = k.xyz(); n = k.part(); big, mid, fine = k.noise(1.1, 5), k.noise(7, 6), k.noise(60, 4); run = k.noise(1, 5, k.at((14, 14, .55), n)); near = k.open(.05)
    much = k.add(k.mul(big, .32), k.mul(run, .36), k.mul(mid, .2), k.mul(k.do('PINGPONG', k.mul(n, 5.1), 1.0), .2), k.mul(k.less(near), .05)); red = k.step(.60, .68, much); halo = k.step(.50, .60, much)
    g = k.add(.40, k.mul(mid, .12), k.mul(n, .12)); c = k.mix(k.grey(g), (.235, .15, .095), k.mul(halo, .55)); c = k.mix(c, k.mix((.075, .030, .016), (.225, .088, .036), k.step(.3, .7, k.add(k.mul(mid, .5), k.mul(fine, .5)))), red)
    return k.out(k.shade(c, k.add(.55, k.mul(near, .45))), k.add(.5, k.mul(red, .4)), k.mul(k.less(red), k.less(k.mul(halo, .6))), k.mul(red, fine, .0012), .002).name


# ---- the shapes: built past the panel's edges, so nothing ends in the picture ----
def slab(x0, x1, prof, mat, warp=.002, seg=.25):
    """A board along x: prof its outline (out toward the eye, up), its long edges a little untrue."""
    n = max(1, round((x1 - x0) / seg)); s = rnd.random() * 90; vs = []
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n; w = noise.noise(Vector((x * 1.3, s, 0))) * warp; o = noise.noise(Vector((x * .9, s, 5))) * warp * 1.5
        vs += [(x, -(a + o), b + w) for a, b in prof]
    m = len(prof); fs = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n) for j in range(m)] + [tuple(range(m - 1, -1, -1)), tuple(n * m + j for j in range(m))]
    return vs, fs, mat


def heap(name, parts):
    """All of (vertices, faces, look) as one object."""
    V, F, M, looks = [], [], [], []
    for vs, fs, mat in parts:
        if mat not in looks: looks.append(mat)
        F += [tuple(i + len(V) for i in f) for f in fs]; M += [looks.index(mat)] * len(fs); V += vs
    me = bpy.data.meshes.new(name); me.from_pydata(V, [], F)
    for m in looks: me.materials.append(hk.material(m))
    me.polygons.foreach_set('material_index', M); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    import bmesh; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); return ob


def back(W, H, mat, d=0.0): return [(-1, -d, -1), (W + 1, -d, -1), (W + 1, -d, H + 1), (-1, -d, H + 1)], [(0, 1, 2, 3)], mat


def cuts(W, least, most):
    """Where a row is cut: at both ends of the panel, for it is laid mirrored beside itself, and here and there between."""
    at, x = [-.6, 0], 0
    while True:
        x += rnd.uniform(least, most)
        if x > W - least * .7: break
        at.append(x)
    return at + [W, W + .6]


def laps(W, H, n, mat, prof, least=1.3, most=3.2, gap=.002):
    h = H / n; out = [back(W, H, mat)]
    for r in range(-1, n + 1):
        at = cuts(W, least, most) if rnd.random() < .7 else [-.6, W + .6]
        out += [slab(a + gap / 2, b - gap / 2, [(p, r * h + q * h) for p, q in prof], mat) for a, b in zip(at, at[1:])]
    return heap('laps', out)


def uprights(W, H, n, mat, strip=None):
    w = W / n; out = [back(W, H, mat)]
    for i in range(-1, n + 1):
        d = rnd.uniform(.016, .021); a, b = i * w + .003, (i + 1) * w - .003; out.append(([(a, -d, -.5), (b, -d, -.5), (b, -d, H + .5), (a, -d, H + .5), (a, 0, -.5), (b, 0, -.5), (b, 0, H + .5), (a, 0, H + .5)], [(0, 1, 2, 3), (1, 5, 6, 2), (4, 0, 3, 7)], mat))
        if strip: t = rnd.uniform(-.004, .004); q = strip / 2; a, b = i * w - q, i * w + q; out.append(([(a, -.038, -.5), (b, -.038, -.5), (b + t, -.038, H + .5), (a + t, -.038, H + .5), (a, 0, -.5), (b, 0, -.5), (b + t, 0, H + .5), (a + t, 0, H + .5)], [(0, 1, 2, 3), (1, 5, 6, 2), (4, 0, 3, 7)], mat))
    return heap('uprights', out)


def shingles(W, H, rows, wide, mat, thick=.014, scale=False, cut=.02):
    h = H / rows; out = [back(W, H, mat)]
    for r in range(-2, rows + 2):
        at, x = [0], 0
        while x < W - wide * .7: x += wide if scale else rnd.uniform(.6, 1.35) * wide; at.append(min(x, W))
        if at[-1] < W: at.append(W)
        if scale: at = [i * wide + (wide / 2 if r % 2 else 0) for i in range(-1, round(W / wide) + 1)]
        else: at = [-wide] + at + [W + wide]
        for a, b in zip(at, at[1:]):
            y, t, q = r * h - (0 if scale else rnd.random() * cut), thick * rnd.uniform(.8, 1.35), rnd.uniform(-.005, .005) * (not scale); a += .0025; b -= .0025
            low = [(a + (b - a) * (.5 - .5 * math.cos(math.pi * i / 6)), y + h * .62 * (1 - math.sin(math.pi * i / 6))) for i in range(7)] if scale else [(a, y), (b, y + q)]
            m = len(low); vs = [(p, -t - .004, s) for p, s in low] + [(b, -.004, y + 1.9 * h), (a, -.004, y + 1.9 * h)] + [(p, 0, s) for p, s in low]; out.append((vs, [tuple(range(m + 2))] + [(i + 1, i, m + 2 + i, m + 3 + i) for i in range(m - 1)], mat))
    return heap('shingles', out)


def sheets(W, H, mat):
    """Corrugated iron: six sheets to the panel, each lapping the next, two up the roof."""
    p, a, wide, out = .0762, .0095, W / 6, []
    for r in (-1, 0, 1, 2):
        for c in range(-1, 7):
            x0, x1, z0, z1, o = c * wide - .03, (c + 1) * wide + .03, r * H / 2 - .06 + rnd.uniform(-.012, .012), (r + 1) * H / 2 + .05, .003 + .003 * (c % 2); nx, nz = 80, 6; s = rnd.random() * 50; w = W / round(W / p); vs = []
            for j in range(nz + 1):
                for i in range(nx + 1):
                    x, z = x0 + (x1 - x0) * i / nx, z0 + (z1 - z0) * j / nz; vs.append((x, -(a * math.sin(math.tau * x / w) + o + .005 * (1 - j / nz) + .008 * noise.noise(Vector((x * 2, s, z))) * (.3 + (i in (0, nx)))), z))
            out.append((vs, [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(nz) for i in range(nx)], mat))
    ob = heap('sheets', out); ob.data.polygons.foreach_set('use_smooth', [True] * len(ob.data.polygons)); return ob


def blocks(W, H, rows, mat, joint, least, most, proud=.02, gap=.012, half=False):
    h = H / rows; parts = [back(W, H, joint, .004)]
    for r in range(-1, rows + 1):
        if half: at = [(i + (.5 if r % 2 else 0)) * least for i in range(-1, round(W / least) + 1)]
        else: at = cuts(W, least, most)
        for a, b in zip(at, at[1:]):
            x0, x1, z0, z1 = a + gap / 2, b - gap / 2, r * h + gap / 2, (r + 1) * h - gap / 2; nx, nz = max(2, round((x1 - x0) / .05)), max(2, round((z1 - z0) / .05)); s = rnd.random() * 90; d = proud * rnd.uniform(.7, 1.3); vs = []
            if half: nx, nz = 1, 1
            for j in range(nz + 1):
                for i in range(nx + 1):
                    e = min(i, nx - i, j, nz - j); q = 0 if half else noise.noise(Vector((i * .35, s, j * .35))); vs.append((x0 + (x1 - x0) * i / nx + (q * .006 if e == 0 else 0), -(d * (.45 if e == 0 and not half else 1) + q * .014 * (e > 0)), z0 + (z1 - z0) * j / nz + (q * .006 if e == 0 else 0)))
            m = len(vs); rim = [i for i in range(nx + 1)] + [(j + 1) * (nx + 1) - 1 for j in range(1, nz + 1)] + [nz * (nx + 1) + i for i in range(nx - 1, -1, -1)] + [j * (nx + 1) for j in range(nz - 1, 0, -1)]; vs += [(vs[i][0], 0, vs[i][2]) for i in rim]
            fs = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(nz) for i in range(nx)] + [(rim[(i + 1) % len(rim)], rim[i], m + i, m + (i + 1) % len(rim)) for i in range(len(rim))]; parts.append((vs, fs, mat))
    return heap('blocks', parts)


def plain(W, H, mat): return heap('plain', [back(W, H, mat)])


def door(W, H, mat, planks=False):
    """Four panels and a knob, a light above left open for the pane; or upright planks on ledges."""
    out = [back(W, H, mat)]; B = lambda x0, x1, z0, z1, d, t=0.0: out.append(([(x0, -d, z0), (x1, -d, z0), (x1, -d, z1), (x0, -d, z1), (x0 - t, 0, z0 - t), (x1 + t, 0, z0 - t), (x1 + t, 0, z1 + t), (x0 - t, 0, z1 + t)], [(0, 1, 2, 3), (4, 5, 1, 0), (5, 6, 2, 1), (6, 7, 3, 2), (7, 4, 0, 3)], mat))
    if planks:
        for i in range(-1, 8): B(i * W / 7 + .002, (i + 1) * W / 7 - .002, -.5, H + .5, rnd.uniform(.014, .018))
        for z in (.22, 1.05, 1.72): B(.03, W - .03, z, z + .13, .04, .003)
    else:
        for a, b in ((-.5, .13), (W / 2 - .055, W / 2 + .055), (W - .13, W + .5)): B(a, b, -.5, H + .5, .03, .012)
        for a, b in ((-.5, .22), (.86, 1.02), (1.86, H + .5)): B(-.5, W + .5, a, b, .0302, .012)
        for s in (0, 1):
            x = .13 + s * (W / 2 - .075); B(x + .06, x + W / 2 - .245, .28, .80, .016, .03)
    B(W - .10, W - .05, .92, 1.08, .036); k = (W - .075, 1.0); out.append(([(k[0] + .028 * math.cos(a), -.075, k[1] + .028 * math.sin(a)) for a in [i * math.tau / 10 for i in range(10)]] + [(k[0] + .02 * math.cos(a), -.03, k[1] + .02 * math.sin(a)) for a in [i * math.tau / 10 for i in range(10)]], [tuple(range(10))] + [(i, (i + 1) % 10, 10 + (i + 1) % 10, 10 + i) for i in range(10)], 'knob'))
    return heap('door', out)


def lattice(W, H, mat, dark):
    out = [back(W, H, dark, -.05)]; L = H * 1.5
    for d, y in ((1, .010), (-1, .020)):
        for i in range(-10, round(W / .16) + 10):
            x = i * .16; c = .025; out.append(([(x - c, -y, -.1), (x + c, -y, -.1), (x + c + d * L, -y, -.1 + L), (x - c + d * L, -y, -.1 + L), (x - c, -y + .008, -.1), (x + c, -y + .008, -.1), (x + c + d * L, -y + .008, -.1 + L), (x - c + d * L, -y + .008, -.1 + L)], [(0, 1, 2, 3), (1, 5, 6, 2), (4, 0, 3, 7)], mat))
    for z0, z1 in ((-.3, .09), (H - .10, H + .3)): out.append(slab(-1, W + 1, [(0, z0), (.03, z0), (.03, z1), (0, z1)], mat))
    return heap('lattice', out)


def make(only=None):
    sheet = hk.Sheet(2048, 24); s = bpy.context.scene; s.render.bake.margin = 0
    k = Look('knob'); k.out(k.shade((.16, .10, .045), k.add(.5, k.mul(k.open(.05), .7))), .42, 0.0, None, .002, .8); k = Look('dark'); k.out((.012, .010, .009), .95)
    LAP = [(0, 0), (.024, 0), (.024, .06), (.007, 1.12), (0, 1.12)]; DROP = [(0, 0), (.020, 0), (.020, .80), (.008, .93), (.008, 1.0), (0, 1.0)]
    todo = {
        'laps': lambda W, H: laps(W, H, 19, wood('p_laps', .30, low=.5), LAP), 'raw': lambda W, H: laps(W, H, 12, wood('p_raw', .80, (.135, .080, .048), dark=.38, low=.0, big=1.15), DROP, 1.1, 2.9, .005),
        'shingle': lambda W, H: shingles(W, H, 25, .16, shingle('p_shingle')), 'tin': lambda W, H: sheets(W, H, iron('p_tin')),
        'ashlar': lambda W, H: blocks(W, H, 9, stone('p_ashlar', (.345, .265, .175)), stone('p_mortar', (.30, .245, .185), rough=.003), .42, .85, .026, .016), 'rubble': lambda W, H: plain(W, H, stone('p_rubble', (.37, .29, .20), cell=.27)),
        'stucco': lambda W, H: plain(W, H, plaster('p_stucco')), 'batten': lambda W, H: uprights(W, H, 16, wood('p_batten', .52, (.16, .11, .075), 'z', low=.12), .055),
        'yardstone': lambda W, H: plain(W, H, stone('p_yard', (.31, .235, .16), (.30, .25, .19), .30)), 'yardconcrete': lambda W, H: plain(W, H, plaster('p_yardconcrete', (.33, .285, .225), .9, .35)),
        'ties': lambda W, H: laps(W, H, 4, wood('p_ties', 0, (.075, .050, .034), paint=0, dark=.4), [(0, .02), (.05, .02), (.06, .10), (.06, .90), (.05, .98), (0, .98)], 1.5, 2.6, .012),
        'fair': lambda W, H: laps(W, H, 1, wood('p_fair', .22, low=0, dirt=0), FLAT, 9, 9), 'worn': lambda W, H: laps(W, H, 1, wood('p_worn', .72, low=0, dirt=0), FLAT, 9, 9), 'grey': lambda W, H: laps(W, H, 1, wood('p_grey', 0, (.185, .145, .11), paint=0, dirt=0), FLAT, 9, 9), 'beam': lambda W, H: laps(W, H, 1, wood('p_beam', 0, (.085, .055, .036), paint=0, dirt=0), FLAT, 9, 9),
        'door': lambda W, H: door(W, H, wood('p_door', .30, along='z', low=.6)), 'plank': lambda W, H: door(W, H, wood('p_plank', .58, along='z', low=.7), True), 'floor': lambda W, H: laps(W, H, 14, wood('p_floor', .78, (.19, .14, .10), low=0, dirt=0), [(0, 0), (.02, 0), (.02, .97), (0, .97)], 1.0, 2.4, .004),
        'bead': lambda W, H: laps(W, H, 20, wood('p_bead', .16, low=0, dirt=0), [(0, 0), (.012, .04), (.012, .86), (.006, .90), (.006, 1), (0, 1)], 1.6, 2.4, .002), 'scales': lambda W, H: shingles(W, H, 12, W / 32, wood('p_scales', .34, along='z', low=0, dirt=0), .012, True),
        'brick': lambda W, H: blocks(W, H, 26, stone('p_brick', (.265, .098, .058), rough=.0015), stone('p_lime', (.33, .28, .22), rough=.002), .25, .25, .011, .011, True), 'concrete': lambda W, H: plain(W, H, plaster('p_concrete', (.345, .305, .245), .7, .15)), 'skirt': lambda W, H: lattice(W, H, wood('p_skirt', .5, along='x', low=.5), 'dark'),
    }
    if set(todo) != set(PANELS): raise SystemExit(f'panels.js and _panels.py differ: {set(todo) ^ set(PANELS)}')
    for name, job in todo.items():
        if only and name not in only: continue
        x, y, w, h, W, H, _ = PANELS[name]; press(sheet, job(W, H), name, (x, y, w, h), W, H)
    return sheet


FLAT = [(0, 0), (.02, .02), (.02, .98), (0, 1)]


def shingle(name):
    """Split cedar or cut slate, bleached at the butt and dark under the next row: a third of it takes the row's colour."""
    k = Look(name); n = k.part(); grain, mid, big = k.noise(1, 5, k.at((55, 55, 2), n)), k.noise(9, 5), k.noise(.9, 4); near = k.open(.05)
    g = k.add(.24, k.mul(n, .34), k.mul(grain, .20), k.mul(big, .08)); c = k.mix(k.grey(g), k.shade((.25, .19, .14), k.add(.6, k.mul(grain, .7))), k.step(.86, .9, n)); c = k.mix(c, (.10, .085, .06), k.mul(k.step(.6, .75, k.add(k.mul(big, .5), k.mul(mid, .5))), .5))
    return k.out(k.shade(c, k.add(.14, k.mul(k.do('POWER', near, 1.8), .86))), .93, k.less(k.step(.86, .9, n)), k.mul(grain, .0022), .002).name


def press(sheet, high, name, box, W, H):
    """What was built, seen square on, into its rectangle."""
    x, y, w, h = box; low = hk.mesh([(0, -.07, 0), (W, -.07, 0), (W, -.07, H), (0, -.07, H)], [(0, 1, 2, 3)], 'low', [(0, 0), (1, 0), (1, 1), (0, 1)]); m = low.data.materials[0]; m.use_nodes = True; m.node_tree.nodes.clear(); pic = m.node_tree.nodes.new('ShaderNodeTexImage'); m.node_tree.nodes.active = pic
    for o in bpy.context.scene.objects: o.hide_render = o not in (low, high); o.select_set(o in (low, high))
    bpy.context.view_layer.objects.active = low; looks = [Look.all[q.name] for q in high.data.materials]; got = {}
    for way in 'crn':
        im = bpy.data.images.new('press', w, h, float_buffer=True, is_data=True); pic.image = im
        for k in looks: k.t.links.new(k.ways[way], k.end.inputs[0])
        bpy.ops.object.bake(type='NORMAL' if way == 'n' else 'EMIT', use_selected_to_active=True, cage_extrusion=.02, max_ray_distance=.4, margin=0); a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); got[way] = a.reshape(h, w, 4)[::-1].copy(); bpy.data.images.remove(im)
    c, r, n = got['c'], got['r'], got['n']; sheet.c[y:y + h, x:x + w] = np.dstack([c[:, :, :3], r[:, :, 0]]); sheet.n[y:y + h, x:x + w] = np.dstack([n[:, :, :2], r[:, :, 1:3]])
    print(f'PANEL {name}: colour {c[:, :, :3].mean((0, 1)).round(3)}, paint {r[:, :, 1].mean():.2f}, lean {np.abs(n[:, :, :2] - .5).mean():.3f}', flush=True)
    for o in (low, high): bpy.data.objects.remove(o)
