# tools/blender/props_between/between.py: WHAT STANDS AT THE SMALL PLACES BETWEEN THE BIG ONES, near and far, all on one sheet of pictures, after photographs of real ones: the garden of old panels, the ferry, the dishes, the old planes, the old race.
#   node tools/hub-assets.cjs props_between        writes between.glb, between_c.dds, between_n.dds        (with HUB_LOOK=<folder> also the sheet as .png, for the eye; HUB_ONLY="plants tree" makes only those)
# One sheet for five places, so that the picture memory stays small: a job for each kind of thing, its square of the sheet beside its name.
import os, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'props_stop'))
from _hands import *

hk.reset(); F = Family(hk.args()[0], 'between'); ONLY = os.environ.get('HUB_ONLY', '').split()
INK, CREAM = (.05, .03, .02), (.56, .48, .36)


# ================ the garden ================
def leafy(name, dark=(.030, .075, .014), light=(.13, .22, .040), dry=.15):
    """Leaves: no two of one green, darker toward the plant's middle, a pale rib, brown at some edges."""
    k = Look(name); one = k.part(); mid = k.noise(14, 5); u = k.node('SeparateXYZ', [k.node('UVMap', uv_map='UVMap')]); c = k.mix(dark, light, k.add(k.mul(one, .60), k.mul(mid, .55), -.08)); c = k.mix(c, k.shade(c, 1.45), k.mul(k.edge(.004), .35)); c = k.mix(c, (.30, .20, .06), k.mul(k.step(1 - dry * .55, 1 - dry * .45, one), .75)); c = k.mix(c, (.26, .16, .07), k.mul(k.step(.66, .74, mid), .6))
    return k.out(k.shade(c, k.add(.35, k.mul(k.open(.16), .75))), .55, 0.0, k.mul(k.noise(40, 3), .0006), .001).name


def leaf(base, az, up, L, wide, droop=.5, fold=.25, lobes=0.0, both=True):
    """One leaf as lists of points and faces: from its foot out along az (degrees), rising by `up`, bending down over its length, folded along its rib."""
    a, e = math.radians(az), math.radians(up); out, side = Vector((math.cos(a), 0, math.sin(a))), Vector((-math.sin(a), 0, math.cos(a))); p, row = Vector(base), []
    for i, w in enumerate((.12, .85, 1.0, .55, 0)):
        t = i / 4; d = out * math.cos(e - droop * t * 1.6) + Vector((0, 1, 0)) * math.sin(e - droop * t * 1.6); n = side.cross(d) * -1
        if n.y < 0: n = -n
        if i: p = p + d * L / 4
        q = p + n * (fold * wide * w * .5); row.append((q + side * wide * w * .5, p, q - side * wide * w * .5) if w else (p,))
    vs, fs = [], []; at = []
    for r in row: at.append(len(vs)); vs += list(r)
    for i in range(3): m, n = at[i], at[i + 1]; fs += [(m, n, n + 1, m + 1), (m + 1, n + 1, n + 2, m + 2)]
    m, t = at[3], at[4]; fs += [(m, t, m + 1), (m + 1, t, m + 2)]
    if both: fs += [f[::-1] for f in fs]
    return vs, fs
def foliage(leaves, mat):
    vs, fs = [], []
    for v, f in leaves: n = len(vs); vs += [P(*q) for q in v]; fs += [tuple(i + n for i in g) for g in f]
    return hk.mesh(vs, fs, mat)
s_ = lambda i, k=12.9898: abs(math.sin(i * k + 1.3) * 43758.5453) % 1
def plant(name, at, px, near, far): F.make(name, near, at, px, far, ground=False, angle=70)


def plants():
    """Each about as high as wide said: rosette .5, bush 1, melonleaf .4 (1.2 across), reed 1, herb .5, climber 3."""
    g = leafy('leaf'); stem = leafy('stem', (.06, .085, .025), (.20, .24, .08), 0.0); q = [leaf((0, .02, 0), i * 137.5, 82 - 62 * (i / 26) ** .8, .20 + .30 * (i / 26) ** .6, .13 + .07 * (i / 26), .55 + .5 * s_(i), .35) for i in range(26)]; plant('rosette', (0, 0), 256, [foliage(q, g)], [foliage([leaf((0, .02, 0), i * 137.5, 70 - 8 * i, .42, .24, .8, .3) for i in range(6)], g)])
    parts, q = [], []
    for j in range(6):
        a = j * 2.4; tip = (.20 * math.cos(a) * (1 + s_(j)), .62 + .34 * s_(j, 7.1), .20 * math.sin(a) * (1 + s_(j))); parts.append(tube([(0, 0, 0), (tip[0] * .4, tip[1] * .55, tip[2] * .4), tip], .008, stem, 4))
        for i in range(9): t = .22 + .78 * i / 8; q.append(leaf((tip[0] * t * t, tip[1] * t, tip[2] * t * t), j * 137 + i * 151, 38 - 20 * t + 25 * s_(i + j * 9), .20 + .10 * s_(i * 3 + j), .11 + .05 * s_(i + j), .9, .25))
    plant('bush', (256, 0), 256, [*parts, foliage(q, g)], [foliage([leaf((.08 * math.cos(i * 2.4), .15 + .09 * i, .08 * math.sin(i * 2.4)), i * 137.5, 30, .42, .30, .9, .2) for i in range(9)], g)])
    q, parts = [], []
    for i in range(13):
        a = i * 137.5; r = .12 + .46 * (i / 13) ** .6; h = .16 + .20 * s_(i); x, z = r * math.cos(math.radians(a)), r * math.sin(math.radians(a)); parts.append(tube([(x * .3, 0, z * .3), (x * .8, h * .75, z * .8), (x, h, z)], .007, stem, 4)); w = .26 + .10 * s_(i, 5.3); q += [leaf((x, h, z), a + 120 * k, 14, w * .62, w * .62, .55, .10) for k in range(3)]
    plant('melonleaf', (512, 0), 256, [*parts, foliage(q, g)], [foliage([leaf((.25 * math.cos(i * 2.1), .2, .25 * math.sin(i * 2.1)), i * 120, 15, .42, .44, .5, .1) for i in range(5)], g)])
    r_ = leafy('reedleaf', (.075, .095, .028), (.26, .27, .10), .3); q = [leaf((.10 * s_(i) * math.cos(i * 2.4), 0, .10 * s_(i) * math.sin(i * 2.4)), i * 137.5, 84 - 8 * s_(i, 3.3), .72 + .30 * s_(i, 9.1), .024, .20 + .25 * s_(i), .3) for i in range(24)]; tails = [o for i in range(3) for o in (tube([(.05 * (i - 1), 0, .03 * i), (.09 * (i - 1), .95, .05 * i)], .004, 'reedleaf', 4), turned([(0, 0), (.012, .01), (.013, .12), (0, .135)], (.088 * (i - 1), .86 + .05 * i, .048 * i), 'tail', 7))]; k = Look('tail'); k.out(k.shade((.13, .062, .028), k.add(.7, k.mul(k.noise(60, 3), .6))), .9, 0.0, None, .001); plant('reed', (768, 0), 256, [*tails, foliage(q, r_)], [foliage([leaf((0, 0, 0), i * 72, 80, .95, .07, .25, .2) for i in range(5)], r_)])
    m = leafy('mint', (.055, .115, .050), (.20, .32, .16), .05); q = [leaf((.17 * s_(i) * math.cos(i * 2.4), .08 + .30 * s_(i, 6.7), .17 * s_(i) * math.sin(i * 2.4)), i * 137.5, 25 + 30 * s_(i), .11 + .05 * s_(i, 3.1), .065, .6, .3) for i in range(52)]; plant('herb', (0, 256), 256, [foliage(q, m)], [foliage([leaf((.08 * math.cos(i * 2.4), .10 + .05 * i, .08 * math.sin(i * 2.4)), i * 137.5, 25, .26, .20, .6, .2) for i in range(6)], m)])
    q, v = [], [tube([(.05 * math.sin(i * .9 + j * 2), i * .30, .05 * math.cos(i * .9 + j * 2)) for i in range(11)], .009, stem, 4) for j in range(2)]
    for i in range(96): h = .10 + 2.9 * i / 96; a = h * 3 + (i % 2) * 2; q.append(leaf((.06 * math.sin(a), h, .06 * math.cos(a)), i * 137.5, 15 + 30 * s_(i), .15 + .09 * s_(i, 4.4), .13, .8, .15))
    plant('climber', (256, 256), 256, [*v, foliage(q, g)], [foliage([leaf((0, .15 + .24 * i, 0), i * 137.5, 20, .30, .26, .8, .15) for i in range(12)], g)])


