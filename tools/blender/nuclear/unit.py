# tools/blender/nuclear/unit.py: ONE POWER UNIT. The domed hall, the square block round it, the turbine hall, the pipe bridge between them, the vent stack.
#   blender -b --factory-startup -P tools/blender/nuclear/unit.py -- app/home/world/assets/nuclear [rays]
# Writes unit.glb: nodes dome, aux, hall, steam, stack, each with its _far and its own ground centre; what the file carries is told in hubkit.py.
# Set together in the file's frame: dome and aux at one origin, steam 35 m behind it (z -35), hall 62 m behind it (z -62). The stack stands clear, anywhere.
# Angles are the file's, atan2(z, x): 90 is the front, 0 the right side, 180 the left, 270 the back.
import math, os, random, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.dont_write_bytecode = True
import bmesh
import hubkit as hk
from mathutils import Matrix, Vector

T = Matrix.Translation
PALE = 'concretepale'                                # a pour or a repair that dried lighter than its neighbours


# ---- cheap shapes ------------------------------------------------------------------------------------------------------------------------------------
# A wall frame: local x runs along the wall (to the right as you face it), -y points out of it, z up.

def wall(deg, x=0.0, y=0.0, z=0.0):
    return T((x, y, z)) @ hk.at(deg) @ hk.turned(z=90)


def round_wall(deg, r, z=0.0):
    return hk.at(deg, r, z) @ hk.turned(z=90)


def part(verts, faces, mat, m=None, nowear=False, local=False, uv=None):
    """A mesh with its uv from where it stands, so the scan runs on across neighbours; `local` keeps it to the part (for things turned at an odd angle)."""
    if uv: return hk.mesh([m @ Vector(v) for v in verts] if m else verts, faces, mat, uv, None, nowear)
    if m is None or local: return hk.mesh(verts, faces, mat, None, m, nowear)
    return hk.mesh([m @ Vector(v) for v in verts], faces, mat, None, None, nowear)


def field(cols, rows, mat, m=None, ends=False, **kw):
    """A sheet over columns (x, out) and rows (out, z), the two outs added. `ends` closes the left and right."""
    n = len(cols)
    verts = [(x, -(o + p), z) for p, z in rows for x, o in cols]
    faces = [(j * n + i, j * n + i + 1, j * n + n + i + 1, j * n + n + i) for j in range(len(rows) - 1) for i in range(n - 1)]
    if ends: faces += [[j * n for j in range(len(rows))], [j * n + n - 1 for j in range(len(rows) - 1, -1, -1)]]
    return part(verts, faces, mat, m, **kw)


def spread(a, b, step):
    n = max(1, round(abs(b - a) / step))
    return [a + (b - a) * k / n for k in range(n + 1)]


def flat(x0, x1, rows, mat, m=None, step=99, **kw):
    return field([(x, 0) for x in spread(x0, x1, step)], rows, mat, m, **kw)


