# tools/blender/solartower/tower.py: THE SOLAR TOWER. A slim shaft of raw concrete with a groove at every pour, four fins at its foot, a flared bowl near its head
# that holds a planted terrace, and over it the steel, the white heat shields and the crane that serve the receiver. 195 m to the top.
#   node tools/hub-assets.cjs solartower tower
# Writes tower.glb: `tower`, `tower_far`, `tower_glass` (the lift's windows, lit by night) and `bush` (one clump for the terraces).
# The receiver itself (z 160.5 to 188.5, radius 8.4) is made in the area's code, since it glows. Angles are the file's, atan2(z, x).
import math, os, random, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.dont_write_bytecode = True
import hubkit as hk
from mathutils import Matrix, Vector

T = Matrix.Translation
FOOT, NECK, BOWL_Z, DECK = 7.3, 5.9, 138.0, 147.0     # radius at the ground and under the bowl; where the flare starts; the terrace's floor
RIM = 12.4                                            # the bowl's outer radius
LIFT = 90                                             # the lift's side faces the road in


def shaft_r(z):
    return FOOT + (NECK - FOOT) * (z / BOWL_Z) ** .75


def shaft(sides, pours, step):
    prof = [(10.4, -1), (10.4, .9, .06), (shaft_r(0) + .5, 1.15, .05)]
    z, k = 1.2, 0
    while z < BOWL_Z - 1:
        r = shaft_r(z); prof.append((r, z))
        if pours:
            top = min(z + 7.6, BOWL_Z); q = shaft_r(top)
            if step:
                n = max(1, round((top - z) / step)); prof += [(shaft_r(z + (top - z) * i / n), z + (top - z) * i / n) for i in range(1, n)]
            prof += [(q, top - .16), (q - .16, top - .1), (q - .16, top)]
            z = top + .04
        else: z += 23
    # the bowl: a slow curve outward, a deep lip, the trough for the planting, the deck
    for i in range(9 if pours else 4):
        t = i / (8 if pours else 3); prof.append((NECK + (RIM - NECK) * (1 - math.cos(t * math.pi / 2)) ** .9, BOWL_Z + (DECK - .5 - BOWL_Z) * math.sin(t * math.pi / 2) ** 1.15))
    prof += [(RIM + .12, DECK - .4, .05), (RIM + .12, DECK + 1.25, .06), (RIM - .3, DECK + 1.25, .05), (RIM - .3, DECK + .75), (RIM - 1.9, DECK + .75), (RIM - 1.9, DECK + 1.0, .04), (RIM - 2.15, DECK + 1.0, .04), (RIM - 2.15, DECK), (5.2, DECK), (5.2, DECK + 6.2, .05), (0, DECK + 6.25)]
    return hk.lathe(prof, sides, 'concrete', uv_radius=FOOT)


def fins(far=False):
    """Four fins that carry the wind's push into the ground, each cut with an arch a person walks through."""
    out = []
    for d in (45, 135, 225, 315):
        n, m = (3 if far else 12), hk.at(d)
        edge = [(7.0 + 8.6 * (1 - i / n) ** 2.1, 36 * i / n) for i in range(n + 1)]
        v, f = [], []
        for x, z in edge:
            w = .62 - .2 * z / 36
            v += [(5.6, -w, z), (x + .12, -w, z), (x + .12, w, z), (5.6, w, z)]
        for i in range(n):
            a, b = 4 * i, 4 * i + 4
            f += [(a, a + 1, b + 1, b), (a + 1, a + 2, b + 2, b + 1), (a + 2, a + 3, b + 3, b + 2)]
        f.append((4 * n, 4 * n + 1, 4 * n + 2, 4 * n + 3))
        ob = hk.mesh(v, f, 'concrete', matrix=m)
        out.append(ob if far else hk.bevel(ob, .07, 2, 40))
    return out