def fruit():
    """Round things in the row's paint: five of them for a bush; a melon with its ribs; flowers."""
    k = Look('skin'); z = k.xyz()[2]; k.out(k.shade(k.grey(k.add(.44, k.mul(k.noise(9, 4), .14))), k.add(.5, k.mul(k.open(.05), .55))), .30, .95, k.mul(k.noise(60, 2), .0002), .002); st = leafy('calyx', dry=0.0); q = []
    for i in range(5): x, y, z = .22 * math.cos(i * 2.4) * (.5 + s_(i)), .15 + .62 * s_(i, 7.7), .22 * math.sin(i * 2.4) * (.5 + s_(i)); r = .030 + .014 * s_(i, 3.9); q += [turned([(0, -r * .92), (r * .62, -r * .75), (r, -r * .1), (r * .85, r * .55), (r * .35, r * .86), (0, r * .78)], (x, y, z), 'skin', 9), turned([(r * .5, 0), (.004, .010), (.004, .03), (0, .03)], (x, y + r * .80, z), st, 5)]
    F.make('fruits', q, (512, 256), 128, 60, ground=False, angle=80)
    n = 40; prof = [(0, -.13), (.09, -.128), (.16, -.085), (.185, -.01), (.165, .07), (.10, .118), (.03, .118), (0, .108)]; o = turned(prof, (0, .13, 0), 'rind', n)
    for v in o.data.vertices: a = math.atan2(v.co.y, v.co.x); d = 1 - .055 * abs(math.sin(a * 5)); v.co.x *= d; v.co.y *= d
    k = Look('rind'); x, y, z = k.xyz(); s = k.do('ABSOLUTE', k.do('SINE', k.mul(k.do('ARCTAN2', y, x), 5.0))); k.out(k.shade(k.grey(k.add(.36, k.mul(s, .0), k.mul(k.step(.35, .75, k.add(s, k.mul(k.noise(11, 5), .5), -.2)), -.10), k.mul(k.noise(7, 5), .20))), k.add(.5, k.mul(k.open(.10), .5))), .48, .9, k.mul(k.noise(40, 3), .0006), .003); F.make('melon', [o, tube([(0, .24, 0), (.01, .285, 0), (.045, .30, .01)], .013, st, 6, .02, 2)], (640, 256), 128, 40, angle=60)
    k = Look('petal'); k.out(k.shade(k.grey(k.add(.40, k.mul(k.part(), .16))), k.add(.6, k.mul(k.open(.03), .4))), .6, .95, None, .001); q = []; heart = coat('heart', .0, (.36, .20, .03), .8, .01, 0, chips=0.0)
    for i in range(7):
        x, z, h = .20 * math.cos(i * 2.4) * (.4 + s_(i)), .20 * math.sin(i * 2.4) * (.4 + s_(i)), .24 + .22 * s_(i, 5.9); q += [foliage([leaf((x, h, z), j * 51.4, 22, .060, .036, .3, .1) for j in range(7)], 'petal'), turned([(0, -.004), (.013, 0), (.010, .010), (0, .012)], (x, h, z), heart, 6), tube([(x * .5, 0, z * .5), (x, h, z)], .003, 'calyx', 3)]
    F.make('blooms', q, (512, 384), 128, 60, ground=False, angle=80)
    y, d, l = Look('ray'), coat('seeds', .0, (.055, .030, .014), .9, .01, 0, chips=0.0), leafy('bigleaf'); y.out(y.shade(y.mix((.52, .27, .015), (.72, .45, .03), y.part()), y.add(.6, y.mul(y.open(.04), .45))), .6, 0.0, None, .001); q = [tube([(0, 0, 0), (.03, .9, 0), (.01, 1.72, .02), (0, 1.90, .05), (0, 1.92, .12)], .016, 'calyx', 6, .08, 3)] + [foliage([leaf((.02, .35 + i * .19, .01), i * 137.5, 35, .34 - .02 * i, .24 - .015 * i, 1.1, .2) for i in range(7)], l)]
    head = [leaf((.10 * math.cos(i * .2856), 1.92 + .10 * math.sin(i * .2856), .13), 0, 0, .001, .001, both=False) for i in ()]; M = T(P(0, 1.92, .12)) @ R(72, 'X'); o = hk.lathe([(0, .02), (.10, .028), (.125, .012), (.11, -.02), (.02, -.03), (0, -.03)][::-1], 18, d, M); q.append(o)
    for ring, (n, r0, L) in enumerate(((20, .105, .135), (18, .10, .115))):
        o = foliage([leaf((r0 * math.cos(math.radians(j * 360 / n + ring * 9)), .0, r0 * math.sin(math.radians(j * 360 / n + ring * 9))), j * 360 / n + ring * 9, 10 + ring * 22, L, .045, .2, .2) for j in range(n)], 'ray'); o.data.transform(M); q.append(o)
    F.make('sunflower', q, (0, 512), 256, [hk.lathe([(.22, 0), (0, .02)], 10, 'ray', M), hk.lathe([(0, -.01), (.22, 0)], 10, 'ray', M), box((.03, 1.9, .03), (0, .95, 0), 'calyx', 0), foliage([leaf((0, .5 + i * .3, 0), i * 137.5, 30, .4, .26, 1, .2) for i in range(3)], l)], ground=False, angle=70)


def tree():
    """A small orange tree, 2.6 m: a grey trunk that forks, thin limbs, and a round close crown of leaves with the light coming through."""
    b, g = timber('bark', 'y', ((.11, .080, .058), (.30, .235, .175))), leafy('treeleaf', (.022, .060, .014), (.105, .20, .036), .05); q, vs, fs = [tube([(0, -.1, 0), (.03, .45, .01), (.0, .95, .0)], .055, b, 8)], [], []
    def small(f, az, up, L, wide):
        a, e = math.radians(az), math.radians(up); d = Vector((math.cos(a) * math.cos(e), math.sin(e), math.sin(a) * math.cos(e))); sd = Vector((-math.sin(a), 0, math.cos(a))); nn = d.cross(sd); nn = nn if nn.y > 0 else -nn; o = Vector(f); n = len(vs); m = o + d * L * .5; vs.extend(P(*p) for p in (o, m + sd * wide / 2 + nn * wide * .18, m, m - sd * wide / 2 + nn * wide * .18, o + d * L - Vector((0, L * .22, 0)))); fs.extend([(n, n + 1, n + 2), (n, n + 2, n + 3), (n + 1, n + 4, n + 2), (n + 2, n + 4, n + 3), (n + 2, n + 1, n), (n + 3, n + 2, n), (n + 2, n + 4, n + 1), (n + 3, n + 4, n + 2)])
    lumps = [(.62 * math.cos(i * 2.4) * (0 if i == 0 else 1), 1.62 + .42 * s_(i, 5.1) + (.38 if i == 0 else 0), .62 * math.sin(i * 2.4) * (0 if i == 0 else 1), .46 + .14 * s_(i, 3.7)) for i in range(9)]
    for i, (x, y, z, R0) in enumerate(lumps):
        q.append(tube([(0, .88, 0), (x * .40, 1.22 + .1 * s_(i), z * .40), (x * .9, y, z * .9)], .017, b, 5))
        for n in range(150):   # leaves over a ball, the most of them near its skin
            u = 1 - 2 * (n + .5) / 150; t = n * 2.39996 + i; k = R0 * (.62 + .42 * s_(n * 3 + i)); c = math.sqrt(1 - u * u); small((x + k * c * math.cos(t), y + k * u * .86, z + k * c * math.sin(t)), math.degrees(t) + 50 * (s_(n) - .5), 25 * u + 35 * (s_(n, 4.1) - .4), .15 + .06 * s_(n, 9.2), .085)
    big = [leaf((x + R0 * .8 * math.cos(j * 2.4), y + R0 * .7 * math.sin(j * 1.7), z + R0 * .8 * math.sin(j * 2.4)), j * 137.5 + i * 40, 20, .46, .40, .7, .2) for i, (x, y, z, R0) in enumerate(lumps) for j in range(5)]
    F.make('tree', [*q, hk.mesh(vs, fs, g)], (256, 512), 512, [tube([(0, -.1, 0), (0, 1.5, 0)], .055, 'bark', 5), foliage(big, g)], ground=False, angle=70)


def panels():
    """An old panel 1.62 by 2.05, its low edge's middle at 0, lying up along +y: sixty cells under glass, their silver threads, dust below; a frame; a white back with its box. The empty frame. A hive's box, floor and lid. A tin with a seedling."""
    k = Look('cells'); x, y, z = k.xyz(); cell = .1545; cx, cy = (k.do('ABSOLUTE', k.do('SUBTRACT', k.do('FRACT', k.add(k.mul(v, 1 / cell), o)), .5)) for v, o in ((x, 20.0), (z, 20.37))); line = k.do('MAXIMUM', k.step(.476, .486, cx), k.step(.476, .486, cy)); corner = k.step(.915, .925, k.add(cx, cy)); bus = k.step(.030, .018, k.do('ABSOLUTE', k.add(cx, -.2))); one = k.noise(2.2, 1, k.at((1, 1, 1))); c = k.mix((.010, .014, .032), (.022, .032, .070), one); c = k.mix(c, (.33, .33, .32), k.mul(bus, .8)); c = k.mix(c, (.30, .30, .29), k.do('MAXIMUM', line, corner)); c = k.mix(c, (.20, .13, .06), k.mul(k.step(.60, .68, k.noise(3.1, 6)), .35))
    d = k.do('MINIMUM', k.add(k.mul(k.step(.35, 0, z), .75), k.mul(k.step(.42, .75, k.noise(1.7, 6)), .40)), .85); vein = k.step(.004, .001, k.do('ABSOLUTE', k.add(k.noise(1.3, 4, rough=.6), -.5))); c = k.mix(c, (.55, .55, .52), k.mul(vein, k.step(.55, .62, k.noise(.9, 2)), .7)); c = k.mix(c, EARTH, d); k.out(c, k.add(.10, k.mul(d, .75)), 0.0, None, .002)
    f, w, j = alloy('pframe', .15, .2, .5), coat('pback', .1, (.55, .54, .50), .6, .3, .4, chips=0.0), black('pbox', .1); fr = lambda: [box((.036, 2.05, .046), (s * .792, 1.025, .0), f, .004) for s in sides] + [box((1.55, .036, .046), (0, y, .0), f, .004) for y in (.018, 2.032)]; T0 = lambda: [box((1.55, 1.98, .008), (0, 1.025, .012), 'cells', 0), box((1.55, 1.98, .006), (0, 1.025, .002), w, 0), box((.16, .11, .03), (0, 1.75, -.012), j, .006), tube([(-.05, 1.70, -.014), (-.12, 1.45, -.016), (-.02, 1.20, -.014)], .006, j, 4), tube([(.05, 1.70, -.014), (.14, 1.40, -.016)], .006, j, 4)]
    F.make('panel', T0() + fr(), (768, 256), 512, [box((1.62, 2.05, .03), (0, 1.025, 0), 'cells', 0)], ground=False, room=dict(pback=.6)); F.make('panelframe', fr() + [plate([(-.77, .03), (-.35, .03), (-.55, .30), (-.77, .42)], .006, 'cells', 0, axis='z', at=.012)], (512, 512 - 0), 1, 24) if False else None
    h = coat('hive', .0, None, .55, .15, .5, chips=1.5); t = alloy('hivelid', .5, .01, .5); b_ = timber('hiveboard', 'x'); q = [box((.46, .236, .52), (0, .12, 0), h, .006), box((.12, .028, .008), (0, .15, .262), j, .003), *(box((.46, .006, .004), (0, .012, s * .261), j, 0) for s in sides)]; F.make('hive', q, (768, 768), 128, [box((.46, .24, .52), (0, .12, 0), 'hive', 0)], ground=False)
    F.make('hivelid', [box((.55, .055, .61), (0, .03, 0), t, .008), box((.50, .02, .56), (0, -.006, 0), b_, .003)], (896, 768), 128, [box((.55, .06, .61), (0, .03, 0), 'hivelid', 0)], ground=False); F.make('hivefoot', [box((.50, .022, .70), (0, .17, .06), b_, .004), *(box((.18, .20, .42), (s * .16, .06, 0), coat('hiveblock', .0, (.32, .29, .25), .9, .3, chips=0.0), .012) for s in sides)], (768, 896), 128, 12)
    c = alloy('can', .9, .01, .3); g = leafy('seedling', (.045, .11, .020), (.17, .30, .06), 0.0); e = coat('soil', .0, (.045, .028, .018), .95, .01, 0, chips=0.0); q = [turned([(0, 0), (.072, 0), (.075, .01), (.075, .158), (.080, .165), (.074, .168), (.072, .145)], (0, 0, 0), c, 12), turned([(.073, .145), (0, .150)], (0, 0, 0), e, 12), foliage([leaf((0, .15, 0), i * 137.5, 72 - 5 * i, .10 + .008 * i, .055, .7, .3) for i in range(9)], g)]; F.make('pot', q, (896, 896), 128, [turned([(.076, 0), (.076, .16), (0, .16)], (0, 0, 0), 'can', 6), foliage([leaf((0, .15, 0), i * 120, 50, .15, .10, .7, .2) for i in range(3)], g)], angle=60)
    m, so = timber('bedboard', 'x', ((.10, .070, .048), (.34, .26, .18))), Look('loam'); a, b2 = so.noise(16, 5), so.noise(2.5, 4); so.out(so.shade(so.mix((.050, .030, .018), (.15, .095, .058), a), so.add(.45, so.mul(b2, .6), so.mul(so.open(.1), .25))), .95, 0.0, so.mul(a, .02), .004); nx, nz = 24, 8
    o = hk.mesh([P(-1.75 + 3.5 * i / nx, .125 + .035 * math.sin(j * math.pi / nz * 3) ** 2 + .025 * math.sin(i * 2.9 + j * 1.7), -.62 + 1.24 * j / nz) for j in range(nz + 1) for i in range(nx + 1)], [(j * (nx + 1) + i, (j + 1) * (nx + 1) + i, (j + 1) * (nx + 1) + i + 1, j * (nx + 1) + i + 1) for j in range(nz) for i in range(nx)], 'loam'); hk.uv_box(o)
    F.make('bed', [o] + [box((1.74, .34, .045), (s * .876, .03 + .006 * t, t * .64), m, .008) for s in sides for t in sides] + [box((.05, .40, .05), (x, .02, t * .69), m, .008) for x in (-1.72, 0, 1.72) for t in sides], (1024, 0), 256, [box((3.5, .3, 1.3), (0, .0, 0), 'loam', 0)])
    # the wind pump's head: sixteen blades on two rings, the box behind them, the tail
    z_ = alloy('blade', .8, .01, .5); v = coat('vane', .9, None, .5, .01, .5); q = [turned([(0, -.55), (.13, -.52), (.16, -.40), (.16, .30), (.10, .42), (.06, .46), (.06, .62), (0, .62)], (0, 0, -.20), z_, 14, 'z'), box((.26, .34, .40), (0, -.12, -.35), z_, .03, seg=2)]
    for i in range(16):
        a = i * 22.5; M = R(-a, 'Y'); o = hk.mesh([P(*p) for p in ((-.10, .45, -.02), (.10, .45, .06), (.02, 1.15, .06), (.26, 1.90, .12), (-.26, 1.90, -.10), (-.17, 1.15, -.06))], [(0, 1, 2, 5), (5, 2, 3, 4), (5, 2, 1, 0), (4, 3, 2, 5)], z_); hk.uv_box(o); o.data.transform(T(P(0, 0, .52)) @ M); q.append(o)
        q.append(tube([(.08 * math.sin(math.radians(a)), .08 * math.cos(math.radians(a)), .50), (1.45 * math.sin(math.radians(a)), 1.45 * math.cos(math.radians(a)), .50)], .010, z_, 4))
    for r in (.80, 1.45): q.append(hk.lathe([(r - .014, -.012), (r + .014, -.012), (r + .014, .012), (r - .014, .012), (r - .014, -.012)], 28, z_, T(P(0, 0, .49)) @ R(90, 'X')))
    q += [tube([(0, 0, -.4), (0, .02, -2.0)], .028, z_, 6), tube([(0, -.10, -.6), (0, -.28, -1.95)], .016, z_, 5), plate([(-1.95, -.35), (-1.95, .22), (-3.55, .66), (-3.30, .0), (-3.55, -.66)], .012, v, .003, axis='x')]; F.make('windhead', q, (0, 768), 256, [turned([(0, .50), (1.9, .52)], (0, 0, 0), 'blade', 14, 'z'), turned([(1.9, .52), (0, .54)], (0, 0, 0), 'blade', 14, 'z'), plate([(-.3, -.1), (-.3, .1), (-3.5, .55), (-3.5, -.55)], .02, 'vane', 0, axis='x')], ground=False, angle=30)