def slab(x0, x1, y0, y1, z0, z1, mat, m=None, skip='', **kw):
    """A plain box; `skip` leaves out hidden sides: b bottom, t top, k back (+y), l, r."""
    v = [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
    f = dict(b=(3, 2, 1, 0), t=(4, 5, 6, 7), f=(0, 1, 5, 4), r=(1, 2, 6, 5), k=(2, 3, 7, 6), l=(3, 0, 4, 7))
    return part(v, [q for s, q in f.items() if s not in skip], mat, m, **kw)


def ribs(x0, x1, zs, pitch, depth, mat, m=None, base=.02, foot=False, **kw):
    """Upright ribs, as on trapezoid sheet or fluted concrete."""
    n = max(1, round((x1 - x0) / pitch)); p = (x1 - x0) / n
    cols = [(x0, base)]
    for k in range(n): cols += [(x0 + p * (k + a), base + d) for a, d in ((.24, 0), (.34, depth), (.66, depth), (.76, 0))]
    cols.append((x1, base))
    c = len(cols)
    along = [x + o for x, o in cols]                 # one uv over the whole sheet and soft edges: it costs half the points
    verts = [m @ Vector((x, -o, z)) for z in zs for x, o in cols]
    faces = [(j * c + i, j * c + i + 1, j * c + c + i + 1, j * c + c + i) for j in range(len(zs) - 1) for i in range(c - 1)]
    out = [hk.mesh(verts, faces, mat, [(along[v % c], zs[v // c]) for f in faces for v in f], None, True)]
    if foot: out.append(part([(x, -o, zs[0]) for x, o in cols], [(4 * k + 4, 4 * k + 3, 4 * k + 2, 4 * k + 1) for k in range(n)], mat, m, nowear=True))
    return out


def frame(x0, x1, z0, z1, thick, depth, mat='concrete', m=None, back=0.0, bevel=.03, **kw):
    """A surround standing `depth` proud of a wall: what lies in it reads as set back."""
    b = bevel
    loops = [(thick, back), (thick, depth - b), (thick - b, depth), (b, depth), (0, depth - b), (0, back)] if b else [(thick, back), (thick, depth), (0, depth), (0, back)]
    v = [(x, -o, z) for t, o in loops for x, z in ((x0 - t, z0 - t), (x1 + t, z0 - t), (x1 + t, z1 + t), (x0 - t, z1 + t))]
    f = [(4 * j + i, 4 * j + (i + 1) % 4, 4 * j + 4 + (i + 1) % 4, 4 * j + 4 + i) for j in range(len(loops) - 1) for i in range(4)]
    w, h = x1 - x0, z1 - z0
    round_, across = [0, w, w + h, 2 * w + h, 2 * w + 2 * h], [0.0]
    for a, c in zip(loops, loops[1:]): across.append(across[-1] + math.dist(a, c))
    uv = [q for j in range(len(loops) - 1) for i in range(4) for q in ((round_[i], across[j]), (round_[i + 1], across[j]), (round_[i + 1], across[j + 1]), (round_[i], across[j + 1]))]
    return part(v, f, mat, m, uv=uv, **kw)


def louvre(x0, x1, z0, z1, m, pitch=.56, depth=.2, out=.03, mat='louvre', posts=2.4, **kw):
    """Sloping blades between posts."""
    n = max(2, round((z1 - z0) / pitch)); h = (z1 - z0) / n
    rows = [p for k in range(n) for p in ((out + depth, z0 + h * k + .015), (out, z0 + h * (k + 1)))]
    res = [flat(x0, x1, rows, mat, m, **kw)]
    for x in spread(x0, x1, posts)[1:-1]: res.append(field([(x - .07, out), (x, out + depth + .05), (x + .07, out)], [(0, z0), (0, z1)], mat, m, nowear=True, **kw))
    return res


def roller(x0, x1, z0, z1, m, slat=.45, out=.04, mat='painted'):
    n = round((z1 - z0) / slat); h = (z1 - z0) / n
    rows = []
    for k in range(n): rows += [(out, z0 + h * k), (out + .05, z0 + h * k + .05), (out + .05, z0 + h * (k + 1) - .05)]
    return [flat(x0, x1, rows + [(out, z1)], mat, m, 3), slab(x0, x1, -out - .12, 0, z0, z0 + .16, 'steel', m, 'bk')]


def door(x, z, m, w=.9, h=2.1, lamp=True, hood=True, leaf='painted'):
    """A plain steel door with its frame, a threshold, a hood and a lamp."""
    out = [frame(x - w / 2, x + w / 2, z, z + h, .09, .1, 'steel', m, bevel=0), flat(x - w / 2, x + w / 2, [(.03, z), (.03, z + h / 2), (.03, z + h)], leaf, m),
           flat(x - w * .36, x + w * .36, [(.045, z + .1), (.045, z + .34)], 'steel', m), slab(x + w * .34, x + w * .42, -.1, -.03, z + .98, z + 1.1, 'steel', m, 'kbr')]
    if hood: out.append(slab(x - w / 2 - .4, x + w / 2 + .4, -.78, 0, z + h + .3, z + h + .42, 'concrete', m, 'k'))
    if lamp: out += [slab(x + w / 2 + .32, x + w / 2 + .5, -.2, 0, z + h - .1, z + h + .16, 'lampglass', m, 'kt'), slab(x + w / 2 + .28, x + w / 2 + .54, -.25, 0, z + h + .16, z + h + .2, 'steel', m, 'k')]
    return out


def slot(x, z, w, h, m, depth=.5, thick=.16, **kw):
    return [frame(x - w / 2, x + w / 2, z, z + h, thick, depth, 'concrete', m, **kw), flat(x - w / 2, x + w / 2, [(.04, z), (.04, z + h)], 'glass', m, **kw)]


def bollard(x, y, z=0.0, r=.11):
    return hk.lathe([(r, z - .1), (r, z + 1.0), (r * .7, z + 1.09), (0, z + 1.1)], 6, 'yellow', T((x, y, 0)) @ hk.turned(RND.uniform(-1.5, 1.5), RND.uniform(-1.5, 1.5)), nowear=True)


def rail(pts, h=1.1, mat='painted', m=None, every=1.8, closed=False, mids=1, sides=3, r=.028):
    """Two bars and posts along a line of feet."""
    up = lambda q: [Vector(p) + Vector((0, 0, q)) for p in pts]
    out = [hk.tube(up(h * (1 - k * .48)), r, sides, mat, closed=closed, matrix=m, cap=False) for k in range(1 + mids)]
    walk = [Vector(p) for p in pts] + ([Vector(pts[0])] if closed else [])
    for a, b in zip(walk, walk[1:]):
        n = max(1, round((b - a).length / every))
        for k in range(n): out.append(hk.tube([a.lerp(b, k / n), a.lerp(b, k / n) + Vector((0, 0, h))], r, sides, mat, matrix=m, cap=False))
    if not closed: out.append(hk.tube([walk[-1], walk[-1] + Vector((0, 0, h))], r, sides, mat, matrix=m, cap=False))
    return out


def ladder(z0, z1, m, off=.32, cage=2.4, fine=7.0, tie=3.9, mat='steel'):
    """Two stiles, rungs (every other one above `fine`, where no eye can count them), hoops and straps. Stands `off` from a wall frame."""
    half, out = .24, []
    for s in (-half, half): out.append(hk.tube([(s, -off, z0), (s, -off, z1)], .035, 4, mat, matrix=m, cap=False))
    z = z0 + .3
    while z < z1 - .05:
        out.append(hk.tube([(-half, -off, z), (half, -off, z)], .016, 3, mat, cap=False, matrix=m)); z += .3 if z < fine else 1.0 if z < 20 else 2.0
    z = z0 + 1.0
    while z < z1:
        out += [slab(s - .03, s + .03, -off, .1, z - .04, z + .04, mat, m, 'fk') for s in (-half, half)]; z += tie
    arc = [(-.36 * math.cos(math.pi * k / 5), -off - .38 - .38 * math.sin(math.pi * k / 5)) for k in range(6)]
    for z in spread(z0 + cage, z1, 3.3): out.append(hk.tube([(-half, -off, z), *[(x, y, z) for x, y in arc], (half, -off, z)], .028, 3, mat, matrix=m, cap=False))
    for x, y in arc[1:-1]: out.append(hk.tube([(x, y, z0 + cage), (x, y, z1)], .022, 3, mat, cap=False, matrix=m))
    return out


def stairs(x, y0, z0, z1, m, run=1.15, w=1.0, mat='steel'):
    """A straight steel flight going up along local -x from x."""
    n = round((z1 - z0) / .2); h = (z1 - z0) / n; L = n * h * run
    out = [slab(x - L * (k + 1) / n, x - L * k / n + .03, y0, y0 + w, z0 + h * (k + 1) - .04, z0 + h * (k + 1), mat, m) for k in range(n)]
    for y in (y0, y0 + w):
        out.append(hk.sweep([(x + .1, y, z0), (x - L, y, z1 - .02)], [(-.02, -.13), (.02, -.13), (.02, .13), (-.02, .13)], mat, up=(0, 0, 1), matrix=m))
        out += rail([(x, y, z0 + .1), (x - L, y, z1)], m=m)
    return out


def soften(ob):
    """hk.shade, but a thin bar or a ribbed sheet keeps no hard edge: at its size none is seen, and a hard edge doubles its points in the file."""
    me = ob.data
    bm = bmesh.new(); bm.from_mesh(me)
    thin = bm.faces.layers.bool.get(hk.NOWEAR)
    for f in bm.faces: f.smooth = True
    for e in bm.edges: e.smooth = len(e.link_faces) == 2 and (e.calc_face_angle(0) < math.radians(55) or all(f[thin] for f in e.link_faces))
    bm.to_mesh(me); bm.free()
    return hk.modifier(ob, 'WEIGHTED_NORMAL', keep_sharp=True, weight=50)


def plain(ob):
    """No edge wear on this part: far up a wall it cannot be seen, and it doubles the points along every groove."""
    ob.data.attributes[hk.NOWEAR].data.foreach_set('value', [True] * len(ob.data.polygons))
    return ob


def lift(ob, least=.45, far=False):
    """A point of a big wall that happens to lie behind a window frame is black, and would smear over metres: hold the big faces to a floor.
    A far copy has so few points that all its open faces need it."""
    col = ob.data.color_attributes[hk.MASKS].data
    deep = ob.data.attributes.get(hk.HOLLOW)
    big = {v for f in ob.data.polygons if f.area > .9 for v in f.vertices}
    for f in ob.data.polygons:
        for i, v in zip(f.loop_indices, f.vertices):
            c = col[i].color
            if far:
                if (not deep or not deep.data[f.index].value) and c[0] < .68: col[i].color = (.68, c[1], c[2], 1)
            elif v in big and f.area > .3 and c[0] < least: col[i].color = (least, c[1], c[2], 1)


def under_laps(ob):
    """Each pour of the drum is darkest right under the lap of the next: seen from afar as faint courses."""
    me, col = ob.data, ob.data.color_attributes[hk.MASKS].data
    for f in me.polygons:
        if f.center.xy.length > BEAM_R + .1 or f.center.xy.length < R - 1.5: continue
        for i, v in zip(f.loop_indices, f.vertices):
            if any(abs(me.vertices[v].co.z - z + .05) < .035 for z in JOINTS[3:]):
                c = col[i].color; col[i].color = (c[0] * .85, c[1], c[2], 1)


def recolour(ob, mat, test):
    """Dress the faces that pass in another surface."""
    ob.data.materials.append(hk.material(mat)); k = len(ob.data.materials) - 1
    for f in ob.data.polygons:
        if test(f): f.material_index = k
    return ob


RND = random.Random(41)
STAINS = {}


def stain(node, at, width, length, strength=.8):
    STAINS.setdefault(node, []).append(dict(at=tuple(at), width=width, length=length, strength=strength))


# ---- the dome ----------------------------------------------------------------------------------------------------------------------------------------

R, BEAM_R, FOOT_R, FOOT = 22.75, 23.5, 24.1, 1.2     # wall, ring beam (47 m across), plinth
SPRING, CROWN, DOME_R = 36.6, 60.0, 22.55
JOINTS = [FOOT + 3.05 * k for k in range(1, 11)]     # the lines between pours
RIBS = [0, 60, 120, 180, 240, 300]
LADDER, HATCH_Z = 138, 8.0


def cap(t):
    """The dome's (radius, height) at t degrees above its spring."""
    a = math.radians(t)
    return DOME_R * math.cos(a), SPRING + (CROWN - SPRING) * math.sin(a)


WET = []


def drum_columns():
    out = []
    for a in sorted([(b + s) % 360 for b in RIBS for s in (-2.5, 2.5)]): out.append(a)
    a = 6
    while a < 356:                                   # where water runs three columns stand close, or the streak would be a smear
        a += RND.uniform(6, 11) if a > 170 else RND.uniform(18, 30)
        if min(abs((a - b + 180) % 360 - 180) for b in out) > 2.2: out += [a - 1.2, a, a + 1.2]; WET.append(a)
    for a in range(0, 360, 2):
        if min(abs((a - b + 180) % 360 - 180) for b in out) > (5.8 if a > 180 else 8): out.append(a)
    return sorted(x % 360 for x in out)


def drum():
    v = .055
    zs = [(R, 2.2), (R, 3.2)]
    prof = [(FOOT_R, -.4), (FOOT_R, .02), (FOOT_R, .5), (FOOT_R - .02, FOOT - .04), (FOOT_R - .06, FOOT), (R + .4, FOOT + .02), (R, FOOT + .04), (R, FOOT + .3), *zs]
    for k, z in enumerate(JOINTS):
        r = R + (.012 if k % 2 else -.012)
        prof += [(R, z - .07), (R - v, z), (R, z + .07), (r, z + 1.55)] if k < 3 else [(R, z - .05), (R - v, z + .05)]   # higher up a pour just laps the one below
    prof += [(R, 34.2), (R + .3, 34.42), (BEAM_R - .06, 34.5), (BEAM_R, 34.56), (BEAM_R, 35.5), (BEAM_R, 36.44), (BEAM_R - .06, 36.5), (DOME_R + .1, SPRING - .02)]
    for t in (0, 4, 10): prof.append(cap(t))
    for a, b in ((17, 34), (34, 53), (53, 78)):      # three pours to the dome, a line under each
        r, z = cap(a); prof += [cap(a - .25), (r - .05, z - .02), cap(a + .25), cap((a * 2 + b) / 3), cap((a + b * 2) / 3)]
    prof += [cap(78), (0, CROWN)]
    ang = [math.radians(a) for a in COLS] + [math.radians(COLS[0] + 360)]
    ob = hk.lathe(prof, mat='concrete', angles=ang, uv_radius=R)
    ob.data.attributes[hk.NOWEAR].data.foreach_set('value', [FOOT + .1 < f.center.z < 34 or f.center.z > SPRING for f in ob.data.polygons])
    hk.roughen(ob, .02, 3.0, lambda p: 1 if p.z > FOOT + .1 else .5)
    # whole shutter panels that dried another grey, and squared repairs: no triangle spent
    pick = random.Random(7)
    panel = {}
    def odd(f):
        c = f.center
        if not FOOT + .1 < c.z < 34.1 or abs(f.normal.z) > .3: return False
        k = sum(c.z > z for z in JOINTS), int((math.degrees(math.atan2(c.y, c.x)) % 360) / 15)
        if k not in panel: panel[k] = pick.random() < .15
        return panel[k]
    return [recolour(ob, PALE, odd)]


COLS = drum_columns()


def buttresses():
    out = []
    w, o = .85, BEAM_R - .05
    cols = [(-w, R - .3), (-w, o - .08), (-w + .08, o), (w - .08, o), (w, o - .08), (w, R - .3)]
    rows = [(0, FOOT), (0, FOOT + .35), (0, 2.6)]
    for k, z in enumerate(JOINTS): rows += [(0, z - .06), (-.045, z), (0, z + .06)] if k < 3 else [(0, z - .05), (-.045, z + .05)]
    rows += [(0, 33.6), (0, 34.52)]
    for d in RIBS:
        m = round_wall(d, 0)
        out.append(field(cols, rows, 'concrete', m, local=True))
        if d > 180: continue                         # the block hides the back ones
        # the pockets where the hoop cables end, drawn flat
        z = 3.0
        while z < 24:
            for s in (-1, 1):
                x, a, b = s * (w + .008), R + .16, R + .52
                q = [(x, -a, z), (x, -b, z), (x, -b, z + .5), (x, -a, z + .5)]
                out.append(hk.hollow(part(q, [(0, 1, 2, 3)] if s < 0 else [(3, 2, 1, 0)], 'concrete', m, True, True), .75))
            z += 1.525
    return out


def ties():
    """The holes the shutter ties left, two rows to a pour near eye level."""
    out = []
    for z in (1.95, 3.45, 5.0):
        for k in range(62):
            a = -4 + k * 3.05 + (z * 7 % 1)
            m = round_wall(a, R + .012, z)
            if min(abs(a - b) for b in RIBS[:4]) < 2.6 or abs(a - LADDER) < 1.2 or math.hypot(m.translation.x, z - HATCH_Z) < 5 and 60 < a < 120: continue
            out.append(hk.hollow(part([(.05 * math.cos(t), 0, .05 * math.sin(t)) for t in [math.tau * i / 5 for i in range(5)]], [range(5)], 'concrete', m, True, True), .8))
    return out


def hatch():
    """The round way in for big machines: a concrete collar, a dished steel cover held by lugs, a platform, a hoist beam."""
    m = hk.at(90, 0, HATCH_Z) @ hk.turned(y=90)
    out = [hk.lathe([(4.75, 21.6), (4.75, 22.8), (4.75, 23.92), (4.67, 24), (3.75, 24), (3.64, 23.9), (3.6, 23.0)], 32, 'concrete', m),
           hk.lathe([(3.62, 23.05), (3.24, 23.05), (3.24, 23.24), (3.04, 23.24), (2.98, 23.18), (2.5, 23.42), (1.7, 23.68), (.8, 23.83), (0, 23.86)], 32, 'painted', m)]
    for k in range(20):
        p = m @ hk.turned(z=18 * k + 9)
        out.append(slab(3.1, 3.52, -.11, .11, 23.1, 23.36, 'steel', p, 'b', local=True))
    out += [slab(-.28, .28, -.28, .28, 23.7, 24.0, 'steel', m, 'b', local=True), hk.lathe([(.5, 23.7), (.5, 23.9), (0, 23.92)], 16, 'steel', m)]
    f = wall(90)
    # the two hinge arms
    out += [slab(-3.95, -1.2, -24.02, -23.5, z - .16, z + .16, 'steel', f, 'k') for z in (HATCH_Z - 1.3, HATCH_Z + 1.3)]
    out.append(slab(-4.25, -3.85, -24.25, -23.8, HATCH_Z - 1.9, HATCH_Z + 1.9, 'steel', f))
    # the platform: a deck on beams on six legs
    top, x1, y0, y1 = 3.15, 5.8, -28.2, -23.75
    out.append(hk.box((2 * x1, y1 - y0, .08), 0, 'steel', T((0, (y0 + y1) / 2, top - .04)), cuts=3))
    out += [slab(-x1, x1, y, y + .16, top - .42, top - .08, 'painted') for y in (y0, -26.2, y1 - .3)] + [slab(x, x + .14, y0 + .16, y1 - .3, top - .36, top - .08, 'painted') for x in (-x1, -2, 1.86, x1 - .14)]
    for x in (-x1 + .3, 0, x1 - .3):
        for y in (y0 + .1, -24.6):
            out += [slab(x - .11, x + .11, y - .11, y + .11, -.1, top - .4, 'painted', None, 'bt'), slab(x - .3, x + .3, y - .3, y + .3, -.1, .14, 'concrete', None, 'b')]
        if x: out.append(hk.tube([(x, y0 + .1, .3), (x, -24.6, top - .5)], .045, 5, 'painted', cap=False))
    out += rail([(-x1 + .05, y1, top), (-x1 + .05, y0 + .05, top), (x1 - 1.3, y0 + .05, top)], every=1.5) + rail([(x1 - .05, y0 + .05, top), (x1 - .05, y1, top)], every=1.5)
    out += stairs(0, 0, 0, top, T((x1 - .05 + 3.7, y0, 0)), w=1.15)
    # the hoist: a beam out of the wall over the door, on two struts, its block hanging
    z = 14.2
    out += [slab(-.16, .16, -28.4, -22.4, z, z + .06, 'yellow'), slab(-.05, .05, -28.4, -22.4, z + .06, z + .5, 'yellow', None, 'bt'), slab(-.16, .16, -28.4, -22.4, z + .5, z + .56, 'yellow'),
            slab(-.3, .3, -26.4, -25.7, z - .45, z - .02, 'steel'), hk.tube([(0, -26.05, z - .4), (0, -26.05, z - 2.6)], .03, 4, 'steel'), slab(-.14, .14, -26.17, -25.93, z - 3.0, z - 2.5, 'yellow'),
            slab(-.5, .5, -22.95, -22.4, z - .5, z + 1.1, 'concrete')]
    out += [hk.tube([(s * .2, -22.7, z + 2.8), (s * .05, -27.2, z + .5)], .05, 5, 'steel') for s in (-1, 1)]
    for x in (-7.2, -4.6, 4.2, 6.8): out.append(bollard(x + .4, -29.6))
    for s in (-1, 1):
        for d in (.5, 2.4, 4.2): stain('dome', (s * d, -math.sqrt(R * R - d * d), HATCH_Z - 4.6 if d < 3 else HATCH_Z - 2), .5, 3.2, .6)
        stain('dome', (s * .4, -R, z - .5), .5, 3.5, .8)
    return out


def side_door():
    """A small concrete porch on the wall with a door a person uses."""
    m = round_wall(43, 0)
    rows = [(25.6, -.3), (25.6, .4), (25.6, 1.2), (25.6, 2.4), (25.6, 3.45), (25.52, 3.55), (22, 3.55)]
    out = [field([(-1.9, 0), (-.8, 0), (.8, 0), (1.9, 0)], rows, 'concrete', m, local=True)]
    for s in (-1, 1):
        q = [(s * 1.9, -y, z) for z in (-.3, .4, 1.2, 2.4, 3.55) for y in (25.6, 24.2, 22)]
        f = [(3 * j + i, 3 * j + i + 1, 3 * j + i + 4, 3 * j + i + 3) for j in range(4) for i in range(2)]
        out.append(part(q, f if s > 0 else [g[::-1] for g in f], 'concrete', m, local=True))
    out += [slab(-2.15, 2.15, -26.1, -22.5, 3.55, 3.78, 'concrete', m, local=True)]
    out += door(0, .16, m @ T((0, -25.6, 0)), hood=False)
    out.append(slab(-1.2, 1.2, -26.9, -25.5, -.2, .15, 'concrete', m, 'b', local=True))
    out += [bollard(*(m @ Vector((x, -27.3, 0))).to_2d()) for x in (-1.5, 1.5)]
    return out


def dome_metal():
    m = round_wall(LADDER, R)
    out = ladder(FOOT + .03, 34.4, m, off=.4)
    # rests on the way up, and the way over the beam
    for z in (12.6, 23.8): out += [slab(.3, 1.5, -1.25, 0, z, z + .06, 'steel', m), *rail([(1.45, 0, z + .06), (1.45, -1.2, z + .06), (.4, -1.2, z + .06)], m=m), hk.tube([(1.3, -1.1, z), (1.3, .05, z - 1.2)], .035, 4, 'steel', matrix=m, cap=False)]
    out += ladder(33.8, 37.7, round_wall(LADDER, BEAM_R), off=.3, cage=1)
    # the rail along the ring beam
    q = [d for d in range(0, 360, 12)]
    out += rail([hk.at(d, BEAM_R - .18, 36.5).translation for d in q], closed=True, every=5)
    # steps up the dome beside one bar, to the crown
    c = [cap(t) for t in range(2, 84, 6)]
    m = round_wall(LADDER, 0)
    for s in (-.45, .45): out.append(hk.tube([(s, -r - .75 * r / DOME_R, z + .75) for r, z in c], .03, 3, 'painted', matrix=m, cap=False))
    for k, (r, z) in enumerate(c): out += [hk.tube([(s, -r + .1, z - .05), (s, -r - .75 * r / DOME_R, z + .75)], .026, 3, 'painted', matrix=m, cap=False) for s in (-.45, .45)]
    for t in range(3, 80, 3):
        r, z = cap(t); out.append(slab(-.42, .42, -r - .16, -r + .12, z + .02, z + .1, 'steel', m, 'k', local=True))
    # the crown: a low curb, a vent, a rail, rods
    z = CROWN - .55
    out += [hk.lathe([(3.5, z - .5), (3.5, z + .42), (3.42, z + .5), (0, z + .56)], 28, 'concrete'), hk.lathe([(.9, z + .4), (.9, z + 1.3), (1.15, z + 1.32), (1.15, z + 1.5), (0, z + 1.85)], 16, 'painted')]
    out += rail([hk.at(d, 3.3, z + .5).translation for d in range(0, 360, 30)], closed=True, every=2)
    for d in (45, 135, 225, 315): out += [hk.tube([hk.at(d, 3.4, z + .3).translation, hk.at(d, 3.4, z + 3.6).translation], .035, 4, 'steel'), hk.tube([hk.at(d, 3.4, z + 3.5).translation, hk.at(d, 3.4, z + 4.7).translation], .015, 3, 'steel')]
    out += [hk.lathe([(.13, z + 1.8), (.13, z + 2.1), (0, z + 2.2)], 8, 'lampglass')]
    return out


def dome_stains():
    r = random.Random(12)
    for a in WET:
        stain('dome', hk.at(-a, R, 34.3).translation, r.uniform(.45, .8), r.choice((9, 13, 18, 26, 34)), r.uniform(.85, 1))
        if r.random() < .5: stain('dome', hk.at(-a, BEAM_R, 36.45).translation, .4, 2.4, .9)
        if r.random() < .5: stain('dome', hk.at(-a, R, r.choice(JOINTS[1:6]) + .02).translation, .35, r.uniform(1.5, 4.5), r.uniform(.5, .8))
        if r.random() < .5:
            z = r.uniform(4, 14); p = Vector(hk.at(-a, *cap(z)).translation)
            STAINS['dome'].append(dict(at=tuple(p), width=.45, length=r.uniform(4, 9), dir=tuple(Vector(hk.at(-a, *cap(z - 8)).translation) - p), strength=r.uniform(.35, .65)))
    for b in RIBS:
        for s in (-.8, .8): stain('dome', round_wall(b, 0) @ Vector((s, -BEAM_R, 34.4)), .5, r.uniform(5, 14), .7)


def dome_far():
    prof = [(FOOT_R, -.4), (FOOT_R, FOOT), (R, FOOT + .02), (R, 4), (R, 13), (R, 24), (R, 31), (R, 34.2), (BEAM_R, 34.5), (BEAM_R, 36.5), cap(0), cap(12), cap(27), cap(43), cap(62), (0, CROWN)]
    ob = hk.lathe(prof, 36, 'concrete')
    w, o = .85, BEAM_R - .05
    out = [ob] + [field([(-w, R - .3), (-w, o), (w, o), (w, R - .3)], [(0, FOOT), (0, 12), (0, 34.5)], 'concrete', round_wall(d, 0), local=True) for d in RIBS]
    m = hk.at(90, 0, HATCH_Z) @ hk.turned(y=90)
    out += [hk.lathe([(4.75, 21.6), (4.75, 24), (3.6, 24), (3.6, 23.1)], 16, 'concrete', m), hk.lathe([(3.62, 23.1), (2.4, 23.4), (0, 23.8)], 16, 'painted', m)]
    out += [slab(-5.8, 5.8, -28.2, -23.75, 2.75, 3.15, 'steel'), *[slab(x - .12, x + .12, -28.2, -27.9, 0, 2.75, 'painted', None, 'bt') for x in (-5.5, 0, 5.5)], slab(-.16, .16, -28.4, -22.4, 14.2, 14.76, 'yellow')]
    m = round_wall(LADDER, R)
    out += [slab(-.36, .36, -1.1, -.35, 3.6, 34.4, 'steel', m, 'bt', local=True), slab(-1.9, 1.9, -25.6, -22, 0, 3.7, 'concrete', round_wall(43, 0), 'b', local=True)]
    out += [hk.lathe([(3.5, CROWN - 1), (3.5, CROWN), (0, CROWN + .02)], 12, 'concrete'), hk.lathe([(1.1, CROWN - .2), (1.1, CROWN + 1), (0, CROWN + 1.3)], 8, 'painted')]
    return out


# ---- the square block --------------------------------------------------------------------------------------------------------------------------------

BITE = 24.7


def bite(a0, a1, step=9):
    """Points of the round bite between two Blender angles."""
    n = max(2, round(abs(a1 - a0) / step))
    return [(BITE * math.cos(math.radians(a0 + (a1 - a0) * k / n)), BITE * math.sin(math.radians(a0 + (a1 - a0) * k / n))) for k in range(n + 1)]


def ang_y(y, left): a = math.degrees(math.asin(y / BITE)); return 180 - a if left else a
def ang_x(x): return math.degrees(math.acos(x / BITE))


# name: height, outline seen from above, turning left (Blender x, y; the front is -y)
BLOCKS = dict(
    back=(22.4, [(22, 29.88), (-20, 29.88), (-20, 19), *bite(ang_y(19, 1), ang_y(19, 0)), (22, 19)]),
    tall=(30.0, [(-43.2, -12), *bite(ang_y(-12, 1), ang_x(-19)), (-19, 29.3), (-43.2, 29.3)]),
    right=(18.0, [(43, -6), (43, 28.8), (21, 28.8), *bite(ang_x(21), ang_y(-6, 0))]),
    dock=(13.2, [(-42.6, -25.6), (-25.2, -25.6), (-25.2, -11), (-42.6, -11)]),
    plant=(14.6, [(31, -24), (42.4, -24), (42.4, -5), (31, -5)]),
    stair=(25.6, [(25.4, -17.4), (31.8, -17.4), (31.8, -5), (25.4, -5)]))
GROOVE, BAND = 3.3, 3.25


def inside(poly, x, y):
    odd = False
    for (x0, y0), (x1, y1) in zip(poly, poly[1:] + poly[:1]):
        if (y0 > y) != (y1 > y) and x < x0 + (y - y0) / (y1 - y0) * (x1 - x0): odd = not odd
    return odd


def corners(poly, step, c):
    """The outline with its square corners cut by c and its long sides divided."""
    n, out = len(poly), []
    for i in range(n):
        p, a, b = Vector(poly[i]), Vector(poly[i - 1]), Vector(poly[(i + 1) % n])
        d0, d1 = (p - a).normalized(), (b - p).normalized()
        out += [(p - d0 * c, p), (p + d1 * c, p)] if c and d0.x * d1.y - d0.y * d1.x > .95 else [(p, p)]
    fine = []
    for (a, p), (b, q) in zip(out, out[1:] + out[:1]):
        k = max(1, round((b - a).length / step)); fine += [(a, p)] + [(a.lerp(b, i / k),) * 2 for i in range(1, k)]
    return fine


def block(name, low=False):
    """A box of poured bands: an outline carried up a profile of (out, z), its roof behind a parapet; what stands inside a neighbour is left out."""
    H, poly = BLOCKS[name]
    pts, true = zip(*corners(poly, 14 if low else 6.6, 0 if low else .1))
    n = len(pts)
    normal = []
    for i in range(n):
        d0, d1 = (pts[i] - pts[i - 1]).normalized(), (pts[(i + 1) % n] - pts[i]).normalized()
        a, b = Vector((d0.y, -d0.x)), Vector((d1.y, -d1.x))
        normal.append((a + b) / max(.5, 1 + a.dot(b)))
    if low: prof = [(0, -.4), (0, 1.5), (0, H * .5), (0, H), (-.5, H), (-.5, H - .9), (-2.5, H - .9)]
    else:
        prof, g = [(0, -.4), (0, .02), (0, .45), (0, 1.0), (0, 1.8)], GROOVE
        while g < H - 1.6:
            prof += [(0, g), (-.15, g + .05), (-.15, g + .28), (0, g + .33)]; g += BAND
        prof += [(0, H - .62), (.11, H - .52), (.11, H - .04), (.07, H), (-.42, H), (-.45, H - .04), (-.45, H - 1.0), (-2.3, H - 1.0)]
    square = []                                      # the same, for the corner as it was before the cut
    for i in range(n):
        c = [k for k in range(n) if true[k] == true[i]]
        q = normal[i] if len(c) < 2 else sum((normal[k] for k in c), Vector((0, 0)))
        square.append(q if len(c) < 2 else Vector((math.copysign(1, q.x), math.copysign(1, q.y))))
    verts = []
    for o, z in prof:
        a, b = (true, square) if o < -.2 else (pts, normal)
        verts += [(p.x + q.x * o, p.y + q.y * o, z) for p, q in zip(a, b)]
    others = [b for k, b in BLOCKS.items() if k != name]
    faces = []
    for j in range(len(prof) - 1):
        for i in range(n):
            f = (j * n + i, j * n + (i + 1) % n, j * n + n + (i + 1) % n, j * n + n + i)
            q = [Vector(verts[v]) for v in f]
            if all(p.xy.length < BITE + .3 and p.y > 2 and p.z < 8 for p in q): continue   # deep in the gap, never seen
            if any(all(p.z < h - 1.1 and inside(o, p.x, p.y) for p in q) for h, o in others): continue
            f = [v for i, v in enumerate(f) if (q[i] - q[i - 1]).length > 1e-4]
            if len(f) > 2: faces.append(f)
    top = list(range((len(prof) - 1) * n, len(prof) * n))
    faces.append([v for i, v in enumerate(top) if (Vector(verts[v]) - Vector(verts[top[i - 1]])).length > 1e-4])
    walk = [0.0]
    for i in range(n): walk.append(walk[-1] + (pts[(i + 1) % n] - pts[i]).length)
    uv = []
    for f in faces[:-1]:
        c = [v % n for v in f]
        wrap = 0 in c and n - 1 in c
        uv += [(walk[n] if wrap and k == 0 else walk[k], verts[v][2]) for v, k in zip(f, c)]
    uv += [verts[v][:2] for v in faces[-1]]
    ob = part(verts, faces, 'concrete', uv=uv)
    if low: return ob
    pick, panel = random.Random(name), {}
    def odd(f):                                      # bands here and there that dried paler
        c = f.center
        if abs(f.normal.z) > .3 or c.z > H - .7: return False
        k = int((c.z - GROOVE) // BAND), int((c.x + c.y * 3) // 8.4)
        if k not in panel: panel[k] = pick.random() < .13
        return panel[k]
    return plain(recolour(hk.roughen(ob, .012, 2.5), PALE, odd))


def band(k): return GROOVE + BAND * k + .34, GROOVE + BAND * (k + 1) - .02


def fan(x, y, z, r, h):
    m = T((x, y, z))
    return [hk.lathe([(r * 1.12, -.1), (r, .35), (r, h), (r * .9, h), (r * .93, h * .7)], 10, 'painted', m), hk.lathe([(r * .94, h * .74), (0, h * .8)], 10, 'dark', m)]


def cabinet(x, y, z, sx, sy, sz, turn=0):
    """A roof air handler: a box on a curb with louvres on its long sides."""
    m = T((x, y, z)) @ hk.turned(z=turn)
    out = [slab(-sx / 2 + .15, sx / 2 - .15, -sy / 2 + .15, sy / 2 - .15, -.05, .3, 'dark', m, 'bt'), slab(-sx / 2, sx / 2, -sy / 2, sy / 2, .3, .3 + sz, 'painted', m)]
    for d in (90,): out += louvre(-sx * .4, sx * .4, .3 + sz * .2, .3 + sz * .85, m @ wall(d) @ T((0, -sy / 2, 0)), .3, .1, .01)
    return out


def pipe_run(path, r, mat, bend=.5, sides=8, every=3.2, clips=()):
    out = [hk.tube(hk.fillet(path, bend, 3), r, sides, mat, cap=False)]
    return out + [slab(*c, 'steel') for c in clips]


def aux():
    out = [block(k) for k in BLOCKS]
    front, right, left, rear = wall(90), wall(0), wall(180), wall(270)
    at = lambda f, d: f @ T((0, -d, 0))              # the wall frame whose face lies d out from the middle
    flute = lambda f, x0, x1, k0, k1: sum([ribs(x0, x1, band(k), 1.1, .19, 'concrete', f, foot=True) for k in range(k0, k1)], [])
    # deep upright board marks, in bands
    out += flute(at(front, 12), -42.6, -25, 4, 7) + flute(at(left, 43.2), -28.7, 11.4, 5, 7) + flute(at(front, 25.6), -42, -25.8, 2, 3)
    out += flute(at(right, 43), -5.4, 28.2, 3, 4) + flute(at(front, 24), 31.6, 41.8, 2, 3) + flute(at(front, 17.4), 25.9, 31.3, 5, 6)
    # the dock front: a big roller door on the ground, then a platform with its own door under a steel roof
    f = at(front, 25.6)
    out += [frame(-40.6, -35.6, 0, 5, .4, .55, 'concrete', f)] + roller(-40.6, -35.6, 0, 5, f)
    out += [slab(-34.2, -26, -3.3, 0, -.3, 1.2, 'concrete', f, 'bk'), slab(-34.2, -26, -3.38, -3.26, 1.02, 1.2, 'steel', f), *[slab(x, x + .35, -3.5, -3.3, .45, 1.0, 'dark', f, 'k') for x in (-33.6, -31.4, -29.2)]]
    out += [frame(-33.2, -30.4, 1.2, 4.2, .16, .22, 'steel', f)] + roller(-33.2, -30.4, 1.2, 4.2, f, .38) + door(-28.2, 1.2, f, hood=False)
    out += [slab(-34.4, -26, -3.5, .02, 4.95, 5.05, 'painted', f), slab(-34.4, -26, -3.56, -3.42, 4.75, 5.1, 'steel', f), *[hk.tube([(x, -3.4, 5.0), (x, 0, 6.5)], .04, 4, 'steel', matrix=f) for x in (-34, -30.2, -26.4)]]
    out += [slab(-26 + .32 * k, -26 + .32 * (k + 1), -2.6, -1.2, -.2, 1.2 - .2 * (k + 1), 'concrete', f, 'bk') for k in range(5)] + rail([(-26.1, -3.2, 1.2), (-26.1, -2.7, 1.2)], m=f) + rail([(-29, -3.2, 1.2), (-26.1, -3.2, 1.2)], m=f)
    out += [bollard(x, -29.0) for x in (-41.6, -34.9)] + [bollard(-41.6, -27.2), bollard(-34.75, -29.7)]
    out += slot(-30, 7.1, 7.5, .9, f, .45)
    # the tall box: slots over the roof of the dock, louvres down its long side
    f = at(front, 12)
    for x in (-40.6, -37.2, -33.8, -30.4, -27): out += slot(x, 13.6, .8, 2.5, f)
    f = at(left, 43.2)                               # local x runs from the back (-29) to the front (12)
    for x in (-24.5, -17.5, -10.5): out += [frame(x - 2.6, x + 2.6, 7.1, 12.6, .22, .5, 'concrete', f)] + louvre(x - 2.6, x + 2.6, 7.1, 12.6, f)
    for x in (-21, -14, -7, 0, 7): out += slot(x, 14.2, .8, 4.6, f)
    out += door(-3, .1, f) + [slab(-4.2, -1.8, -.8, 0, -.2, .1, 'concrete', f, 'bk')] + door(6.5, .1, f, 1.8, 2.3)
    # the plant room: louvres nearly the whole front, a pair of doors on its side
    f = at(front, 24)
    out += [frame(32.4, 41, 1.0, 6.1, .25, .55, 'concrete', f)] + louvre(32.4, 41, 1.0, 6.1, f, .36, .24, posts=2.15)
    out += slot(34.5, 7.4, 3.2, .8, f, .45) + slot(39, 7.4, 3.2, .8, f, .45) + [bollard(x, -25.7) for x in (32, 35, 38.4, 41.6)]
    f = at(right, 42.4)
    out += door(-19.5, .1, f, 1.8, 2.3) + door(-9.2, .1, f)
    for x in (-15.5, -12.5): out += [frame(x - 1.1, x + 1.1, 7.1, 9.5, .18, .4, 'concrete', f)] + louvre(x - 1.1, x + 1.1, 7.1, 9.5, f, posts=9)
    # the stair tower: one slot to a landing, stepping from side to side
    f = at(front, 17.4)
    out += door(28.6, .1, f) + [bollard(27, -19), bollard(30.2, -19)]
    for k in range(5): out += slot(27.3 + 2.4 * (k % 2), 4.3 + BAND * k + .1, .7, 2.2, f, .42)
    # the right side: pipes up the wall and over, a louvre bank
    f = at(right, 43)
    out += [frame(16, 24.6, 7.1, 12.4, .22, .5, 'concrete', f)] + louvre(16, 24.6, 7.1, 12.4, f, posts=2.15) + door(20.3, .1, f) + door(11.8, .1, f, 1.8, 2.3)
    for x, r, mat, top in ((1.0, .32, 'white', 19.2), (2.0, .22, 'painted', 18.8), (2.75, .16, 'steel', 18.6), (4.6, .26, 'copper', 19.0)):
        out.append(hk.tube(hk.fillet([(x, -.55, -.3), (x, -.55, 6), (x, -.55, 12), (x, -.55, top), (x, 6 + x, top), (x, 6 + x, 16.5)], .6, 3), r, 8, mat, cap=False, matrix=f))
        stain('aux', f @ Vector((x, 0, 9)), .5, 4, .6)
    for z in (2.4, 6.9, 11.6, 16): out += [slab(.4, 5.1, -.94, -.84, z, z + .16, 'steel', f), *[slab(x, x + .08, -.9, 0, z, z + .1, 'steel', f, 'fk') for x in (.4, 5.02)]]
    out += [bollard(43.85, y) for y in (.2, 2, 3.9, 5.9)]
    # the back: louvres and two doors either side of where the bridge lands
    f = at(rear, 29.88)
    for x in (12.5,): out += [frame(x - 3, x + 3, 7.1, 11.4, .22, .05, 'concrete', f)] + louvre(x - 3, x + 3, 7.1, 11.4, f, out=.0, depth=.03)
    out += door(-10, .1, f, hood=False, lamp=False) + door(10, .1, f, hood=False, lamp=False)
    # roofs
    z = 29.0
    out += cabinet(-33, 18, z, 7, 3.4, 2.6) + cabinet(-33, 11, z, 7, 3.4, 2.6) + fan(-39, 3, z, 1.5, 1.7) + fan(-30.6, 3, z, 1.5, 1.7) + [slab(-31, -30, 12.8, 16.2, z + .7, z + 1.6, 'painted')]
    out += [hk.box((6, 5, 3), .05, 'concrete', T((-29.5, -6.2, z + 1.45)))] + louvre(-2, 2, z + .5, z + 2.4, wall(90, -29.5, -8.7), out=.01, depth=.12)
    out += cabinet(1, 27.4, 21.4, 8, 2.6, 2.0) + cabinet(-12, 27, 21.4, 5, 2.6, 2.2) + fan(13, 26.4, 21.4, 1.2, 1.5)
    z = 17
    out += cabinet(34, 20, z, 9, 3.6, 2.6, 90) + cabinet(28.5, 24, z, 4, 3, 2) + fan(40, 24, z, 1.3, 1.6) + fan(40, 16, z, 1.3, 1.6)
    out += cabinet(-36, -18, 12.2, 6, 3, 2.2) + fan(-29, -21, 12.2, 1.1, 1.4) + cabinet(36.6, -15, 13.6, 5, 3.4, 2.2, 90)
    out += [slab(26, 31.2, -16.8, -5.6, 24.6, 24.75, 'concrete', None, 'b'), hk.tube([(28.6, -11, 24.6), (28.6, -11, 29.6)], .05, 5, 'steel')] + ladder(18, 25.9, at(rear, -5) @ T((-28.6, 0, 0)), off=.3, cage=2.2)
    # water off the roofs: outlets, pipes and what they left
    r = random.Random(9)
    for f, d, xs, H in ((front, 12, (-42, -28.6), 30), (left, 43.2, (-27, -3.5, 10.6), 30), (front, 25.6, (-25.7,), 13.2), (front, 24, (31.6,), 14.6), (right, 43, (13.8, 27.6), 18), (right, 42.4, (-22.8,), 14.6), (rear, 30, (-19.5, 8.2), 22.4), (front, 17.4, (31.2,), 25.6)):
        for x in xs:
            low = 13.4 if f is front and d == 12 else .3
            out += [slab(x - .22, x + .22, -.42, 0, H - 1.5, H - 1.05, 'steel', at(f, d), 'k')] if d < 30 or f is not rear else []
            if f is not rear: out.append(hk.tube([(x, -.28, H - 1.5), (x, -.28, low)], .09, 6, 'steel', cap=False, matrix=at(f, d)))
            stain('aux', at(f, d) @ Vector((x, 0, H - 1)), .9, r.uniform(7, 14), .85)
    for f, d, a, b, H in ((front, 12, -43, -25, 30), (left, 43.2, -29, 12, 30), (front, 25.6, -42, -26, 13.2), (front, 24, 31, 42, 14.6), (right, 43, -6, 28, 18), (right, 42.4, -24, -6, 14.6), (rear, 30, -22, 20, 22.4), (front, 17.4, 25, 31, 25.6)):
        for x in spread(a, b, 4.2): 
            if r.random() < .6: stain('aux', at(f, d) @ Vector((x, 0, H - .5)), r.uniform(.6, 1.3), r.uniform(2.5, 9), r.uniform(.35, .75))
    return out


def aux_far():
    out = [block(k, True) for k in BLOCKS]
    at = lambda d, o: wall(d) @ T((0, -o, 0))
    shut = dict(louvre=.55, painted=.2)
    dark = lambda d, o, x0, x1, z0, z1, mat='louvre': out.append(hk.hollow(flat(x0, x1, [(.12, z0), (.12, z1)], mat, at(d, o)), shut.get(mat, 0)))
    dark(90, 25.6, -40.6, -35.6, 0, 5, 'painted'); dark(90, 25.6, -33.7, -26.2, 7.1, 8, 'glass'); dark(90, 24, 32.4, 41, 1, 6.1); dark(0, 43, 16, 24.6, 7.1, 12.4)
    for x in (-40.6, -37.2, -33.8, -30.4, -27): dark(90, 12, x - .4, x + .4, 13.6, 16.1, 'glass')
    for x in (-24.5, -17.5, -10.5): dark(180, 43.2, x - 2.6, x + 2.6, 7.1, 12.6)
    for x in (-21, -14, -7, 0, 7): dark(180, 43.2, x - .4, x + .4, 14.2, 18.8, 'glass')
    for k in range(5): dark(90, 17.4, 27 + 2.4 * (k % 2), 27.7 + 2.4 * (k % 2), 4.4 + BAND * k, 6.6 + BAND * k, 'glass')
    # the grooves, as thin dark lines
    for d, o, x0, x1, H in ((90, 25.6, -42.6, -25.2, 13.2), (90, 12, -43.2, -21.6, 30), (90, 24, 31, 42.4, 14.6), (180, 43.2, -29.3, 12, 30), (0, 43, -6, 28.8, 18), (90, 17.4, 25.4, 31.8, 25.6), (270, 30, -22, 20, 22.4)):
        g = GROOVE
        while g < H - 1.6:
            out.append(hk.hollow(flat(x0, x1, [(.06, g + .02), (.06, g + .32)], 'concrete', at(d, o), 12), .45)); g += BAND
    out.append(slab(-34.4, -26, -29.1, -25.6, 4.8, 5.1, 'painted')); out.append(slab(-34.2, -26, -28.9, -25.6, 0, 1.2, 'concrete', None, 'bk'))
    for x, y, z, a, b, h in ((-33, 18, 29, 7, 3.4, 2.9), (-33, 11, 29, 7, 3.4, 2.9), (-29.5, -6.2, 29, 6, 5, 3), (1, 27.4, 21.4, 8, 2.6, 2.3), (34, 20, 17, 3.6, 9, 2.9), (28.5, 24, 17, 4, 3, 2.3), (-36, -18, 12.2, 6, 3, 2.5), (36.6, -15, 13.6, 3.4, 5, 2.5)):
        out.append(slab(x - a / 2, x + a / 2, y - b / 2, y + b / 2, z, z + h, 'painted', None, 'b'))
    for x, y, z in ((-39, 3, 29), (-34.8, 3, 29), (-30.6, 3, 29), (40, 24, 17), (40, 20, 17), (40, 16, 17)): out.append(hk.lathe([(1.4, 0), (1.4, 1.6), (0, 1.5)], 7, 'painted', T((x, y, z))))
    out += [slab(43, 43.9, .6, 3.1, 0, 19.2, 'white', None, 'bl'), slab(43, 43.7, 4.3, 4.9, 0, 19, 'copper', None, 'bl')]
    return out


# ---- the turbine hall --------------------------------------------------------------------------------------------------------------------------------

HX, HY = 48.0, 22.0                                  # the faces of the frames: the outer size
BASE, SHEET, LEDGE, EAVE = .8, 1.9, 13.0, 36.0       # how far behind them the concrete and the cladding stand; where the concrete ends; the underside of the eaves
GLASS0, GLASS1 = 28.6, 32.4
SIDES = ((90, HY, HX, (-42, -30, -18, -6, 6, 18, 30, 42)), (270, HY, HX, (-42, -30, -18, -6, 6, 18, 30, 42)), (0, HX, HY, (-18, -6, 6, 18)), (180, HX, HY, (-18, -6, 6, 18)))
DOOR = (31.5, 40.5, 9.0)


def hall():
    out = []
    r = random.Random(5)
    base_rows = [(0, -.4), (0, .02), (0, .45), (0, 1.0), (0, 1.8)]
    for z in (4.4, 8.7): base_rows += [(0, z - .09), (-.07, z), (0, z + .09)]
    base_rows += [(0, LEDGE - .06), (-.06, LEDGE), (BASE - SHEET - .1, LEDGE + .01)]
    for d, depth, half, posts in SIDES:
        m = wall(d) @ T((0, -depth, 0))
        long = half == HX
        lim = half - BASE
        edges = [-lim, *posts, lim]
        for i, (a, b) in enumerate(zip(edges, edges[1:])):
            bay = flat(a, b, [(o - BASE, z) for o, z in base_rows], 'concrete', m, 4 if d != 270 else 6)
            out.append(recolour(plain(bay), PALE, lambda f, k={}, r=r: f.normal.z < .3 and k.setdefault(int(f.center.z // 4.35), r.random() < .14)))
            s0, s1 = max(a, -half + SHEET), min(b, half - SHEET)
            # ribbed sheet, the glass strip with its bars, sheet again to the eaves
            out += ribs(s0, s1, (LEDGE + .3, LEDGE + 1.6, GLASS0 - .1), 1.5 if d != 270 else 2.0, .16, 'painted', m @ T((0, SHEET, 0)))
            out.append(flat(s0, s1, [(.02, GLASS1 + .2), (.02, EAVE)], 'painted', m @ T((0, SHEET, 0)), 6))
            n = m @ T((0, SHEET, 0))
            out += [slab(s0, s1, -.24, 0, LEDGE, LEDGE + .32, 'steel', n, 'bklr'), slab(s0, s1, -.3, 0, GLASS0 - .22, GLASS0, 'painted', n, 'klr'), slab(s0, s1, -.3, 0, GLASS1, GLASS1 + .22, 'painted', n, 'klr')]
            cells = spread(s0, s1, 2.6)
            out.append(field([(x, .03) for x in cells], [(0, GLASS0), (0, GLASS1)], 'glass', n))
            out += [field([(x - .06, 0), (x, .17), (x + .06, 0)], [(0, GLASS0), (0, GLASS1)], 'dark', n, nowear=True) for x in cells[1:-1]] + [flat(s0, s1, [(0, (GLASS0 + GLASS1) / 2 - .06), (.16, (GLASS0 + GLASS1) / 2), (0, (GLASS0 + GLASS1) / 2 + .06)], 'dark', n, nowear=True)]
            if b - a > 3: out += rail([(a + .55, BASE + .12, LEDGE), (b - .55, BASE + .12, LEDGE)], m=m, every=5.8)
        # the frames: free of the cladding above the ledge, tied back to it, carrying the eaves
        w = .55
        rows = [(0, z) for z in (-.4, .02, .9, 4, 20, EAVE - 2, EAVE)]
        for x in posts:
            c = [(x + a, -b) for a, b in ((-w, BASE + .02), (-w, .08), (-w + .08, 0), (w - .08, 0), (w, .08), (w, BASE + .02), (-w, BASE + .02))]
            out.append(field(c, rows, 'concrete', m))
            for z in (GLASS0 - .9,): out.append(slab(x - .16, x + .16, .5, SHEET, z, z + .5, 'steel', m, 'fk'))
            out.append(slab(x - .75, x + .75, .12, SHEET, EAVE - 1.0, EAVE + .02, 'concrete', m, 'tk'))
        # eaves: a deep concrete band all round, a gutter, a rail behind
        prof = [(-SHEET, EAVE), (-.1, EAVE), (0, EAVE + .1), (0, EAVE + 1.5), (-.1, EAVE + 1.6), (-.7, EAVE + 1.6)]
        xs = spread(-half, half, 4)
        n = len(xs)
        v = [(x if 0 < i < n - 1 else math.copysign(half + o, x), -o, z) for o, z in prof for i, x in enumerate(xs)]
        out.append(part(v, [(j * n + i, j * n + i + 1, j * n + n + i + 1, j * n + n + i) for j in range(len(prof) - 1) for i in range(n - 1)], 'concrete', m))
        # the roof's own water: a hopper and a pipe on the flank of every other frame, and its stains
        for x in posts[::3]:
            p = x + w + .22
            out += [slab(p - .25, p + .25, .15, .75, EAVE - .75, EAVE - .02, 'steel', m), hk.tube(hk.fillet([(p, .45, EAVE - .7), (p, .45, 14), (p, .45, .6), (p, .1, .25)], .2, 1), .12, 5, 'steel', cap=True, matrix=m)]
            for z in (4, 20): out.append(slab(x + w - .02, p + .15, .4, .5, z, z + .08, 'steel', m, 'l'))
            stain('hall', m @ Vector((p, BASE, 7)), .9, 7, .7); stain('hall', m @ Vector((p, BASE, 13)), 1.1, 9, .8)
        for x in spread(-half + 1, half - 1, 3):
            if r.random() < .6: stain('hall', m @ Vector((x, BASE, LEDGE)), r.uniform(.7, 1.4), r.uniform(2, 7), r.uniform(.4, .8))
            if r.random() < .4: stain('hall', m @ Vector((x, SHEET, LEDGE + 1.6)), .6, 1.7, .7)
            if r.random() < .45: stain('hall', m @ Vector((x, 0, EAVE + 1.5)), .9, 2, .7)
        for x in posts: stain('hall', m @ Vector((x, 0, EAVE)), .7, r.uniform(5, 16), .7)
    # the corners, one square post each, from the ground to the eaves
    for sx in (-1, 1):
        for sy in (-1, 1):
            a, b = sorted((sx * HX, sx * (HX - 1.95))); c, e = sorted((sy * HY, sy * (HY - 1.95)))
            q = [(a, c), (b, c), (b, e), (a, e)]
            pts = []
            for i in range(4):
                p, o, s = Vector(q[i]), Vector(q[i - 1]), Vector(q[(i + 1) % 4])
                pts += [p + (o - p).normalized() * .08, p + (s - p).normalized() * .08]
            zs = (-.4, .02, .5, 1.3, 3.2, 8, 14, 24, 33, EAVE)
            v = [(p.x, p.y, z) for z in zs for p in pts]
            out.append(part(v, [(8 * j + i, 8 * j + (i + 1) % 8, 8 * j + 8 + (i + 1) % 8, 8 * j + 8 + i) for j in range(len(zs) - 1) for i in range(8)], 'concrete'))
    # the front: the great door, the block where the pipe bridge lands, a ladder to the ledge, doors, louvres
    f = wall(90) @ T((0, BASE - HY, 0))
    x0, x1, h = DOOR
    out += [frame(x0, x1, 0, h, .5, .72, 'concrete', f, bevel=.05)] + roller(x0, x1, 0, h, f, .5)
    out += [slab(35.0, 37.0, -.17, -.05, 3.2, 3.9, 'glass', f, 'k')] + door(28.6, .1, f) + [bollard(x, -HY - .9) for x in (x0 - .6, x1 + .6)] + [bollard(x, -HY - 2.3) for x in (x0 - .6, x1 + .6)]
    out.append(hk.box((10.9, 1.2, 4), .05, 'concrete', T((0, -HY + .62, 11)), cuts=2))
    out += ladder(.1, LEDGE + 1.1, f @ T((-32, 0, 0)), off=.26, cage=2.3)
    out += door(-20.6, .1, f, hood=False) + door(8.2, .1, f, 1.8, 2.3, hood=False)
    bank = lambda f, x, w, z0, z1: [frame(x - w / 2, x + w / 2, z0, z1, .2, .4, 'concrete', f)] + louvre(x - w / 2, x + w / 2, z0, z1, f, .66, .3, posts=2.4)
    out += bank(f, -36, 7.2, 6.9, 9.4) + bank(f, -24, 7.2, 6.9, 9.4) + bank(f, -12, 7.2, 6.9, 9.4) + bank(f, 12, 7.2, 6.9, 9.4) + bank(f, 24, 7.2, 6.9, 9.4)
    g = wall(270) @ T((0, BASE - HY, 0))
    for x in (-36, 0, 36): out += bank(g, x, 7.2, 1.2, 5.6)
    out += door(-12, .1, g, 1.8, 2.3, hood=False) + door(24, .1, g, hood=False)
    for d in (0, 180):
        g = wall(d) @ T((0, BASE - HX, 0))
        out += bank(g, 0, 8, 6.9, 9.4) + bank(g, -12, 8, 1.2, 5.6) + door(12, .1, g, 1.8, 2.3, hood=False)
    # the roof: a low pitch, a row of ventilators, walks between them, rails at the edge
    z = EAVE + 1.0
    ys = (-HY + .7, -HY + 2.6, -8, 0, 8, HY - 2.6, HY - .7)
    zs = [z + (HY - .7 - abs(y)) * .02 for y in ys]
    xs = (-HX + .7, -HX + 2.6, -36, -24, -12, 0, 12, 24, 36, HX - 2.6, HX - .7)
    v = [(x, y, q) for y, q in zip(ys, zs) for x in xs]; n = len(xs)
    out.append(part(v, [(j * n + i, j * n + i + 1, j * n + n + i + 1, j * n + n + i) for j in range(len(ys) - 1) for i in range(n - 1)], 'roof'))
    for s in (90, 270, 0, 180):
        a, b = (HX, HY) if s in (90, 270) else (HY, HX)
        out.append(flat(-a + .7, a - .7, [(0, EAVE + 1.6), (0, z)][::-1], 'concrete', wall(s + 180) @ T((0, b - .7, 0)), 8))
    for k in range(8):
        x = -38.5 + 11 * k
        m = T((x, 0, z + .35)); top = 40 - z - .35
        out += [slab(-3.7, 3.7, -2.1, 2.1, -.2, .5, 'painted', m, 'bt'), hk.box((8.0, 5.2, .1), 0, 'painted', m @ T((0, 0, top - .55)))]
        for d in (90, 270): out += louvre(-3.6, 3.6, .5, top - .6, m @ wall(d) @ T((0, -2.0, 0)), .42, .24, .0, posts=3.6)
        out += [slab(s * 3.66 - .05, s * 3.66 + .05, -2.1, 2.1, .4, top - .6, 'painted', m, 'bt') for s in (-1, 1)]
        ridge = [(-4, -2.6, top - .5), (4, -2.6, top - .5), (4, 2.6, top - .5), (-4, 2.6, top - .5), (-3.4, 0, top), (3.4, 0, top)]
        out.append(part(ridge, [(0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4)], 'painted', m))
    out += [slab(-44, 44, y, y + .9, z + .5, z + .56, 'steel') for y in (-4.6,)]
    return out


def hall_far():
    out = []
    bx, by, sx, sy = HX - BASE, HY - BASE, HX - SHEET, HY - SHEET
    out += [slab(-bx, bx, -by, by, -.4, LEDGE, 'concrete', None, 'b'), slab(-HX, HX, -HY, HY, EAVE, EAVE + 1.6, 'concrete')]
    for d, depth, half, posts in SIDES:
        m = wall(d) @ T((0, -depth, 0)); n = m @ T((0, SHEET, 0)); s = half - SHEET
        out += [flat(-s, s, [(0, LEDGE), (0, LEDGE + 2), (0, GLASS0)], 'painted', n, 12), flat(-s, s, [(0, GLASS0), (0, GLASS1)], 'glass', n, 12), flat(-s, s, [(0, GLASS1), (0, EAVE)], 'painted', n, 12)]
        # a few broad ribs keep the wall's upright grain
        for a, b in zip([-half, *posts], [*posts, half]):
            for x in spread(a, b, 4)[1:-1]: out.append(field([(x - .3, 0), (x - .2, .15), (x + .2, .15), (x + .3, 0)], [(0, LEDGE), (0, GLASS0)], 'painted', n, nowear=True))
        for x in (*posts, -half + .9, half - .9):
            w = .55 if x in posts else .9
            out.append(field([(x - w, -BASE - .7), (x - w, 0), (x + w, 0), (x + w, -BASE - .7)], [(0, -.3), (0, EAVE)], 'concrete', m))
    f = wall(90) @ T((0, BASE - HY, 0))
    out += [flat(DOOR[0], DOOR[1], [(.1, 0), (.1, DOOR[2])], 'painted', f), slab(-5.45, 5.45, -HY, -by, 9, LEDGE, 'concrete', None, 'k')]
    for x in (-36, -24, -12, 12, 24): out.append(hk.hollow(flat(x - 3.6, x + 3.6, [(.1, 6.9), (.1, 9.4)], 'louvre', f), .5))
    for x in (-36, 0, 36): out.append(hk.hollow(flat(x - 3.6, x + 3.6, [(.1, 1.2), (.1, 5.6)], 'louvre', wall(270) @ T((0, BASE - HY, 0))), .5))
    for d in (0, 180): out += [hk.hollow(flat(-4, 4, [(.1, 6.9), (.1, 9.4)], 'louvre', wall(d) @ T((0, BASE - HX, 0))), .5), hk.hollow(flat(-16, -8, [(.1, 1.2), (.1, 5.6)], 'louvre', wall(d) @ T((0, BASE - HX, 0))), .5)]
    for k in range(8):
        x = -38.5 + 11 * k
        out += [slab(x - 3.7, x + 3.7, -2.2, 2.2, EAVE + 1.6, 39.4, 'louvre', None, 'b'), slab(x - 4, x + 4, -2.6, 2.6, 39.4, 39.95, 'painted')]
    return out


# ---- the pipe bridge ---------------------------------------------------------------------------------------------------------------------------------

LINES = ((-4.8, 15.2), (-1.6, 13.9), (1.6, 13.9), (4.8, 15.2))      # where the pipes run, and the top of each loop
PIPE_Z, PIPE_R, DECK = 11.0, .6, 9.6


def beam(a, b, w=.3, h=.6, mat='painted', t=.05):
    """An I-beam between two points, h upright."""
    x, y = w / 2, h / 2
    s = [(-x, -y), (x, -y), (x, t - y), (t / 2, t - y), (t / 2, y - t), (x, y - t), (x, y), (-x, y), (-x, y - t), (-t / 2, y - t), (-t / 2, t - y), (-x, t - y)]
    return hk.sweep([a, b], s, mat, up=(0, 0, 1))


def post(x, y, w, d, zs, c=.03, mat='painted'):
    """A square post with eased edges, in rows for the masks."""
    w, d = w / 2, d / 2
    q = [(-w + c, -d), (w - c, -d), (w, c - d), (w, d - c), (w - c, d), (c - w, d), (-w, d - c), (-w, c - d)]
    v = [(x + a, y + b, z) for z in zs for a, b in q]
    return part(v, [(8 * j + i, 8 * j + (i + 1) % 8, 8 * j + 8 + (i + 1) % 8, 8 * j + 8 + i) for j in range(len(zs) - 1) for i in range(8)], mat)


def loop(x, top, step=None, seg=4):
    return hk.fillet([(x, -4.98, PIPE_Z), (x, -2.35, PIPE_Z), (x, -2.35, top), (x, 2.35, top), (x, 2.35, PIPE_Z), (x, 4.98, PIPE_Z)], .95, seg, step)


def steam():
    out = []
    for y in (-3.9, 3.9):
        for x in (-6.55, 6.55):
            out += [post(x, y, .42, .5, (.45, 1.2, 4.5, 7.5, DECK - .02)), hk.box((1.0, 1.1, .7), .04, 'concrete', T((x, y, .1))), slab(x - .36, x + .36, y - .4, y + .4, .45, .5, 'steel', None, 'b')]
            out += [slab(x + a - .05, x + a + .05, y + b - .05, y + b + .05, .5, .58, 'steel', None, 'b') for a, b in ((-.29, -.32), (.29, .32)) if y < 0]
            s = -math.copysign(1, x)
            out.append(hk.tube([(x + s * .1, y, 7.6), (x + s * 1.6, y, 9.1)], .09, 6, 'painted', cap=False))
            stain('steam', (x, y - .25, 9), .3, 3, .7); stain('steam', (x, y, 1.0), .5, .6, .8)
        out.append(beam((-6.7, y, 9.3), (6.7, y, 9.3), .34))
    for x in (-6.75, 6.75): out.append(beam((x, -5, 9.36), (x, 5, 9.36), .22, .46))
    out += [slab(x - .11, x + .11, -4.9, 4.9, 9.13, DECK, 'painted', None, 't') for x in (-3.2, 0, 3.2)]
    out.append(hk.box((13.7, 9.96, .05), 0, 'steel', T((0, 0, DECK + .02)), cuts=3))
    for s in (-1, 1): out += rail([(s * 6.9, -4.95, DECK + .04), (s * 6.9, 4.95, DECK + .04)], every=1.65, sides=4) + [slab(*sorted((s * 6.92, s * 6.9)), -4.98, 4.98, DECK + .04, DECK + .2, 'painted')]
    for i, (x, top) in enumerate(LINES):
        path = loop(x, top)
        out.append(hk.tube(path, PIPE_R, 12, 'white', cap=False))
        # the lagging's bands, a flange at each wall
        def ring(p, d, r=PIPE_R, w=.1, mat='painted'):
            return hk.lathe([(r - .01, -w / 2), (r + .024, -w / 2 + .012), (r + .024, w / 2 - .012), (r - .01, w / 2)], 12, mat, T(p) @ Vector(d).to_track_quat('Z', 'Y').to_matrix().to_4x4(), nowear=True)
        for y in (-2.35, 2.35): out.append(ring((x, y, (PIPE_Z + top) / 2), (0, 0, 1)))
        for s in (-1, 1): out.append(hk.lathe([(PIPE_R, -.5), (PIPE_R + .3, -.48), (PIPE_R + .3, -.02), (PIPE_R, 0)], 12, 'steel', T((x, s * 4.98 + (.5 if s < 0 else 0), PIPE_Z)) @ hk.turned(x=-90)))
        # shoes on the deck, and the loop hung from its own frame
        for y in (-3.9, 3.9): out += [slab(x - .5, x + .5, y - .12, y + .12, DECK + .04, PIPE_Z - .35, 'steel', None, 'b')]
        for y in (-1.25, 1.25): out.append(hk.tube([(x, y, top + .5), (x, y, 16.3)], .035, 4, 'steel', cap=False))
        for y in (-1.25, 1.25): out.append(ring((x, y, top), (0, 1, 0), PIPE_R + .02, .16, 'steel'))
        stain('steam', (x, -4.5, PIPE_Z), .7, 1, .6)
    for y in (-1.25, 1.25):
        for x in (-6.55, 6.55): out.append(slab(x - .15, x + .15, y - .15, y + .15, DECK, 16.3, 'painted', None, 'b'))
        out.append(beam((-6.8, y, 16.45), (6.8, y, 16.45), .28, .42))
    for x in (-6.55, 6.55): out += [slab(x - .1, x + .1, -1.1, 1.1, 16.25, 16.5, 'painted', None, 'fk'), hk.tube([(x, -1.25, 10), (x, 1.25, 16.1)], .05, 5, 'steel', cap=False), hk.tube([(x, 1.25, 10), (x, -1.25, 16.1)], .05, 5, 'steel', cap=False)]
    # small lines and a cable tray under the rail
    out += [hk.tube([(x, -4.98, DECK + .32), (x, 4.98, DECK + .32)], r, 6, mat, cap=False) for x, r, mat in ((6.35, .12, 'copper'), (6.05, .08, 'steel'), (-6.3, .14, 'painted'))]
    return out


def steam_far():
    out = [slab(x - .22, x + .22, y - .25, y + .25, 0, 9, 'painted', None, 'bt') for x in (-6.55, 6.55) for y in (-3.9, 3.9)]
    out.append(slab(-6.9, 6.9, -5, 5, 9, DECK + .05, 'painted'))
    out += [hk.tube(loop(x, top, None, 1), PIPE_R, 6, 'white', cap=False) for x, top in LINES]
    for y in (-1.25, 1.25): out += [slab(-6.8, 6.8, y - .14, y + .14, 16.25, 16.65, 'painted')] + [slab(x - .15, x + .15, y - .15, y + .15, DECK, 16.3, 'painted', None, 'bt') for x in (-6.55, 6.55)]
    out += [slab(s * 6.9 - .03, s * 6.9 + .03, -4.95, 4.95, DECK + 1.05, DECK + 1.12, 'painted') for s in (-1, 1)]
    return out


# ---- the stack ---------------------------------------------------------------------------------------------------------------------------------------

TALL, CHANGE = 76.0, 50.6


def bore(z): return 1.8 - .6 * z / TALL


def stack():
    out = []
    rows = [(1.8, .6), (1.8, 1.1), (1.79, 1.8), (1.78, 2.7)]
    for k in range(1, 12):
        z = 4.2 * k + .1
        rows += [(bore(z), z - .07), (bore(z) - .045, z), (bore(z), z + .07)] if k < 3 else [(bore(z) + .012, z - .03), (bore(z) - .035, z + .03)]
    rows += [(bore(CHANGE), CHANGE - .8), (bore(CHANGE) + .16, CHANGE - .7), (bore(CHANGE) + .16, CHANGE), (bore(CHANGE) - .05, CHANGE + .04)]
    ob = hk.lathe(rows, 18, 'concrete', uv_radius=1.6)
    out.append(recolour(hk.roughen(ob, .008, 1.2), PALE, lambda f: 0 < f.center.z < 46 and int((f.center.z - .1) // 4.2) in (2, 5, 9)))
    out.append(hk.lathe([(2.9, -.4), (2.9, 0), (2.9, .52), (2.82, .6), (1.8, .66)], 8, 'concrete'))
    z = CHANGE
    steel = [(bore(z) - .06, z)]
    while z < TALL - 3:                              # rolled drums, flanged together
        n = min(z + 6.3, TALL)
        steel += [(bore(n) - .02, n - .12), (bore(n) + .09, n - .11), (bore(n) + .09, n), (bore(n) - .03, n + .01)]; z = n
    steel += [(bore(TALL) - .1, TALL), (bore(TALL) - .1, TALL - 2.2)]
    out += [hk.lathe(steel, 18, 'painted', uv_radius=1.3), hk.lathe([(1.12, TALL - 2.1), (0, TALL - 2.0)], 18, 'dark')]
    # three fins winding up the steel: they break the wind's beat
    for s in range(3):
        path = [hk.at(s * 120 - 24 * k, bore(56 + k * 1.2) + .06, 56 + k * 1.2).translation for k in range(11)]
        v = [q for k in range(11) for a, r in ((0, 0), (0, .24)) for q in (hk.at(s * 120 - 24 * k - 1, bore(56 + k * 1.2) - .04 + r, 56 + k * 1.2).translation, hk.at(s * 120 - 24 * k + 1, bore(56 + k * 1.2) - .04 + r, 56 + k * 1.2).translation)]
        f = []
        for k in range(10):
            a, b = 4 * k, 4 * k + 4                  # inner left, inner right, outer left, outer right
            f += [(a, a + 2, b + 2, b), (a + 2, a + 3, b + 3, b + 2), (a + 3, a + 1, b + 1, b + 3)]
        out.append(hk.mesh(v, [q[::-1] for q in f], 'painted'))
    # platforms, the lamps on them, brackets
    for z in (38.0, 69.4):
        r, o = bore(z), bore(z) + 1.15
        out.append(hk.lathe([(r - .05, z - .06), (o, z - .06), (o, z + .1), (r - .05, z + .1)], 20, 'steel'))
        out += rail([hk.at(24 * k, o - .05, z + .1).translation for k in range(15)], closed=True, every=1.5)
        for k in range(8):
            m = round_wall(45 * k + 10, 0)
            out.append(part([(s, -a, b) for s in (-.04, .04) for a, b in ((r - .02, z - 1.1), (o - .1, z - .06), (r - .02, z - .06))], [(0, 1, 2), (5, 4, 3), (0, 3, 4, 1)], 'steel', m, local=True))
            stain('stack', hk.at(45 * k + 10, r, z - .4).translation, .3, 3.5 + k % 3 * 2, .8)
    for z, r in ((39.2, bore(38) + 1.1), (TALL + .05, bore(TALL) - .02)):
        for d in (0, 90, 180, 270):
            m = hk.at(d + 24, r, z)
            out += [hk.lathe([(.13, -.12), (.13, .06), (0, .06)], 6, 'steel', m), hk.lathe([(.15, .06), (.17, .2), (.12, .36), (0, .42)], 6, 'lampglass', m)]
    # the ladder leans with the wall
    lean = math.degrees(math.atan(.6 / TALL))
    m = round_wall(200, 1.8) @ hk.turned(x=-lean)
    out += ladder(.7, 37.9, m, off=.35, fine=4) + ladder(38.1, 69.3, m, off=.35, fine=4, cage=1.2) + ladder(69.5, TALL - .2, m, off=.35, fine=4, cage=1.2)
    # the duct that feeds it, a door, the earth strap
    sq = [(-.8, -.95), (.8, -.95), (.8, .95), (-.8, .95)]
    out.append(hk.sweep([(0, 1.2, 9), (0, 3.0, 9), (0, 3.9, 8.1), (0, 3.9, 4), (0, 3.9, .3)], sq, 'painted', up=None))
    for z in (2.4, 4.6, 6.8): out.append(slab(-1.03, 1.03, 2.9, 4.92, z, z + .14, 'steel'))
    out += [slab(-1.3, 1.3, 2.7, 5.1, -.3, .32, 'concrete', None, 'b'), *frame_ring(9.0)]
    out += door(0, .66, round_wall(90, 1.8), lamp=True, hood=False)
    r = random.Random(3)
    for k in range(9): stain('stack', hk.at(r.random() * 360, bore(50), CHANGE - .8).translation, .35, r.uniform(4, 14), .9)
    for k in range(6): stain('stack', hk.at(r.random() * 360, bore(75), TALL).translation, .35, r.uniform(3, 6), .8)
    return out


def frame_ring(z):
    """The concrete collar where the duct goes in."""
    return [slab(-1.15, 1.15, .9, 2.05, z - 1.35, z + 1.35, 'concrete')]


def stack_far():
    out = [hk.lathe([(2.9, 0), (2.9, .6), (1.8, .62), (bore(20), 20), (bore(38), 38), (bore(CHANGE), CHANGE)], 10, 'concrete'),
           hk.lathe([(bore(CHANGE) + .1, CHANGE - .7), (bore(CHANGE) + .1, CHANGE), (bore(CHANGE) - .06, CHANGE), (bore(64), 64), (bore(TALL), TALL), (0, TALL - .3)], 10, 'painted')]
    for z in (38, 69.4): out += [hk.lathe([(bore(z), z - .8), (bore(z) + 1.15, z), (bore(z) + 1.15, z + .5), (bore(z), z + .1)], 10, 'steel')]
    for z, r in ((39.2, bore(38) + 1.1), (TALL + .05, bore(TALL) - .02)): out += [hk.lathe([(.16, -.1), (.16, .35), (0, .42)], 4, 'lampglass', hk.at(d + 24, r, z)) for d in (0, 90, 180, 270)]
    m = round_wall(200, 1.8) @ hk.turned(x=-math.degrees(math.atan(.6 / TALL)))
    out += [slab(-.3, .3, -1.05, -.35, .7, TALL - .3, 'steel', m, 'bt', local=True), slab(-.8, .8, 1.2, 4.85, 8, 9.9, 'painted'), slab(-.8, .8, 2.95, 4.85, 0, 8, 'painted', None, 'bt')]
    return out


# ---- all of it ---------------------------------------------------------------------------------------------------------------------------------------

def main():
    a = hk.args(); out = a[0]
    rays = int(a[-1]) if a[-1].isdigit() else 96
    hk.reset()
    dome_stains()
    near = dict(dome=lambda: drum() + buttresses() + ties() + hatch() + side_door() + dome_metal(), aux=aux, hall=hall, steam=steam, stack=stack)
    far = dict(dome=dome_far, aux=aux_far, hall=hall_far, steam=steam_far, stack=stack_far)
    done = []
    for name in near:
        for tag, make in ((name, near[name]), (name + '_far', far[name])):
            ob = hk.join(tag, make())
            soften(ob)
            hk.bake_masks(ob, stains=STAINS.get(name, ()), reach=4.0, rays=rays)
            lift(ob, .45, tag != name)
            if tag == 'dome': under_laps(ob)
            done.append(ob)
    hk.export_glb(done, os.path.join(out, 'unit.glb'))


if __name__ == '__main__': main()
