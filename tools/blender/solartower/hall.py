# tools/blender/solartower/hall.py: THE TURBINE HALL of the solar tower, 45 x 25 x 20 m: a raw board-marked concrete frame, its fins flaring at the head to
# carry a planted trough round the roof, clerestory glass between them, and a portal crane on rails before its +x end.
#   node tools/hub-assets.cjs solartower hall
# Writes hall.glb. Origin on the ground at the hall's middle; the long front with the roller door looks to +z. All nodes share that origin.
#   turbine_hall (_far)         concrete: frame, walls, canopies   painted: doors, crane (tint it an accent; keep its `rust` under 0.1)   steel: louvres, stairs, vents, rails
#                               asphalt: what lies in the dark behind louvres and glass    gravel: soil in the trough, ballast on the roof
#   turbine_hall_glass (_far)   the clerestory panes and nothing else, all `painted`: glass by day, lit by night
#   turbine_hall_plants         the trough's plants, all `adobe`, single leaves: tint green and give `twoSided: true`; leave them out past 250 m
# The crane stands clear 12.4 m wide and 8.6 m high, its hook drawn up, between its legs, on rails to x 40 m, before a door 7 m wide and 8.5 m high.
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
from tank import T, along, bar, beam, block, export, finish, hk, ibeam, lagged, plate, rail, stair
from mathutils import Matrix, Vector

X, Y = 21.7, 11.2                         # the wall's face; fins stand out from it
FIN, PITCH = .55, 5.0
SILL, HEAD, ROOF, TOP = 12.2, 17.2, 18.6, 20.0
LIFTS = (.5, 3.4, 6.3, 9.2)               # the wall's pours, to the louvres
VENT = (9.45, 11.7)
DOOR = -7.5                               # the roller door's middle


def side(k):
    """The frame of one face: local x along it (from its middle), local -y outward, 0 at the wall's face. 0 front, 1 the +x end, 2 back, 3 the -x end."""
    return Matrix.Rotation(k * math.pi / 2, 4, 'Z') @ T((0, -(Y if k % 2 == 0 else X), 0))


LONG = [-22.5 + PITCH * k for k in range(10)]
SHORT = [-12.5 + PITCH * k for k in range(6)]


def bays(k):
    """The openings between a face's fins, the end ones stopped at the corner piers."""
    xs, end = (LONG, X - .1) if k % 2 == 0 else (SHORT, Y - .1)
    return [(max(a + FIN / 2, -end), min(b - FIN / 2, end)) for a, b in zip(xs[:-1], xs[1:])]


def panel(x0, x1, z0, z1, m, y=0.0, nx=2, mat='concrete', lip=.065):
    """One pour of wall seen from outside: a face with a chamfer all round, so two of them leave a groove."""
    xs = [x0] + [x0 + lip + (x1 - x0 - 2 * lip) * i / nx for i in range(nx + 1)] + [x1]
    zs = [z0, z0 + lip, (z0 + z1) / 2, z1 - lip, z1]
    v, f, w = [], [], len(xs)
    for j, z in enumerate(zs):
        for i, x in enumerate(xs): v.append((x, y + (.05 if i in (0, w - 1) or j in (0, 4) else 0), z))
    for j in range(4):
        for i in range(w - 1): f.append((j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i))
    return hk.mesh(v, f, mat, [(v[k][0], v[k][2]) for q in f for k in q], m)


def ties(x0, x1, z0, z1, m):
    """The holes the shutter ties left."""
    out = []
    for x in (x0 + .75, x1 - .75):
        for z in (z0 + .55,):
            p = hk.mesh([(x + .04 * math.cos(k * math.tau / 4), -.004, z + .04 * math.sin(k * math.tau / 4)) for k in range(4)], [range(4)], 'concrete', None, m, nowear=True)
            out.append(hk.hollow(p, .9))
    return out