# ================ the old planes ================
def alu(name, base=(.46, .46, .45), paint=False, every=1.05, ribs=8, rust=.25, fade=.5):
    """Skin of thin sheet on frames: a seam at every frame and along every stringer, rivets beside them, dull where the sun has been, dark runs below the seams; painted: the row's paint, worn to the metal along the seams."""
    k = Look(name); x, y, z = k.xyz(); big, mid, fine = k.noise(.7, 6), k.noise(4, 6), k.noise(60, 4); near, op = k.open(.12), k.open(.8); f = k.mul(k.add(y, 40.0), 1 / every); seam = k.do('MULTIPLY', k.do('ABSOLUTE', k.do('SUBTRACT', k.do('FRACT', f), .5)), every); ang = k.do('MULTIPLY', k.do('ARCTAN2', k.add(z, -2.5), x), max(1, ribs) / math.tau); long = k.do('MULTIPLY', k.do('ABSOLUTE', k.do('SUBTRACT', k.do('FRACT', k.add(ang, 20.0)), .5)), 1.6)
    long = long if ribs else 1.0; line = k.do('MAXIMUM', k.step(.011, .004, seam), k.step(.010, .003, long)) if ribs else k.step(.011, .004, seam); dots = k.mul(k.do('MAXIMUM', k.mul(k.step(.030, .034, seam), k.step(.046, .042, seam)), k.mul(k.step(.028, .032, long), k.step(.044, .040, long))), k.step(.35, .6, k.do('SINE', k.mul(k.add(x, y, z), 118.0))))
    runs = k.step(.50, .72, k.noise(1, 4, k.at((8, 8, .45)))); up = k.step(.2, .95, k.node('SeparateXYZ', [k.node('NewGeometry', out='Normal')], out=2)); tone = k.add(.60, k.mul(big, .38), k.mul(mid, .26), k.mul(k.noise(1, 1, k.at((1 / every, 1 / every, .9))), .12)); c = k.shade(base if not paint else (.46, .46, .46), tone); bare = k.shade((.44, .44, .43), tone); own = 0.0
    if paint: gone = k.step(.56, .62, k.add(k.mul(mid, .55), k.mul(big, .28), k.mul(k.step(.14, .02, seam), .10), k.mul(k.edge(.02), .12), k.mul(up, .05 * fade))); c = k.mix(c, bare, gone); own = k.less(gone)
    c = k.mix(c, k.shade(c, .50), k.mul(runs, .55, k.less(up))); c = k.mix(c, k.shade(c, .34), k.mul(line, .9)); c = k.mix(c, k.shade(c, .55), dots); c = k.mix(c, k.shade(c, 1.18), k.mul(up, .5)); red = k.step(.695 - .10 * rust, .73 - .10 * rust, k.add(k.mul(mid, .5), k.mul(big, .35), k.mul(k.less(near), .25), k.mul(line, .05))); c = k.mix(c, RUST[1], k.mul(red, .8)); d = k.mul(k.add(k.mul(up, .55), k.mul(k.step(.8, 0, z), .5)), k.step(.40, .70, k.add(k.mul(big, .6), k.mul(mid, .4))), .75); c = k.mix(c, EARTH, d); left = k.mul(k.less(red), k.less(d))
    return k.out(k.shade(c, k.add(.28, k.mul(op, .32), k.mul(near, .40))), k.add(.46, k.mul(d, .4), k.mul(mid, .12)), k.mul(own, left) if paint else 0.0, k.add(k.mul(line, -.003), k.mul(dots, .0012), k.mul(k.noise(1.6, 2), .010)), .004, k.mul(left, .35 if paint else .55)).name


def ringed(secs, mat, n=24, a0=0.0, a1=360.0, caps=True, inner=False):
    """A skin over sections (z, half width, half height, middle's y); inner: seen from inside."""
    whole = a1 - a0 > 359.9; m = n if whole else n + 1; vs = [P(a * math.cos(math.radians(a0 + (a1 - a0) * j / n)), y + b * math.sin(math.radians(a0 + (a1 - a0) * j / n)), z) for z, a, b, y in secs for j in range(m)]; fs = []
    for i in range(len(secs) - 1):
        for j in range(n): q = (i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j); fs.append(q if (secs[i + 1][0] > secs[i][0]) != inner else q[::-1])
    if caps and whole: e = (len(secs) - 1) * m; up = secs[-1][0] > secs[0][0]; fs += [tuple(range(m))[::-1 if up else 1], tuple(e + j for j in range(m))[::1 if up else -1]]
    ob = hk.mesh(vs, fs, mat); hk.uv_box(ob); return ob
FOIL = [(0, 0), (.03, .22), (.10, .38), (.24, .50), (.42, .47), (.66, .32), (.86, .14), (1, .02), (1, -.02), (.80, -.10), (.55, -.24), (.28, -.33), (.08, -.24)]
def wing(root, tip, mat, mid=None):
    """A wing or a fin: each end (front edge x, y, z; chord; thick; upright: thick across x)."""
    ends = [root, *([mid] if mid else []), tip]; vs = [P(x + t * th if up else x, y if up else y + t * th, z - c * ch) for x, y, z, ch, th, up in ends for c, t in FOIL]; m = len(FOIL); fs = [(e * m + i, e * m + (i + 1) % m, (e + 1) * m + (i + 1) % m, (e + 1) * m + i) for e in range(len(ends) - 1) for i in range(m)] + [tuple(range(m)), tuple((len(ends) - 1) * m + i for i in range(m))]
    ob = hk.mesh(vs, fs, mat); bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free(); hk.uv_box(ob); return ob
def tyre(x, z, r, wide, rub, hub, flat=.05): return [turned([(r * .5, -wide * .42), (r * .82, -wide * .5), (r * .97, -wide * .34), (r, -wide * .12), (r, wide * .12), (r * .97, wide * .34), (r * .82, wide * .5), (r * .5, wide * .42)], (x, r - flat, z), rub, 20, 'x'), turned([(0, -wide * .36), (r * .34, -wide * .40), (r * .52, -wide * .46), (r * .52, wide * .46), (r * .34, wide * .40), (0, wide * .36)], (x, r - flat, z), hub, 16, 'x')]
def mirrored(name, src):
    """The same thing for the other side: its shape turned over along x, on the same pictures."""
    for suffix in ('', '_far'):
        a = next(o for o in F.nodes if o.name == src + suffix); b = a.copy(); b.data = a.data.copy(); bpy.context.scene.collection.objects.link(b); b.data.transform(Matrix.Scale(-1, 4, (1, 0, 0))); b.data.flip_normals(); b.name = b.data.name = name + suffix; F.nodes.append(b)


