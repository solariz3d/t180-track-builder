# tools/blender/nuclear/cooling.py: THE COOLING SIDE OF THE PLANT. Low round fan towers, spray ponds and their shades, the pump house, the cascade, a settling tank, the pipe rack.
#   blender -b --factory-startup -P tools/blender/nuclear/cooling.py -- app/home/world/assets/nuclear
# Writes cooling.glb: fantower, spray, canopy, intake, spillway, clarifier, rack, each with a `_far`. What the file carries is told in hubkit.py.
# While shaping: HUB_RAYS=16 bakes quickly, HUB_ONLY=rack,spray builds only those.
# Every wall is made in one frame, hk.at(angle): local X looks outward, Y runs along the wall, Z up. Angle 90 is the front.
import itertools, math, os, random, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.dont_write_bytecode = True
import bmesh
import hubkit as hk
from mathutils import Matrix, Vector, noise

T = Matrix.Translation
RAYS = int(os.environ.get('HUB_RAYS', 96))


# ---- makers -----------------------------------------------------------------------------------------------------------------------------------------

def skin(rows, mat='concrete', m=None, ends=False, off=(0, 0), nowear=False):
    """A sheet through rows of points: along a row to the right, row over row upward, seen from outside. `ends` closes both sides of it."""
    n = len(rows[0])
    faces = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(len(rows) - 1) for i in range(n - 1)]
    if ends: faces += [tuple(j * n for j in range(len(rows))), tuple(j * n + n - 1 for j in reversed(range(len(rows))))]
    # the surface runs on round the edges, u along the longest row and v up the longest column: no seams, so fewer vertices in the file
    walk = lambda lines: max(([0, *itertools.accumulate(math.dist(a, b) for a, b in zip(q, q[1:]))] for q in lines), key=lambda w: w[-1])
    u, v = walk(rows), walk(list(zip(*rows)))
    uvs = [(u[k % n] + off[0], v[k // n] + off[1]) for f in faces[:(len(rows) - 1) * (n - 1)] for k in f]
    for f in faces[(len(rows) - 1) * (n - 1):]:
        flat = [Vector(rows[k // n][k % n]) for k in f]
        side = Vector((flat[-1] - flat[0]).to_2d()).length > 1e-6 and (flat[-1] - flat[0]).to_2d().normalized() or Vector((1, 0))
        uvs += [(q.to_2d().dot(side), q.z) for q in flat]
    return hk.mesh([p for r in rows for p in r], faces, mat, uvs, m, nowear)


def run(prof, ys, mat='concrete', m=None, **kw):
    """A profile of (outward, up), its outside on the right as it goes up, carried along the wall through the stations `ys`."""
    return skin([[(x, y, z) for y in ys] for x, z in prof], mat, m, **kw)


def spread(a, b, n):
    return [a + (b - a) * k / n for k in range(n + 1)]


def panel(y0, y1, z0, z1, m, nx=2, nz=2, b=.025, mat='concrete', rnd=None, zs=None):
    """One pour of a wall: a flat with its edges broken back by `b`, so that two of them meet in a joint."""
    ys = [y0, *([y0 + b, y0 + .4, y1 - .4, y1 - b] if nx == 'runs' else spread(y0 + b, y1 - b, nx)), y1]
    zs = [z0, *(zs or spread(z0 + b, z1 - b, nz)), z1]
    d = rnd.uniform(-.006, .006) if rnd else 0
    edge = lambda y, z: -b if y in (y0, y1) or z in (z0, z1) else d
    return skin([[(edge(y, z), y, z) for y in ys] for z in zs], mat, m, off=(rnd.random() * 7, rnd.random() * 3) if rnd else (0, 0))


def bar(a, b, w, h, mat='steel', n=1, cap=False, up=(0, 0, 1), m=None):
    """A plain square bar from a to b, `w` wide and `h` along `up`."""
    a, b = Vector(a), Vector(b)
    if abs((b - a).normalized().dot(Vector(up))) > .95: up = (1, 0, 0)
    return hk.sweep([a.lerp(b, k / n) for k in range(n + 1)], [(w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2), (-w / 2, -h / 2)], mat, up=up, cap=cap, matrix=m, nowear=max(w, h) < .13)


def ibeam(pts, w, h, mat='steel', up=(0, 0, 1), t=.03, m=None, cap=False):
    """A rolled I section along a path."""
    x, y, s = w / 2, h / 2, t * .6
    return hk.sweep(pts, [(x, -y), (x, t - y), (s, t - y), (s, y - t), (x, y - t), (x, y), (-x, y), (-x, y - t), (-s, y - t), (-s, t - y), (-x, t - y), (-x, -y)], mat, up=up, cap=cap, matrix=m)


def ring(prof, sides, mat='concrete', m=None, **kw):
    return hk.lathe(prof, sides, mat, m, **kw)


def steps(n, rise, tread, width, mat, m, drop=.2):
    """A flight that climbs toward local -X from the origin, closed below and at both sides."""
    prof = [(.0, -drop)]
    for k in range(n): prof += [(-k * tread, k * rise), (-k * tread, (k + 1) * rise)]
    prof += [(-n * tread, n * rise), (-n * tread, n * rise - drop)]
    return run(prof + [prof[0]], (-width / 2, width / 2), mat, m, ends=True)


def lamp(m, glass='lampglass'):
    """A bulkhead lamp on a wall: a hood and a lens under it. Local X out."""
    return [run([(0, .08), (.2, .08), (.2, .15), (0, .2)], (-.21, .21), 'steel', m, nowear=True), run([(0, -.09), (.13, -.07), (.15, .08)], (-.17, .17), glass, m, nowear=True)]


def bollard(x, y, m=None):
    return ring([(.11, -.3), (.11, .98), (.07, 1.06), (0, 1.08)], 6, 'yellow', (m or Matrix()) @ T((x, y, 0)) @ hk.turned(x=(x * 7 % 3) - 1.5, y=(y * 5 % 3) - 1.5))


def spike(m, h, r0=.035, r1=.11, lip=.16, mat='steel', sides=3):
    """A nozzle on its pipe: thin, many, and so without a seam."""
    rings = [(r0, 0), (r0, h), (r1, h + lip)] if lip else [(r0, 0), (r1, h)]
    verts = [(r * math.cos(math.tau * k / sides), r * math.sin(math.tau * k / sides), z) for r, z in rings for k in range(sides)]
    faces = [(j * sides + k, j * sides + (k + 1) % sides, (j + 1) * sides + (k + 1) % sides, (j + 1) * sides + k) for j in range(len(rings) - 1) for k in range(sides)]
    return hk.mesh(verts, faces, mat, [(verts[v][0], verts[v][2]) for f in faces for v in f], m, True)


def rails(pts, mat='painted', height=1.1, posts=True, r=.026, sides=3, mid=True):
    """A handrail over a line of points on a floor, a post at each."""
    up = lambda h: [Vector(p) + Vector((0, 0, h)) for p in pts]
    out = [hk.tube(up(h), r, sides, mat, cap=False) for h in ((height, height * .55) if mid else (height,))]
    if posts: out += [spike(T(p), height, .03, .03, 0, mat) for p in pts]
    return out


def bloom(ob, f):
    """Add to the stain mask by a rule: f(place, normal) -> 0..1."""
    me = ob.data
    col = me.color_attributes[hk.MASKS].data
    seen = [f(v.co, v.normal) for v in me.vertices]
    for l in me.loops:
        c = col[l.index].color
        c[2] = max(c[2], min(1, seen[l.vertex_index]))
    return ob


def lumps(p, size, seed=0):
    """Soft noise, 0..1, `size` metres to a lump."""
    return .5 + .5 * max(-1, min(1, 1.5 * noise.noise(Vector(p) / size + Vector((seed, seed * 1.7, 0)))))


def shade(ob, angle):
    """hubkit's shading, but a thin round bar stays smooth however few sides it has: a hard edge costs two more vertices."""
    bm = bmesh.new(); bm.from_mesh(ob.data)
    thin = bm.faces.layers.bool.get(hk.NOWEAR)
    for f in bm.faces: f.smooth = True
    for e in bm.edges: e.smooth = len(e.link_faces) == 2 and (e.calc_face_angle(0) < math.radians(angle) or thin and all(f[thin] and len(f.verts) == 4 for f in e.link_faces))
    bm.to_mesh(ob.data); bm.free()
    return hk.modifier(ob, 'WEIGHTED_NORMAL', keep_sharp=True, weight=50)


def unbury(ob):
    """A corner pushed into its neighbour bakes black and drags its whole face dark: give it what the open corners beside it have."""
    me = ob.data
    col, open_ = me.color_attributes[hk.MASKS].data, {}
    for l in me.loops: open_[l.vertex_index] = max(open_.get(l.vertex_index, 0), col[l.index].color[0])
    shut = {v for v, a in open_.items() if a < .06}
    for _ in range(3):
        near = {}
        for f in me.polygons:
            if me.materials[f.material_index].name == 'dark': continue
            good = [open_[v] for v in f.vertices if v not in shut]
            if good:
                for v in f.vertices:
                    if v in shut: near.setdefault(v, []).extend(good)
        for v, a in near.items(): open_[v] = .8 * sum(a) / len(a)
        shut -= set(near)
        for f in me.polygons:
            for i in f.loop_indices:
                v = me.loops[i].vertex_index
                if v in near: col[i].color = (open_[v], *col[i].color[1:])
    # wear differs from face to face at a corner, and every difference is one more vertex: even it out where no car comes near
    sets = {}
    for f in me.polygons:
        name = me.materials[f.material_index].name
        for i in f.loop_indices:
            v = me.loops[i].vertex_index
            sets.setdefault((v, name), []).append(i)
    for (v, name), loops in sets.items():
        worn = [col[i].color[1] for i in loops]
        g = sum(worn) / len(worn)
        if name in ('concrete', 'patch', 'louvre') and me.vertices[v].co.z < 4.7 and max(worn) - min(worn) > .3: continue
        for i in loops: c = col[i].color; col[i].color = (c[0], g, c[2], 1)
    return ob


def finish(near, far, stains=(), rule=None, ground=True, extra=(), rays=1.0):
    for ob in (near, far):
        shade(ob, 50 if ob is near else 60)
        hk.bake_masks(ob, ground=ground, stains=stains, extra=extra, rays=max(8, int(RAYS * rays)))
        unbury(ob)
        if rule: bloom(ob, rule)
    return [near, far]


# ---- the fan tower ----------------------------------------------------------------------------------------------------------------------------------

BAYS, BAY = 48, 7.5
DRUM, RIM_R, RIM, DECK = 46.0, 47.3, 1.2, 14.0
CHORD = math.cos(math.radians(BAY / 2))                # a flat bay's middle lies this much nearer than its ends
BLADES = [1.55 + 2.27 * k for k in range(5)]
FANS = [(34.0, 360 / 11 * k + 8) for k in range(11)] + [(15.2, 72 * k + 20) for k in range(5)]
STAIR, RISERS = 90, (112.5, 120.0)
# a blade leans out as it rises, so that the falling water runs back in: (outward, up)
BLADE = [(44.42, 0), (44.93, .74), (45.42, 1.44), (45.5, 1.49), (45.5, 1.61), (45.42, 1.65), (44.3, .06)]


def columns(rnd):
    out = []
    zs = [(.45, 0), (1.1, 0), (1.8, 0), (2.9, 0), (4.56, 0), (4.6, .03), (4.64, 0), (8.6, 0), (12.95, 0)]
    for k in range(BAYS):
        m = hk.at(BAY * (k + .5)) @ hk.turned(y=rnd.uniform(-.05, .05))
        w = .37 + rnd.uniform(-.008, .008)
        rows = []
        for z, v in zs:
            o, s = 45.9 - v + (.08 if z < 1.2 else 0), w - v + (.05 if z < 1.2 else 0)
            rows.append([(44.2, -s, z), (o - .07, -s, z), (o, .07 - s, z), (o, s - .07, z), (o - .07, s, z), (44.2, s, z)])
        out.append(skin(rows, 'concrete', m, off=(k * 1.37, k * .61)))
        # a repair in newer mortar, on some of them
        if k % 4 == 1:
            h, z = rnd.uniform(.5, 1.5), rnd.uniform(1.6, 3.4)
            s = rnd.uniform(.1, .2)
            out.append(run([(45.89, z), (45.914, z + .03), (45.914, z + h), (45.89, z + h + .03)], (-.27, s), 'patch', m))
    return out


def louvres(rnd):
    out = []
    gone = {(7, 2), (31, 3)}
    fresh = {(rnd.randrange(BAYS), rnd.randrange(5)) for _ in range(17)}
    for k in range(BAYS):
        for i, z in enumerate(BLADES):
            if (k, i) in gone: continue
            n = 3 if i < 1 else 2
            ys = spread(-2.66, 2.66, n)
            tilt = rnd.uniform(-1.3, 1.3)
            m = hk.at(BAY * k) @ T((45, 0, z + rnd.uniform(-.03, .03))) @ hk.turned(x=rnd.uniform(-.35, .35), y=tilt) @ T((-45, 0, 0))
            rows = [[[x, y, q] for y in ys] for x, q in BLADE]
            # the lip is knocked and spalled: here and there a corner is back a little
            for r in (2, 3, 4):
                for p in rows[r][1:-1]: p[0] -= rnd.random() ** 3 * .05; p[2] -= rnd.random() ** 4 * .05
            # from the second blade up nobody sees the back of one
            rows = rows if i < 1 else rows[:-2] if i < 2 else [rows[0], *rows[3:-2]]
            out.append(skin(rows, 'patch' if (k, i) in fresh else 'louvre', m, off=(k * 2.3 + i, i * 1.7)))
    return out


def fascia(rnd):
    """The edge beam and parapet, one precast piece to a bay, no two quite in line."""
    e = DRUM * CHORD
    prof = [(44.7, 12.9), (e, 12.9), (e, 13.4), (e - .07, 13.45), (e - .07, 14.55), (e - .12, 14.6), (e - .3, 14.6), (e - .3, 13.98)]
    half = DRUM * math.sin(math.radians(BAY / 2)) - .015
    return [run(prof, (-half, half), 'concrete', hk.at(BAY * k) @ T((rnd.uniform(-.025, 0), 0, rnd.uniform(-.012, .012))), off=(k * 3.1, k * .4)) for k in range(BAYS)]


def fan(deg, r, sides=14):
    m = hk.at(deg, r, DECK)
    prof = [(4.72, -.02), (4.38, 1.1), (4.45, 2.5), (4.75, 3.86), (4.75, 4.0), (4.6, 4.0), (4.22, 1.7)]
    out = [ring(prof, sides, 'white', m), ring([(4.24, 1.5), (0, 1.5)], sides, 'dark', m),
           ring([(.8, 1.9), (.8, 2.2), (0, 2.45)], 6, 'painted', m)]
    turn = r * 13 + deg
    for k in range(6):
        b = m @ hk.turned(z=turn + 60 * k) @ T((0, 0, 2.05)) @ hk.turned(x=16)
        out.append(hk.mesh([(.6, -.28, 0), (4.1, -.6, 0), (4.1, .5, 0), (.6, .3, 0)], [(0, 1, 2, 3)], 'steel', None, b))
    # the motor stands outside the stack, its shaft goes in through the side
    out += [hk.box((1.3, .7, 1.0), 0, 'painted', m @ T((5.95, 0, .48))),
            bar((5.4, 0, .75), (4.3, 0, 1.0), .26, .26, 'steel', m=m)]
    return out


def stair_tower(m):
    """Open flights between two concrete blades, a bridge over the parapet at the top."""
    out, rise = [], (DECK + .68) / 6
    a, b = RIM_R + .12, RIM_R + 2.85
    for s in (-1, 1):
        rows, c = [], .04
        for z, v in ((-.4, 0), (.06, 0), (.6, 0), (1.3, 0), (2.2, 0), (3.97, 0), (4.0, .025), (4.03, 0), (9.97, 0), (10, .025), (10.03, 0), (15.9, 0)):
            x0, x1, y0, y1 = a + v, b - v, s * 3.1 - .14 + v, s * 3.1 + .14 - v
            rows.append([(x, y, z) for x, y in ((x0, y0), (x1 - c, y0), (x1, y0 + c), (x1, y1 - c), (x1 - c, y1), (x0, y1))])
        out.append(skin(rows, 'concrete', m, off=(s * 2.2, 0)))
    out.append(hk.box((b - a + .3, 6.9, .22), .03, 'concrete', m @ T(((a + b) / 2, 0, 16.0))))
    for i in range(6):
        s, z = (1 if i % 2 == 0 else -1), i * rise
        x = b - .62 if i % 2 == 0 else a + .66
        f = m @ T((x, -2 * s, z)) @ hk.turned(z=-90 * s)
        out.append(steps(8, rise / 8, .5, 1.1, 'steel', f))
        e = .56 if i % 2 == 0 else -.56
        for h in (.55, 1.05): out.append(hk.tube([(x + e, -2 * s, z + h + .1), (x + e, 2 * s, z + rise + h)], .025, 3, 'painted', cap=False, matrix=m))
        out.append(hk.box((b - a - .1, 1.0, .1), 0, 'steel', m @ T(((a + b) / 2, 2.47 * s, z + rise - .05))))
        for h in (.55, 1.05): out.append(hk.tube([(b - .08, 1.98 * s, z + rise + h), (b - .08, 2.95 * s, z + rise + h)], .025, 3, 'painted', cap=False, matrix=m))
    top = 6 * rise
    out.append(hk.box((2.1, 1.1, .1), 0, 'steel', m @ T((a - .95, -2.42, top - .05))))
    for y in (-1.9, -2.94): out += [hk.tube([(a + .1, y, top + h), (a - 1.9, y, top + h)], .025, 3, 'painted', cap=False, matrix=m) for h in (.55, 1.05)]
    out.append(steps(3, .2, .3, 1.0, 'steel', m @ T((a - 2.85, -2.42, DECK)) @ hk.turned(z=180)))
    return out


def risers():
    out = []
    for d in RISERS:
        m, r = hk.at(d), RIM_R + 1.75
        out.append(hk.tube(hk.fillet([(r, 0, -.3), (r, 0, 2.2), (r, 0, 7.5), (r, 0, 16.3), (41.6, 0, 16.3), (41.6, 0, DECK)], 1.3, 4), .72, 11, 'copper', cap=False, matrix=m))
        for z in (1.45, 7.0): out.append(ring([(.7, -.09), (.86, -.09), (.86, .09), (.7, .09)], 12, 'steel', m @ T((r, 0, z))))
        out.append(hk.box((2.3, 2.3, 1.5), .06, 'concrete', m @ T((r, 0, .1))))
        out.append(ring([(1.1, 0), (1.05, .4), (.7, .45)], 10, 'concrete', m @ T((41.6, 0, DECK - .02))))
        for z in (4.4, 10.8): out += [bar((45.8, s, z), (r + .3, s, z), .12, .24, 'steel', m=m) for s in (-.8, .8)] + [bar((r + .78, -.86, z), (r + .78, .86, z), .12, .24, 'steel', cap=True, m=m)]
        out += [bollard(r + 1.75, y, m) for y in (-1.3, 1.3)]
    return out


def salt(p, n):
    """White crust: what the drift leaves low on the columns, on the basin's rim and along the lips of the blades."""
    r = math.hypot(p.x, p.y)
    if r < 44.25 or p.z > 13 or p.z < .64 and r < RIM_R - .5: return 0
    a = math.atan2(p.y, p.x) * 46
    if r > RIM_R - .5:                                              # the rim, and what has run down from it
        return min(1, (.75 if p.z > 1.1 else .75 * max(0, 1 - (1.2 - p.z) / 1.5)) * (.25 + 1.1 * lumps((a, p.z * .4, 0), 1.9, 9)))
    if r > 45.55 or abs((a / 46 * 180 / math.pi) % BAY - BAY / 2) < .55:      # a column: a tide line that wanders from one to the next
        top = 1.7 + 3.4 * lumps((round(a / 6.02) * 3.7, 0, 0), 5, 2)
        return min(1, max(0, 1 - max(0, p.z - 1.0) / top) ** .7 * (.55 + .6 * lumps((a * 2, p.z * 1.5, 0), 1.2, 5)))
    low = max(0, 1 - (p.z - 1.5) / 9)
    return (.25 + .75 * low) * lumps((a, p.z, 0), 2.6, 3) * (1 if r > 45.3 else .35)


def fantower():
    rnd = random.Random(760)
    turn, flat = hk.turned(z=BAY / 2), RIM_R * math.cos(math.radians(BAY / 4))
    basin = [(RIM_R, -.4), (RIM_R, .1), (RIM_R, .55), (RIM_R, 1.16), (RIM_R - .04, RIM), (RIM_R - .36, RIM), (RIM_R - .4, 1.16), (RIM_R - .4, .5)]
    parts = [hk.roughen(ring(basin, 96, m=hk.turned(z=BAY / 4)), .01, 1.4),
             ring([(48.5, -.4), (48.5, .05), (48.44, .09), (47.2, .13)], 48, m=turn), ring([(46.95, .62), (43.4, .62)], 48, 'dark', turn),
             ring([(43.6, .6), (43.6, 13)], 24, 'dark'), ring([(45.7, DECK), (30, DECK + .04), (0, DECK + .1)], 48, m=turn)]
    # the basin wall was cast in lengths: a dark line where two meet
    parts += [hk.hollow(run([(flat + .009, .12), (flat + .009, 1.14)], (-.018, .018), 'concrete', hk.at(BAY * (k + .5)), nowear=True), .75) for k in range(BAYS)]
    parts += columns(rnd) + louvres(rnd) + fascia(rnd)
    for r, d in FANS: parts += fan(d, r)
    line = [hk.at(STAIR + BAY * (k + .5), 45.78, 14.58).translation for k in range(BAYS)]
    parts += [hk.tube([p + Vector((0, 0, h)) for p in line], .03, 3, 'painted', cap=False) for h in (.56,)]
    parts += [spike(T(p), .56, .03, .03, 0, 'painted') for p in line]
    parts += stair_tower(hk.at(STAIR)) + risers()
    for k in range(0, BAYS, 6): parts += lamp(hk.at(BAY * (k + .5), 45.89, 5.3))
    parts += [bollard(RIM_R + 3.6, y, hk.at(STAIR)) for y in (-3.3, 3.3)]
    near = hk.join('fantower', parts)

    # from far: the bands, the ribs and the ring of stacks
    low = [ring([(RIM_R, -.4), (RIM_R, RIM), (46.9, RIM)], 48, m=turn), ring([(46.9, .62), (43.5, .62), (43.5, 13)], 24, 'dark', turn),
           ring([(44.9, 12.9), (DRUM, 12.9), (DRUM, 14.6), (45.7, DECK), (0, DECK + .1)], 48, m=turn)]
    low += [ring([(BLADE[0][0], z), (45.5, z + 1.6)], 48, 'louvre') for z in BLADES]
    low += [skin([[(45.2, -.37, z), (45.9, -.37, z), (45.9, .37, z), (45.2, .37, z)] for z in (.66, 12.86)], 'concrete', hk.at(BAY * (k + .5)), nowear=True) for k in range(BAYS)]
    for r, d in FANS:
        m = hk.at(d, r, DECK)
        low += [ring([(4.7, 0), (4.36, 1.7), (4.75, 4)], 8, 'white', m), ring([(4.7, 3.7), (0, 3.2)], 8, 'dark', m)]
    m = hk.at(STAIR)
    low += [bar((RIM_R + 1.48, s * 3.1, .06), (RIM_R + 1.48, s * 3.1, 15.85), .28, 2.73, 'concrete', n=3, m=m) for s in (-1, 1)] + [hk.box((3, 6.9, .22), 0, 'concrete', m @ T((RIM_R + 1.48, 0, 16)))]
    low += [bar((RIM_R + (.7 if i % 2 else 2.2), -2.5 if i % 2 == 0 else 2.5, i * 2.45), (RIM_R + (.7 if i % 2 else 2.2), 2.5 if i % 2 == 0 else -2.5, i * 2.45 + 2.45), 1.1, .3, 'steel', m=m) for i in range(6)]
    for d in RISERS: low.append(hk.tube([(RIM_R + 1.75, 0, 0), (RIM_R + 1.75, 0, 15.6), (RIM_R + 1.1, 0, 16.3), (42.2, 0, 16.3), (41.6, 0, 15.6), (41.6, 0, DECK)], .72, 5, 'copper', cap=False, matrix=hk.at(d)))
    return finish(near, hk.join('fantower_far', low), rule=salt)


# ---- the spray pond ---------------------------------------------------------------------------------------------------------------------------------

PIPES = (-21.5, -8.5, 8.5, 21.5)


def pond_wall(length, m, rnd, cut, tall=1.3, thick=.5, n=2):
    """A low wall in pours of `cut` metres; the outer face lies at local X 0."""
    out, count = [], round(length / cut)
    prof = [(0, -.4), (0, .4), (0, .85), (0, tall - .04), (-.04, tall), (.04 - thick, tall), (-thick, tall - .04), (-thick, .6)]
    for k in range(count):
        y0, y1 = (length * j / count - length / 2 for j in (k, k + 1))
        d, h = rnd.uniform(-.005, 0), rnd.uniform(-.004, 0)
        out.append(run([(x + d, z + h) for x, z in prof], spread(y0, y1, n), 'concrete', m, ends=k in (0, count - 1), off=(rnd.random() * 5, rnd.random())))
        if k: out.append(hk.hollow(run([(.006, .02), (.006, tall - .03), (-.05, tall + .006), (-thick + .05, tall + .006)], (y0 - .014, y0 + .014), 'concrete', m, nowear=True), .7))
    return out


def valve(m, r=.26):
    """A gate valve standing in a pipe that runs along local X: body, flanges, bonnet, stem and wheel."""
    out = [ring([(r, -.5), (r * 1.7, -.5), (r * 1.7, -.42), (r * 1.15, -.38), (r * 1.3, 0), (r * 1.15, .38), (r * 1.7, .42), (r * 1.7, .5), (r, .5)], 9, 'painted', m @ hk.turned(y=90)),
           ring([(r * .8, 0), (r * .8, r * 2), (r * 1.1, r * 2), (r * 1.1, r * 2.3), (r * .35, r * 2.6), (.05, r * 4.4), (0, r * 4.4)], 8, 'painted', m)]
    w = r * 1.25
    out.append(hk.tube([(w * math.cos(math.tau * k / 12), w * math.sin(math.tau * k / 12), r * 4.1) for k in range(12)], .024, 4, 'yellow', closed=True, matrix=m))
    out += [bar((-w * math.cos(a), -w * math.sin(a), r * 4.1), (w * math.cos(a), w * math.sin(a), r * 4.1), .03, .03, 'yellow', m=m) for a in (.4, 1.45, 2.5)]
    return out


def spray():
    rnd = random.Random(31)
    parts = []
    for d, reach, long in ((90, 55, 60), (270, 55, 60), (0, 30, 109), (180, 30, 109)): parts += pond_wall(long, hk.at(d, reach), rnd, 9)
    parts += pond_wall(109, hk.at(0, .25), rnd, 10.9)
    level = 1.24
    front, back = -50.0, 53.0
    for x in PIPES:
        parts.append(hk.tube([(x + rnd.uniform(-.04, .04), front + (back - front) * k / 6, level + rnd.uniform(-.02, .02)) for k in range(7)], .19, 8, 'steel'))
        for k in range(4): parts.append(hk.box((.8, .4, 1.12), 0, 'concrete', T((x, front + 9 + 28 * k, .5))))
        for k in range(14):
            y = front + 3.4 + 7.35 * k
            m = T((x, y, level)) @ hk.turned(z=rnd.uniform(-2, 2), y=rnd.uniform(-1.5, 1.5))
            parts.append(bar((-1.7, 0, .1), (1.7, 0, .1), .08, .08, 'steel', m=m))
            for o in (-1.66, 1.66):
                h = .72 + rnd.uniform(-.03, .03)
                t = m @ T((o, 0, .1)) @ hk.turned(x=rnd.uniform(-3, 3), y=rnd.uniform(-3, 3))
                parts.append(spike(t, h))
    # the main that feeds the four, along the front end, and the valve corner
    parts.append(hk.tube([(-24.6, front, level), (-8, front, level), (8, front, level), (21.5, front, level)], .26, 10, 'copper'))
    parts += [ring([(.18, -.05), (.32, -.05), (.32, .05), (.18, .05)], 10, 'steel', T((x, front + .5, level)) @ hk.turned(x=90)) for x in PIPES]
    parts.append(skin([[(x, y, 1.32) for x in spread(-29.6, -24.4, 4)] for y in spread(-54.6, -48.4, 4)], 'concrete'))
    parts += [run([(0, .5), (0, 1.28), (-.04, 1.32)], spread(-2.6, 2.6, 3), 'concrete', T((-27, -48.4, 0)) @ hk.turned(z=90)), run([(0, .5), (0, 1.28), (-.04, 1.32)], spread(-3.1, 3.1, 3), 'concrete', T((-24.4, -51.5, 0)))]
    for y in (front, front - 1.9):
        z = 1.95
        parts.append(hk.tube(hk.fillet([(-28.6, y, .9), (-28.6, y, z), (-25.0, y, z), (-25.0, y, level if y == front else .9)], .34, 4), .26, 10, 'copper', cap=False))
        parts += valve(T((-26.8, y, z)))
        parts.append(hk.box((.5, .6, .45), .03, 'concrete', T((-26.8, y, 1.5))))
    edge = [(-24.5, -54.7, 1.32), (-24.5, -52.6, 1.32), (-24.5, -50.6, 1.32)]
    parts += rails(edge) + rails([(-29.7, -48.5, 1.32), (-28.0, -48.5, 1.32), (-26.0, -48.5, 1.32)])
    parts += [hk.box((.7, .4, 1.3), .03, 'painted', T((-25.2, -53.9, 1.95)))]
    # two steps up on to the wall, at each end
    for m in (hk.at(90, 55) @ T((0, -27, 0)), hk.at(270, 55) @ T((0, -27, 0))):
        parts += [hk.box((.8, 1.6, .87), .025, 'concrete', m @ T((.0, 0, .435 - .001))), hk.box((.9, 1.6, .435), .025, 'concrete', m @ T((.4, 0, .2175)))]
        parts += [hk.tube(hk.fillet([(.75, s, .4), (.75, s, 1.4), (-.25, s, 2.3), (-.25, s, 1.28)], .12, 2), .025, 4, 'painted', cap=False, matrix=m) for s in (-.74, .74)]
    near = hk.join('spray', parts)
    low = []
    for d, reach, long in ((90, 55, 60), (270, 55, 60), (0, 30, 109), (180, 30, 109), (0, .25, 109)):
        low.append(run([(0, -.4), (0, 0), (0, 1.3), (-.5, 1.3), (-.5, .3)], spread(-long / 2, long / 2, 5), 'concrete', hk.at(d, reach)))
    for x in PIPES:
        low.append(bar((x, front, level), (x, back, level), .36, .36))
        for k in range(14): low.append(spike(T((x + (1.66 if k % 2 else -1.66), front + 3.4 + 7.35 * k, level)), .95, .1, .14, 0))
    low += [bar((-28.6, front, level), (21.5, front, level), .5, .5, 'copper'), hk.box((5.2, 6.2, .8), 0, 'concrete', T((-27, -51.5, .92))), hk.box((3.6, 2.5, .6), 0, 'copper', T((-26.8, -50.9, 1.9)))]
    # the wall is white at the water's edge and where the spray is blown over the side
    def crust(p, n):
        if not (abs(p.x) > 29.3 or abs(p.y) > 54.3 or abs(p.x) < .4): return 0
        s = p.x + p.y * 1.3
        return (.35 + .65 * min(1, max(0, p.z) / 1.3)) * lumps((s, p.z, 0), 3.1, 4) ** 1.5 * 1.1
    return finish(near, hk.join('spray_far', low), rule=crust, rays=.5)


# ---- the shade ---------------------------------------------------------------------------------------------------------------------------------------

def canopy():
    """Four branching legs, two trusses' worth of rafters, purlins, and six rows of panels that do not quite lie in one plane."""
    rnd = random.Random(5)
    slope = math.atan2(1.45, 16)
    lay = T((0, 0, 6.75)) @ Matrix.Rotation(slope, 4, 'X')       # the front edge (file +z, here -y) is the low one
    under = lambda x, y, z: lay @ Vector((x, y, z))
    parts = []
    for x in (-8, 8):
        parts.append(ibeam([under(x, -7.8, -.32), under(x, 0, -.32), under(x, 7.8, -.32)], .2, .34, 'painted', cap=True))
        for y in (-4.4, 4.4):
            parts.append(ibeam([(x, y, .3), (x, y, 1.6), (x, y, 3.6)], .24, .26, 'painted', up=(1, 0, 0)))
            parts += [bar((x, y, 3.4), under(x, y + s * 2.4, -.48), .12, .14, 'painted') for s in (-1, 1)]
            parts += [bar((x, y, 3.4), under(x + s * 3, y, -.4), .1, .12, 'painted') for s in (-1, 1)]
            parts += [hk.box((.8, .8, .75), .03, 'concrete', T((x, y, -.02))), hk.box((.46, .46, .03), 0, 'steel', T((x, y, .37)))]
    for k in range(7):
        y = -7.5 + 2.5 * k
        parts.append(bar(under(-11.9, y, -.1), under(11.9, y, -.1), .08, .13, 'steel', n=2, cap=True, up=tuple(lay.to_3x3() @ Vector((0, 0, 1)))))
    for i in range(8):
        for j in range(5):
            m = lay @ T(((i - 3.5) * 3, (j - 2) * 3.2, .02)) @ hk.turned(x=rnd.uniform(-.35, .35), y=rnd.uniform(-.3, .3))
            parts += [hk.mesh([(x, y, z) for x, y in ((-1.475, -1.57), (1.475, -1.57), (1.475, 1.57), (-1.475, 1.57))], [(0, 1, 2, 3) if z > 0 else (3, 2, 1, 0)], 'panel', None, m) for z in (.022, -.022)]
    edge = [(-11.98, -7.96), (11.98, -7.96), (11.98, 7.96), (-11.98, 7.96)]
    parts += [bar(under(*a, .02), under(*b, .02), .05, .07, 'steel', up=tuple(lay.to_3x3() @ Vector((0, 0, 1)))) for a, b in zip(edge, edge[1:] + edge[:1])]
    parts += [hk.box((.5, .22, .7), .01, 'painted', T((8, -4.63, 1.7))), hk.tube([(8.1, -4.6, .3), (8.1, -4.6, 1.4)], .03, 5), hk.tube([(8.1, -4.6, 2.0), (8.1, -4.62, 3.5)], .03, 5)]
    near = hk.join('canopy', parts)
    low = [hk.box((24, 16, .1), 0, 'panel', lay)] + [bar(under(x, -7.8, -.28), under(x, 7.8, -.28), .2, .34, 'painted') for x in (-8, 8)]
    for x in (-8, 8):
        for y in (-4.4, 4.4): low += [bar((x, y, 0), (x, y, 3.5), .26, .26, 'painted')] + [bar((x, y, 3.4), under(x, y + s * 2.4, -.48), .14, .14, 'painted') for s in (-1, 1)]
    return finish(near, hk.join('canopy_far', low), stains=[dict(at=(x, y, .8), width=.3, length=1.0) for x in (-8, 8) for y in (-4.4, 4.4)])


# ---- the pump house ---------------------------------------------------------------------------------------------------------------------------------

PIER = 6.56
LIFTS = (0, 2.7, 5.4, 8.1, 10.3)


def intake():
    rnd = random.Random(88)
    F, B = hk.at(90), hk.at(270)
    parts = []
    # six piers with a groove for the stop gates in each cheek; they carry the crane rails
    half = [(3.4, -.6), (5.9, -.6), (5.9, -.34), (6.35, -.34), (6.35, -.6), (7.6, -.6), (8, -.22)]
    sect = half + [(x, -y) for x, y in reversed(half)]
    for k in range(6):
        m = F @ T((0, (k - 2.5) * PIER, 0))
        parts.append(hk.roughen(skin([[(x, y, z) for x, y in sect] for z in (-5, -1.2, -.4, .3, 1.2, 2.6, 6.0)], 'concrete', m, off=(k * 2.1, 0)), .01, .8))
        w = .6 if k in (0, 5) else .75
        parts.append(run([(8.06, 6), (8.1, 6.04), (8.1, 6.42), (8.06, 6.46), (3.4, 6.46)], (-w, w), 'concrete', m, ends=True))
        parts.append(skin([[(8.1, -w, 6), (8.1, w, 6)], [(3.4, -w, 6), (3.4, w, 6)]][::-1], 'concrete', m))
    clear = PIER / 2 - .6
    for k in range(5):
        m = F @ T((0, (k - 2) * PIER, 0))
        parts.append(run([(5.6, -5), (5.6, 1.3)], (-clear, clear), 'dark', m))
        # the walk over the screens, and its lip
        parts.append(run([(5.2, 1.3), (5.76, 1.3), (5.8, 1.34), (5.8, 1.66), (5.76, 1.7), (4.6, 1.7), (3.3, 1.7)], spread(-clear, clear, 3), 'concrete', m, off=(k, 0)))
        for h in (.55, 1.1): parts.append(hk.tube([(5.72, -clear, 1.7 + h), (5.72, clear, 1.7 + h)], .026, 4, 'painted', cap=False, matrix=m))
        parts += [bar((5.72, y, 1.7), (5.72, y, 2.8), .05, .05, 'painted', m=m) for y in (-1.35, 1.35)]
        # the trash rack leans back; a bar or two is bent
        n = 16
        for i in range(n + 1):
            y = -clear + .1 + (2 * clear - .2) * i / n
            bent = [(7.03 + rnd.uniform(-.1, .02), y + rnd.uniform(-.06, .06), -.7)] if rnd.random() < .09 else []
            parts.append(hk.sweep([(7.35, y, -5), *bent, (6.78, y, 1.5)], [(.025, -.05), (0, .05), (-.025, -.05)], 'steel', up=(1, 0, 0), cap=False, matrix=m, nowear=True))
        parts += [bar((6.72 + (1.5 - z) * .088, -clear, z), (6.72 + (1.5 - z) * .088, clear, z), .1, .12, 'steel', m=m) for z in (-2.4, -.3, 1.42)]
        # a stop gate, lifted in two of the bays and seated in the others
        z = {1: 2.15, 3: 3.1}.get(k, -.6)
        if k in (1, 3):
            parts.append(run([(6.18, z), (6.18, z + 2.3), (6.06, z + 2.3), (6.06, z), (6.18, z)], spread(-clear - .15, clear + .15, 4), 'painted', m))
            parts += [hk.box((.16, 2 * clear + .1, .1), 0, 'painted', m @ T((6.24, 0, z + h))) for h in (.12, .8, 1.5, 2.2)]
            parts += [hk.box((.14, .1, 2.2), 0, 'painted', m @ T((6.23, y, z + 1.15))) for y in (-1.8, -.6, .6, 1.8)]
            parts += [bar((6.12, y, z + 2.3), (6.12, y, 6.5), .035, .035, 'steel', m=m) for y in (-1.6, 1.6)]
    # the crane's two rails and the crane
    for x in (4.3, 7.35):
        parts.append(ibeam([(x, y, 6.71) for y in spread(-16.9, 16.9, 3)], .3, .5, 'painted', m=F, cap=True))
        parts.append(bar((x, -16.9, 7.0), (x, 16.9, 7.0), .08, .09, 'steel', cap=True, m=F))
    c = F @ T((0, -6.3, 7.05))
    for y in (-1.3, 1.3):
        parts += [hk.box((3.6, .3, .32), 0, 'yellow', c @ T((5.82, y, 2.5)))]
        parts += [bar((x, y * 1.12, .2), (5.82 + (x - 5.82) * .85, y, 2.4), .2, .24, 'yellow', m=c) for x in (4.3, 7.35)]
    for x in (4.3, 7.35):
        parts.append(hk.box((.26, 3.5, .3), 0, 'yellow', c @ T((x, 0, .22))))
        parts += [ring([(.0, -.08), (.17, -.08), (.17, .08), (0, .08)], 8, 'steel', c @ T((x, y, .1)) @ hk.turned(x=0, y=90)) for y in (-1.35, 1.35)]
    parts += [hk.box((1.3, 1.5, .75), .03, 'painted', c @ T((5.9, 0, 3.0))), ring([(.0, -.75), (.24, -.75), (.24, .75), (0, .75)], 8, 'steel', c @ T((6.2, 0, 2.35)) @ hk.turned(x=90)),
              hk.box((.5, .5, .8), 0, 'painted', c @ T((4.75, 1.1, 1.0)))]
    parts += [bar((6.2, y, 2.3), (6.2, y * .6, -1.2), .03, .03, 'steel', m=c) for y in (-.14, .14)]
    parts += [hk.box((.22, .34, .42), 0, 'yellow', c @ T((6.2, 0, -1.35))), hk.tube([(6.2, .02, -1.55), (6.2, .02, -1.72), (6.2, .12, -1.82), (6.2, .2, -1.72)], .035, 5, 'steel', matrix=c)]
    # the hall: pours three and a half metres wide, four lifts
    cols = lambda width, n: list(zip(spread(-width / 2, width / 2, n)[:-1], spread(-width / 2, width / 2, n)[1:]))
    def wall(m, spans, skip=(), first=0):
        for i, (a, b) in enumerate(spans):
            for j in range(first, 4):
                if (i, j) in skip: continue
                fine = j == 0
                parts.append(panel(a, b, LIFTS[j], LIFTS[j + 1], m, 'runs' if j in (0, 3) else 1, 0, rnd=rnd, zs=[.03, .5, 1.3, 2.67] if fine else [LIFTS[j] + .025, LIFTS[j + 1] - .025]))
    depth = 11.4 - .15                                            # from the back (z -7.85) to the piers' heel (z 3.4)
    back = B @ T((7.85, 0, 0))
    wall(back, cols(33.7, 10), skip={(6, 0), (7, 0), (6, 1), (7, 1), (2, 0)})
    wide = 33.7 / 10
    for d, s in ((0, 1), (180, -1)):
        side = hk.at(d) @ T((16.85, -s * -2.225, 0))
        wall(side, cols(depth, 3), skip={(1, 2)})
        w = depth / 6
        parts.append(run([(-.2, LIFTS[2]), (-.2, LIFTS[3])], (-w, w), 'dark', side))
        parts += [run([(-.16, z), (0, z + .02), (0, z + .06), (-.16, z + .28)], (-w, w), 'louvre', side) for z in [LIFTS[2] + .05 + .3 * q for q in range(9)]]
        parts.append(run([(.15, -5), (.15, -2.5), (.15, -.8), (.15, -.05), (.11, 0), (0, 0)], spread(-5.625, 5.625, 4), 'concrete', side))
    front = F @ T((3.4, 0, 0))
    for k in range(5):
        a, b = (k - 2.5) * PIER, (k - 1.5) * PIER
        if not k: a = -16.85
        if k == 4: b = 16.85
        parts += [panel(a, b, 1.7, 4.2, front, 2, 2, rnd=rnd), panel(a, b, 4.2, 7.0, front, 1, 1, rnd=rnd), panel(a, b, 9.5, 10.3, front, 1, 1, rnd=rnd)]
        c0, c1 = a + .7, b - .7
        parts += [panel(a, c0, 7.0, 9.5, front, 1, 1, rnd=rnd), panel(c1, b, 7.0, 9.5, front, 1, 1, rnd=rnd)]
        parts.append(run([(-.3, 7.0), (-.3, 9.5)], (c0, c1), 'glass', front))
        parts += [run([(0, 7.02), (-.3, 7.1)], (c0, c1), 'concrete', front), run([(-.3, 9.48), (0, 9.48)], (c0, c1), 'concrete', front)]
        parts += [skin([[(-.3, c0, z), (0, c0, z)][::-1] for z in (7, 9.5)], 'concrete', front), skin([[(-.3, c1, z), (0, c1, z)] for z in (7, 9.5)], 'concrete', front)]
        parts += [bar((-.27, y, 7.05), (-.27, y, 9.5), .07, .1, 'painted', m=front) for y in spread(c0, c1, 4)] + [bar((-.26, c0, 8.4), (-.26, c1, 8.4), .06, .07, 'painted', m=front)]
        if k in (0, 2, 4): parts += lamp(front @ T((.0, (a + b) / 2, 4.6)))
    # the coping stands a hand proud of the walls
    cope = [(-.2, 10.25), (.1, 10.25), (.15, 10.3), (.15, 10.95), (.11, 11), (-.35, 11), (-.39, 10.96), (-.39, 10.55)]
    parts += [run(cope, spread(-17, 17, 6), 'concrete', back), run(cope, spread(-17, 17, 6), 'concrete', front)]
    parts += [run(cope, spread(-5.77, 5.77, 3), 'concrete', hk.at(d) @ T((16.85, s * 2.225, 0)), ends=True) for d, s in ((0, 1), (180, -1))]
    parts.append(skin([[(x, y, 10.6) for x in (-16.6, -15, -5, 5, 15, 16.6)] for y in (-3.2, -1.8, 6.2, 7.7)], 'concrete'))
    for x in (-11, 0, 11):
        parts += [ring([(.75, 0), (.75, .55), (1.05, .6), (1.05, .95), (0, 1.15)], 9, 'steel', T((x, 3.2, 10.58)))]
    # the back: a roller door, a small door, lamps, a rain hood, posts to keep the lorries off
    y0, y1 = -5 * wide + 6 * wide, -5 * wide + 8 * wide
    mid = (y0 + y1) / 2
    for a, b in ((y0, mid - 2.5), (mid + 2.5, y1)): parts.append(panel(a, b, 0, 5.4, back, 1, 0, rnd=rnd, zs=[.03, .4, .9, 1.6, 3, 5.37]))
    parts.append(panel(mid - 2.5, mid + 2.5, 4.7, 5.4, back, 2, 1, rnd=rnd))
    slats = [p for k in range(10) for p in ((-.32, .05 + .465 * k), (-.28, .11 + .465 * k), (-.28, .44 + .465 * k))] + [(-.32, 4.7)]
    parts.append(run(slats, (mid - 2.5, mid, mid + 2.5), 'painted', back))
    parts += [hk.box((.42, .16, 4.75), 0, 'steel', back @ T((-.14, mid + s * 2.44, 2.37))) for s in (-1, 1)] + [hk.box((.5, 5.4, .3), 0, 'steel', back @ T((-.0, mid, 4.75)))]
    a, b = -5 * wide + 2 * wide, -5 * wide + 3 * wide
    door = (a + b) / 2
    parts += [panel(a, door - .6, 0, 2.7, back, 1, 0, rnd=rnd, zs=[.03, .4, .9, 1.6, 2.67]), panel(door + .6, b, 0, 2.7, back, 1, 0, rnd=rnd, zs=[.03, .4, .9, 1.6, 2.67]),
              panel(door - .6, door + .6, 2.2, 2.7, back, 1, 1, rnd=rnd), run([(-.18, .11), (-.18, 1.1), (-.18, 2.18)], (door - .6, door - .45, door + .45, door + .6), 'painted', back)]
    parts += [hk.box((.22, .08, 2.2), 0, 'steel', back @ T((-.1, door + s * .58, 1.1))) for s in (-1, 1)] + [hk.box((.06, .14, .04), 0, 'steel', back @ T((-.13, door + .4, 1.02)))]
    parts += [hk.box((.15, 2.2, .1), 0, 'concrete', back @ T((.07, door, 2.85))), hk.box((.34, 1.6, .1), 0, 'concrete', back @ T((-.02, door, .05)))]
    for y, z in ((mid - 3.0, 5.0), (mid + 3.0, 5.0), (door, 3.4), (-14.8, 3.6)): parts += lamp(back @ T((0, y, z)))
    parts += [bollard(.1, y, back) for y in (mid - 2.9, mid + 2.9)]
    parts += [hk.box((.14, .8, 1.1), 0, 'painted', back @ T((.07, -5.2, 1.6))), hk.tube([(.05, -5.2, 2.1), (.05, -5.2, 10.2)], .035, 5, 'steel', cap=False, matrix=back)]
    parts += [hk.tube([(.08, y, 10.2), (.08, y, .2)], .075, 6, 'painted', cap=False, matrix=back) for y in (-11.9, 16.2)]
    parts.append(run([(.15, -1.2), (.15, -.02), (.12, .02), (-.1, .02)], spread(-17, 17, 6), 'concrete', back))
    near = hk.join('intake', parts)

    low = [run([(3.55, 1.7), (3.55, 7)], (-17, 17), 'concrete', F), run([(3.55, 9.5), (3.55, 11), (-8, 11)], (-17, 17), 'concrete', F), run([(3.4, 7), (3.4, 9.5)], (-17, 17), 'glass', F),
           run([(5.6, -5), (5.6, 1.4)], (-17, 17), 'dark', F), run([(5.8, 1.3), (5.8, 1.7), (3.4, 1.7)], (-17, 17), 'concrete', F), run([(8, -1.2), (8, 0), (8, 2.7), (8, 11)], spread(-17, 17, 3), 'concrete', B)]
    low += [run([(17, -5), (17, 0), (17, 2.7), (17, 11)], (-8, 3.55) if d else (-3.55, 8), 'concrete', hk.at(d)) for d in (0, 180)]
    low += [skin([[(3.4, -.6, z), (7.7, -.6, z), (8, 0, z), (7.7, .6, z), (3.4, .6, z)] for z in (-5, 0, 6.46)], 'concrete', F @ T((0, (k - 2.5) * PIER, 0))) for k in range(6)]
    low += [bar((3.3, (k - 2.5) * PIER, 6.4), (8.1, (k - 2.5) * PIER, 6.4), 1.2, .2, 'concrete', cap=True, m=F) for k in range(6)]
    low += [bar((3.52, (k - 2.5) * PIER, 7), (3.52, (k - 2.5) * PIER, 9.5), 1.3, .1, 'concrete', m=F) for k in range(6)]
    low += [bar((x, -16.9, 6.75), (x, 16.9, 6.75), .3, .6, 'painted', m=F) for x in (4.3, 7.35)]
    low += [bar((x, y, .1), (x, y, 2.6), .25, .25, 'yellow', m=c) for x in (4.4, 7.2) for y in (-1.3, 1.3)] + [hk.box((3.4, 2.8, .4), 0, 'yellow', c @ T((5.82, 0, 2.5))), hk.box((1.3, 1.5, .8), 0, 'painted', c @ T((5.9, 0, 3.0)))]
    low += [hk.box((.2, 5.8, 2.3), 0, 'painted', F @ T((6.12, (k - 2) * PIER, z + 1.15))) for k, z in ((1, 2.15), (3, 3.1))]
    low += [run([(6.95, -.6), (6.75, 1.5)], (-clear, clear), 'steel', F @ T((0, (k - 2) * PIER, 0))) for k in range(5)]
    low += [run([(8.02, 0), (8.02, 4.7)], (mid - 2.5, mid + 2.5), 'painted', B), run([(8.02, 0), (8.02, 2.2)], (door - .6, door + .6), 'painted', B)]
    low += [run([(17.02, LIFTS[2]), (17.02, LIFTS[3])], (s * 2.225 - 1.9, s * 2.225 + 1.9), 'dark', hk.at(d)) for d, s in ((0, 1), (180, -1))]
    low += [ring([(1.0, 0), (1.0, .9), (0, 1.1)], 6, 'steel', T((x, 3.2, 10.6))) for x in (-11, 0, 11)]
    # rust under the crane rails and the doors, the tide's mark on the piers, water off the coping
    weep = []
    for k in range(6):
        for s in (-.45, .45): weep.append(dict(at=tuple(F @ Vector((8.05, (k - 2.5) * PIER + s * .5, 6.4))), width=.22, length=2.4 + rnd.random() * 2.4, strength=.6 + .4 * rnd.random()))
        weep.append(dict(at=tuple(F @ Vector((6.2, (k - 2.5) * PIER, 1.6))), width=1.0, length=2.6, strength=.7))
    for y in (mid - 2.6, mid + 2.6, -5.2, door - .7): weep.append(dict(at=tuple(back @ Vector((0, y, 4.6 if abs(y - mid) < 3 else 2.4))), width=.25, length=3, strength=.8))
    # rain gets in at the joints and runs down beside them
    for k in range(1, 10):
        for q in (10.3, 5.4): weep.append(dict(at=tuple(back @ Vector((0, (k - 5) * wide + rnd.uniform(-.05, .05), q))), width=.2, length=rnd.uniform(1.5, 6), strength=rnd.uniform(.2, .9)))
    for d, s in ((0, 1), (180, -1)):
        for k in (-1.5, -.5, .5, 1.5): weep.append(dict(at=tuple(hk.at(d) @ Vector((16.85, s * 2.225 + k * depth / 3, 10.3))), width=.25, length=rnd.uniform(2, 7), strength=rnd.uniform(.4, .9)))
    tide = lambda p, n: .85 * max(0, 1 - abs(p.z + .3) / .9) * (.4 + .6 * lumps(p, 1.1)) if p.y < -3.6 or abs(p.x) > 16.8 and p.z < 0 else 0
    land = skin([[(x, y, 0) for x in (-60, 60)] for y in (7.9, 60)], 'dark')
    near, low = finish(near, hk.join('intake_far', low), weep, tide, ground=False, extra=[land])
    return [near, low]


# ---- the cascade ------------------------------------------------------------------------------------------------------------------------------------

# file coordinates: the lip of drop i is at z = LIP + TREAD * i; the floor before it is at y = TOP - RISE * i, the one after it RISE lower
TOP, RISE, TREAD, LIP, DROPS, FOOT = 3.2, .6, 1.2, -6.0, 12, 16.0
INNER, OUTER, HEAD = 12.4, 13.0, -12.4


def cascade(cuts=2, chamfer=.035):
    floor = TOP - RISE * DROPS
    prof = [(FOOT, floor - .6), *[(x, floor) for x in spread(FOOT, LIP + TREAD * (DROPS - 1), 3 if cuts > 1 else 1)]]
    for i in reversed(range(DROPS)):
        x, z = LIP + TREAD * i, TOP - RISE * i
        behind = x - TREAD if i else HEAD
        prof += [(x, z - chamfer), (x - chamfer, z)] if chamfer else [(x, z)]
        if cuts > 1: prof += [(x - TREAD * .55, z)]
        if not i and cuts > 1: prof += [(x - 3, z), (x - 5, z)]
        prof.append((behind, z))
    return prof


def spillway():
    rnd = random.Random(12)
    F = hk.at(90)
    parts = [run(cascade(), spread(-INNER, INNER, 7), 'concrete', F)]
    # the cheeks step down with it, one pour to two drops
    spans = [(HEAD, LIP, TOP + .9, TOP)] + [(LIP + 2.4 * j, LIP + 2.4 * (j + 1), TOP + .3 - 1.2 * j, TOP - 1.2 * (j + 1)) for j in range(6)] + [(LIP + 14.4, FOOT, TOP + .3 - 6, TOP - 7.2)]
    def cheek(z0, z1, top, low, m, s, n):
        d = rnd.uniform(-.012, .0)
        prof = [(OUTER + d, low - 1.4), (OUTER + d, low - .1), (OUTER + d, top - .5), (OUTER + d, top - .05), (OUTER + d - .05, top), (INNER + .05, top), (INNER, top - .05), (INNER, top - .55), (INNER, low - .02)]
        return run(prof, spread(*((-z1, -z0) if s > 0 else (z0, z1)), n), 'concrete', m, ends=True, off=(z0, 0))
    for d, s in ((0, 1), (180, -1)):
        m = hk.at(d)
        for z0, z1, top, low in spans: parts.append(cheek(z0, z1, top, low, m, s, 4 if z1 - z0 > 5 else 1))
        # a rail on the cheek, down with the steps
        line = [Vector((s * 12.7, -z, t)) for z0, z1, t, _ in spans for z in ((z0 + .15, z1 - .15) if z1 - z0 < 5 else (z0 + .15, (z0 + z1) / 2, z1 - .15))]
        parts += rails(line, sides=3)
    # the headwall: a round mouth in a flat, a collar round it, wings to the cheeks
    c, r, w, crown = TOP + .25 + 1.2, 1.2, 4.2, 7.1
    m = F @ T((HEAD, 0, 0))
    n, inner, middle, outer = 32, [], [], []
    for k in range(n + 1):
        a = -math.pi / 2 + math.tau * k / n
        y, z = math.cos(a), math.sin(a)
        reach = min(w / max(1e-6, abs(y)), (crown - .05 - c if z > 0 else c - TOP) / max(1e-6, abs(z)))
        inner.append((0, y * 1.44, z * 1.44)); outer.append((0, y * reach, z * reach))
        middle.append(tuple(Vector(inner[-1]).lerp(Vector(outer[-1]), .5)))
    for ob in (outer, middle, inner):
        for i, p in enumerate(ob): ob[i] = (p[0], p[1], p[2] + c)
    # a ray to the box misses its corners: move the nearest points on to them
    for y, z in ((-w, TOP), (w, TOP), (-w, crown - .05), (w, crown - .05)):
        i = min(range(n), key=lambda i: math.dist(outer[i][1:], (y, z)))
        outer[i] = (0, y, z)
    parts.append(skin([outer, middle, inner], 'concrete', m))
    parts.append(ring([(1.46, -.01), (1.44, .16), (1.4, .2), (1.24, .2), (r, .16), (r, -.5), (r, -1.5)], 32, 'concrete', m @ T((0, 0, c)) @ hk.turned(y=90)))
    parts.append(ring([(r, -1.45), (0, -1.45)], 16, 'dark', m @ T((0, 0, c)) @ hk.turned(y=90)))
    parts.append(run([(0, crown - .05), (-.05, crown), (-1.55, crown), (-1.6, crown - .05), (-1.6, 1.5)], spread(-w, w, 4), 'concrete', m))
    parts += [skin([[(-1.6, w, z), (0, w, z)] for z in (4.0, 5.4, crown - .03)], 'concrete', m), skin([[(0, -w, z), (-1.6, -w, z)] for z in (4.0, 5.4, crown - .03)], 'concrete', m)]
    wing = [(-.3, TOP - .3), (-.3, TOP + .02), (-.3, TOP + .8), (-.3, 5.15), (-.35, 5.2), (-1.25, 5.2), (-1.3, 5.15), (-1.3, 1.5)]
    parts += [run(wing, spread(*((w - .1, OUTER) if s > 0 else (-OUTER, .1 - w)), 5), 'concrete', m, ends=True) for s in (-1, 1)]
    parts += rails([tuple(m @ Vector((-.8, y, crown))) for y in spread(-w + .2, w - .2, 4)])
    # blocks on the lower floor that break the stream up
    floor = TOP - RISE * DROPS
    for i, x in enumerate((-10, -6, -2, 2, 6, 10)): parts.append(hk.roughen(hk.box((1.0, 1.5, 1.0), .05, 'concrete', F @ T((11.2 + .9 * (i % 2), x, floor + .3)) @ hk.turned(z=rnd.uniform(-2, 2))), .02, .5))
    near = hk.join('spillway', parts)
    low = [run(cascade(1, 0), (-INNER, 0, INNER), 'concrete', F)]
    for d, s in ((0, 1), (180, -1)): low += [run([(OUTER, lo - 1.4), (OUTER, top), (INNER, top), (INNER, lo - .02)], (-z1, -z0) if s > 0 else (z0, z1), 'concrete', hk.at(d), ends=True) for z0, z1, top, lo in spans]
    low += [run([(0, TOP - .2), (0, crown), (-1.6, crown), (-1.6, 1.5)], (-w, w), 'concrete', m, ends=True), ring([(1.45, .04), (0, .04)], 12, 'dark', m @ T((0, 0, c)) @ hk.turned(y=90)), run([(-.3, TOP), (-.3, 5.2), (-1.3, 5.2), (-1.3, 1.5)], (-OUTER, OUTER), 'concrete', m)]
    # wet stains: under the mouth, down the middle of the steps, and a line on the cheeks
    marks = [dict(at=tuple(m @ Vector((.1, 0, c - 1.1))), width=1.0, length=2, strength=1)]
    marks += [dict(at=tuple(m @ Vector((0, rnd.uniform(-3.9, 3.9), crown))), width=.3, length=rnd.uniform(1.5, 3.5), strength=rnd.uniform(.4, .9)) for _ in range(9)]
    def wet(p, n):
        z = -p.y
        if z < HEAD or z > FOOT: return 0
        lvl = TOP - RISE * max(0, min(DROPS, math.floor((z - LIP) / TREAD + 1.001)))
        if abs(p.x) > INNER + .02: return 0
        if abs(p.x) > INNER - .02: return max(0, 1 - max(0, p.z - lvl) / .7) * (.5 + .5 * lumps(p, .8))
        return (.35 + .65 * lumps((p.x * 1.6, p.y * .25, 0), 1.7, 3)) * (.9 if n.z < .7 else .7)
    return finish(near, hk.join('spillway_far', low), marks, wet, ground=False)


# ---- the settling tank ------------------------------------------------------------------------------------------------------------------------------

def clarifier():
    rnd = random.Random(4)
    N, W = 44, 14.75
    prof = [(W, -.4), (W, .02), (W, .4), (W, .95), (W, 1.7), (W, 2.1), (W - .02, 2.13), (W, 2.16), (W, 3.3), (15, 3.45), (15, 3.95), (14.95, 4), (14.5, 4), (14.45, 3.95), (14.45, 2.95), (13.85, 2.95), (13.85, 3.42), (13.7, 3.42), (13.7, 2.1), (0, 1.9)]
    parts = [hk.roughen(ring(prof, N), .01, 1.1, lambda p: 1 if math.hypot(p.x, p.y) > 14.6 else 0)]
    # the weir: a strip of plate with a notch cut every third of a metre, seen from both sides
    teeth, hold = 96, 13.68
    for flip in (0, 1):
        r = hold - .012 * flip
        foot, tip = ([(r * math.cos(math.tau * (k + h) / teeth), r * math.sin(math.tau * (k + h) / teeth), z) for k in range(teeth)] for h, z in ((0, 3.3), (.5, 3.52)))
        parts.append(hk.mesh(foot + tip, [(k, (k + 1) % teeth, teeth + k) if not flip else ((k + 1) % teeth, k, teeth + k) for k in range(teeth)], 'steel', None, None, True))
    parts.append(ring([(hold, 3.12), (hold, 3.42)], N, 'steel'))
    parts.append(ring([(hold - .015, 3.42), (hold - .015, 3.12)], N, 'steel'))
    # buttresses, where the tendons that hoop the wall are anchored
    for k in range(6): parts.append(skin([[(x, y, z) for x, y in ((-.15, -.55), (.17, -.55), (.17, .55), (-.15, .55))] for z in (-.4, .5, 1.6, 3.5)], 'concrete', hk.at(60 * k + 30, 14.8)))
    # the bridge
    z = 4.42
    for y in (-.8, .8): parts.append(ibeam([(x, y, z - .28) for x in spread(-15, 15, 8)], .18, .5, 'painted', cap=True))
    parts.append(run([(.78, z - .02), (.78, z + .03), (0, z + .03), (-.78, z + .03), (-.78, z - .02)], spread(-14.99, 14.99, 6), 'steel', hk.at(90)))
    parts += [bar((x, -.8, z - .2), (x, .8, z - .2), .08, .12, 'painted') for x in spread(-12, 12, 4)]
    for s in (-1, 1):
        for a, b in ((-15, -1.3), (1.3, 15)): parts += rails([(x, s * .82, z) for x in spread(a, b, 5)])
        parts += rails([(-1.3, s * .82, z), (-1.3, s * 1.7, z), (1.3, s * 1.7, z), (1.3, s * .82, z)])
        parts += [bar((-15, s * .86, z + .08), (15, s * .86, z + .08), .012, .12, 'painted')]
        parts.append(hk.box((.5, .5, .5), .03, 'concrete', T((s * 14.72, 0, 4.1))))
    parts.append(hk.box((2.7, 3.5, .06), 0, 'steel', T((0, 0, z - .01))))
    # its drive: turntable, gear case, motor, a box of switches; the well hangs below
    parts += [ring([(.85, z), (.85, z + .3), (.72, z + .36), (.5, z + .4), (.5, z + .72), (.36, z + .8), (0, z + .82)], 14, 'painted'), hk.box((.9, .5, .5), .03, 'painted', T((.75, .1, z + .62))),
              ring([(0, 0), (.2, 0), (.2, .7), (.13, .76), (0, .76)], 10, 'steel', T((1.05, .1, z + .62)) @ hk.turned(y=90)), hk.box((.35, .6, 1.2), .02, 'painted', T((-.95, 1.25, z + .75)))]
    parts += [ring([(2.1, 2.2), (2.1, 3.85)], 20, 'steel'), ring([(2.06, 3.85), (2.06, 2.2)], 20, 'steel'), ring([(2.1, 3.85), (2.14, 3.85), (2.14, 3.92), (2.02, 3.92), (2.02, 3.85)], 20, 'steel')]
    parts += [bar((x, y, 3.88), (x, y * .8, z - .05), .07, .07, 'steel') for x in (-1.2, 1.2) for y in (-1.7, 1.7)]
    parts += lamp(T((-1.32, -1.4, z + 1.4)) @ hk.turned(z=180))
    parts.append(bar((-1.3, -1.4, z), (-1.3, -1.4, z + 1.6), .06, .06, 'painted'))
    # the feed comes over the wall under the bridge, the drain leaves low
    parts.append(hk.tube(hk.fillet([(-15.55, 0, -.3), (-15.55, 0, 3.05), (-15.55, 0, 3.62), (-14.0, 0, 3.62), (-2, 0, 3.62)], .3, 4), .2, 10, 'copper', cap=False))
    parts += [ring([(.2, -.05), (.31, -.05), (.31, .05), (.2, .05)], 10, 'steel', T((-15.55, 0, h))) for h in (.9, 2.6)]
    parts.append(hk.box((.8, .8, .5), .03, 'concrete', T((-15.4, 0, .1))))
    # a stair along the outside at the +x end
    n = 15
    parts.append(steps(n, z / n, .3, .9, 'steel', T((15.5, -.8 - n * .3, 0)) @ hk.turned(z=-90)))
    parts.append(hk.box((1.0, 1.65, .06), 0, 'steel', T((15.45, 0, z - .01))))
    for x in (15.04, 15.96): parts += rails([(x, -.8 - n * .3, .1), (x, -.8 - n * .15, z / 2 + .1), (x, -.8, z)])
    parts += rails([(15.96, -.8, z), (15.96, .82, z), (15.02, .82, z)])
    parts += [bar((15.9, y, 0), (15.9, y, z), .1, .1, 'painted') for y in (-.75, .75)]
    near = hk.join('clarifier', parts)
    low = [ring([(W, -.4), (W, .5), (W, 3.3), (15, 3.45), (15, 4), (14.45, 4), (14.45, 2.95), (13.75, 2.95), (13.7, 3.45), (13.6, 2.1), (0, 2)], 24)]
    low += [hk.box((30, 1.7, .5), 0, 'painted', T((0, 0, z - .24))), hk.box((2.7, 3.5, .1), 0, 'steel', T((0, 0, z))), ring([(2.1, 2.2), (2.1, 3.9)], 10, 'steel'), hk.box((1.5, .9, .9), 0, 'painted', T((.3, .1, z + .4)))]
    low += [bar((-15, s * .82, z + h), (15, s * .82, z + h), .05, .05, 'painted') for s in (-1, 1) for h in (.6, 1.1)]
    low += [hk.tube([(-15.55, 0, 0), (-15.55, 0, 3.6), (-14.8, 0, 3.7)], .2, 5, 'copper', cap=False), bar((15.5, -5.4, 0), (15.5, -.8, z - .1), .9, .25, 'steel')]
    # water over the rim and out at the joints
    marks = [dict(at=tuple(hk.at(rnd.uniform(0, 360), 14.95, rnd.choice((3.9, 3.9, 2.2))).translation), width=rnd.uniform(.25, .7), length=rnd.uniform(1.2, 3.4), strength=rnd.uniform(.4, 1)) for _ in range(34)]
    wet = lambda p, n: .9 * max(0, 1 - abs(p.z - 3.35) / .3) * lumps(p, .7) if math.hypot(p.x, p.y) < 14.5 and abs(n.z) < .6 else .4 * max(0, 1 - p.z / .6) * lumps(p, 1.2)
    return finish(near, hk.join('clarifier_far', low), marks, wet, rays=.7)


# ---- the pipe rack ----------------------------------------------------------------------------------------------------------------------------------

DECKS = (6.6, 8.6)
# (z in the file, radius, surface, how round, deck)
LINES = ((-3.35, .46, 'copper', 12, 0), (-2.05, .3, 'white', 10, 0), (-1.15, .3, 'white', 10, 0), (-.3, .16, 'steel', 7, 0), (.85, .38, 'painted', 10, 0),
         (-3.2, .36, 'white', 10, 1), (-2.1, .25, 'copper', 8, 1), (-1.3, .19, 'painted', 8, 1))


def rack():
    parts = []
    for s in (-1, 1):
        y = s * 4.5
        parts.append(ibeam([(0, y, q) for q in (.42, 1.2, 2.4, 6.3, 8.6)], .32, .34, 'painted', up=(0, 1, 0)))
        parts += [hk.box((.95, .95, .85), .04, 'concrete', T((0, y, 0))), hk.box((.56, .56, .04), 0, 'steel', T((0, y, .44)))]
        parts += [hk.bolt(T((a, y + b, .46)), .034, length=.03) for a in (-.21, .21) for b in (-.21, .21)]
        parts.append(skin([[(a, b, q) for a, b in ((.2, -.21), (.2, .21), (-.2, .21), (-.2, -.21), (.2, -.21))] for q in (.5, 1.6)], 'yellow', T((0, y, 0))))
    for i, deck in enumerate(DECKS):
        parts.append(ibeam([(0, y, deck - .17) for y in (-4.95, -2, 1, 4.95)], .26, .34, 'painted', cap=True))
        # girders from frame to frame; they meet the next module's end to end
        parts += [ibeam([(-6, s * 4.38, deck - .17), (0, s * 4.38, deck - .17), (6, s * 4.38, deck - .17)], .2, .3, 'painted') for s in (-1, 1)]
        parts += [bar((x, -4.38, deck - .1), (x, 4.38, deck - .1), .12, .16, 'painted') for x in (-4, 4)]
    for s in (-1, 1):   # a brace along the row, high enough to be out of the way
        parts += [bar((0, s * 4.5, 5.2), (d * 2.4, s * 4.4, DECKS[0] - .3), .09, .09, 'painted') for d in (-1, 1)]
    for z, r, mat, sides, deck in LINES:
        h = DECKS[deck] + .1 + r
        parts.append(hk.tube([(-6, -z, h), (0, -z, h), (6, -z, h)], r, sides, mat, cap=False))
        parts.append(hk.box((.34, r * 1.1, .22), 0, 'steel', T((0, -z, DECKS[deck] + .08))))
        if mat == 'white': parts += [ring([(r, -.03), (r + .012, -.03), (r + .012, .03), (r, .03)][1:3], sides, 'steel', T((x, -z, h)) @ hk.turned(y=90)) for x in (-3, 3)]
        elif mat in ('copper', 'painted') and r > .24: parts.append(ring([(r, -.07), (r + .1, -.07), (r + .1, .07), (r, .07)], sides, 'steel', T((3.2 if r > .3 else -2.4, -z, h)) @ hk.turned(y=90)))
    # two trays of cable
    for z, deck, w in ((2.6, 1, .75), (1.2, 1, .6), (3.0, 0, .6)):
        h = DECKS[deck] + .03
        parts.append(run([(w / 2, h), (w / 2, h + .14), (w / 2 - .02, h + .14), (w / 2 - .02, h + .02), (.02 - w / 2, h + .02), (.02 - w / 2, h + .14), (-w / 2, h + .14), (-w / 2, h), (w / 2, h)], (-6, 6), 'steel', hk.at(90, z)))
        parts += [run([(o + .09, h + .02), (o + .05, h + .1), (o - .05, h + .1), (o - .09, h + .02)], (-6, 0, 6), 'dark', hk.at(90, z), nowear=True) for o in (-.18, .02, .2)]
    # a small line that leaves the rack and comes down a leg, and the lamp over the road
    parts += [hk.tube([(.24, 4.3, 1.2), (.24, 4.3, 6.2)], .04, 5, 'copper', cap=False), hk.box((.2, .3, .42), .01, 'painted', T((.26, 4.42, 1.55)))]
    parts += [ring([(.16, 0), (.16, .1), (.07, .16), (.07, .2)], 8, 'steel', T((.28, 0, 6.34))), ring([(0, -.05), (.12, -.03), (.14, 0)], 8, 'lampglass', T((.28, 0, 6.34)))]
    near = hk.join('rack', parts)
    low = [bar((0, s * 4.5, 0), (0, s * 4.5, 8.6), .34, .32, 'painted') for s in (-1, 1)]
    for deck in DECKS: low += [bar((0, -4.95, deck - .17), (0, 4.95, deck - .17), .26, .34, 'painted', cap=True)] + [bar((-6, s * 4.38, deck - .17), (6, s * 4.38, deck - .17), .2, .3, 'painted') for s in (-1, 1)]
    low += [hk.tube([(-6, -z, DECKS[d] + .1 + r), (6, -z, DECKS[d] + .1 + r)], r, 5 if r > .3 else 4, mat, cap=False) for z, r, mat, _, d in LINES]
    low += [bar((-6, -z, DECKS[d] + .1), (6, -z, DECKS[d] + .1), w, .14, 'steel') for z, d, w in ((2.6, 1, .75), (1.2, 1, .6), (3.0, 0, .6))]
    marks = [dict(at=(0, s * 4.5, q), width=.35, length=l, strength=k) for s in (-1, 1) for q, l, k in ((6.4, 1.8, .7), (.75, .9, .9))]
    return finish(near, hk.join('rack_far', low), marks)


PIECES = (fantower, spray, canopy, intake, spillway, clarifier, rack)


def main():
    out = hk.args()[0]
    hk.reset()
    only = [n for n in os.environ.get('HUB_ONLY', '').split(',') if n]
    done = [ob for make in PIECES if not only or make.__name__ in only for ob in make()]
    hk.export_glb(done, os.path.join(out, 'cooling.glb'))


if __name__ == '__main__': main()