def fin(x, m, foot=0.0, wide=FIN):
    """A fin: straight to the louvres, then flaring to carry the trough."""
    prof = [(0, foot)] + [(-.95, foot)] + [(-.95, z) for z in (3.4, 6.3, 9.2, 12.2) if z > foot + 1] + [(-1.15, 14.6), (-1.75, 17.2), (-1.95, 18.45), (0, 18.45)] + [(0, z) for z in (12.2, 6.3) if z > foot + 1]
    n = len(prof)
    v = [(x + s * wide / 2, y, z) for s in (-1, 1) for y, z in prof]
    f = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(k, n + k, n + (k + 1) % n, (k + 1) % n) for k in range(n)]
    ob = hk.bevel(hk.mesh(v, f, 'concrete'), .065, 1)
    hk.uv_box(ob)
    ob.data.transform(m)
    return ob


def trim(x0, x1, y0, y1, z0, z1, m, mat='steel'):
    """A glazing bar or frame let into a wall: its front and its two long sides, nothing behind."""
    c = [(x, y, z) for z in (z0, z1) for x in (x0, x1) for y in (y0, y1)]     # x0y0z0 x0y1z0 x1y0z0 x1y1z0, then the top four
    f = [(0, 2, 6, 4)] + ([(1, 0, 4, 5), (2, 3, 7, 6)] if z1 - z0 > x1 - x0 else [(1, 3, 2, 0), (4, 6, 7, 5)])
    return hk.mesh(c, f, mat, None, m, nowear=True)


def louvres(x0, x1, z0, z1, m, n=7):
    """Slanted blades before the dark, in a frame."""
    out = [hk.mesh([(x0, .3, z0), (x1, .3, z0), (x1, .3, z1), (x0, .3, z1)], [(0, 1, 2, 3)], 'asphalt', None, m)]
    for k in range(n):
        z = z0 + (z1 - z0) * (k + .5) / n
        h = (z1 - z0) / n
        out.append(hk.mesh([(x0, -.1, z - h * .55), (x1, -.1, z - h * .55), (x1, .12, z + h * .4), (x0, .12, z + h * .4)], [(0, 1, 2, 3)], 'steel', None, m, nowear=True))
    for x in (x0, (x0 + x1) / 2, x1): out.append(trim(x - .05, x + .05, -.13, .2, z0, z1, m))
    out.append(trim(x0, x1, -.14, .2, z0 - .05, z0 + .05, m))
    return out


def ribbed(w, h, m, mat='painted', slat=.25, deep=.04):
    """A roller door's curtain: slats across, w wide, h high, its foot at 0."""
    n = round(h / slat)
    v, f = [], []
    for k in range(2 * n + 1):
        z = h * k / (2 * n)
        for x in (-w / 2, 0, w / 2): v.append((x, -deep * (k % 2), z))
    for k in range(2 * n):
        for i in range(2): f.append((k * 3 + i, k * 3 + i + 1, k * 3 + i + 4, k * 3 + i + 3))
    return hk.mesh(v, f, mat, None, m, nowear=True)


def opening(x, w, h, m, deep=.5):
    """A cased doorway standing out of the wall: concrete cheeks and lintel round it."""
    return [block(x - w / 2 - .45, x - w / 2, -deep, .3, 0, h + .45, 'concrete', .04, (0, 0, 2.6), m), block(x + w / 2, x + w / 2 + .45, -deep, .3, 0, h + .45, 'concrete', .04, (0, 0, 2.6), m),
            block(x - w / 2, x + w / 2, -deep, .3, h, h + .45, 'concrete', .04, (2.6, 0, 0), m)]


