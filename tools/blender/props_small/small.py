# tools/blender/props_small/small.py: THE SMALL THINGS PEOPLE LEFT, near and far, and the one sheet of pictures they share. app/home/world/props/shapes.js stands them.
#   node tools/hub-assets.cjs props_small        writes small.glb, small_c.dds, small_n.dds        (with HUB_LOOK=<folder> also the sheet as .png, for the eye)
# Three are scans (fetch.json), made light; the rest is made here. Blender's -y is the front. Where two nodes make one thing (a barrel and its lid) they stand on the same origin.
import math, os, sys, traceback
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector
import hubkit as hk
from hubkit import Look

out, dl = hk.args()[:2]
hk.reset(); sheet = hk.Sheet(2048); nodes = []
T, R = Matrix.Translation, lambda deg, axis: Matrix.Rotation(math.radians(deg), 4, axis)

# ---- what they are made of ----
RUST = ((.075, .028, .014), (.24, .088, .032))


def rusted(k, fine): return k.mix(RUST[0], RUST[1], k.step(.34, .70, k.add(k.mul(k.noise(8, 5), .72), k.mul(fine, .28))))


def drum(name, inside=False):
    k = Look(name); x, y, z = k.xyz(); big, mid, fine = k.noise(3.1, 6), k.noise(13, 5), k.noise(75, 4); op, ed = k.open(.14), k.edge(.007)
    if inside: rust = 1.0
    else:   # it rusts from its seams and from below: the hoops, both rims, the foot; the middle of a side keeps its paint longest
        seam = k.add(*[k.step(.034, .006, k.do('ABSOLUTE', k.add(z, -h))) for h in (.012, .293, .587, .868)]); rust = k.step(.585, .635, k.add(k.mul(big, .5), k.mul(mid, .42), k.mul(seam, .10), k.mul(ed, .07), k.mul(k.less(op), .15), k.mul(k.step(.24, 0, z), .13)))
    runs = k.step(.47, .7, k.noise(1, 4, k.at((13, 13, .8)))); chalk = k.step(.5, .75, k.noise(6, 6))
    sky = k.step(.3, .9, k.node('SeparateXYZ', [k.node('NewGeometry', out='Normal')], out=2)); grey = k.mul(k.add(.37, k.mul(mid, .16), k.mul(chalk, .1), k.mul(k.step(.15, .85, z), .09), k.mul(sky, .14)), k.less(k.mul(runs, .3)));   # bleached from above
    scratch = k.step(.72, .76, k.noise(1, 3, k.at((60, 60, 9)))); grey = k.add(grey, k.mul(scratch, .12))
    c = k.mix(k.grey(grey), k.shade(rusted(k, fine), .55 if inside else 1.0), rust); c = k.shade(c, k.add(.3, k.mul(op, .7)))
    return k.out(c, k.add(k.mul(rust, .38), .44, k.mul(fine, .1)), k.less(rust) if not inside else 0.0, k.add(k.mul(rust, k.add(-.0007, k.mul(fine, .0012))), k.mul(k.noise(5, 2), .006)), .004).name