def lift(far=False):
    """The lift and the stair stand outside the shaft in a slot of steel, a window at every landing."""
    out, glass = [], []
    m = hk.at(LIFT)
    n = 1 if far else 18
    for i in range(n):
        z0, z1 = 1.2 + 144 * i / n, 1.2 + 144 * (i + 1) / n - (0 if far else .22)
        r = shaft_r((z0 + z1) / 2)
        out.append(hk.box((1.9 + (0 if far else 0), 3.1, z1 - z0), .04, 'painted', m @ T((r + .75, 0, (z0 + z1) / 2)), cuts=0))
        if far: continue
        out.append(hk.box((2.4, 3.6, .24), .03, 'concrete', m @ T((r + .75, 0, z1 + .11))))
        glass.append(hk.box((.06, .5, (z1 - z0) - 1.6), .01, 'painted', m @ T((r + 1.72, -.8, (z0 + z1) / 2))))
        glass.append(hk.box((.06, .5, 1.4), .01, 'painted', m @ T((r + 1.72, .8, z0 + 2.2))))
    return out, glass


def ring_walk(z, r0, r1, rail=True, posts=20):
    """A grating walk round the shaft with its rail and brackets."""
    out = [hk.lathe([(r0, z - .16), (r1, z - .16), (r1, z), (r0, z)], 40, 'painted', nowear=True)]
    if rail:
        for h, q in ((1.1, .035), (.55, .028)):
            out.append(hk.lathe([(r1 - .06 - q, z + h - q), (r1 - .06 + q, z + h - q), (r1 - .06 + q, z + h + q), (r1 - .06 - q, z + h + q), (r1 - .06 - q, z + h - q)], 40, 'painted', nowear=True))
        for k in range(posts):
            m = hk.at(360 * k / posts, r1 - .06, z)
            out.append(hk.box((.06, .06, 1.1), 0, 'painted', m @ T((0, 0, .55))))
    for k in range(posts // 2):
        m = hk.at(720 * k / posts + 9)
        out.append(hk.strip([tuple(m @ Vector((r0 - .05, 0, z - 1.1))), tuple(m @ Vector((r1 - .2, 0, z - .18)))], .12, .08, 'painted'))
    return out


def head(far=False):
    """What stands on the terrace: a steel drum of ladders and pipes, the heat shields above and below the receiver, the top deck and its crane."""
    s, out = (20 if far else 48), []
    d = DECK
    # lower shield: a white collar that spreads the stray light; upper shield; the cap
    out.append(hk.lathe([(5.3, d + 6.2), (9.2, d + 8.6, .1), (9.3, d + 13.3, .12), (8.0, d + 13.5)], s, 'white'))
    out.append(hk.lathe([(8.0, d + 41.4), (9.3, d + 41.6, .12), (9.2, d + 45.2, .12), (8.4, d + 45.4), (8.4, d + 45.7), (0, d + 45.8)], s, 'white'))
    if far: return out
    for k in range(12):   # the panel seams of the shields
        m = hk.at(30 * k + 7)
        for z0, z1 in ((d + 8.7, d + 13.2), (d + 41.7, d + 45.1)):
            out.append(hk.box((.05, .3, z1 - z0), .01, 'painted', m @ T((9.28, 0, (z0 + z1) / 2))))
    for k in range(10):   # raking legs from the deck to the lower shield
        m = hk.at(36 * k + 12)
        out.append(hk.tube([tuple(m @ Vector((9.4, 0, d))), tuple(m @ Vector((8.7, 0, d + 8.8)))], .2, 8, 'painted'))
    for k, r in ((40, .5), (130, .42), (222, .5), (305, .34)):   # the salt's risers and downcomers, lagged
        m = hk.at(k)
        out.append(hk.tube([tuple(m @ Vector((6.4, 0, d))), tuple(m @ Vector((6.4, 0, d + 7.6)))], r, 10, 'painted'))
    out += ring_walk(d + 5.0, 5.2, 7.6, posts=16)
    out += ring_walk(d + 45.95, 6.6, 9.0, posts=24)
    out.append(hk.box((4.6, 3.4, 2.5), .06, 'painted', T((-1.5, 1.2, d + 47))))
    # the crane that lifts a receiver panel: a mast, a jib, a back stay, a hook block
    mast = Vector((2.2, -1.8, d + 45.8))
    out.append(hk.tube([mast, mast + Vector((0, 0, 4.6))], .32, 8, 'painted'))
    tip = mast + Vector((9.6, -4.8, 3.6)); root = mast + Vector((0, 0, 3.0))
    side = (tip - root).cross(Vector((0, 0, 1))).normalized() * .35
    for o in (side, -side, Vector((0, 0, .7))): out.append(hk.tube([root + o, tip + o * .4], .07, 5, 'painted'))
    for k in range(9):
        a, b = root.lerp(tip, k / 9), root.lerp(tip, (k + .5) / 9)
        for o in (side, -side): out.append(hk.tube([a + o * (1 - .06 * k), b + Vector((0, 0, .7)) * (1 - .06 * k)], .035, 4, 'painted'))
    out.append(hk.tube([mast + Vector((0, 0, 4.6)), tip], .03, 4, 'painted'))
    out.append(hk.tube([tip, tip - Vector((0, 0, 2.4))], .025, 4, 'painted'))
    out.append(hk.box((.4, .3, .6), .03, 'painted', T(tip - Vector((0, 0, 2.6)))))
    for x, y in ((-3.2, -2.6), (3.4, 3.6)): out.append(hk.tube([(x, y, d + 45.8), (x, y, d + 49.4)], .05, 5, 'painted'))   # masts for the lights and the lightning
    return out


def door():
    m = hk.at(LIFT)
    return [hk.box((3.4, 5.4, 4.6), .06, 'concrete', m @ T((9.0, 0, 2.3))), hk.box((.12, 2.2, 2.7), .02, 'painted', m @ T((10.72, 0, 1.95))), hk.box((1.5, 5.9, .3), .03, 'concrete', m @ T((10.4, 0, 4.7)))]


def bush():
    """A clump 1.6 m across: small leaves standing off a ball."""
    random.seed(7); v, f = [], []
    for i in range(170):
        u = Vector((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))).normalized(); q = .55 + .45 * random.random() ** .5
        p = Vector((u.x * .8 * q, u.y * .8 * q, .55 + u.z * .6 * q)); t = (u + Vector((random.uniform(-.7, .7), random.uniform(-.7, .7), random.uniform(-.2, .8)))).normalized(); s = t.cross(u + Vector((.1, .3, .2))).normalized()
        a, w = .2 + random.random() * .14, .075; n = len(v)
        v += [p, p + t * a * .5 + s * w, p + t * a, p + t * a * .5 - s * w]; f.append((n, n + 1, n + 2, n + 3))
    return hk.mesh([tuple(p) for p in v], f, 'painted')


out = hk.args()[0]
hk.reset()
cage, glass = lift()
walks = [w for z in (38, 68, 98, 126) for w in ring_walk(z, shaft_r(z) - .05, shaft_r(z) + 1.5)]
tower = hk.join('tower', [shaft(64, True, 2.6), *fins(), *cage, *walks, *head(), *door()])
hk.shade(tower)
hk.bake_masks(tower, stains=[dict(at=tuple(hk.at(d, shaft_r(z) + .05, z).translation), width=.7, length=16) for z in (68, 98, 126) for d in (20, 160, 250)], reach=4.0, rays=64)
win = hk.join('tower_glass', glass); hk.shade(win); hk.bake_masks(win, rays=16)
cage, _ = lift(True)
far = hk.join('tower_far', [shaft(20, False, None), *fins(True), *cage, *head(True)]); hk.shade(far); hk.bake_masks(far, reach=8.0, rays=48)
b = hk.join('bush', [bush()]); hk.bake_masks(b, ground=False, rays=32, reach=1.0)
hk.export_glb([tower, far, win, b], out + '/tower.glb')