def person_door(x, m, z=0.0, y=-.12):
    """A steel door 0.95 x 2.1 m in its frame, a hood and a lamp over it."""
    out = [plate(x - .6, x + .6, y - .06, .2, z, z + 2.25, 'steel', m), plate(x - .48, x + .48, y - .1, y - .02, z + .03, z + 2.12, 'painted', m)]
    out += [plate(x + .34, x + .4, y - .19, y - .1, z + .95, z + 1.2, 'steel', m), plate(x - .3, x + .3, y - .115, y - .1, z + .2, z + .7, 'steel', m)]
    out += [plate(x - .85, x + .85, -1.15, .1, z + 2.5, z + 2.58, 'steel', m), plate(x - .22, x + .22, -.3, 0, z + 2.68, z + 2.86, 'steel', m)]
    return out


def walls():
    out = []
    for k in range(4):
        m, xs = side(k), LONG if k % 2 == 0 else SHORT
        end = 22.2 if k % 2 == 0 else 11.7
        for a, b in bays(k):
            mid = (a + b) / 2
            big = k == 0 and abs(mid - DOOR) < 3          # the two bays the roller door takes
            gate = k == 1 and abs(mid) < 5                # the crane's door
            for z0, z1 in zip(LIFTS[:-1], LIFTS[1:]):
                if (big or gate) and z0 < 6: continue
                if gate and z0 < 9: continue
                out.append(panel(a, b, z0, z1, m)); out += ties(a, b, z0, z1, m)
            if not gate: out += louvres(a + .1, b - .1, *VENT, m)
            # sill, mullions and transoms of the glass, the beam over it
            out.append(block(a, b, -.5, .3, SILL - .4, SILL, 'concrete', .035, None, m))
            for q in (a + .06, a + (b - a) / 3, a + (b - a) * 2 / 3, b - .06): out.append(trim(q - .05, q + .05, -.02, .2, SILL, HEAD, m))
            for z in (SILL + 1.65, SILL + 3.3): out.append(trim(a, b, .02, .18, z - .04, z + .04, m))
            out.append(block(a, b, -.55, .3, HEAD, ROOF, 'concrete', .04, (2.3, 0, 0), m))
        # the dark behind glass and louvres
        out.append(hk.mesh([(-end, 1.6, SILL - .3), (end, 1.6, SILL - .3), (end, 1.6, HEAD + .3), (-end, 1.6, HEAD + .3)], [(0, 1, 2, 3)], 'asphalt', None, m))
        out.append(hk.mesh([(-end, .34, 0), (end, .34, 0), (end, .34, SILL - .1), (-end, .34, SILL - .1)], [(0, 1, 2, 3)], 'asphalt', None, m))   # and behind every joint
        out.append(block(-end - .9, end + .9, -1.0, .4, -.3, .5, 'concrete', .05, (2.5, 0, 0), m)) if k != 1 and k != 0 else None
        for x in xs:
            if k == 0 and x == DOOR: out.append(fin(x, m, 6.7)); continue
            if k == 1 and abs(x) < 3: out.append(fin(x, m, 9.7)); continue
            if k % 2 and abs(x) > 12: continue
            out.append(fin(x, m))
    for s in (-1, 1):
        for q in (-1, 1): out.append(block(*sorted((s * (X - .15), s * (X + .5))), *sorted((q * (Y - .15), q * (Y + .45))), .3, 18.5, 'concrete', .05, (0, 0, 4.5)))
    # the plinth, broken at the doors
    for a, b in ((-23.1, DOOR - 5), (DOOR + 5, 23.1)): out.append(block(a, b, -1.0, .4, -.3, .5, 'concrete', .05, (2.5, 0, 0), side(0)))
    for a, b in ((-12.1, -4.0), (4.0, 12.1)): out.append(block(a, b, -1.0, .4, -.3, .5, 'concrete', .05, (2.5, 0, 0), side(1)))
    return out