def wood(name, tones=((.105, .066, .040), (.36, .27, .185)), nails=None, stain=0.0, painted=True, stencil=None):
    """Boards that have been out for years. The layer 'Grain' runs along each board in metres. nails: (sockets' maker) -> metres to the nearest nail. stencil: the same -> 0 to 1."""
    k = Look(name); one = k.part(); g = lambda sx, sy: k.at((sx, sy, 1), one, 'Grain')
    long, hair = k.noise(1, 5, g(2.2, 46)), k.noise(1, 4, g(5, 330), .7); knots = k.step(.13, .03, k.cells(1, g(1.6, 5.5))); crack = k.step(.655, .70, k.noise(1, 3, g(1.3, 90)))
    tone = k.add(k.mul(long, .75), k.mul(hair, .35), k.mul(k.add(one, -.5), .28), k.mul(knots, -.25)); c = k.mix(tones[0], tones[1], k.step(.28, .82, tone)); op, ed = k.open(.1), k.edge(.004)
    c = k.mix(c, (.40, .33, .25), k.mul(ed, .45)); c = k.mix(c, (.02, .013, .009), k.mul(crack, .85)); height = k.add(k.mul(long, .0012), k.mul(hair, .0006), k.mul(crack, -.0025))
    if stain: c = k.mix(c, (.03, .02, .014), k.mul(k.step(.56, .62, k.noise(3.4, 4)), stain))
    if stencil is not None: c = k.mix(c, (.045, .017, .012), k.mul(stencil(k), k.step(.62, .44, k.add(k.mul(k.noise(11, 5), .6), k.mul(hair, .4))), .85))
    if nails is not None: d = nails(k); c = k.mix(c, (.10, .035, .016), k.mul(k.step(.028, .004, d), .55)); c = k.mix(c, (.035, .024, .02), k.step(.0058, .0046, d)); height = k.add(height, k.mul(k.step(.0075, .004, d), -.0012))
    worn = k.add(k.mul(k.noise(9, 6), .55), k.mul(hair, .45), k.mul(ed, .2), k.mul(crack, .5)); paint = k.step(.62, .56, worn) if painted else 0.0
    return k.out(k.shade(c, k.add(.22, k.mul(op, .78))), k.add(.72, k.mul(hair, .25)), paint, height, .003)


def metal(name, c, rough, rust=.5, oil=0.0, bump=.0006, paint=0.0, bare=0.0):
    """Cast or pressed metal. rust 0 to 1; oil: black grease in its corners. bare: how much it shines as metal does."""
    k = Look(name); big, mid, fine = k.noise(5, 6), k.noise(22, 5), k.noise(130, 3); op, ed = k.open(.07), k.edge(.004); r = k.step(.74 - .3 * rust, .84 - .3 * rust, k.add(k.mul(big, .5), k.mul(mid, .5), k.mul(ed, .06)))
    b = k.mix(tuple(v * .6 for v in c), tuple(v * 1.3 for v in c), mid); b = k.mix(b, tuple(min(1, v * 1.7) for v in c), k.mul(ed, .5)); b = k.mix(b, rusted(k, fine), r)
    if oil: b = k.mix(b, (.012, .009, .007), k.mul(k.step(.95, .4, k.add(op, k.mul(k.add(mid, -.5), .7))), oil))
    return k.out(k.shade(b, k.add(.25, k.mul(op, .75))), k.add(rough, k.mul(r, .85 - rough)), k.mul(k.less(r), paint) if paint else 0.0, k.add(k.mul(fine, bump), k.mul(r, k.mul(fine, .0008))), .003, k.mul(k.less(r), bare) if bare else 0.0)


def rubber(name):
    k = Look(name); f = k.noise(90, 3); return k.out(k.shade(k.mix((.016, .015, .014), (.05, .044, .037), k.step(.4, .75, k.noise(16, 5))), k.add(.3, k.mul(k.open(.05), .7))), .82, 0.0, k.mul(f, .0004), .002)


# ---- parts ----
def board(size, at, mat, turn=None, warp=.0):
    """A plain board: its edges are rounded in the picture. Its longest side is the grain's."""
    l = sorted(range(3), key=lambda i: -size[i]); v = [Vector(((i & 1) - .5, (i >> 1 & 1) - .5, (i >> 2 & 1) - .5)) for i in range(8)]; fs = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
    pts = [Vector(p[i] * size[i] for i in range(3)) for p in v]; m = T(at) @ (turn or Matrix()); ob = hk.mesh(pts, fs, mat); g = ob.data.uv_layers.new(name='Grain').data; seed = (at[0] * 3.1 + at[1] * 5.7 + at[2] * 7.3)
    for f in ob.data.polygons:
        n = max(range(3), key=lambda i: abs(f.normal[i])); a, b = [i for i in l if i != n]
        for li in f.loop_indices: p = pts[ob.data.loops[li].vertex_index]; g[li].uv = (p[a], p[b] + n * .31 + seed)
    ob.data.transform(m); return ob


def grained(ob):
    """What is no board has the layer all the same, or the parts do not join."""
    if 'Grain' not in ob.data.uv_layers: ob.data.uv_layers.new(name='Grain')
    ob.data.uv_layers.active = ob.data.uv_layers['UVMap']; return ob


