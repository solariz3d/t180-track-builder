# tools/blender/props_eco/eco.py: SUNDEW, THE GREEN STORE AND ITS STATION, as parts on one sheet of pictures. app/home/world/props/eco.js puts them together, in three sizes.
#   node tools/hub-assets.cjs props_eco        writes eco.glb, eco_c.dds, eco_n.dds        (HUB_LOOK=<folder> also the sheet as .png and words.json; HUB_ONLY="petal pump" only those)
# After photographs: a station whose roof grows out of its legs, a shop by night seen through its glass, coolers and shelves near by. Said as in ../props_stop/_hands.py: x right, y up, z the way a thing
# faces; foot at 0, a wall's face at z 0. It is new and looked after: rain has run off it and dust lies at its foot, no more. No glass and nothing that shines is in here: those are the place's own.
import os, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'props_stop'))
from _hands import *

hk.reset(); F = Family(hk.args()[0], 'eco'); ONLY = os.environ.get('HUB_ONLY', '').split()
WHITE, LIME, LEAF, SKY, DARK, STEEL = (.74, .75, .73), (.27, .47, .035), (.055, .21, .030), (.09, .36, .58), (.020, .024, .025), (.46, .47, .47)
rnd = lambda i, a=12.9898: abs(math.sin(i * a + 1.3) * 43758.5453) % 1


# ---- looks ----
def clean(name, base, rough=.20, foot=.35, dust=.40, metal=0.0, marks=(), lines=None, wash=.16, under=False):
    """Lacquer that is washed: hardly uneven, a little grey where rain runs, dust at the foot and in the seams. lines: k -> 0..1, joints sunk into it. under: what looks down is a cooler white, for the red land lights it from below."""
    k = Look(name); x, y, z = k.xyz(); big, fine = k.noise(.8, 4), k.noise(45, 3); near, op = k.open(.07), k.open(.6); c = k.shade(base, k.add(.92, k.mul(big, .14)))
    for m, colour in (marks(k) if marks else ()): c = k.mix(c, colour, m)
    if under: c = k.mix(c, (.56, .78, .97), k.step(-.25, -.75, k.node('SeparateXYZ', [k.node('NewGeometry', out='Normal')], out=2)))
    c = k.mix(c, k.shade(c, .72), k.mul(k.step(.52, .78, k.noise(1, 4, k.at((9, 9, .4)))), wash * 2)); h = None
    if lines is not None: l = lines(k); c = k.mix(c, k.shade(c, .30), k.mul(l, .85)); h = k.mul(l, -.004)
    d = k.mul(k.add(k.step(foot, 0, z), k.mul(k.step(.92, .5, near), .35)), k.step(.30, .68, k.add(k.mul(k.noise(5, 5), .7), k.mul(fine, .3))), dust); c = k.mix(c, EARTH, d)
    return k.out(k.shade(c, k.add(.34, k.mul(op, .30), k.mul(near, .36))), k.add(rough, k.mul(d, .6), k.mul(big, .06)), 0.0, h, .004, metal).name


def wood(name, along='y'):
    k = Look(name); one = k.part(); s = (60, 60, 2.2) if along == 'y' else (2.2, 60, 60); g = k.noise(1, 5, k.at(s, one)); near = k.open(.05); c = k.shade(k.mix((.25, .125, .052), (.47, .28, .135), k.add(k.mul(g, .8), k.mul(one, .35))), k.add(.86, k.mul(one, .2)))
    c = k.mix(c, EARTH, k.mul(k.step(.3, 0, k.xyz()[2]), .35)); return k.out(k.shade(c, k.add(.22, k.mul(near, .72))), .48, 0.0, k.mul(g, .0008), .003).name


def green(name, a=(.07, .20, .025), b=(.27, .47, .06)):
    """Leaves, each its own green, darker the deeper it hangs."""
    k = Look(name); one = k.part(); c = k.mix(a, b, k.add(k.mul(one, .8), k.mul(k.noise(3, 3), .25))); return k.out(k.shade(c, k.add(.20, k.mul(k.open(.22), .85))), .42, 0.0, k.mul(k.noise(30, 3), .001), .003).name


def moss(name):
    k = Look(name); n, m = k.noise(5, 6), k.noise(38, 5); c = k.mix((.045, .090, .020), (.24, .33, .060), k.step(.35, .7, k.add(k.mul(n, .55), k.mul(m, .45)))); c = k.mix(c, (.30, .20, .10), k.mul(k.step(.60, .72, n), .5)); return k.out(k.shade(c, k.add(.3, k.mul(k.open(.15), .7))), .92, 0.0, k.mul(m, .02), .004).name