def doors():
    m, e, w = side(0), side(1), side(3)
    out = []
    # front: the roller door under a deep canopy that the cut fin stands on
    lo, hi = DOOR - 5 + FIN / 2, DOOR + 5 - FIN / 2
    out.append(block(lo - .1, hi + .1, -2.6, .3, 5.75, 6.65, 'concrete', .06, (2.5, 0, 0), m))
    out += opening(DOOR, 5.0, 5.1, m)
    out.append(ribbed(5.0, 5.1, m @ T((DOOR, .12, 0))))
    for s in (-1, 1): out.append(plate(DOOR + s * 2.5 - .09, DOOR + s * 2.5 + .09, -.12, .14, 0, 5.1, 'steel', m))
    out.append(plate(DOOR - 2.5, DOOR + 2.5, -.3, .1, 4.75, 5.1, 'steel', m))
    out.append(plate(DOOR - 2.45, DOOR + 2.45, -.03, .1, 0, .16, 'steel', m))
    for a, b in ((lo, DOOR - 2.95), (DOOR + 2.95, hi)): out.append(panel(a, b, 0, 5.75, m, nx=2))
    out += person_door(DOOR + 3.85, m)
    for x in (DOOR - 3.3, DOOR + 3.3): out.append(hk.lathe([(.16, 0), (.16, 1.05), (.1, 1.15), (0, 1.17)], 10, 'painted', m @ T((x, -3.0, 0)), nowear=True))
    # +x end: two leaves on a rail
    out += opening(0, 7.0, 8.6, e, .7)
    for s in (-1, 1):
        out.append(ribbed(3.46, 8.5, e @ T((s * 1.75, .05, .05)), slat=.42, deep=.06))
        for z in (.15, 2.9, 5.7, 8.45): out.append(plate(s * 1.75 - 1.7, s * 1.75 + 1.7, -.12, .02, z - .1, z + .1, 'steel', e))
        for x in (s * .07, s * 3.42): out.append(plate(x - .07, x + .07, -.13, .02, .05, 8.55, 'steel', e))
    out.append(plate(-7.4, 7.4, -.95, -.72, 9.05, 9.3, 'steel', e))
    for a, b in ((-4.72, -3.95), (3.95, 4.72)): out.append(panel(a, b, .5, 9.2, e, nx=1))
    # back and -x end: small doors
    out += person_door(2.5 + 5, side(2), .5) + person_door(-2.5 - 7.5, side(2), .5)
    for q in (7.5, -10): out += [plate(q - .9, q + .9, -1.9, 0, 0, .25, 'concrete', side(2)), plate(q - .9, q + .9, -1.45, 0, .25, .5, 'concrete', side(2))]
    return out