def shrunk(ob, k):
    """Less room on the sheet for what is seldom looked at."""
    for l in ob.data.uv_layers['UVMap'].data: l.uv *= k


def whole(name, parts, angle=40): return hk.shade(hk.join(name, [grained(p) for p in parts]), angle)
def turned(profile, sides, mat, m=None, angle=None): return hk.lathe(profile, sides, mat, m)
def tube(path, r, mat, sides=7): return hk.tube(path, r, sides, mat)


def keep(near, far):
    """Both go into the file, on one material."""
    far.name = far.data.name = near.name + '_far'
    for o in (near, far): nodes.append(o)


# ---- the barrel: a drum with two hoops rolled into it, its lid a node of its own, for some have lost it ----
def barrel():
    side = turned([(0, .022), (.276, .022), (.279, .0), (.292, .0), (.295, .012), (.288, .026), (.288, .268), (.301, .283), (.301, .303), (.288, .318), (.288, .562), (.301, .577), (.301, .597), (.288, .612), (.288, .854), (.295, .868), (.292, .88), (.281, .88)], 22, drum('drum'))
    deep = turned([(.281, .88), (.279, .855), (.281, .03), (0, .03)], 22, drum('drum_in', True)); shrunk(deep, .5); lid = whole('barrel_lid', [turned([(.2815, .862), (0, .862)], 22, 'drum'), turned([(.036, .858), (.036, .874), (0, .874)], 8, 'drum', T((.17, 0, 0))), turned([(.02, .858), (.02, .872), (0, .872)], 7, 'drum', T((-.19, .02, 0)))], 50)
    ob = whole('barrel', [side, deep], 50); hk.roughen(ob, .010, .33, lambda p: 1 if abs(p.z - .44) < .40 else .25)
    sheet.bake(ob, (768, 0), 768); sheet.bake(lid, (1536, 0), 256, near=(ob,), ground=False)
    keep(ob, hk.shade(hk.plain_uv(turned([(.29, 0), (.29, .88), (0, .875)], 9, 'drum'), ob), 50)); keep(lid, hk.plain_uv(turned([(.27, .874), (0, .876)], 6, 'drum'), lid))


# ---- the crate: four boards a side with daylight between them, a post at each corner; its lid a node of its own ----
def crate():
    W, H, D = .9, .7, .7; k = [-1, 1]
    def nails(l): # two in each board at each corner post, on all four sides
        x, y, z = l.xyz(); up = l.do('SUBTRACT', l.do('PINGPONG', l.add(z, -.02), .086), .043); up = l.do('ABSOLUTE', up); up = l.do('MINIMUM', up, 9.0)
        a = l.do('ABSOLUTE', l.add(l.do('ABSOLUTE', x), -(W / 2 - .032))); b = l.do('ABSOLUTE', l.add(l.do('ABSOLUTE', y), -(D / 2 - .032))); flat = l.do('MINIMUM', a, b); return l.do('SQRT', l.add(l.mul(flat, flat), l.mul(up, up)))
    def sun(l): # the sign the desert's own car maker put on what it sent: a low sun of upright bars, front and back
        x, y, z = l.xyz(); up = l.add(z, -.235); disc = l.step(.232, .226, l.do('SQRT', l.add(l.mul(x, x), l.mul(up, up)))); bars = l.step(.0085, .0115, l.do('PINGPONG', l.add(x, .0), .0265)); return l.mul(disc, bars, l.step(-.002, .002, up), l.step(D / 2 - .03, D / 2 - .025, l.do('ABSOLUTE', y)))
    m = wood('crate', nails=nails, stencil=sun).name; parts = []
    for i in range(4):
        z = .02 + .08 + i * .172
        for s in k: j = .006 * math.sin(i * 7 + s * 3); parts += [board((W - .004, .02, .158), (j, s * (D / 2 - .01), z), m, R(.5 * math.sin(i * 5 + s), 'Y')), board((.02, D - .044, .158), (s * (W / 2 - .01), 0, z), m, R(.5 * math.sin(i * 3 + s), 'X'))]
    for a in k:
        for b in k: parts.append(board((.055, .045, H - .03), (a * (W / 2 - .05), b * (D / 2 - .044), H / 2 - .005), m))
    for i in range(4): parts.append(board((W - .05, .15, .018), (0, -.26 + i * .172, .03), m))
    for s in k: parts.append(board((.07, D - .01, .022), (s * .36, 0, .011), m))
    ob = whole('crate', parts, 30); lid = [board((W + .01, .165, .02), (.004 * math.sin(i * 9), -.265 + i * .1765, H + .008), m, R(.6 * math.sin(i * 4), 'Z')) for i in range(4)] + [board((.06, D - .03, .02), (s * .33, 0, H + .028), m) for s in k]
    lid = whole('crate_lid', lid, 30); sheet.bake(ob, (0, 768), 768); sheet.bake(lid, (1536, 256), 512, ground=False)
    f = board((W, D, H - .02), (0, 0, H / 2 - .01), m); g = board((W, D, .03), (0, 0, H + .012), m); keep(ob, hk.plain_uv(f, ob)); keep(lid, hk.plain_uv(g, lid))