def hauler():
    """The fat carrier in its parts: body, a wing with its engine house (and the other side's), a wing cut short, the bands (ring and fins), a cowl with its propeller, the empty mount, a cloth over the glass."""
    p, g, d, rub, h, c = alu('hskin', paint=True), glass('hglass', (.020, .027, .030), .5), black('hdark', .01, rust=.5), rubber('htyre'), alloy('hhub', .3, .3), alu('hmetal'); fat = [(-11.2, .25, .3, 3.75), (-9.6, .62, .68, 3.48), (-8, .95, 1.0, 3.25), (-6, 1.33, 1.34, 2.92), (-4, 1.6, 1.6, 2.65), (-2, 1.73, 1.73, 2.53), (-.5, 1.75, 1.75, 2.5), (5, 1.75, 1.75, 2.5), (6.4, 1.71, 1.70, 2.47), (7.4, 1.62, 1.6, 2.42), (8.3, 1.40, 1.33, 2.31), (8.9, 1.18, 1.1, 2.2), (9.4, .88, .80, 2.11), (9.8, .55, .5, 2.02), (10, .16, .15, 1.98)]
    q = [ringed(fat, p, 32), ringed([(6.75, .72, .16, 3.96), (7.05, 1.08, .42, 3.72), (7.45, 1.27, .62, 3.46), (8.0, 1.22, .72, 3.14), (8.5, 1.04, .66, 2.86), (9.0, .70, .42, 2.62)], g, 20)] + [tube([(x, 4.13, 7.12), (x * .98, 3.98, 7.72), (x * .94, 3.62, 8.42), (x * .8, 3.0, 9.02)], .030, p, 5) for x in (-.62, 0, .62)] + [tube([(s * 1.29, 3.46, 7.45), (0, 4.11, 7.45), (-s * 1.29, 3.46, 7.45)], .030, p, 5) for s in (1,)]
    for s in sides:
        q += [o for z in (-3.9, .2, 1.7, 3.2, 4.7) for o in (rod(.23, .05, (s * (1.60 if z < -3 else 1.69), 2.95, z), g, 16, 'x'), turned([(.225, -.02), (.275, -.02), (.275, .03), (.225, .03), (.225, -.02)], (s * (1.60 if z < -3 else 1.69), 2.95, z), c, 16, 'x'))]
        q += [box((.03, 1.75, .92), (s * 1.735, 2.42, 5.95), p, .01)] + [box((.05, .05, .92), (s * 1.755, y, 5.95), c, .008) for y in (1.58, 3.26)] + [box((.05, .06, .20), (s * 1.77, 2.35, 5.65), d, .01)]
        q += [ringed([(z, a + 1.75, b, y) for z, a, b, y in ((-1.7, .06, .08, 1.12), (-1.2, .36, .34, 1.14), (-.4, .56, .50, 1.15), (1.6, .56, .50, 1.15), (2.3, .34, .30, 1.13), (2.7, .06, .08, 1.1))], p, 18) if s > 0 else None]; q = [o for o in q if o]; q += tyre(s * 1.85, 1.2, .55, .40, rub, h) + tyre(s * 1.85, -.1, .55, .40, rub, h) + tyre(s * .24, 7.2, .42, .20, rub, h, .04) + [box((.14, .5, .14), (s * 1.62, .85, z), d, .02) for z in (1.2, -.1)]
        q.append(wing((0, 3.95, -8.7, 2.4, .3, False), (s * 4.7, 4.0, -9.1, 1.9, .18, False), p))
    q += [tube([(0, .42, 7.2), (0, 1.25, 7.08)], .075, c, 10), box((.30, .10, .18), (0, .86, 7.15), d, .02), tube([(.12, 4.25, 5.6), (.12, 5.0, 5.2)], .012, d, 4), tube([(0, 4.2, 1.8), (0, 4.55, 1.6), (0, 4.6, 1.2)], .03, d, 5)]
    F.make('hauler', q, (0, 1024), 768, 700, room=dict(hdark=.5, htyre=.6), tight=.002)
    wg = alu('hwingskin', paint=True, every=.9, ribs=0); nac = [(-1.6, .1, .15, .1), (-.9, .40, .38, .06), (0, .62, .55, 0), (1.6, .76, .72, -.03), (3.2, .82, .8, -.05), (4.4, .8, .8, -.05)]; nc = lambda: [ringed([(z, a, b, y + 4.05) for z, a, b, y in nac], p, 22)]
    w = [wing((0, 4.3, 3.4, 4, .62, False), (14.0, 4.6, 2.5, 2.1, .24, False), wg, (6.5, 4.44, 2.98, 3.12, .44, False))] + [box((.02, .012, 1.0), (4 + i * 3.2, 4.45 + .02 * i, .35), d, 0) for i in range(3)]; o = nc(); [n.data.transform(T(P(4.7, 0, 0))) for n in o]; F.make('hwing', [*w, *o, tube([(4.2, 3.35, .8), (4.2, 3.30, -.6)], .10, d, 8)], (768, 1536), 512, 180, ground=False, tight=.002); mirrored('hwing_l', 'hwing')
    t = .42; X = 1.2 + 12.8 * t; cut_ = [wing((0, 4.3, 3.4, 4, .62, False), (X, 4.43, 3.02, 3.2, .46, False), wg)] + [box((.03, .30 - .05 * abs(i - 2), .05), (X + .02, 4.45, 2.6 - i * .55), c, .004) for i in range(5)] + [beam((X - .1, 4.45, z), (X + .5 + .2 * math.sin(z * 5), 4.40, z + .06), (.05, .16), c) for z in (2.35, 1.2)] + [tube([(X, 4.4, 1.8), (X + .3, 4.1, 1.85), (X + .28, 3.5, 1.8)], .022, d, 4)]; o = nc(); [n.data.transform(T(P(4.7, 0, 0))) for n in o]; F.make('hstub', [*cut_, *o], (1280, 1536), 256, 160, ground=False, tight=.002)
    b = alu('hband', paint=True, fade=1.5); F.make('hbands', [ringed([(-3.2, 1.70, 1.70, 2.59), (-1.6, 1.775, 1.775, 2.535)], b, 32, caps=False)] + [wing((s * 4.7, 3.3, -8.9, 2.2, .2, True), (s * 4.7, 6.5, -9.7, 1.4, .12, True), b) for s in sides], (1280, 1792), 256, 140, ground=False)
    k = Look('blade_'); z = k.xyz()[2]; m = k.mix((.030, .029, .028), (.50, .33, .05), k.step(1.52, 1.54, k.do('SQRT', k.add(k.mul(k.xyz()[0], k.xyz()[0]), k.mul(z, z))))); m = k.mix(m, (.40, .40, .39), k.mul(k.step(.4, .8, k.edge(.01)), .7)); k.out(m, .5, 0.0, None, .006); q = [ringed([(4.4, .83, .83, 0), (4.55, .85, .85, 0), (5.15, .74, .74, 0), (5.32, .66, .66, 0), (5.30, .60, .60, 0), (4.9, .56, .56, 0)], b, 26, caps=False), rod(.60, .04, (0, 0, 4.92), d, 22, 'z')]
    for i in range(9): a = i * math.tau / 9; q += [turned([(0, 0), (.10, 0), (.10, .05), (.13, .06), (.13, .08), (.10, .09), (.10, .13), (.13, .14), (.13, .16), (.10, .17), (.09, .22), (0, .23)], (.30 * math.sin(a), .30 * math.cos(a), 5.05), c, 9, 'y', R(math.degrees(a), 'Y'))]
    q += [turned([(.24, .0), (.22, .16), (.14, .34), (.05, .44), (0, .45)], (0, 0, 5.28), c, 16, 'z')]
    def props_(z0): return [o for i in range(3) for o in (box((.24, 1.62, .045), (0, 1.03, 0), 'blade_', .02, None, 2), box((.13, .5, .08), (0, .35, 0), 'blade_', .03, None, 2)) if not o.data.transform(T(P(0, 0, z0)) @ R(120 * i + 25, 'Y') @ R(24, 'Z'))]
    F.make('hengine', q + props_(5.42), (1792, 512), 256, 130, ground=False)
    F.make('prop', [turned([(.20, .0), (.19, .14), (.12, .32), (.04, .42), (0, .43)], (0, 0, -.1), c, 14, 'z')] + props_(0), (1024, 768), 256, 40, ground=False)
    q = [rod(.78, .05, (0, 0, 4.4), d, 22, 'z')] + [tube([(.6 * math.cos(i * 1.047), .6 * math.sin(i * 1.047), 4.4), (.35 * math.cos((i + .5) * 1.047), .35 * math.sin((i + .5) * 1.047), 4.95)], .026, c, 5) for i in range(6)] + [turned([(.33, -.02), (.38, -.02), (.38, .02), (.33, .02), (.33, -.02)], (0, 0, 4.95), c, 18, 'z')] + [tube([(x, -.2, 4.4), (x + .06, -.5, 4.75), (x, -.5 - l, 4.7)], .022, d, 5) for x, l in ((-.4, .8), (-.1, 1.2), (.35, .6))]; F.make('hmount', q, (1536, 1536), 128, 60, ground=False)
    cl = cloth('canvas', (.50, .43, .32)); q = [ringed([(6.6, .85, .24, 3.94), (7.05, 1.16, .48, 3.70), (7.45, 1.35, .69, 3.44), (8.0, 1.31, .80, 3.12), (8.6, 1.12, .74, 2.80), (9.1, .80, .50, 2.58)], cl, 20)] + [tube([(1.34 * math.cos(a), 3.42 + .70 * math.sin(a), z) for a in [i * .3142 for i in range(11)]], .018, d, 4) for z in (7.1, 7.9)]; F.make('hcover', q, (1536, 1664), 128, 60, ground=False)


def cloth(name, c): k = Look(name); x, y, z = k.xyz(); f = k.do('SINE', k.add(k.mul(y, 21), k.mul(k.noise(2, 3), 9))); return k.out(k.shade(c, k.add(.45, k.mul(k.open(.15), .3), k.mul(k.noise(9, 5), .4), k.mul(f, .06))), .9, 0.0, k.mul(f, .006), .003).name