def roof():
    out, a, b = [], X + 2.25, Y + 2.25
    # the trough: a channel all round, its outer face leaning out a little, a groove under its rim
    sect = [(1.9, ROOF - .15), (.12, ROOF - .15), (0, ROOF + .05), (-.12, TOP - .22), (-.08, TOP - .16), (-.14, TOP), (.12, TOP), (.12, TOP - .3), (1.45, TOP - .3), (1.45, TOP - .1), (1.62, TOP - .1), (1.62, ROOF + .02)]
    ring = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    n = 7
    for k in range(4):
        (sx, sy), (tx, ty) = ring[k], ring[(k + 1) % 4]
        v = []
        for i in range(n + 1):
            t = i / n
            for d, z in sect:
                p, q = Vector((sx * (a - d), sy * (b - d))), Vector((tx * (a - d), ty * (b - d)))
                v.append((*p.lerp(q, t), z))
        s = len(sect)
        for mat, js in (('concrete', [j for j in range(s - 1) if j != 7]), ('gravel', [7])):
            f = [(i * s + j, i * s + j + 1, (i + 1) * s + j + 1, (i + 1) * s + j) for i in range(n) for j in js]
            out.append(hk.mesh(v, [q[::-1] for q in f], mat))
    out.append(block(-X - .4, X + .4, -Y - .4, Y + .4, ROOF - .3, ROOF + .1, 'gravel', 0, (6, 6, 0)))
    # the lantern: a long louvred ridge vent
    for s in (-1, 1): out += louvres(-13, 9, ROOF + .55, ROOF + 2.2, Matrix.Rotation(0 if s < 0 else math.pi, 4, 'Z') @ T((0 if s < 0 else 4, -2.2, 0)), 5)
    out.append(block(-13.4, 9.4, -2.6, 2.6, ROOF + .1, ROOF + .5, 'concrete', .04, (4, 0, 0)))
    out.append(block(-13.6, 9.6, -2.75, 2.75, ROOF + 2.25, ROOF + 2.5, 'steel', .03, (4, 0, 0)))
    for x in (-13.15, 9.15): out.append(block(x - .15, x + .15, -2.3, 2.3, ROOF + .5, ROOF + 2.3, 'concrete', .03))
    # fans in their cowls, relief stacks, the stair's head
    for x, y in ((-15.5, -6), (-9, -6.4), (-2.5, -6), (-9, 6.4), (-2.5, 6)):
        m = T((x, y, ROOF))
        out.append(block(-.95, .95, -.95, .95, .05, .5, 'concrete', 0, None, m))
        out.append(hk.lathe([(.72, .45), (.72, 1.15), (1.05, 1.2), (1.05, 1.55), (.8, 1.75), (0, 1.9)], 16, 'steel', m))
    for x in (12.6, 14.6, 16.6):
        m = T((x, 5.5, ROOF))
        out.append(hk.lathe([(.32, .1), (.32, 1.0), (.62, 1.15), (.62, 3.3), (.42, 3.45), (.42, 4.3), (.3, 4.3), (.3, 3.6), (0, 3.6)], 14, 'steel', m))
        out.append(plate(-.7, .7, -.7, .7, 0, .2, 'concrete', m))
    out.append(beam((11.8, 5.5, ROOF + 2.2), (17.4, 5.5, ROOF + 2.2), .12))
    for x in (11.8, 17.4): out.append(beam((x, 5.5, ROOF), (x, 5.5, ROOF + 2.3), .12))
    return out


def end_stair():
    """Five flights in a steel tower at the -x end, up to the roof."""
    out, x0, x1 = [], -X - 4.7, -X - 2.45
    ya, yb, rise = 1.2, 6.8, 3.8
    for x in (x0 - .1, x1 + .1):
        for y in (ya - 1.4, yb + 1.4): out += [beam((x, y, 0), (x, y, TOP + 1.1), .2), block(x - .35, x + .35, y - .35, y + .35, -.2, .25, 'concrete', 0)]
    for k in range(4):
        z0, z1 = .1 + rise * k if k else .05, .1 + rise * (k + 1)
        near_, x = k % 2 == 0, (x0 + .55 if k % 2 == 0 else x1 - .55)
        a, b = (ya, yb) if near_ else (yb, ya)
        out += stair((x, a, z0), (x, b, z1), 1.0)
        y = (b, b + 1.3) if near_ else (b - 1.3, b)
        out.append(plate(x0, x1, *y, z1 - .16, z1, 'steel'))
        far = y[1] if near_ else y[0]
        out += rail([(x0, b, z1), (x0, far, z1), (x1, far, z1)] + ([(x1, b, z1)] if k % 2 == 0 else []), toe=True)
        for q in (ya - 1.4, yb + 1.4): out.append(beam((x0 - .1, q, z1 - .25), (x1 + .1, q, z1 - .25), .14, .2))
        for x_ in (x0 - .1, x1 + .1):
            p, q = (ya - 1.4, yb + 1.4) if (k + (x_ > x0)) % 2 else (yb + 1.4, ya - 1.4)
            if x_ < x0 or k % 2 == 0: out.append(beam((x_, p, z0 + .1), (x_, q, z1 - .3), .09))
    # across to the roof
    z = .1 + rise * 5
    out.append(plate(x1 - .1, -X + .4, yb, yb + 1.3, z + .99, z + 1.05, 'steel')); out += rail([(x1, yb + 1.3, z + 1.05), (-X + .4, yb + 1.3, z + 1.05)], toe=False) + rail([(x1, yb, z + 1.05), (-X + .4, yb, z + 1.05)], toe=False)
    out += stair((x1 - 1.25, yb + .65, z), (x1 - .1, yb + .65, z + 1.05), 1.0)
    for k in (1, 3): out.append(beam((x1 + .1, yb + 1.4, .1 + rise * (k + 1) - .25), (-X - .5, yb + 1.0, .1 + rise * (k + 1) - .25), .14, .2))
    return out