# ---- the table: four planks on two crossed trestles, a rail between them ----
def table():
    m = wood('bench', ((.085, .052, .031), (.31, .225, .15)), stain=.8).name; parts = [board((1.5 - .012 * (i % 2), .178, .035), (.004 * i, -.28 + i * .187, .7225), m) for i in range(4)]
    for s in (-.6, .6):
        a = math.degrees(math.atan2(.6, .7)); parts += [board((.045, .075, .93), (s - .023, 0, .352), m, R(a, 'X')), board((.045, .075, .93), (s + .023, 0, .352), m, R(-a, 'X')), board((.05, .70, .06), (s, 0, .675), m)]
    parts.append(board((1.24, .035, .08), (0, 0, .352), m)); ob = whole('table', parts, 30)
    for v in ob.data.vertices: v.co.z = max(0, v.co.z)
    sheet.bake(ob, (0, 1536), 512); keep(ob, hk.plain_uv(hk.join('f', [board((1.5, .74, .035), (0, 0, .7225), m)] + [board((.06, .06, .93), (s, 0, .352), m, R(t, 'X')) for s in (-.6, .6) for t in (40, -40)]), ob))


# ---- the folding chair: bent tube, and a seat and a back of woven tape ----
def chair():
    al = metal('tube', (.56, .56, .55), .38, .12, bump=.0001, bare=.8).name; k = Look('tape'); g = lambda a, b: k.at((a, b, 1), None, 'Grain'); u = k.node('SeparateXYZ', [g(1, 1)]); v = u.node.outputs[1]; u = u.node.outputs[0]
    a, b = (k.do('PINGPONG', q, .0275) for q in (u, v)); over = k.do('GREATER_THAN', k.mul(k.do('SINE', k.mul(u, math.pi / .055)), k.do('SINE', k.mul(v, math.pi / .055))), 0.0); gap = k.step(.0, .004, k.do('MINIMUM', a, b)); thread = k.do('SINE', k.mul(k.node('Mix', {0: over, 2: u, 3: v}), 2600.0))
    dirt = k.noise(7, 6); c = k.mul(k.add(.36, k.mul(dirt, .3), k.mul(thread, .03), k.mul(over, .04)), k.add(.25, k.mul(gap, .75)), k.add(.4, k.mul(k.open(.08), .6))); tape = k.out(k.grey(c), .78, .95, k.add(k.mul(gap, .0012), k.mul(over, .0008), k.mul(thread, .0001)), .003).name; parts = []
    for s in (-.27, .27):
        q = s * 1.075; parts += [tube(hk.fillet([(s, -.33, .012), (s, .26, .585), (s, .37, .90), (s * .9, .385, .905)], .05, 3), .0125, al), tube([(q, .34, .012), (q, -.25, .45)], .0125, al), tube(hk.fillet([(q, .27, .605), (q, -.24, .605), (q, -.27, .43)], .05, 3), .0125, al), board((.03, .27, .016), (q, -.06, .626), al), hk.lathe([(0, -.02), (.018, -.02), (.018, .02), (0, .02)], 6, al, T((q, -.02, .285)) @ R(90, 'Y'))]
    for p in ([(-.27, -.33, .012), (.27, -.33, .012)], [(-.29, .34, .012), (.29, .34, .012)], [(-.243, .385, .905), (.243, .385, .905)], [(-.27, -.27, .43), (.27, -.27, .43)], [(-.27, .22, .40), (.27, .22, .40)]): parts.append(tube(p, .0125, al, 6))
    sag = lambda x, y: -.028 * (1 - (x / .27) ** 2) * (1 - (y / .26) ** 2)
    def web(place, n=4):
        vs, fs = [], []
        for side in (0, 1):
            for j in range(n + 1):
                for i in range(n + 1): vs.append(place((i / n - .5) * .53, (j / n - .5) * .50, side))
        o = (n + 1) ** 2
        for j in range(n):
            for i in range(n): q = j * (n + 1) + i; fs += [(q, q + 1, q + n + 2, q + n + 1), (o + q, o + q + n + 1, o + q + n + 2, o + q + 1)]
        ob = hk.mesh(vs, fs, tape); g = ob.data.uv_layers.new(name='Grain').data; uv = ob.data.uv_layers['UVMap'].data
        for li, l in enumerate(ob.data.loops): i, j = l.vertex_index % o % (n + 1), l.vertex_index % o // (n + 1); g[li].uv = uv[li].uv = (i / n * .53, j / n * .50)
        return ob
    parts.append(web(lambda x, y, s: (x, y - .025, .418 - .06 * y + sag(x, y) - .006 * s))); parts.append(web(lambda x, y, s: (x, .255 + .345 * (y + .20) - .3 * sag(x, y) + .006 * s, .655 + y * .94)))
    ob = whole('chair', parts, 60); sheet.bake(ob, (1536, 1024), 512); f = [board((.53, .5, .015), (0, -.025, .40), tape), board((.53, .015, .5), (0, .32, .655), tape, R(-19, 'X'))]
    for s in (-.28, .28): f += [board((.024, .024, .84), (s, -.03, .30), al, R(46, 'X')), board((.024, .024, .74), (s, .045, .23), al, R(-53, 'X')), board((.024, .5, .024), (s, 0, .61), al)]
    keep(ob, hk.plain_uv(hk.join('f', f), ob))