def dart():
    p, g, d, rub, h, m = alu('dskin', paint=True, every=.8, ribs=6), glass('dglass', (.020, .027, .030), .5), black('ddark', .01, rust=.5), rubber('dtyre'), alloy('dhub', .3, .3), old_iron('dpipe'); t = alu('dtrim', paint=True, every=.7, ribs=0, fade=1.4); wg = alu('dwing', paint=True, every=.8, ribs=0); q = [ringed([(-6.1, .52, .52, 1.72), (-5, .65, .62, 1.69), (-4, .74, .7, 1.66), (-2.5, .82, .77, 1.62), (-1, .86, .8, 1.58), (.6, .84, .79, 1.55), (2, .76, .74, 1.52), (3.3, .62, .60, 1.48), (4.3, .5, .48, 1.46)], p, 26), ringed([(-6.55, .43, .43, 1.72), (-6.5, .46, .46, 1.72), (-6.05, .53, .53, 1.72)], m, 24), rod(.41, .03, (0, 1.72, -6.42), d, 20, 'z')]
    q += [ringed([(-.4, .08, .06, 2.24), (.2, .30, .32, 2.21), (.9, .42, .46, 2.13), (1.6, .45, .48, 2.07), (2.4, .40, .40, 2.01), (3.1, .24, .22, 1.92), (3.55, .06, .05, 1.84)], g, 18)] + [tube([(.46 * math.cos(a), 2.09 + .47 * math.sin(a), z) for a in [i * .3142 for i in range(11)]], .022, p, 5) for z in (.75, 1.9)]
    for s in sides:
        q += [ringed([(-2.4, .05, .08, 0), (-1.5, .22, .28, 0), (-.6, .32, .4, 0), (1.5, .33, .43, 0)], p, 16), ringed([(1.5, .33, .43, 0), (1.56, .31, .41, 0), (1.50, .28, .38, 0), (1.1, .26, .35, 0)], p, 16, caps=False), rod(.30, .03, (0, 0, 1.2), d, 14, 'z')]
        for o in q[-3:]: o.data.transform(T(P(s * .92, 1.62, 0)))
        q += [wing((s * .5, 1.28, 1.0, 5.2, .34, False), (s * 5, 1.34, -2.5, 1.5, .12, False), wg, (s * 2.7, 1.31, -.71, 3.39, .23, False))] + tyre(s * 1.5, -1.0, .33, .20, rub, h, .03) + [tube([(s * 1.38, .35, -1.0), (s * 1.2, 1.25, -1.0)], .055, h, 8), box((.02, .42, .62), (s * 1.62, .80, -1.0), p, .006)]
    q += tyre(0, 3.3, .26, .16, rub, h, .03) + [tube([(0, .3, 3.3), (0, 1.15, 3.2)], .045, h, 8), rod(.47, .02, (0, 1.46, 4.31), d, 20, 'z')]; F.make('dart', q, (768, 1024), 512, 420, room=dict(ddark=.5), tight=.002)
    F.make('dtrims', [wing((s * 5, 1.34, -2.5, 1.5, .12, True), (s * 5.45, 2.35, -3.3, .9, .07, True), t) for s in sides], (1664, 1536), 128, 50, ground=False)
    F.make('dnose', [ringed([(4.32, .5, .48, 1.46), (5.0, .41, .39, 1.44), (5.6, .28, .26, 1.42), (6.3, .12, .11, 1.405), (6.7, .025, .025, 1.4)], t, 24), tube([(0, 1.4, 6.65), (0, 1.4, 7.25)], .014, d, 5)], (1664, 1664), 128, 40, ground=False)
    F.make('dfin', [wing((0, 2.15, -2.2, 3.6, .22, True), (0, 4.6, -4.9, 1.5, .10, True), wg), wing((0, 4.6, -4.9, 1.5, .10, True), (0, 4.95, -5.25, 1.2, .08, True), d)], (1536, 1792), 128, 52, ground=False)
    F.make('dbare', [box((.40, .30, .35), (0, 1.35, 4.48), h, .02), turned([(0, .06), (.10, .03), (.20, -.03), (.22, -.03), (.21, -.05), (0, .03)], (0, 1.45, 4.76), h, 16, 'z')] + [tube([(x, 1.5, 4.32), (x * 1.3, 1.66, 4.5), (x, 1.50, 4.66)], .012, d, 4) for x in (-.2, -.05, .14)], (1536, 1920), 128, 40, ground=False)
    cl = cloth('dcanvas', (.48, .41, .30)); F.make('dcover', [ringed([(-.5, .14, .10, 2.25), (.2, .38, .40, 2.21), (.9, .50, .54, 2.13), (1.6, .53, .56, 2.07), (2.4, .47, .47, 2.01), (3.2, .30, .26, 1.90), (3.7, .10, .08, 1.80)], cl, 18)] + [rod(.36, .05, (s * .92, 1.62, 1.58), coat('plug', .1, (.42, .05, .03), .6, .01), 14, 'z') for s in sides], (1664, 1792), 128, 60, ground=False)


def old_iron(name): return coat(name, 1.6, (.15, .095, .065), .6, .01, .4, 0.0, .5)


# ================ the dishes ================
def dishes():
    """The bowl of 12 m with all that turns, its middle on the axle, looking to +z; the same with most of its panels off; the tower, 6.4 m to the axle."""
    Rr, Ff = 6.0, 4.6; deep = lambda r: r * r / (4 * Ff); k = Look('petal_'); x, y, z = k.xyz(); mid, big = k.noise(3, 6), k.noise(.6, 5); r = k.do('SQRT', k.add(k.mul(x, x), k.mul(z, z))); a = k.do('MULTIPLY', k.do('ARCTAN2', z, x), 24 / math.tau); ray = k.mul(k.do('ABSOLUTE', k.do('SUBTRACT', k.do('FRACT', k.add(a, 24.0)), .5)), k.mul(r, .262)); hoop = k.do('MINIMUM', k.do('ABSOLUTE', k.add(r, -3.05)), k.do('ABSOLUTE', k.add(r, -4.6))); line = k.do('MAXIMUM', k.step(.022, .008, ray), k.step(.020, .008, hoop)); runs = k.step(.50, .72, k.noise(1, 4, k.at((3, 3, .35)))); c = k.shade((.66, .65, .60), k.add(.74, k.mul(big, .20), k.mul(mid, .20))); c = k.mix(c, k.shade(c, .62), k.mul(runs, .45)); c = k.mix(c, (.42, .27, .15), k.mul(k.step(.54, .72, k.add(k.mul(big, .5), k.mul(mid, .5))), .35)); c = k.mix(c, (.10, .095, .09), k.mul(line, .85)); rs = k.step(.655, .69, k.add(k.mul(mid, .7), k.mul(big, .25), k.mul(line, .07))); c = k.mix(c, RUST[1], k.mul(rs, .75)); k.out(k.shade(c, k.add(.4, k.mul(k.open(.5), .6))), .62, 0.0, k.mul(line, -.006), .004)
    st, w, d = alloy('truss', .8, .01, .4), coat('dishwhite', .8, (.60, .59, .54), .5, .01, .4), black('dishdark', .01, rust=.6)
    def petal(r0, r1, a0, a1, rings, n):
        out = []
        for back in (False, True):
            off = -.05 if back else 0; vs = [P((r0 + (r1 - r0) * i / rings) * math.cos(a0 + (a1 - a0) * j / n), (r0 + (r1 - r0) * i / rings) * math.sin(a0 + (a1 - a0) * j / n), deep(r0 + (r1 - r0) * i / rings) + off) for i in range(rings + 1) for j in range(n + 1)]; fs = [(i * (n + 1) + j, (i + 1) * (n + 1) + j, (i + 1) * (n + 1) + j + 1, i * (n + 1) + j + 1)[::-1 if back else 1] for i in range(rings) for j in range(n)]; o = hk.mesh(vs, fs, 'petal_'); hk.uv_box(o); out.append(o)
        return out
    def frame(rods):
        q = [rod(1.0, 1.3, (0, 0, .30), w, 22, 'z', .03), rod(1.25, .14, (0, 0, -.32), w, 24, 'z', .02), box((1.75, 1.15, .80), (0, 0, -2.5), coat('weight_', 1.0, (.20, .16, .13), .7, .01, .4), .04, seg=2)] + [box((.28, .50, 2.7), (s * .62, 0, -1.3), w, .02) for s in sides] + [rod(.32, 2.9, (0, 0, 0), d, 16, 'x')]; M = T(P(0, 0, .95)); n0 = len(q)
        for i in range(12):
            c_, s_1 = math.cos(i * math.tau / 12), math.sin(i * math.tau / 12); at = lambda e, o: (e * c_, e * s_1, deep(e) + o); q += [tube([at(1.0, -.62), at(3, -.52), at(5.85, -.16)], .045, st, 5), tube([at(3, -.52), at(3.05, -.05)], .03, st, 4), tube([at(1.6, -.58), at(3.05, -.06), at(4.5, -.30), at(5.9, -.05)], .026, st, 4)]
            c2, s2 = math.cos((i + 1) * math.tau / 12), math.sin((i + 1) * math.tau / 12)
            for e, o in ((3, -.52), (4.5, -.32)): q.append(tube([(e * c_, e * s_1, deep(e) + o), (e * c2, e * s2, deep(e) + o)], .030, st, 4))
        q.append(hk.lathe([(5.96, deep(6) - .09), (6.05, deep(6) - .06), (6.05, deep(6) + .02), (5.96, deep(6) + .02), (5.96, deep(6) - .09)], 48, st, R(90, 'X')))
        for i in range(4): a_ = (i + .5) * math.tau / 4; q.append(tube([(3.9 * math.cos(a_), 3.9 * math.sin(a_), deep(3.9)), (.32 * math.cos(a_), .32 * math.sin(a_), Ff)], .05, w, 7))
        q += [rod(.40, .80, (0, 0, Ff + .2), w, 18, 'z', .05), turned([(.14, -.44), (.32, -.30), (.30, -.28), (.10, -.2)], (0, 0, Ff), d, 18, 'z'), tube([(.1, .2, Ff + .5), (.9, 1.6, Ff - .4), (2.68, 2.78, deep(3.86))], .016, d, 4)]
        for o in q[n0:]: o.data.transform(M)
        return q
    full = petal(.3, Rr, 0, math.tau, 8, 48); [o.data.transform(T(P(0, 0, .95))) for o in full]; bare = [o for a_, b_, i in ((0, 3, 0), (6, 8, 0), (11, 12, 0), (0, 2, 1), (7, 8, 1)) for o in petal(3.08 if i else .4, Rr if i else 3.02, a_ * math.tau / 12, b_ * math.tau / 12, 4, 4 * (b_ - a_))]; [o.data.transform(T(P(0, 0, .95))) for o in bare]
    def light(ps): o = [*ps, box((1.4, 1.4, 2.6), (0, 0, -1.4), 'dishwhite', 0), tube([(2.7, 2.7, 2.1), (0, 0, 5.6)], .06, 'dishwhite', 3), tube([(-2.7, 2.7, 2.1), (0, 0, 5.6)], .06, 'dishwhite', 3), tube([(0, -3.8, 2.1), (0, 0, 5.6)], .06, 'dishwhite', 3), rod(.4, .8, (0, 0, 5.7), 'dishwhite', 6, 'z')]; return o
    f1 = petal(.3, Rr, 0, math.tau, 2, 18); [o.data.transform(T(P(0, 0, .95))) for o in f1]; f2 = petal(.4, 3.02, 0, math.tau * .7, 1, 8); [o.data.transform(T(P(0, 0, .95))) for o in f2]
    F.make('dish', frame(12) + full, (1280, 256), 512, light(f1), ground=False, room=dict(petal_=1.0, weight_=.4, dishdark=.5), angle=40, tight=.002); F.make('dishbare', frame(12) + bare, (1792, 256), 256, light(f2), ground=False, angle=40, tight=.002)
    t = coat('dishtower', 1.0, (.60, .59, .54), .55, 1.2, .6); g = coat('dishdoor', .8, (.07, .20, .13), .5, .4); h = 4.95; q = [turned([(1.28, 0), (1.25, .06), (.86, h - .3), (.86, h)], (0, 0, 0), t, 28), turned([(1.46, 0), (1.46, .06), (1.24, .07)], (0, 0, 0), t, 28), turned([(1.14, h), (1.16, h + .02), (1.16, h + .27), (0, h + .28)], (0, 0, 0), st, 28), turned([(0, h + .27), (1.88, h + .27), (1.88, h + .33), (0, h + .34)], (0, 0, 0), st, 28)]
    q += [turned([(0, 0), (.05, 0), (.05, .05), (.025, .05), (.025, .11), (0, .11)], (1.37 * math.cos(i * .5236), .06, 1.37 * math.sin(i * .5236)), d, 6) for i in range(12)] + [box((.86, 1.95, .06), (0, 1.02, -1.215), g, .02, R(4.3, 'X')), box((.05, .16, .07), (.33, 1.05, -1.27), d, .01), box((.55, .75, .28), (1.36, 1.10, 0), t, .02), tube([(1.36, .74, .05), (1.55, .10, .1), (2.9, .03, .2)], .04, d, 6, .1, 3)]
    q += [tube([(k_ - 1.62, 0, 0), (k_ - 1.22, h + .3, 0), (k_ - 1.75, h + 1.35, 0)], .020, st, 5) for k_ in (-.22, .22)] + [tube([(-1.84 + .4 * i / 15, h * i / 15, 0), (-1.40 + .4 * i / 15, h * i / 15, 0)], .013, st, 4) for i in range(1, 15)] + [hk.lathe([(1.79, y), (1.83, y), (1.83, y + .04), (1.79, y + .04), (1.79, y)], 28, st) for y in (h + .83, h + 1.33)] + [tube([(1.81 * math.cos(a_), h + .3, 1.81 * math.sin(a_)), (1.81 * math.cos(a_), h + 1.35, 1.81 * math.sin(a_))], .018, st, 4) for a_ in [(i + .5) * math.tau / 10 for i in range(10)]]
    q += [box((.34, 2.05, 1.1), (s * 1.17, h + 1.30, 0), t, .04, seg=2) for s in sides]; F.make('dishfoot', q, (1280, 768), 256, [turned([(1.25, 0), (.85, h), (1.88, h + .3), (0, h + .32)], (0, 0, 0), 'dishtower', 10)] + [box((.34, 2.05, 1.1), (s * 1.17, h + 1.30, 0), 'dishtower', 0) for s in sides])