def crane():
    """A portal crane: rails on ground beams, two portals tied along the rail, twin girders, a trolley with its hook, a ladder."""
    out, y, x, z = [], 7.0, 32.0, 11.0
    for s in (-1, 1):
        out.append(block(X + 1.0, 40, s * y - .5, s * y + .5, -.3, .08, 'concrete', .03, (3, 0, 0)))
        out.append(ibeam((X + 1.0, s * y, .16), (40, s * y, .16), .16, .17, .04, cap=True))
        out.append(plate(39.5, 39.9, s * y - .25, s * y + .25, .1, .9, 'steel'))
        out.append(block(x - 3.4, x + 3.4, s * y - .3, s * y + .3, .55, 1.15, 'painted', .03))
        for q in (-2.7, -1.9, 1.9, 2.7): out.append(hk.lathe([(0, -.12), (.3, -.12), (.3, .12), (0, .12)], 12, 'steel', T((x + q, s * y, .5)) @ hk.turned(x=90)))
        for q in (-1, 1): out.append(beam((x + q * 2.6, s * y, 1.1), (x + q * 1.05, s * (y - .1), z), .5, .62, 'painted', up=(1, 0, 0)))
        out.append(beam((x - 1.75, s * y, 6.2), (x + 1.75, s * y, 6.2), .3, .34, 'painted'))
        out.append(block(x - 1.6, x + 1.6, s * (y - .1) - .35, s * (y - .1) + .35, z - .3, z + .2, 'painted', .03))
    for q in (-1, 1): out.append(block(x + q * 1.05 - .3, x + q * 1.05 + .3, -y - 1.5, y + 1.5, z + .2, z + 1.5, 'painted', .04, (0, 4, 0)))
    for s in (-1, 1): out.append(block(x - 1.4, x + 1.4, s * (y + 1.5) - .15, s * (y + 1.5) + .15, z + .3, z + 1.3, 'painted', .03))
    out += rail(along((x + 1.55, -y - 1.4, z + 1.5), (x + 1.55, y + 1.4, z + 1.5), 2.2), toe=False)
    out.append(plate(x + 1.35, x + 2.0, -y - 1.4, y + 1.4, z + 1.44, z + 1.5, 'steel'))
    out += [block(x - 1.3, x + 1.3, 1.2, 3.6, z + 1.55, z + 1.95, 'steel', .03), hk.lathe([(0, -.9), (.42, -.9), (.42, .9), (0, .9)], 16, 'steel', T((x, 2.0, z + 2.25)) @ hk.turned(y=90)), block(x - .5, x + .6, 2.6, 3.4, z + 1.95, z + 2.75, 'painted', .03)]
    for q in (-.12, .12): out.append(bar([(x + q, 2.4, z + 1.9), (x + q, 2.4, 9.9)], .025))
    out += [block(x - .3, x + .3, 2.15, 2.65, 9.3, 9.95, 'painted', .05), hk.tube([(x, 2.4, 9.3), (x, 2.4, 9.05), (x, 2.6, 8.85), (x, 2.4, 8.65), (x, 2.22, 8.8)], .07, 6)]
    a, b = Vector((x - 2.85, -y - .4, 1.1)), Vector((x - 1.3, -y - .3, z + .2))
    for q in (-.22, .22): out.append(beam(a + Vector((0, q, 0)), b + Vector((0, q, 0)), .05))
    for k in range(1, 30): p = a.lerp(b, k / 30); out.append(bar([p + Vector((0, -.22, 0)), p + Vector((0, .22, 0))], .014))
    return out