# ---- an engine out of its car, on two pieces of timber: a four in line, its nose to the front ----
def engine():
    iron, ali, tin, blk, wd = metal('iron', (.085, .066, .054), .7, .8, .95).name, metal('ali', (.17, .165, .155), .55, .12, .9, .0009, bare=.35).name, metal('tin', (.095, .088, .08), .55, .75, .7).name, rubber('hose').name, wood('beam', stain=1.0, painted=False).name
    b = lambda s, at, m=iron, r=.012, t=None: hk.box(s, r, m, T(at) @ (t or Matrix()), 1); X = R(90, 'X'); Y = R(90, 'Y'); round_ = lambda p, n, at, m, t=X: hk.lathe(p, n, m, T(at) @ t)
    parts = [board((.62, .10, .09), (0, -.18, .045), wd, R(4, 'Z')), board((.60, .10, .09), (.02, .2, .045), wd, R(-7, 'Z')), b((.20, .50, .13), (0, 0, .155), tin, .03), b((.30, .56, .03), (0, 0, .225), iron, .006), b((.27, .54, .23), (0, 0, .35)), b((.25, .55, .11), (0, 0, .52), ali, .008), b((.17, .50, .07), (-.01, 0, .605), tin, .028)]
    for i in range(4): y = -.195 + i * .13; parts += [b((.012, .085, .15), (.138, y, .345), iron, .005), b((.012, .085, .15), (-.138, y, .345), iron, .005), tube(hk.fillet([(.12, y, .53), (.20, y, .52), (.235, y * .55, .43)], .04, 3), .021, iron, 7), tube(hk.fillet([(-.12, y, .54), (-.19, y, .56), (-.23, y, .56)], .03, 2), .019, ali, 7), tube(hk.fillet([(.05, y, .575), (.13, y, .64), (.10, -.16 + i * .015, .66), (-.05, -.30, .60)], .03, 2), .006, blk, 5), round_([(.012, 0), (.012, .05), (0, .05)], 6, (.055, y, .565), blk, Matrix())]
    parts += [tube(hk.fillet([(.235, -.11, .43), (.24, .05, .41), (.225, .12, .22), (.215, .19, .17)], .06, 3), .027, iron, 8), b((.075, .46, .075), (-.255, 0, .56), ali, .02), b((.10, .10, .09), (-.285, -.02, .635), ali, .012), round_([(.05, 0), (.05, .025), (.036, .03), (.036, .004)], 10, (-.285, -.02, .68), ali, Matrix())]
    parts += [round_([(0, 0), (.15, 0), (.185, .10), (.20, .115), (.20, .13), (.17, .13), (.14, .03), (0, .03)], 14, (0, .27, .335), ali, R(-90, 'X')), round_([(0, .02), (.10, .02), (.13, .05), (.13, .075), (0, .08)], 14, (0, .27, .335), iron, R(-90, 'X'))]
    f = -.285; parts += [b((.24, .02, .36), (0, f + .005, .39), ali, .006), round_([(0, .0), (.078, .0), (.083, .006), (.072, .016), (.083, .026), (.078, .034), (.03, .034), (.03, .044), (0, .044)], 14, (0, f, .245), iron), round_([(0, .0), (.055, .0), (.06, .006), (.05, .015), (.06, .024), (.055, .03), (0, .03)], 12, (-.02, f - .006, .44), iron), round_([(0, -.13), (.05, -.13), (.062, -.11), (.062, -.012), (.05, .002), (.03, .004), (.03, .012), (.036, .014), (.03, .02), (.036, .03), (0, .03)], 12, (.185, f + .012, .47), ali)]
    c = [Vector((0, 0, .245)), Vector((-.02, 0, .44)), Vector((.185, 0, .47))]; rad = [.078, .055, .034]; loop = []
    for i, (p, r) in enumerate(zip(c, rad)):   # the belt round the three wheels
        for d in range(0, 360, 20):
            q = p + Vector((math.cos(math.radians(d)), 0, math.sin(math.radians(d)))) * r; loop.append(q)
    from mathutils.geometry import convex_hull_2d
    hull = [loop[i] for i in convex_hull_2d([(q.x, q.z) for q in loop])]; n = len(hull); vs = [(q.x * s + mx * (1 - s), f - .008 - w * .014, q.z * s + mz * (1 - s)) for w in (0, 1) for s in (1.0, .955) for mx, mz in [(.05, .38)] for q in hull]; fs = []
    for i in range(n): j = (i + 1) % n; fs += [(i, 2 * n + i, 2 * n + j, j), (n + i, n + j, 3 * n + j, 3 * n + i), (i, j, n + j, n + i), (2 * n + i, 3 * n + i, 3 * n + j, 2 * n + j)]
    belt = hk.mesh(vs, fs, blk); bm = bmesh.new(); bm.from_mesh(belt.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(belt.data); bm.free(); hk.uv_box(belt); parts.append(belt)
    parts += [round_([(0, 0), (.042, 0), (.044, .01), (.044, .09), (.03, .10), (0, .10)], 11, (-.14, -.10, .30), tin, R(-90, 'Y')), round_([(0, -.10), (.036, -.10), (.036, .08), (.02, .10), (0, .10)], 10, (-.185, .17, .28), tin, X), round_([(.03, 0), (.036, .03), (.036, .06), (0, .065)], 9, (-.05, -.30, .55), blk, Matrix()), round_([(.032, 0), (.032, .012), (0, .016)], 9, (-.02, -.12, .635), tin, Matrix()), tube(hk.fillet([(-.04, f - .005, .50), (-.05, f - .06, .54), (-.12, f - .10, .56), (-.20, f - .09, .50)], .04, 3), .02, blk, 8)]
    ob = whole('engine', parts, 45); sheet.bake(ob, (768, 768), 768)
    keep(ob, hk.plain_uv(hk.shade(hk.join('f', [board((.29, .54, .47), (0, 0, .36), iron), board((.17, .5, .07), (0, 0, .61), tin), board((.12, .44, .10), (-.23, 0, .57), ali), board((.1, .4, .16), (.2, 0, .47), iron), hk.lathe([(0, 0), (.19, 0), (.19, .12), (0, .12)], 7, ali, T((0, .27, .335)) @ R(-90, 'X')), board((.62, .1, .09), (0, -.18, .045), wd), board((.6, .1, .09), (0, .2, .045), wd)]), 30), ob))


# ---- the scans, made light ----
def scan(name, folder, at, px, tris, far, frame, size, paint=None, turn=1):
    d = os.path.join(dl, folder); was = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(d, folder + '.gltf')); new = [o for o in bpy.data.objects if o not in was]; ms = [o for o in new if o.type == 'MESH']
    for o in ms: o.shape_key_clear(); o.data.transform(o.matrix_world); o.parent = None; o.matrix_world = Matrix()
    ob = hk.join(name, ms); [bpy.data.objects.remove(o) for o in new if o not in ms]; ob.data.transform(frame); p = np.array([v.co for v in ob.data.vertices]); lo, hi = p.min(0), p.max(0); s = np.array(size) / (hi - lo)
    for v in ob.data.vertices: v.co = [(v.co[i] - (lo[i] + hi[i]) / 2) * s[i] for i in range(2)] + [(v.co.z - lo[2]) * s[2]]
    for l in list(ob.data.uv_layers)[1:]: ob.data.uv_layers.remove(l)
    ob.data.uv_layers[0].name = 'UVMap'; ob.data.materials.clear(); ob.data.materials.append(hk.material('scan')); [ob.data.attributes.remove(a) for a in list(ob.data.color_attributes)]; have = hk.triangles(ob)
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bm.to_mesh(ob.data); bm.free()   # the file cuts it open along the seams of its pictures: thinned like that it tears
    f = ob.copy(); f.data = ob.data.copy(); bpy.context.scene.collection.objects.link(f)
    for o, n in ((ob, tris), (f, far)):
        if n < have: hk.modifier(o, 'DECIMATE', ratio=n / have)
        hk.shade(o, 60); sheet.onto(o, at, px) if o is f else None
    pic = lambda e: os.path.join(d, 'textures', f'{folder}_{e}_1k.jpg'); sheet.scan(ob, at, px, pic('diff'), pic('nor_gl'), pic('arm'), paint); keep(ob, f)