# ================ the ferry ================
def beam(a, b, size, mat, r=.006):
    p, q = P(*a), P(*b); v = q - p; return hk.box((size[0], v.length, size[1]), min(r, min(size) * .4), mat, T((p + q) / 2) @ v.to_track_quat('Y', 'Z').to_matrix().to_4x4(), 1)
def hull(name, L, half, high, keel, S, M, k=1.0, inner=False, lift=0.0):
    """A shell of planks: half(t), high(t), keel(t) along its length, t from the stern to the bow (+z)."""
    def at(t, a): b = half(t) * k; c = math.sin(abs(a) * math.pi / 2); return ((1 if a > 0 else -1) * b * c ** .72, keel(t) + (high(t) - keel(t)) * (1 - math.cos(a * math.pi / 2)) ** .82 + lift, -L / 2 + L * t)
    vs = [P(*at(i / S, -1 + 2 * j / M)) for i in range(S + 1) for j in range(M + 1)]; fs = [(i * (M + 1) + j, i * (M + 1) + j + 1, (i + 1) * (M + 1) + j + 1, (i + 1) * (M + 1) + j)[::-1 if inner else 1] for i in range(S) for j in range(M)]; o = hk.mesh(vs, fs, name); hk.uv_box(o); return o, at


def ferry():
    half, wide, deck = 5.6, 2.3, .62; h, m, mz, i = timber('fhull', 'z', painted=.55), timber('fdeck', 'x'), timber('frail', 'z', painted=.45), black('firon', .01, rust=1.2); mp = timber('fpost', 'y', painted=.45); rub = rubber('ftyre_'); r = coat('fbell', .5, (.40, .26, .06), .4, .01)
    side = [(-half, deck - .1), (half, deck - .1), (half, deck - .45), (half - 1.3, -.5), (-half + 1.3, -.5), (-half, deck - .45)]; q = [plate(side, wide * 2, h, .02, axis='x')] + [box((.05, .18, 2 * half - .2), (s * (wide + .02), deck - .22 - j * .19, 0), h, .008) for s in sides for j in range(2)] + [box((wide * 2 + .10, .055, .37), (.02 * math.sin(j * 5), deck - .06 + .006 * (j % 3), -half + .2 + j * .4), m, .008, R(.5 * math.sin(j * 7), 'Z')) for j in range(28)]
    for s in sides:
        q += [box((.18, .20, half * 2), (s * wide, deck + .10, 0), mz, .015, seg=2)] + [box((.10, 1.05, .10), (s * wide, deck + .55, -half + .3 + j * (half * 2 - .6) / 6), mp, .012) for j in range(7)] + [box((.06, .11, half * 2 - .3), (s * wide, deck + y, 0), mz, .012) for y in (.58, 1.06)]
        for k_ in sides: q += [turned([(.16, -.10), (.25, -.10), (.28, -.05), (.28, .05), (.25, .10), (.16, .10), (.16, -.10)], (s * (wide + .20), deck - .25, z), rub, 18, 'x') for z in ((-3, 0) if k_ < 0 else (3,))]
        q += [tube([(s * (wide + .10), deck + .1, z), (s * (wide + .20), deck - .02, z)], .012, i, 4) for z in (-3, 0, 3)]
    for k_ in sides:   # the flaps, let down a little; their chains
        fl = [box((wide * 1.75, .055, .27), (0, .02, k_ * (.15 + j * .28)), m, .008) for j in range(6)] + [box((.10, .05, 1.72), (x, -.03, k_ * .85), i, .008) for x in (-1.3, 1.3)]; [o.data.transform(T(P(0, deck, k_ * half)) @ R(k_ * 20, 'X')) for o in fl]; q += fl + [tube([(s * wide, deck + 1.0, k_ * (half - .3)), (s * 2.1, deck + .70, k_ * (half + .55)), (s * 1.95, deck - .42, k_ * (half + 1.45))], .013, i, 5) for s in sides]
    x = wide - .55; q += [box((.26, 1.1, .26), (x + .12, deck + .52, -3.4), mp, .02), turned([(.40, -.02), (.44, -.02), (.44, .02), (.40, .02), (.40, -.02)], (x - .12, deck + 1.0, -3.4), i, 24, 'x'), rod(.05, .30, (x - .02, deck + 1.0, -3.4), i, 10, 'x')] + [box((.028, .82, .030), (x - .12, deck + 1.0, -3.4), i, .004, R(60 * j, 'X')) for j in range(3)]
    q += [rod(.055, 3.1, (-wide + .05, deck + 1.55, -4.6), mp, 9), tube([(-wide + .05, deck + 3.0, -4.6), (-wide + .60, deck + 3.05, -4.6)], .018, i, 6), turned([(.05, .10), (.17, .0), (.165, -.01), (.04, .08)], (-wide + .6, deck + 2.90, -4.6), i, 14), turned([(.12, 0), (.11, .02), (.075, .08), (.06, .16), (0, .19)], (-wide + .05, deck + 1.55, -4.42), r, 14), box((.46, .05, .42), (-wide + .75, deck + .46, -3.9), m, .01), *(box((.05, .46, .05), (-wide + .75 + a * .18, deck + .23, -3.9 + b * .16), mp, .006) for a in sides for b in sides)] + [turned([(.10 + .03 * j, 0), (.14 + .03 * j, 0), (.14 + .03 * j, .035), (.10 + .03 * j, .035), (.10 + .03 * j, 0)], (wide - .6, deck + .02 + .02 * (j % 2), 4.9), cloth('rope', (.42, .33, .20)), 16) for j in range(4)]
    F.make('ferryboat', q, (1280, 1024), 512, [plate(side, wide * 2, 'fhull', 0, axis='x')] + [box((.12, 1.0, 2 * half), (s * wide, deck + .5, 0), 'frail', 0) for s in sides] + [box((wide * 1.75, .08, 1.7), (0, deck - .3, k_ * (half + .8)), 'fdeck', 0, R(k_ * 20, 'X')) for k_ in sides], tight=.002)
    # a rowing boat, 3.9 m
    p, t, o_ = timber('sk_out', 'z', painted=.80), timber('sk_in', 'z'), timber('sk_x', 'x'); L = 3.9; hw = lambda t: .68 * max(.02, math.sin(math.pi * min(1, .2 + t * .8))) ** .7; hi = lambda t: .46 + .24 * t * t; ke = lambda t: .16 * t ** 4; out, at = hull(p, L, hw, hi, ke, 14, 10); inn, _ = hull(t, L, hw, hi, ke, 14, 10, .94, True, .03)
    q = [out, inn, plate([(-hw(0) * .98, .46), (hw(0) * .98, .46), (hw(0) * .80, .20), (hw(0) * .30, .02), (-hw(0) * .30, .02), (-hw(0) * .80, .20)], .035, p, .004, axis='z', at=-L / 2)] + [tube([at(j / 12, s * 1.0) for j in range(13)], .024, t, 5) for s in sides] + [tube([tuple(v + (0 if n else s * .012) for n, v in enumerate(at(j / 10, s * a_))) for j in range(11)], .009, p, 4) for s in sides for a_ in (.45, .72)] + [box((hw(u) * 1.78, .03, .22), (0, .34 + ke(u), -L / 2 + L * u), o_, .006) for u in (.18, .46, .72)]
    for u in (.12, .28, .36, .55, .64, .82): q.append(tube([tuple(c * (.93 if n == 0 else 1) + (.035 if n == 1 else 0) for n, c in enumerate(at(u, -1 + 2 * j / 8))) for j in range(9)], .013, t, 4))
    q += [box((.05, .10, .07), (s * hw(.5) * 1.0, .56, .02), i, .008) for s in sides] + [turned([(.035, -.008), (.050, -.008), (.050, .008), (.035, .008), (.035, -.008)], (0, .66, L / 2 - .02), i, 10, 'x')]; F.make('skiff', q, (1536, 768), 256, 160)
    q = [rod(.020, 2.1, (0, 0, -.15), t, 7, 'z'), plate([(-.065, 1.0), (.065, 1.0), (.075, 1.5), (.02, 1.58), (-.02, 1.58), (-.075, 1.5)], .016, o_, .003, axis='z')]; q[1].data.transform(Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))); F.make('oar', q, (1792, 1536), 128, 20, ground=False)
    # his hut on its posts: boards over laths, a door ajar on the dark, a window, a stove pipe, floats and a net on its wall
    b, bx, w, d, g = timber('hboard', 'y', painted=.72), timber('hfloor', 'x'), timber('htrim', 'y', painted=.6, tones=((.30, .26, .20), (.56, .50, .40))), black('hdark_', .1), glass('hpane', (.028, .038, .042), .4); W, D, H, y0 = 4.2, 3.1, 2.45, .45; q = [box((.22, 1.9, .22), (a_ * (W / 2 - .12), -.55, c * (D / 2 - .12)), timber('hpile', 'y'), .015) for a_ in sides for c in sides] + [box((W + .1, .05, .27), (0, .41, -D / 2 + .15 + j * .285), bx, .008) for j in range(17)] + [box((.10, .18, D + 1.6), (x, .29, .75), bx, .01) for x in (-1.95, 0, 1.95)]
    def boards(x0, x1, y1, y2, place): n = max(1, round((x1 - x0) / .19)); return [box((( x1 - x0) / n - .006, y2 - y1 + .015 * math.sin(j * 5), .024), ((x0 + (j + .5) * (x1 - x0) / n), (y1 + y2) / 2, .004 * math.sin(j * 9)), b, .004) for j in range(n)] if not place else [o for o in boards(x0, x1, y1, y2, None) if not o.data.transform(place)]
    fr, bk, l_, r_ = T(P(0, y0, D / 2)), T(P(0, y0, -D / 2)) @ R(180, 'Z'), T(P(-W / 2, y0, 0)) @ R(-90, 'Z'), T(P(W / 2, y0, 0)) @ R(90, 'Z')
    q += boards(-W / 2, -1.77, 0, H, fr) + boards(-1.77, -.93, 0, .95, fr) + boards(-1.77, -.93, 1.7, H, fr) + boards(-.93, -.60, 0, H, fr) + boards(-.60, .90, 2.0, H, fr) + boards(.90, W / 2, 0, H, fr) + boards(-W / 2, W / 2, 0, H, bk) + boards(-D / 2, D / 2, 0, H, l_) + boards(-D / 2, D / 2, 0, H, r_)
    q += [box((1.5, 2.0, .03), (.15, y0 + 1.0, D / 2 - .12), d, 0), box((.80, .72, .02), (-1.35, y0 + 1.32, D / 2 - .02), g, 0)] + [box((.07, .90, .07), (-1.35 + a_ * .45, y0 + 1.32, D / 2 + .03), w, .006) for a_ in sides] + [box((.98, .07, .09), (-1.35, y0 + 1.32 + a_ * .42, D / 2 + .04), w, .006) for a_ in sides] + [box((.03, .74, .03), (-1.35, y0 + 1.32, D / 2 + .005), w, .003), box((.80, .03, .03), (-1.35, y0 + 1.32, D / 2 + .005), w, .003)] + [box((.09, 2.05, .09), (.15 + a_ * .80, y0 + 1.02, D / 2 + .03), w, .008) for a_ in sides] + [box((1.70, .10, .09), (.15, y0 + 2.05, D / 2 + .03), w, .008)] + [box((.10, H, .10), (a_ * W / 2, y0 + H / 2, c * D / 2), w, .01) for a_ in sides for c in sides]
    dr = [box((.95, 1.95, .035), (-.48, .98, 0), coat('hdoor', .4, (.06, .17, .17), .6, .3, .4), .006)] + [box((.93, .12, .02), (-.48, y, .028), w, .004) for y in (.3, 1.65)] + [box((.04, .10, .05), (-.88, 1.0, .03), i, .006)]; [o.data.transform(T(P(.90, y0, D / 2 + .05)) @ R(109, 'Z')) for o in dr]; q += dr
    lean = R(-7.4, 'X'); q += [box((.07, .12, D + 2.2), (x, y0 + H + .10, .70), bx, .01, lean) for x in (-1.9, 0, 1.9)]; tins = []
    for j in range(6):
        k_, n = ('hroof', 'hroof2')[j == 4], 12; vs = [P(-.475 + .95 * a_ / n, (.014 if a_ % 2 else -.014) + (.03 if top else 0) * 0, c * (D + 2.3) / 2) for c in (-1, 0, 1) for a_ in range(n + 1) for top in (0,)]; o = hk.mesh(vs, [f for e in range(2) for a_ in range(n) for f in ((e * (n + 1) + a_, (e + 1) * (n + 1) + a_, (e + 1) * (n + 1) + a_ + 1, e * (n + 1) + a_ + 1), (e * (n + 1) + a_ + 1, (e + 1) * (n + 1) + a_ + 1, (e + 1) * (n + 1) + a_, e * (n + 1) + a_))], k_); hk.uv_box(o); o.data.transform(T(P(-2.25 + j * .9, y0 + H + .19 + .012 * (j % 2), .70)) @ lean); q.append(o)
    alloy('hroof', .9, .01, .6); alloy('hroof2', 2.2, .01, .5); q += [rod(.05, H + .1, (s * 2.05, y0 + H / 2 - .1, D / 2 + 1.35), bx, 8) for s in sides] + [turned([(.075, 0), (.075, 1.05), (.06, 1.05)], (1.4, y0 + H + .1, -.8), i, 12), turned([(.05, 1.07), (.16, 1.12), (.03, 1.24), (0, 1.24)], (1.4, y0 + H + .1, -.8), i, 12)]
    net = Look('net'); u, v, _ = net.xyz(); g_ = net.do('MAXIMUM', net.step(.80, .92, net.do('SINE', net.mul(net.add(v, net.xyz()[2]), 58))), net.step(.80, .92, net.do('SINE', net.mul(net.add(net.mul(v, -1.0), net.xyz()[2]), 58)))); net.out(net.mix((.040, .075, .070), (.36, .30, .20), g_), .95, 0.0, net.mul(g_, .004), .002); q += [box((.03, 1.05, 1.7), (W / 2 + .035, y0 + 1.45, -.15), 'net', .012)] + [turned([(0, -.085), (.06, -.06), (.085, 0), (.06, .06), (0, .085)], (W / 2 + .10, y0 + .92 + .06 * math.sin(j * 3), -.85 + j * .28), coat('float' + str(j % 3), .0, ((.45, .13, .05), (.52, .44, .30), (.08, .22, .24))[j % 3], .6, .01), 10) for j in range(6)]
    im = words('ferry', [('FERRY', 0, -.26, .52)], 3.3, .8, 1024); q += [box((3.3, .8, .035), (0, y0 + 1.65, -D / 2 - .045), timber('hsign', 'x', painted=.0, tones=((.34, .28, .20), (.60, .52, .40)), marks=lambda k: [(k.do('MINIMUM', k.mul(stamp(k, im, (0, y0 + 1.65), (3.3, .8)), 1.8), 1.3), INK)]), .008)]
    F.make('ferryhut', q, (1536, 0), 256, 200, room=dict(hsign=1.3, hroof=.6, hdark_=.3), tight=.003)