def glass():
    out = []
    for k in range(4):
        m = side(k)
        for a, b in bays(k):
            for i in range(3):
                for j in range(3):   # every pane its own, a hair out of true, so each takes the sky a little differently
                    r = random.Random(f'{k}{a}{i}{j}')
                    x0, x1 = a + (b - a) * i / 3 + .02, a + (b - a) * (i + 1) / 3 - .02
                    z0, z1 = SILL + 1.65 * j + .02, SILL + 1.65 * (j + 1) - .02 if j < 2 else HEAD - .02
                    e = [.1 + r.uniform(-.006, .006) for _ in range(4)]
                    out.append(hk.mesh([(x0, e[0], z0), (x1, e[1], z0), (x1, e[2], z1), (x0, e[3], z1)], [(0, 1, 2, 3)], 'painted', None, m, nowear=True))
    return out


def plants():
    """Spiky clumps and trailing ones, thickest toward the front, single leaves of one triangle."""
    out, r = [], random.Random(7)
    v, f = [], []
    a, b = X + 1.5, Y + 1.5
    def leaf(p, d, long, wide, droop):
        s = Vector((-d.y, d.x, 0)).normalized() * wide / 2
        k = len(v)
        v.extend([p - s, p + s, p + d * long + Vector((0, 0, -droop))]); f.append((k, k + 1, k + 2))
    for side_, n in ((0, 40), (1, 16), (2, 12), (3, 16)):
        for _ in range(n):
            t = r.uniform(-.98, .98)
            c = {0: (t * a, -b), 1: (a, t * b), 2: (t * a, b), 3: (-a, t * b)}[side_]
            o = {0: (0, -1), 1: (1, 0), 2: (0, 1), 3: (-1, 0)}[side_]
            p = Vector((c[0] + r.uniform(-.4, .4), c[1] + r.uniform(-.4, .4), TOP - .32))
            big = r.uniform(.6, 1.35)
            hang = r.random() < .35
            for i in range(8):
                w = r.uniform(0, math.tau)
                d = Vector((math.cos(w), math.sin(w), r.uniform(.5, 1.9))).normalized()
                if hang and i < 5: q = p + Vector((o[0] * .55, o[1] * .55, .35)) + Vector((r.uniform(-.4, .4), r.uniform(-.4, .4), 0)) * (1 - abs(Vector((*o, 0)).x)); d = Vector((o[0] * .45 + r.uniform(-.3, .3), o[1] * .45 + r.uniform(-.3, .3), -.5)).normalized(); leaf(q, d, big * 1.1, .22, .4)
                else: leaf(p, d, big, .2 * big, .1)
    return [hk.mesh(v, f, 'adobe', nowear=True)]