def goods(name, tall=False):
    """Bottles or packets, each its own bright colour, a paler band round it."""
    k = Look(name); one = k.part(); c = (.62, .07, .035)
    for i, q in enumerate(((.72, .42, .03), (.05, .27, .55), (.74, .74, .70), (.10, .38, .06), (.75, .22, .03), (.06, .45, .50), (.45, .06, .28), (.55, .62, .10))): c = k.mix(c, q, k.step(.11 * (i + 1) - .003, .11 * (i + 1), one))
    b = k.step(.50, .54, k.noise(1, 1, k.at((3, 3, 17), one))); c = k.mix(c, (.78, .77, .72), k.mul(b, .65)); return k.out(k.shade(c, k.add(.30, k.mul(k.open(.09), .62))), .22, 0.0, None, .003).name


def paving(name, base, side, joint=.006, rough=.55, worn=.25):
    """Large plates: their joints, each plate a shade of its own, and where feet or wheels go a duller path."""
    k = Look(name); x, y, z = k.xyz(); cell = lambda v: k.do('FLOOR', k.mul(v, 1 / side)); f = lambda v: k.do('ABSOLUTE', k.add(k.do('FRACT', k.mul(v, 1 / side)), -.5)); j = k.do('MAXIMUM', k.step(.5 - joint / side, .5 - joint / side * .4, f(x)), k.step(.5 - joint / side, .5 - joint / side * .4, f(y)))
    own = k.do('FRACT', k.mul(k.do('SINE', k.add(k.mul(cell(x), 12.99), k.mul(cell(y), 78.2))), 437.5)); speck, big = k.noise(160, 2), k.noise(1.1, 5); c = k.shade(base, k.add(.80, k.mul(own, .10), k.mul(big, .20), k.mul(k.step(.6, .7, speck), -.18))); c = k.mix(c, EARTH, k.mul(k.step(.5, .75, big), worn)); c = k.mix(c, k.shade(c, .42), j)
    return k.out(c, k.add(rough, k.mul(big, .15)), 0.0, k.add(k.mul(j, -.003), k.mul(speck, .0003)), .003).name


# ---- shapes ----
def loft(rings, mat, closed=True, flip=True):
    """Rings of points in the world's way, one after another, as a skin."""
    n = len(rings[0]); vs = [P(*p) for r in rings for p in r]; q = [(i * n + a, i * n + (a + 1) % n, (i + 1) * n + (a + 1) % n, (i + 1) * n + a) for i in range(len(rings) - 1) for a in range(n if closed else n - 1)]
    ob = hk.mesh(vs, [t[::-1] for t in q] if flip else q, mat); hk.uv_box(ob); return ob