# ================ the old race ================
def race():
    """The hut they timed it from: a cabin on legs with one long window, its stair, a flag, the clock with both hands down."""
    b, m, mx, i, g = timber('rboard', 'x', painted=.0, tones=((.32, .26, .18), (.60, .52, .40))), timber('rpost', 'y'), timber('rfloor', 'z'), black('riron', .01, rust=1.2), glass('rpane', (.030, .040, .044), .6); Fl, W, D, H = 2.5, 4.0, 2.8, 2.3; red = timber('rred', 'x', tones=((.20, .045, .03), (.40, .09, .055))); q = []
    for a_ in sides:
        for c in sides: q += [beam((a_ * 2.15, -.5, c * 1.55), (a_ * 1.85, Fl, c * 1.25), (.17, .17), m), beam((a_ * 2.1, .3, c * 1.5), (-a_ * 1.9, Fl - .2, c * 1.3), (.05, .11), m)]
    q += [box((.27, .05, D + 1.5), (-2.55 + j * .283, Fl + .09, .3), mx, .008) for j in range(19)] + [box((W + 1.2, .16, .10), (0, Fl - .02, z), b, .01) for z in (-1.3, .2, 1.4)]
    def lap(x0, x1, y1, y2, place):
        n = round((y2 - y1) / .19); out = [box((x1 - x0, .20, .022), ((x0 + x1) / 2, y1 + (j + .5) * (y2 - y1) / n, .010 * (j % 2) * 0), b, .003, R(5, 'X')) for j in range(n)]; [o.data.transform(place) for o in out]; return out
    y0 = Fl + .12; q += lap(-W / 2, W / 2, 0, .85, T(P(0, y0, D / 2))) + lap(-W / 2, W / 2, H - .35, H, T(P(0, y0, D / 2))) + lap(-W / 2, W / 2, 0, H, T(P(0, y0, -D / 2)) @ R(180, 'Z')) + lap(-D / 2, D / 2, 0, H, T(P(-W / 2, y0, 0)) @ R(-90, 'Z')) + lap(-D / 2, D / 2, 0, H, T(P(W / 2, y0, 0)) @ R(90, 'Z'))
    q += [box((W - .1, 1.12, .015), (0, y0 + 1.40, D / 2 - .05), g, 0)] + [box((.08, 1.14, .13), (x, y0 + 1.40, D / 2), m, .008) for x in (-1.95, -.65, .65, 1.95)] + [box((W + .1, .05, .20), (0, y0 + .85, D / 2 + .04), b, .008), box((W + .05, .22, .03), (0, y0 + .60, D / 2 + .035), red, .005)] + [box((.10, H, .10), (a_ * W / 2, y0 + H / 2, c * D / 2), m, .008) for a_ in sides for c in sides]
    alloy('rroof', 1.1, .01, .6); n = 13 * 4; vs = [P(-2.5 + 5.0 * a_ / n, .014 if a_ % 2 else -.014, c * 2.1) for c in (-1, 0, 1) for a_ in range(n + 1)]; o = hk.mesh(vs, [f for e in range(2) for a_ in range(n) for f in ((e * (n + 1) + a_, (e + 1) * (n + 1) + a_, (e + 1) * (n + 1) + a_ + 1, e * (n + 1) + a_ + 1), (e * (n + 1) + a_ + 1, (e + 1) * (n + 1) + a_ + 1, (e + 1) * (n + 1) + a_, e * (n + 1) + a_))], 'rroof'); hk.uv_box(o); o.data.transform(T(P(0, y0 + H + .17, .15)) @ R(5.7, 'X')); q += [o] + [box((.07, .13, 4.1), (x, y0 + H + .08, .15), mx, .008, R(5.7, 'X')) for x in (-1.9, 0, 1.9)]
    q += [beam((s * 2.6, Fl + .1, 1.7), (s * 2.6, Fl + 1.05, 1.7), (.07, .07), m) for s in sides] + [beam((-2.6, Fl + 1, 1.7), (.7, Fl + .98, 1.7), (.05, .09), b), beam((1.2, Fl + .3, 1.75), (2.6, Fl + 1, 1.7), (.05, .09), b)] + [beam((4.85, -.3, s - .2), (2.6, Fl + .1, s - .2), (.06, .16), m) for s in (-.42, .42)] + [box((.27, .04, .84), (4.62 - j * .27, .06 + j * .325, -.2), mx, .006) for j in range(8)]
    k = Look('dial'); x, y, z = k.xyz(); zz = k.add(z, -(y0 + H + 1.08)); a_ = k.do('MULTIPLY', k.do('ARCTAN2', x, zz), 12 / math.tau); rr = k.do('SQRT', k.add(k.mul(x, x), k.mul(zz, zz))); tick = k.mul(k.step(.075, .055, k.do('ABSOLUTE', k.do('SUBTRACT', k.do('FRACT', k.add(a_, 20.5)), .5))), k.step(.52, .53, rr), k.step(.70, .69, rr)); c = k.mix(k.shade((.60, .53, .40), k.add(.7, k.mul(k.noise(5, 6), .5))), RUST[1], k.mul(k.step(.60, .66, k.noise(4, 6)), .8)); k.out(k.mix(c, INK, tick), .6, 0.0, None, .004); C = (0, y0 + H + 1.08, D / 2 + .28)
    q += [rod(.78, .10, C, 'dial', 32, 'z', .01), turned([(.76, -.07), (.83, -.07), (.83, .09), (.76, .09), (.76, -.07)], C, i, 32, 'z'), box((.045, .60, .012), (.035, C[1] - .28, C[2] + .066), i, .003, R(-6, 'Y')), box((.060, .40, .012), (-.06, C[1] - .18, C[2] + .08), i, .003, R(18, 'Y')), rod(.04, .05, (0, C[1], C[2] + .07), i, 10, 'z')] + [box((.07, .75, .07), (s * .5, y0 + H + .25, D / 2 + .20), m, .006) for s in sides]
    fl = cloth('flag', (.55, .48, .36)); nx = 8; vs = [P(-2.45 - 1.2 * a_ / nx, y0 + 4.8 - .35 * a_ / nx - c * .62, -1.3 + .16 * math.sin(a_ * 1.1 + c)) for c in (0, 1) for a_ in range(nx + 1)]; o = hk.mesh(vs, [f for a_ in range(nx) for f in ((a_, a_ + nx + 1, a_ + nx + 2, a_ + 1), (a_ + 1, a_ + nx + 2, a_ + nx + 1, a_))], fl); hk.uv_box(o); q += [o, rod(.05, 5.2, (-2.42, Fl + 2.5, -1.25), m, 8), box((.55, .75, .03), (1.2, y0 + 1.1, D / 2 - .5), b, .006)]
    F.make('racehut', q, (1792, 768), 256, [box((W, H, D), (0, y0 + H / 2, 0), 'rboard', 0), box((W - .2, 1.1, .04), (0, y0 + 1.4, D / 2 + .01), 'rpane', 0), box((5, .05, 4.2), (0, y0 + H + .18, .15), 'rroof', 0, R(5.7, 'X')), rod(.8, .12, C, 'dial', 10, 'z')] + [beam((a_ * 2.15, -.5, c * 1.55), (a_ * 1.85, Fl, c * 1.25), (.17, .17), 'rpost', 0) for a_ in sides for c in sides], tight=.003)
    q = [rod(.42, .55, (0, 0, 0), alloy('rad', .9, .01), 20, 'z', .03), turned([(.30, .27), (.28, .40), (.14, .66), (.12, .72), (0, .72)], (0, 0, 0), 'rad', 18, 'z'), rod(.05, .40, (0, 0, .90), chrome('radshaft'), 10, 'z'), turned([(.36, -.02), (.44, -.02), (.44, .06), (.36, .06), (.36, -.02)], (0, 0, -.42), 'riron', 22, 'z')]
    for j in range(9):
        M = R(40 * j, 'Y'); p_ = [turned([(0, .34), (.12, .34), *[(r_, .42 + .045 * e + (.020 if r_ > .13 else 0)) for e in range(7) for r_ in (.12, .152, .152, .12)], (.12, .74), (.10, .80), (0, .80)], (0, 0, .05), 'rad', 10), tube([(.05, .76, .13), (.05, .55, .30), (.05, .32, .38)], .014, 'radshaft', 5), tube([(-.06, .72, -.04), (-.10, .62, -.28), (-.10, .42, -.42)], .034, 'riron', 6, .08, 2), box((.06, .05, .16), (0, .82, .05), 'riron', .01)]; [o.data.transform(M) for o in p_]; q += p_
    F.make('radial', q, (1792, 1792), 256, [rod(.45, .6, (0, 0, 0), 'rad', 10, 'z')] + [box((.24, .5, .24), (0, .56, .05), 'rad', 0) for j in range(0)] + [rod(.80, .22, (0, 0, .05), 'rad', 9, 'z')], ground=False)