def redpaint(lin):
    """The scan's red is the paint: a grey of the same wear in its place."""
    k = np.clip((lin[:, :, 0] - 2.2 * lin[:, :, 1]) / np.maximum(lin[:, :, 0], .02) * 4 - .6, 0, 1); lum = lin @ np.array([.2126, .7152, .0722], np.float32); g = np.clip(.5 * lum / np.median(lum[k > .9]), 0, .95); return lin * (1 - k[..., None]) + g[..., None] * k[..., None], k


only = os.environ.get('HUB_ONLY', '').split()
jobs = dict(tyre=lambda: scan('tyre', 'old_tyre', (0, 0), 768, 1300, 260, R(90, 'X'), (.68, .68, .21), paint=lambda c: (np.clip(c * 1.5 + .004, 0, 1), np.zeros(c.shape[:2]))),
    barrel=barrel, crate=crate, engine=engine, chair=chair, table=table,
    jerrycan=lambda: scan('jerrycan', 'metal_jerrycan', (512, 1536), 512, 1500, 220, Matrix(), (.35, .17, .455), redpaint),
    rim=lambda: scan('rim', 'rusted_wheel_rim_01', (1024, 1536), 512, 1300, 240, R(90, 'X'), (.40, .40, .154)))
failed = []
for n, job in jobs.items():
    if only and n not in only: continue
    try: job(); print('MADE', n, flush=True)
    except Exception: failed.append(f'{n}: {traceback.format_exc(limit=-3)}')   # the others are still tried, so one run says all that is wrong
if failed: sys.exit('not made: ' + '\n'.join(failed))
one = hk.material('sheet')
for o in nodes:
    o.data.materials.clear(); o.data.materials.append(one)
    for f in o.data.polygons: f.material_index = 0
    for l in [l.name for l in o.data.uv_layers if l.name != 'UVMap']: o.data.uv_layers.remove(o.data.uv_layers[l])
sheet.write(os.path.join(out, 'small'), os.environ.get('HUB_LOOK')); hk.export_glb(nodes, os.path.join(out, 'small.glb'))