def far():
    out, gl = [], []
    for k in range(4):
        m, xs, e = side(k), LONG if k % 2 == 0 else SHORT, 22.6 if k % 2 == 0 else 12.1
        q = lambda x0, x1, y, z0, z1, mat: hk.mesh([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], [(0, 1, 2, 3)], mat, None, m)
        out += [q(-e, e, 0, 0, 5, 'concrete'), q(-e, e, 0, 5, VENT[0], 'concrete'), q(-e, e, .05, VENT[0], VENT[1], 'steel'), q(-e, e, -.45, SILL - .45, SILL, 'concrete'), q(-e, e, -.5, HEAD, ROOF, 'concrete')]
        gl.append(q(-e, e, .1, SILL, HEAD, 'painted'))
        for x in xs:
            if k % 2 and abs(x) > 12: continue
            foot = 6.7 if k == 0 and x == DOOR else 9.7 if k == 1 and abs(x) < 3 else 0
            v = [(x + s * .27, y, z) for s in (-1, 1) for y, z in ((0, foot), (-.95, foot), (-.95, 13), (-1.95, 18.5), (0, 18.5))]
            out.append(hk.mesh(v, [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5), (6, 7, 2, 1), (7, 8, 3, 2), (5, 6, 1, 0)], 'concrete', None, m))
    m, e = side(0), side(1)
    out += [block(DOOR - 4.8, DOOR + 4.8, -2.6, .3, 5.75, 6.65, 'concrete', 0, None, m), plate(DOOR - 2.5, DOOR + 2.5, -.3, 0, 0, 5.1, 'painted', m), plate(-3.5, 3.5, -.3, 0, 0, 8.6, 'painted', e)]
    a, b = X + 2.3, Y + 2.3
    out += [block(-a, a, -b, b, ROOF - .15, TOP, 'concrete', 0), plate(-a + .3, a - .3, -b + .3, b - .3, TOP - .1, TOP + .02, 'gravel'), plate(-13.4, 9.4, -2.6, 2.6, TOP, ROOF + 2.4, 'steel')]
    for x in (12.6, 14.6, 16.6): out.append(plate(x - .5, x + .5, 5, 6, TOP, ROOF + 4, 'steel'))
    x0, x1 = -X - 4.7, -X - 2.45
    for x in (x0, x1):
        for y in (-.2, 8.2): out.append(beam((x, y, 0), (x, y, TOP + 1), .22))
    for k in range(4):
        z0, z1 = .1 + 3.8 * k, 3.9 + 3.8 * k
        p, q = (1.2, 6.8) if k % 2 == 0 else (6.8, 1.2)
        x = x0 + .55 if k % 2 == 0 else x1 - .55
        out += [beam((x, p, z0), (x, q, z1), 1.0, .25), plate(x0, x1, *((q, q + 1.3) if k % 2 == 0 else (q - 1.3, q)), z1 - .2, z1)]
    x, y, z = 32, 7, 11
    for s in (-1, 1):
        for k in (-1, 1): out.append(beam((x + k * 2.6, s * y, 0), (x + k * 1.05, s * y, z), .55, mat='painted'))
        out.append(plate(x - 3.4, x + 3.4, s * y - .3, s * y + .3, .3, 1.15, 'painted'))
    out += [plate(x - 1.3, x + 1.3, -y - 1.5, y + 1.5, z + .2, z + 1.5, 'painted'), plate(x - 1.2, x + 1.2, 1.2, 3.6, z + 1.5, z + 2.6, 'steel')]
    return finish('turbine_hall_far', out, reach=6), finish('turbine_hall_glass_far', gl, reach=6)


def stains():
    """Runs below the canopy, the sills, the louvres and the crane's bolts."""
    out, r = [], random.Random(3)
    for k in range(4):
        m = side(k)
        for x in (LONG if k % 2 == 0 else SHORT[1:-1])[:-1]:
            for d in (1.2, 2.6, 3.9):
                if r.random() < .55: out.append(dict(at=tuple(m @ Vector((x + d, -.02, VENT[0]))), width=.35, length=r.uniform(3, 7), strength=r.uniform(.4, .9)))
        for x in LONG if k % 2 == 0 else SHORT[1:-1]:
            if r.random() < .5: out.append(dict(at=tuple(m @ Vector((x, -1.9, 18.4))), dir=(0, 0, -1), width=.5, length=r.uniform(4, 9), strength=.6))
    return out


def near():
    return finish('turbine_hall', [*walls(), *doors(), *roof(), *end_stair(), *crane()], stains=stains(), reach=5, lift={'steel': .35})


if __name__ == '__main__':
    folder = hk.args()[0]
    hk.reset()
    hall = near()
    panes, leaves = finish('turbine_hall_glass', glass(), reach=5, extra=[hall]), finish('turbine_hall_plants', plants(), reach=1.5, rays=24)
    export([hall, panes, leaves, *far()], folder + '/hall.glb')