# ================ the pendulum ================
def pendulum():
    """The great tripod's clamp, 6.2 wide round two masts, its middle at 0; the boot a leg stands in, 4.3 along y; its footing; a stake of the hour."""
    y_, i, c_, d = coat('clamp', 1.25, (.46, .29, .045), .5, .01, .5, chips=1.4), black('clampbolt', .01, rust=1.2), slab_('footing'), black('clampgap', .01); q = [box((6.2, .86, 1.16), (0, 0, s * .66), y_, .05, seg=2) for s in sides] + [box((6.1, .70, .16), (0, 0, 0), d, 0)]
    q += [box((.16, 1.0, 2.62), (x, 0, 0), y_, .03) for x in (-3.02, -1.0, 1.0, 3.02)] + [box((6.3, .10, 2.6), (0, s * .45, 0), y_, .02) for s in sides]
    for x in (-2.5, 2.5, -.45, .45):
        for s in sides: q += [rod(.27, .10, (x, 0, s * 1.29), i, 16, 'z', .02), turned([(0, 0), (.19, 0), (.19, .15), (.16, .18), (0, .18)], (x, 0, s * 1.33), i, 6, 'z', None if s > 0 else R(180, 'Y')), rod(.075, .16, (x, 0, s * 1.56), i, 8, 'z')]
    F.make('pclamp', q, (1792, 1024), 256, [box((6.2, .9, 2.5), (0, 0, 0), 'clamp', 0)], ground=False)
    q = [turned([(0, -2.15), (1.05, -2.15), (1.15, -2.05), (1.15, 1.85), (1.30, 1.90), (1.30, 2.10), (1.12, 2.15), (.98, 2.15), (.98, 1.6), (0, 1.6)], (0, 0, 0), y_, 26), turned([(1.16, -.9), (1.21, -.88), (1.21, -.62), (1.16, -.60)], (0, 0, 0), y_, 26), turned([(1.16, .6), (1.21, .62), (1.21, .88), (1.16, .90)], (0, 0, 0), y_, 26)]
    for j in range(8): a = j * 45; q += [o for o in (box((.07, 1.15, .50), (0, -1.55, 1.32), y_, .015), rod(.06, .10, (0, .75, 1.25), i, 6, 'z')) if not o.data.transform(R(a, 'Z'))]
    F.make('pboot', q, (1792, 1280), 256, [rod(1.16, 4.3, (0, 0, 0), 'clamp', 9)], ground=False)
    q = [turned([(4.2, 0), (4.14, .25), (3.78, 1.82), (3.70, 1.9), (0, 1.9)], (0, 0, 0), c_, 40), box((3.5, .10, 3.5), (0, 1.93, 0), i, .02)] + [turned([(0, 0), (.14, 0), (.14, .10), (.06, .10), (.06, .30), (0, .30)], (1.5 * math.cos(j * math.pi / 4) * 1.03, 1.96, 1.5 * math.sin(j * math.pi / 4) * 1.03), i, 6) for j in range(8)]; F.make('ppad', q, (1920, 1536), 128, 30)
    im = coat('stakehead', .0, (.66, .65, .60), .5, .01, chips=1.5); b = coat('stakeband', .0, (.10, .27, .38), .5, .01, chips=1.5); m = timber('stake', 'y'); q = [box((.13, 1.75, .19), (0, .47, 0), m, .012), box((.142, .34, .202), (0, 1.17, 0), im, .012), box((.146, .08, .206), (0, .93, 0), b, .006)]; F.make('stake', q, (1920, 1664), 128, [box((.13, 1.4, .19), (0, .3, 0), 'stake', 0), box((.14, .34, .20), (0, 1.17, 0), 'stakehead', 0)])


def slab_(name):
    k = Look(name); x, y, z = k.xyz(); big, mid, fine = k.noise(.5, 6), k.noise(3, 6), k.noise(70, 3); vein = k.step(.006, .002, k.do('ABSOLUTE', k.add(k.noise(.6, 5, rough=.6), -.5))); lift = k.step(.012, .004, k.do('PINGPONG', k.add(z, .3), .62)); c = k.shade((.42, .385, .33), k.add(.60, k.mul(big, .45), k.mul(mid, .25), k.mul(fine, .08))); c = k.mix(c, (.20, .10, .04), k.mul(k.step(.56, .72, k.add(k.mul(mid, .6), k.mul(k.noise(1, 4, k.at((6, 6, .4))), .4))), .6)); c = k.mix(c, k.shade(c, .4), k.do('MAXIMUM', vein, lift)); d = k.mul(k.step(1.1, 0, z), k.step(.35, .6, mid), .8); c = k.mix(c, EARTH, d)
    return k.out(k.shade(c, k.add(.35, k.mul(k.open(.3), .65))), .92, 0.0, k.add(k.mul(k.do('MAXIMUM', vein, lift), -.008), k.mul(fine, .0012)), .02).name


for n, job in dict(pendulum=pendulum, plants=plants, fruit=fruit, tree=tree, panels=panels, hauler=hauler, dart=dart, dishes=dishes, ferry=ferry, race=race).items():
    if not ONLY or n in ONLY: job()
F.write()