def leaves(spots, mat, both=False):
    """spots: (at, along, out, long, wide): a leaf folded on its rib, hanging along `along`, its face to `out`. both: seen from behind as well."""
    vs, fs = [], []
    for at, along, out, L, W in spots:
        a, o = Vector(along).normalized(), Vector(out); o = (o - a * o.dot(a)).normalized(); s = a.cross(o); p = Vector(at); m = p + a * L * .45 + o * L * .10; t = p + a * L - o * L * .06; i = len(vs)
        vs += [P(*v) for v in (p, m + s * W / 2 - o * W * .12, t, m - s * W / 2 - o * W * .12, m)]; fs += [(i, i + 1, i + 4), (i + 1, i + 2, i + 4), (i + 2, i + 3, i + 4), (i + 3, i, i + 4)]
    ob = hk.mesh(vs, fs, mat); me = ob.data; bm = bmesh.new(); bm.from_mesh(me)
    for k, f in enumerate(bm.faces):
        out = P(*spots[k // 4][2])
        f.normal_update()
        if f.normal.dot(out) < 0: f.normal_flip()
    if both: back = bmesh.ops.duplicate(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:])['geom']; bmesh.ops.reverse_faces(bm, faces=[f for f in back if isinstance(f, bmesh.types.BMFace)])
    bm.to_mesh(me); bm.free(); hk.uv_box(ob); return ob


# ---- the canopy: a petal 9 x 9 m on one leg that grows into it; cells on its back, rain runs in to its middle and down the leg ----
def petal():
    def ribs(k):
        x, y, z = k.xyz(); a = k.mul(k.node('Math', [y, x], operation='ARCTAN2'), 24 / math.tau); r = k.do('SQRT', k.add(k.mul(x, x), k.mul(y, y))); f = k.do('ABSOLUTE', k.add(k.do('FRACT', a), -.5)); w = k.node('Math', [.017, k.do('MAXIMUM', r, .3)], operation='DIVIDE')
        ray = k.mul(k.node('Math', [f, k.mul(w, 4.0)], operation='LESS_THAN'), k.step(1.0, 1.3, r)); ring = lambda R: k.node('Math', [k.do('ABSOLUTE', k.add(r, -R)), .012], operation='LESS_THAN'); return k.do('MAXIMUM', ray, k.do('MAXIMUM', ring(2.55), ring(1.25)))
    w, g, c = clean('shell', WHITE, .20, .5, .35, lines=ribs, under=True), clean('shellband', LIME, .16), clean('cells', (.008, .050, .190), .10, .01, .06, .3, lines=lambda k: k.do('MAXIMUM', *[k.node('Math', [k.do('ABSOLUTE', k.add(k.do('FRACT', k.mul(v, 1 / 1.02)), -.5)), .478], operation='GREATER_THAN') for v in k.xyz()[:2]]))
    N = 48
    def ring(r, y, sq):   # sq: how far from a circle to the rounded square
        out = []
        for i in range(N):
            a = math.tau * (i + .5) / N; ca, sa = math.cos(a), math.sin(a); e = 2 + 3.2 * sq; k = r / (abs(ca) ** e + abs(sa) ** e) ** (1 / e); out.append((k * ca, y, k * sa))
        return out
    under = [(.62, .0, 0), (.50, .05, 0), (.40, .25, 0), (.33, .8, 0), (.30, 1.6, 0), (.31, 2.5, 0), (.36, 3.1, 0), (.47, 3.6, 0), (.68, 4.0, .02), (1.02, 4.32, .08), (1.5, 4.55, .2), (2.1, 4.71, .42), (2.8, 4.83, .68), (3.5, 4.92, .88), (4.15, 4.99, 1), (4.40, 5.03, 1), (4.48, 5.09, 1)]
    q = [loft([ring(*p) for p in under], w), loft([ring(4.48, 5.09, 1), ring(4.50, 5.12, 1), ring(4.50, 5.20, 1), ring(4.48, 5.23, 1)], g), loft([ring(4.48, 5.23, 1), ring(4.42, 5.31, 1), ring(4.30, 5.34, 1), ring(4.18, 5.31, 1), ring(4.10, 5.24, 1), ring(2.6, 5.17, .8), ring(.9, 5.08, .2), ring(.05, 5.06, 0)], w)]
    q += [box((.96, .035, .96), ((i - 3) * 1.02, 5.265 + .010 * max(abs(i - 3), abs(j - 3)), (j - 3) * 1.02), c, .006) for i in range(7) for j in range(7) if (i, j) != (3, 3) and not (abs(i - 3) == 3 and abs(j - 3) == 3)]
    far = [loft([ring(*p)[::4] for p in (under[2], under[5], under[8], under[10], under[13], (4.48, 5.09, 1))], w), loft([ring(4.5, 5.09, 1)[::4], ring(4.5, 5.26, 1)[::4]], g), loft([ring(4.5, 5.26, 1)[::4], ring(.05, 5.24, 0)[::4]], w), box((7.0, .03, 7.0), (0, 5.29, 0), c, 0)]
    F.make('petal', q, (0, 0), 768, far, room=dict(cells=.6), angle=50)


# ---- the store: bays of 3 m, 3.6 high under the shell; its corners round, 3 m across ----
def bays():
    w, s = clean('frame', WHITE, .25, .3), clean('sill', (.33, .345, .35), .35, .3, metal=.6); H = 3.6
    F.make('ecowall', [box((3, .16, .16), (0, .08, -.02), s, .015), box((3, .10, .14), (0, H - .05, -.02), w, .01), box((3, .05, .09), (0, 2.72, -.02), w, .008)] + [box((.065, H - .2, .11), (x, H / 2, -.02), w, .012) for x in (-1.4675, 0)] , (1792, 256), 256, [box((3, .16, .1), (0, .08, 0), s, 0), box((3, .1, .1), (0, H - .05, 0), w, 0), box((.07, H, .1), (-1.46, H / 2, 0), w, 0)])
    t = words('eopen', [('OPEN', 0, .02, .085), ('day and night', 0, -.065, .038)], .46, .24, 256); n = clean('esticker', LIME, .2, .01, .05, marks=lambda k: [(stamp(k, t, (.72, 1.45), (.46, .24)), (.82, .83, .80))]); r = clean('erubber', DARK, .6, .2)
    q = [box((3, .10, .14), (0, H - .05, -.02), w, .01), box((3, .20, .20), (0, 2.62, .01), w, .03, None, 2), box((.30, .07, .05), (0, 2.62, .125), r, .015), box((3, .03, .5), (0, .015, .05), s, .006)] + [box((.065, H - .1, .11), (x, H / 2, -.02), w, .012) for x in (-1.4675,)]
    for x in sides: q += [box((.05, 2.46, .04), (x * e, 1.27, -.03), s, .008) for e in (.045, 1.385)] + [box((1.36, .06, .04), (x * .715, y, -.03), s, .008) for y in (.07, 2.48)] + [box((.026, .7, .05), (x * .13, 1.1, .02), s, .012)]
    q.append(box((.46, .24, .006), (.72, 1.45, -.022), n, .002)); F.make('ecodoor', q, (1792, 0), 256, [box((3, .1, .1), (0, H - .05, 0), w, 0), box((3, .2, .2), (0, 2.62, .01), w, 0)], room=dict(esticker=2.4))
    # a quarter round of radius 3, its middle at 0, 0, from straight ahead (+z) to the right (+x)
    arc = lambda R, y, n=10: [(R * math.sin(math.pi / 2 * i / n), y, R * math.cos(math.pi / 2 * i / n)) for i in range(n + 1)]
    def rail(m, R0, R1, y0, y1): a, b, c, d = arc(R1, y0), arc(R1, y1), arc(R0, y1), arc(R0, y0); return loft([list(p) for p in zip(a, b, c, d)], m)
    posts = lambda m: [box((.065, H - .2, .11), (3 * math.sin(a) - .02 * math.sin(a), H / 2, 3 * math.cos(a) - .02 * math.cos(a)), m, .012, R(math.degrees(a), 'Z')) for a in (math.pi / 6, math.pi / 3)]
    F.make('ecocorner', [rail(s, 2.90, 3.06, 0, .16), rail(w, 2.91, 3.05, H - .10, H), rail(w, 2.935, 3.025, 2.695, 2.745)] + posts(w), (1792, 512), 256, [rail(s, 2.9, 3.06, 0, .16), rail(w, 2.91, 3.05, H - .1, H)])


# the shell's edge over the glass: a soft white lip that leans out 1.2 m, a lime line drawn along it
LIP = [(-.30, 3.60), (.90, 3.60), (1.05, 3.62), (1.16, 3.68), (1.22, 3.77)], [(1.22, 3.77), (1.235, 3.83), (1.235, 3.90), (1.225, 3.96)], [(1.225, 3.96), (1.17, 4.12), (1.05, 4.28), (.86, 4.42), (.60, 4.52), (.30, 4.57), (.0, 4.56), (-.10, 4.50), (-.12, 4.36), (-.30, 4.34)]
def lip():
    w, g = clean('lip', WHITE, .16, .01, .3, wash=.35, under=True), clean('lipband', LIME, .14, .01, .1)
    for name, at, px, put, n in (('ecolip', (1792, 1024), 256, lambda z, y, i: ((i - .5) * 3, y, z), 1), ('ecolipround', (1280, 1536), 512, lambda z, y, i: ((3 + z) * math.sin(math.pi / 2 * i / 10), y, (3 + z) * math.cos(math.pi / 2 * i / 10)), 10)):
        q = [loft([[put(*p, i) for p in run] for i in range(n + 1)], m, closed=False) for run, m in zip(LIP, (w, g, w))]; few = [LIP[0][0], LIP[0][2], LIP[0][4]], LIP[1][::3], [LIP[2][0], LIP[2][2], LIP[2][5], LIP[2][9]]; m_ = max(1, n // 4)
        F.make(name, q, at, px, [loft([[put(*p, i * n / m_) for p in run] for i in range(m_ + 1)], m, closed=False) for run, m in zip(few, (w, g, w))], ground=False)


def walls():
    w, d = wood('slat'), clean('slatback', (.045, .040, .036), .8); q = [box((3, 3.6, .04), (0, 1.8, -.06), d, 0)] + [box((.075, 3.52, .045 + .03 * (i % 3 == 0)), (-1.44 + i * .12, 1.80, .0), w, .006) for i in range(25)]; F.make('ecoslats', q, (768, 1536), 512, [box((3, 3.6, .08), (0, 1.8, -.02), w, 0)])
    m, l, t = moss('felt'), green('hanging'), clean('trough', WHITE, .25); spots = []
    for i in range(820):
        x, y = -1.42 + 2.84 * rnd(i), .42 + 3.05 * rnd(i, 7.7); lump = .10 + .10 * math.sin(x * 3.1 + 1) * math.sin(y * 2.3) + .05 * rnd(i, 3.3); a = (rnd(i, 5.1) - .5) * 1.7; spots.append(((x, y, lump * .8), (math.sin(a), -math.cos(a), .45), (.25 * math.sin(a), .55, 1), .13 + .15 * rnd(i, 9.1), .08 + .07 * rnd(i, 4.4)))
    F.make('ecogreen', [box((3, 3.55, .05), (0, 1.8, -.03), m, 0), leaves(spots, l), box((3, .34, .30), (0, .17, .08), t, .03, None, 2)], (768, 0), 512, [box((3, 3.2, .14), (0, 1.95, .03), l, 0), box((3, .34, .3), (0, .17, .08), t, 0)])
    b, spots = green('tuft', (.09, .19, .03), (.32, .46, .08)), []
    for i in range(46):
        x, z = -1.4 + 2.8 * rnd(i), -1.4 + 2.8 * rnd(i, 6.1); h = .16 + .24 * rnd(i, 3.7)
        for j in range(7): a = j * .9 + 6 * rnd(i, 2.2); spots.append(((x + .03 * math.cos(a), .06, z + .03 * math.sin(a)), (math.cos(a) * .75, 1, math.sin(a) * .75), (-math.cos(a), 1.2, -math.sin(a)), h * (.7 + .5 * rnd(i * 7 + j)), .045))
    F.make('ecoroof', [box((3, .12, 3), (0, .0, 0), moss('sedum'), 0), leaves(spots, b, True)], (1280, 1024), 512, [box((3, .16, 3), (0, .02, 0), 'sedum', 0)], ground=False)


def floors():
    F.make('ecotile', [box((3, .04, 3), (0, -.02, 0), paving('tiles', (.60, .605, .58), .60, .005, .24, .05), 0)], (512, 768), 256, [box((3, .04, 3), (0, -.02, 0), 'tiles', 0)], ground=False)
    F.make('ecopave', [box((3, .10, 3), (0, -.05, 0), paving('plates', (.47, .455, .42), 1.5, .010, .62, .22), 0)], (512, 1024), 256, [box((3, .10, 3), (0, -.05, 0), 'plates', 0)], ground=False)


# ---- in the store ----
def shelf():
    s, g, e, top = clean('rack', (.60, .61, .59), .4), goods('packets'), clean('rackedge', LIME, .25), clean('racktop', WHITE, .25); q = [box((2.4, .14, .86), (0, .07, 0), s, .01), box((2.4, 1.36, .05), (0, .80, 0), s, 0), box((2.44, .20, .10), (0, 1.56, 0), clean('rackhead', LEAF, .2, marks=lambda k: [(stamp(k, words('fresh', [('fresh today', 0, -.055, .12)], 1.0, .20, 512), (0, 1.56), (1.0, .20)), (.80, .82, .76))]), .02, None, 2)] + [box((.04, 1.5, .8), (x * 1.2, .79, 0), s, .01) for x in sides]
    n = 0
    for z in sides:
        for j, y in enumerate((.16, .50, .84, 1.16)):
            deep = .40 - .05 * j; q += [box((2.36, .02, deep), (0, y, z * deep / 2), s, 0), box((2.36, .045, .012), (0, y + .01, z * (deep + .003)), e, .002)]; x = -1.12
            while x < 1.06:
                t = .10 + .10 * rnd(n); h = .13 + .14 * rnd(n, 3.1); q.append(box((t, h, .12), (x + t / 2, y + .012 + h / 2, z * (deep - .075)), g, 0, R(8 * (rnd(n, 8.8) - .5), 'X')) if rnd(n, 5.5) > .35 else rod(t * .45, h, (x + t / 2, y + .012 + h / 2, z * (deep - .075)), g, 6, e=.012)); x += t + .012; n += 1
    F.make('ecoshelf', q, (768, 512), 512, [box((2.4, 1.5, .5), (0, .79, 0), s, 0)] + [box((.44, .22, .30 - .04 * j), (-.94 + i * .47, .16 + .34 * j + .13, z * (.22 - .02 * j)), g, 0) for i in range(5) for j in range(4) for z in sides] + [box((2.44, .2, .1), (0, 1.56, 0), 'rackhead', 0)], room=dict(rackhead=1.6, packets=1.3))


def cooler():
    c, s, g = clean('chill', WHITE, .3), clean('chilldark', (.05, .055, .058), .3), goods('bottles'); q = [box((3, .22, .72), (0, .11, -.36), s, .01), box((3, .34, .74), (0, 2.27, -.36), clean('chillhead', SKY, .18, marks=lambda k: [(stamp(k, words('cold', [('cold & clear', 0, -.075, .17)], 1.6, .3, 512), (0, 2.27), (1.6, .3)), (.82, .84, .83))]), .02, None, 2), box((3, 1.9, .04), (0, 1.16, -.70), c, 0)] + [box((.05, 1.9, .70), (x * 1.475, 1.16, -.36), s, 0) for x in sides]; n = 0
    for i in range(4):
        X = -1.125 + i * .75; q += [box((.045, 1.88, .05), (X + x * .352, 1.16, .0), s, .008) for x in sides] + [box((.70, .045, .05), (X, y, .0), s, .008) for y in (.245, 2.075)] + [box((.02, .55, .04), (X + .30, 1.15, .045), c, .008)]
        for y in (.30, .66, 1.02, 1.38, 1.74):
            q.append(box((.70, .02, .5), (X, y - .012, -.34), c, 0)); kind = rnd(i * 5 + round(y * 10)); t = .088 if kind > .4 else .070; h = .27 if kind > .4 else .16
            for j in range(int(.66 / t)): x = X - .33 + t * (j + .5); q.append(turned([(0, 0), (t * .42, 0), (t * .42, h * .62), (t * .16, h * .88), (t * .16, h), (0, h)] if kind > .4 else [(0, 0), (t * .42, 0), (t * .42, h), (0, h)], (x, y, -.13 - .02 * rnd(n)), g, 6)); n += 1
    F.make('ecocooler', q, (1280, 0), 512, [box((3, 2.2, .5), (0, 1.1, -.45), s, 0)] + [box((.33, .24, .20), (-1.31 + i * .375, .42 + .36 * j, -.20), g, 0) for i in range(8) for j in range(5)] + [box((3, .34, .74), (0, 2.27, -.36), 'chillhead', 0)], room=dict(chillhead=1.5, bottles=1.3))


def counter():
    t, w, d, s, l = wood('front'), clean('worktop', WHITE, .15), clean('till', DARK, .25), clean('brew', STEEL, .25, metal=.8), clean('cup', LIME, .3); q = [box((3.2, .10, .66), (0, .05, -.02), d), box((3.12, .78, .62), (0, .49, -.05), d, 0), box((3.3, .06, .80), (0, .93, 0), w, .02, None, 2)] + [box((.115, .80, .03), (-1.53 + i * .1275, .50, .28), t, .006) for i in range(25)]
    q += [box((.36, .26, .03), (-.9, 1.16, .02), d, .012, R(-18, 'X')), box((.10, .14, .10), (-.9, 1.02, .0), d, .02), box((.10, .16, .07), (-.55, 1.03, .22), d, .015, R(-30, 'X')), box((.62, .60, .46), (.85, 1.27, -.06), s, .03, None, 3), box((.50, .20, .03), (.85, 1.40, .175), d, .01), box((.50, .03, .22), (.85, 1.00, .20), d, .006)] + [rod(.02, .10, (.85 + x * .12, 1.24, .20), s, 8) for x in sides]
    q += [turned([(0, 0), (.032, 0), (.043, .11), (.036, .11), (.03, .01), (0, .01)], (.32 + .10 * (i % 2), .96 + .02 * (i // 2) * 2, .05 + .1 * (i % 3 == 0)), l, 10) for i in range(8)] + [turned([(0, 0), (.15, 0), (.17, .10), (.155, .10), (.14, .02), (0, .02)], (-.1, .96, .1), t, 16)] + [turned([(0, 0), (.03, .01), (.042, .04), (.03, .07), (0, .075)], (-.1 + .07 * math.cos(i * 1.3), .985 + .03 * (i > 4), .1 + .07 * math.sin(i * 1.3)), goods('fruit') if i == 0 else 'fruit', 8) for i in range(7)]
    F.make('ecocounter', q, (1280, 512), 512, [box((3.2, .92, .66), (0, .46, 0), 'front', 0), box((3.3, .06, .8), (0, .93, 0), w, 0), box((.62, .6, .46), (.85, 1.27, -.06), s, 0)])


# ---- at the kerb: a pump with a leaf's back, a charging post, a bowl of green, the tall sign ----
def pump():
    w, g, d, s, r = clean('pcase', WHITE, .16, .5), clean('pleaf', LIME, .14, .5), clean('pface', DARK, .10, .2, .2), clean('psteel', STEEL, .25, metal=.9), rubber('phose', .3); t = words('peco', [('sundew', 0, -.05, .13)], .62, .22, 512); lab = clean('plabel', LIME, .16, .01, .1, marks=lambda k: [(stamp(k, t, (0, 1.86), (.62, .22)), (.82, .84, .80))])
    q = [plate(rounded(-.40, .10, .40, 2.02, .16, 6), .44, w, .03, 3, 'z'), box((.92, .12, .60), (0, .06, 0), s, .02, None, 2), plate(rounded(-.36, 1.72, .36, 1.99, .10, 5), .47, lab, .008, 2, 'z')] + [plate([(x * .40, .12), (x * .56, .30), (x * .60, 1.2), (x * .50, 1.95), (x * .40, 2.10)], .30, g, .03, 3, 'z') for x in sides]
    for z in sides:
        q += [plate(rounded(-.27, 1.18, .27, 1.62, .05, 4), .02, d, .004, 1, 'z', z * .226)] + [box((.14, .10, .02), (-.18 + i * .18, 1.06, z * .226), d if i != 1 else g, .01) for i in range(3)] + [box((.50, .30, .03), (0, .55, z * .222), s, .012), box((.09, .05, .03), (.0, .92, z * .228), d, .008)]
    for x in sides:
        for z in sides: q += [box((.06, .22, .10), (x * .60, 1.18, z * .08), d, .02, None, 2), tube([(x * .62, 1.22, z * .08), (x * .69, 1.12, z * .08), (x * .69, 1.00, z * .10)], .016, s, 8, .03, 3), tube([(x * .60, 1.08, z * .08), (x * .66, .60, z * .13), (x * .67, .28, z * .20), (x * .60, .40, z * .24), (x * .55, 1.0, z * .19), (x * .53, 1.75, z * .10)], .017, r, 7, .16, 5)]
    F.make('ecopump', q, (768, 1024), 512, [box((.8, 1.9, .44), (0, 1.06, 0), w, 0), box((.74, .27, .47), (0, 1.86, 0), lab, 0)] + [box((.16, 1.8, .3), (x * .48, 1.05, 0), g, 0) for x in sides], room=dict(plabel=1.8, pface=1.3))


def charger():
    w, g, d, r = clean('ccase', WHITE, .16, .4), clean('cleaf', LIME, .14, .3), clean('cface', DARK, .10, .1, .15), rubber('ccable', .3); q = [plate(rounded(-.26, .0, .26, 1.92, .25, 8), .26, w, .035, 3, 'z'), plate(rounded(-.275, .30, .275, 1.90, .26, 8), .10, g, .02, 2, 'z', -.06), plate(rounded(-.18, 1.12, .18, 1.70, .16, 7), .02, d, .004, 1, 'z', .134), box((.70, .06, .44), (0, .03, 0), clean('cfoot', (.42, .41, .39), .7), .015)]
    q += [turned([(0, 0), (.055, 0), (.06, .03), (.05, .07), (0, .075)], (0, .86, .13), d, 14, 'z'), tube([(0, .86, .20), (0, .74, .27), (.10, .42, .26), (.27, .22, .20), (.40, .42, .12), (.34, .95, .04), (.25, 1.30, .02)], .021, r, 8, .14, 5)]; F.make('ecocharger', q, (0, 1280), 512, [box((.5, 1.88, .26), (0, .95, 0), w, 0), box((.36, .58, .02), (0, 1.41, .14), d, 0)])


def planter():
    w, l = clean('bowl', WHITE, .2, .3), green('bowlgreen', (.10, .27, .03), (.40, .60, .08)); spots = []
    for i in range(150): a = i * 2.39996; r = .62 * math.sqrt(rnd(i)); up = 1.3 - r * 1.1; spots.append(((r * math.cos(a), .50, r * math.sin(a)), (math.cos(a) * (.25 + r), up, math.sin(a) * (.25 + r)), (-math.cos(a) * .6, 1, -math.sin(a) * .6), .34 + .5 * rnd(i, 4.1), .08 + .06 * rnd(i, 3.9)))
    F.make('ecobowl', [turned([(0, 0), (.42, 0), (.50, .05), (.70, .32), (.78, .50), (.77, .55), (.71, .55), (.66, .47), (0, .47)], (0, 0, 0), w, 28), turned([(0, .0), (.67, .0)], (0, .49, 0), moss('soil'), 20), leaves(spots, l, True)], (512, 1280), 256, [turned([(.42, 0), (.78, .5), (0, .55)], (0, 0, 0), w, 10), turned([(.6, 0), (.75, .3), (0, .55)], (0, .5, 0), l, 8)])


def totem():
    """9.4 m: a white blade that leans into a leaf's tip; its lit faces are the place's own (eco.js: y 6.3 the mark, 4.6 the word, 2.6 the prices)."""
    w, g, s = clean('blade', WHITE, .16, .8, wash=.3), clean('bladeleaf', LIME, .14, .8), clean('bladefoot', (.42, .41, .39), .7); edge = [(-1.15, .25), (1.15, .25), (1.22, 3.0), (1.20, 6.0), (1.02, 7.6), (.55, 8.7), (-.10, 9.4), (-.72, 8.75), (-1.08, 7.6), (-1.20, 6.0), (-1.22, 3.0)]
    q = [plate(edge, .34, w, .06, 3, 'z'), plate([(1.17, .25), (1.36, 1.2), (1.44, 3.4), (1.38, 6.0), (1.16, 7.7), (.66, 8.85), (-.10, 9.55), (.50, 8.6), (.98, 7.5), (1.16, 6.0), (1.18, 3.0)], .46, g, .05, 3, 'z'), box((3.0, .30, 1.1), (0, .15, 0), s, .05, None, 2), plate(rounded(-.95, 1.55, .95, 3.65, .14, 5), .37, clean('bladeboard', DARK, .12, .01, .15), .01, 1, 'z')]
    F.make('ecototem', q, (0, 768), 512, [plate(edge, .34, w, 0, 1, 'z'), plate([(1.17, .25), (1.42, 3.4), (1.16, 7.7), (-.10, 9.55), (.98, 7.5), (1.18, 3.0)], .42, g, 0, 1, 'z'), box((3, .3, 1.1), (0, .15, 0), s, 0)])


# ---- the word as outlines, for eco.js to cut in light: x across from its middle, y up from its foot, a small letter 1 high ----
def word():
    out = {}
    for t in ('sundew', 'fernway', 'rainleaf', '24 h', 'fuel', 'charge', '1.49', '0.39'):
        c = bpy.data.curves.new('w', 'FONT'); c.body = t; c.align_x = 'CENTER'; c.offset = .012; c.space_character = .98; o = bpy.data.objects.new('w', c); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update(); q = o.to_curve(bpy.context.evaluated_depsgraph_get()); runs = []
        for s in q.splines:
            b = s.bezier_points; n = len(b); pts = []
            for i in range(n):
                p, r = b[i], b[(i + 1) % n]; m = 1 if (p.handle_right - p.co).cross(r.co - p.co).length < 1e-5 and (r.handle_left - r.co).cross(p.co - r.co).length < 1e-5 else 4
                for j in range(m): u = j / m; v = 1 - u; z = p.co * v ** 3 + p.handle_right * 3 * v * v * u + r.handle_left * 3 * v * u * u + r.co * u ** 3; pts.append((round(z.x / .53, 3), round(z.y / .53, 3)))
            runs.append(pts)
        out[t] = runs; bpy.data.objects.remove(o)
    if not os.environ.get('HUB_LOOK'): return
    import json; open(os.path.join(os.environ['HUB_LOOK'], 'words.json'), 'w').write(json.dumps(out, separators=(',', ':')))
    print('MADE words', {k: sum(map(len, v)) for k, v in out.items()}, flush=True)


for n, job in dict(petal=petal, bays=bays, lip=lip, walls=walls, floors=floors, shelf=shelf, cooler=cooler, counter=counter, pump=pump, charger=charger, planter=planter, totem=totem, word=word).items():
    if not ONLY or n in ONLY: job()
if F.nodes: F.write()
