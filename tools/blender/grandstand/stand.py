# tools/blender/grandstand/stand.py: THE STAND. Three tiers of rows cut up the side of a butte, one 14 m bay of it, its long thin roof, its ends and its box.
#   node tools/hub-assets.cjs grandstand stand
# FRAME. The area's own (app/home/world/areas/plan.js): z out toward the road, y up from the floor, x along the stand, a bay's middle at 0. The heights and
# depths are the place's own, so a bay is set down with an x and nothing else. S() turns (x, y, z) into Blender's axes.
# THE SECTION, from the road in: a promenade on fins with the road's way clear beneath it; the lower tier in concrete, where there is no rock to cut; a walk;
# the middle and upper tiers cut from the rock itself, so its beds run through the rows; a walk between; the concourse; the cut face; the roof out of the cliff.
import math, os, random, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.dont_write_bytecode = True
import hubkit as hk
from mathutils import Vector, noise

BAY, HALF, AISLE = 14.0, 7.0, 6.3                    # a bay; half of it; where the seats end and the stair begins
ROW, RISE = .9, .46                                  # a row's depth and height: two steps of the stair
Y0, Z0 = 18.0, 130.0                                 # the lowest row's floor and its front edge
TIERS = (36, 40, 36)
WALK, WALL = 6.0, 3.2                                # the walks between the tiers, the wall at their back
DECK = 152.0                                         # the promenade's outer edge
ROOF_Y, LIP = 90.0, 66.0                             # the roof's top, dead level, and how far out it reaches
DOOR = 2.45                                          # half the gap left in a wall for a tunnel's frame
DOOR_H = 3.55


def S(x, y, z): return (x, -z, y)


# the rock's own beds, by height: the same bands through every row, whatever the row does
def bed(y):
    n = noise.noise(Vector((y * .21, 3.7, 0))) + .55 * noise.noise(Vector((y * .73, 9.1, 0)))
    return 'rockpale' if n > .27 else 'rockdark' if n < -.3 else 'sandstone'


def grid(rows, mat, uv=None):
    """A sheet through rows of (x, y, z) points."""
    n, v, f = len(rows[0]), [S(*p) for r in rows for p in r], []
    for i in range(len(rows) - 1):
        for k in range(n - 1): f.append((i * n + k, i * n + k + 1, (i + 1) * n + k + 1, (i + 1) * n + k))
    return hk.mesh(v, f, mat)


def across(y, z, xs): return [(x, y, z) for x in xs]


XS = [-AISLE, -4.2, -2.1, 0, 2.1, 4.2, AISLE]


def tier(y, z, count, carved, rnd):
    """`count` rows from floor y, front edge z; returns the parts and where they end."""
    out = []
    for i in range(count):
        m = bed(y + i * RISE) if carved else 'concrete'
        a, b, t = z - i * ROW, z - (i + 1) * ROW, y + i * RISE
        worn = .035 if carved else .012
        def lip(x): return worn * (.4 + .6 * noise.noise(Vector((x * .9, t * 3, 1))))
        # the floor of the row, then the next row's riser at its back; the edge is worn round
        out.append(grid([across(t, a, XS), across(t, b + .03, XS)], m))
        if i < count - 1:
            up = t + RISE
            out.append(grid([across(t, b + .03, XS), [(x, up - .05, b + .012) for x in XS], [(x, up - lip(x), b - .02 - lip(x)) for x in XS]], bed(up) if carved else m))
        # the plank: pale timber along the row's front edge, each its own length and lie
        if i:
            x = -AISLE + .06
            for k in range(3):
                L = (2 * AISLE - .12) / 3
                if rnd.random() < .012: x += L; continue
                h, tilt = t + .045 + rnd.uniform(-.006, .01), rnd.uniform(-.008, .008)
                p = [(x + .012, a + .03), (x + L - .012, a + .03 + tilt)]
                q = [(px, pz - .4) for px, pz in p]
                top = [(p[0][0], h, p[0][1]), (p[1][0], h, p[1][1]), (q[1][0], h, q[1][1]), (q[0][0], h, q[0][1])]
                low = [(X, Y - .055, Z) for X, Y, Z in top]
                out.append(hk.mesh([S(*c) for c in top + low], [(0, 1, 2, 3), (4, 5, 1, 0), (6, 7, 3, 2), (5, 6, 2, 1), (7, 4, 0, 3)], 'timber'))
                x += L
        # the stair beside the seats, half of it in this bay and half in the next: two steps to a row, and the seats' cut end above it
        for s in (-1, 1):
            e = [s * AISLE, s * HALF] if s > 0 else [-HALF, -AISLE]
            if i == count - 1: out.append(grid([across(t, a, e), across(t, b, e)], 'concrete')); continue       # the top row is the walk's own floor
            out.append(grid([across(t, a, e), across(t, a - ROW / 2, e), across(t + RISE / 2, a - ROW / 2, e), across(t + RISE / 2, b, e), across(t + RISE, b, e)], 'concrete'))
            # the half step's cheek, where it stands over the row's floor
            c = [S(s * AISLE, t, a - ROW / 2), S(s * AISLE, t, b), S(s * AISLE, t + RISE / 2, b), S(s * AISLE, t + RISE / 2, a - ROW / 2)]
            out.append(hk.mesh(c, [(3, 2, 1, 0) if s > 0 else (0, 1, 2, 3)], 'concrete'))
    return out, y + (count - 1) * RISE, z - count * ROW


def wall(y, z, h, door, mat='concrete', lean=0):
    """The upright at a walk's back, with a gap for a tunnel if `door`."""
    ys = [y, y + .5, y + 1.2, y + 2.2, y + h]
    f = lambda a, b, n: grid([[(a + (b - a) * k / n, q, z - lean * (q - y)) for k in range(n + 1)] for q in ys], mat)
    if not door: return [f(-HALF, HALF, 8)]
    out = [f(-HALF, -DOOR, 4), f(DOOR, HALF, 4)]
    if h > DOOR_H: out.append(grid([[(x, q, z - lean * (q - y)) for x in (-DOOR, 0, DOOR)] for q in (y + DOOR_H, y + h)], mat))
    return out


def floor(y, z0, z1, mat='concrete'):
    n = max(2, round((z0 - z1) / 1.0))
    return grid([across(y, z0 + (z1 - z0) * i / n, [-HALF, -3.5, 0, 3.5, HALF]) for i in range(n + 1)], mat)


def rail(y, z, a=-HALF, b=HALF, posts=6, h=1.1):
    """A plain steel rail of two bars along x."""
    out = [hk.tube([S(a, y + q, z), S(b, y + q, z)], .024, 6, 'painted', cap=False) for q in (h, h * .55)]
    for k in range(posts):
        x = a + (b - a) * (k + .5) / posts
        out.append(hk.box((.05, .05, h), 0, 'painted', hk.Matrix.Translation(S(x, y + h / 2, z))))
    return out


def fin(profile, x, half, mat='concrete', bevel=.03):
    """An upright blade: a closed outline of (z, y), `half` thick to each side of x."""
    n = len(profile)
    v = [S(x - half, y, z) for z, y in profile] + [S(x + half, y, z) for z, y in profile]
    f = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
    ob = hk.mesh(v, f, mat)
    hk.modifier(ob, 'TRIANGULATE')
    import bmesh
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free()
    hk.uv_box(ob)
    return ob


def curve(p, q, bulge, n=8):
    """From p to q, leaving p upright and arriving at q level (bulge > 0: the other way about)."""
    out = []
    for k in range(n + 1):
        t = math.pi / 2 * k / n
        a, b = (1 - math.cos(t), math.sin(t)) if not bulge else (math.sin(t), 1 - math.cos(t))
        out.append((p[0] + (q[0] - p[0]) * a, p[1] + (q[1] - p[1]) * b))
    return out


def bay(name, door, seed):
    rnd, parts = random.Random(seed), []
    # the promenade: its floor, its edge, a planter along it, the rail
    parts.append(floor(Y0, DECK, Z0))
    parts.append(grid([across(q, DECK, [-HALF, -3.5, 0, 3.5, HALF]) for q in (Y0 - .9, Y0 - .45, Y0)], 'concrete'))
    parts.append(grid([across(Y0 - .9, z, [-HALF, -3.5, 0, 3.5, HALF]) for z in (Z0 - 8, Z0 + 4, Z0 + 12, DECK)], 'boards'))      # its underside
    for z0, z1, h in ((DECK - .35, DECK - .5, .75), (DECK - 1.45, DECK - 1.6, .6)): parts.append(hk.box((BAY, abs(z0 - z1), h), .02, 'concrete', hk.Matrix.Translation(S(0, Y0 + h / 2, (z0 + z1) / 2))))
    parts.append(grid([across(Y0 + .5, DECK - .5, [-HALF, 0, HALF]), across(Y0 + .5, DECK - 1.45, [-HALF, 0, HALF])], 'sand'))
    parts += rail(Y0, DECK - .2)
    # the lower tier's foot wall and rail, the three tiers, the walks
    y, z = Y0, Z0
    for i, n in enumerate(TIERS):
        got, y, z = tier(y, z, n, i > 0, rnd)
        parts += got
        deep = WALK if i < 2 else 5.2
        parts.append(floor(y, z, z - deep))
        z -= deep
        if i < 2:
            parts += wall(y, z, WALL, door)
            y += WALL
            parts.append(hk.box((BAY, .28, .16), .02, 'concrete', hk.Matrix.Translation(S(0, y + .08, z + .1))))
            parts += rail(y + .1, z + .08, posts=5, h=.95)
        else: parts += wall(y, z, ROOF_Y - 1 - y, door, 'cutrock', .01)
    # the two fins that carry the promenade and the lower tier, and leave the road's way between them
    under = Y0 - .9
    out = [(DECK - 2.6, -.5), (DECK - 1.7, -.5)] + [(a, b) for a, b in curve((DECK - 1.7, 8), (DECK - .2, under), 0)] + [(a, b) for a, b in reversed(curve((DECK - 2.6, 9.5), (DECK - 9.5, under), 0))]
    parts.append(fin(out, -HALF, .32))
    back = [(Z0 - 1.4, 1), (Z0 + 1.0, 1)] + curve((Z0 + 1.0, 9.5), (Z0 + 6.5, under), 0) + [(Z0 - 9, under), (Z0 - 9, 12)]
    parts.append(fin(back, -HALF, .32))
    # what closes the lower tier behind the road: a wall that leans with it
    parts.append(grid([across(1, Z0 - 1, [-HALF, 0, HALF]), across(9, Z0 - 1.6, [-HALF, 0, HALF]), across(under, Z0 - 2.4, [-HALF, 0, HALF])], 'concrete'))
    ob = hk.join(name, parts)
    hk.shade(ob, 40)
    doors = [(Y0 + (TIERS[0] - 1) * RISE, Z0 - TIERS[0] * ROW - WALK)]
    hk.bake_masks(ob, ground=False, reach=3.0, rays=40, stains=[dict(at=S(x, Y0 - .1, DECK), width=.35, length=6 + 3 * abs(x), strength=.8) for x in (-HALF, HALF)]
                  + [dict(at=S(x, doors[0][0] + WALL, doors[0][1]), width=.25, length=3, strength=.7) for x in (-5.2, 4.1)])
    return ob


def bay_far():
    """The same bay as pale and dark lines."""
    parts, (y, z) = [], (Y0, Z0)
    e = [-HALF, HALF]
    parts.append(grid([across(-.5 + 1, Z0 - 1, e), across(Y0 - .9, Z0 - 2.4, e)], 'concrete'))
    parts.append(grid([across(Y0 - .9, Z0 - 2, e), across(Y0 - .9, DECK, e), across(Y0 + .7, DECK, e), across(Y0 + .7, DECK - 1.6, e), across(Y0, DECK - 1.6, e), across(Y0, Z0, e)], 'concrete'))
    parts.append(hk.box((.64, 2.4, Y0), 0, 'concrete', hk.Matrix.Translation(S(-HALF, Y0 / 2 - .9, DECK - 1.8))))
    for i, n in enumerate(TIERS):
        for k in range(n):
            t, a, b = y + k * RISE, z - k * ROW, z - (k + 1) * ROW
            m = bed(t) if i else 'concrete'
            parts.append(grid([across(t + .045, a + .03, [-AISLE, AISLE]), across(t + .045, a - .37, [-AISLE, AISLE])], 'timber'))
            parts.append(grid([across(t, a, [-AISLE, AISLE]), across(t, b, [-AISLE, AISLE])] + ([across(t + RISE, b, [-AISLE, AISLE])] if k < n - 1 else []), m))
        for s in (-1, 1): parts.append(grid([across(y + .1, z, sorted((s * AISLE, s * HALF))), across(y + (n - 1) * RISE + .1, z - n * ROW, sorted((s * AISLE, s * HALF)))], 'concrete'))
        y, z = y + (n - 1) * RISE, z - n * ROW
        deep = WALK if i < 2 else 5.2
        parts.append(grid([across(y, z, e), across(y, z - deep, e), across(y + WALL if i < 2 else ROOF_Y - 1, z - deep, e)], 'concrete' if i < 2 else 'cutrock'))
        z -= deep
        if i < 2: y += WALL
    ob = hk.join('bay_far', parts)
    return hk.bake_masks(hk.shade(ob, 40), ground=False, reach=3.0, rays=24)


def roof(name='roof'):
    """One bay of the roof: a slab 0.3 m thin at its lip, on one deep rib that runs down into a fin standing on the concourse."""
    parts, b = [], -9.0
    ys = lambda z: ROOF_Y - .32 - .75 * max(0, 1 - (z + 9) / 60)       # the underside: thicker toward the rock
    zs = [b, 0, 8, 16, 24, 32, 40, 48, 56, 62, LIP]
    xs = [-HALF, -4.66, -2.33, 0, 2.33, 4.66, HALF]
    parts.append(grid([across(ROOF_Y, z, xs) for z in reversed(zs)], 'concrete'))
    parts.append(grid([across(ys(z), z, xs) for z in zs], 'boards'))
    parts.append(grid([across(q, LIP, xs) for q in (ROOF_Y - .62, ROOF_Y - .3, ROOF_Y + .28)], 'concrete'))                            # the lip: a small upstand, and a drip below
    parts.append(grid([across(ROOF_Y - .62, LIP - .3, xs), across(ROOF_Y - .62, LIP, xs)], 'concrete'))
    parts.append(grid([across(ys(LIP), LIP - .3, xs), across(ROOF_Y - .62, LIP - .3, xs)], 'concrete'))
    parts.append(grid([across(ROOF_Y + .28, LIP, xs), across(ROOF_Y + .28, LIP - .25, xs), across(ROOF_Y, LIP - .25, xs)], 'concrete'))
    # the rib and its fin: narrow at the foot, widening up and out
    floor_y = Y0 + sum((n - 1) * RISE for n in TIERS) + 2 * WALL
    front = curve((17.6, floor_y + 5), (LIP - 2, ROOF_Y - .5), 0, 14)
    rib = [(13.2, floor_y - .3), (16.6, floor_y - .3), (17.0, floor_y + 2.5)] + front + [(b, ROOF_Y - .5), (b, ROOF_Y - 4.5), (4, ROOF_Y - 5.5), (12.2, floor_y + 7)]
    parts.append(fin(rib, 0, .3))
    for z in (30, 44, 57): parts.append(hk.box((BAY, .3, .55), .02, 'concrete', hk.Matrix.Translation(S(0, ys(z) - .2, z))))
    # two lines of tubes under it, long dead (the few that burn are set over them: strip), and the cells on top, tipped to the sun, on low frames
    for z in (22.0, 50.5): parts += [hk.box((5.4, .12, .09), 0, 'deadlamp', hk.Matrix.Translation(S(x, ys(z) - .1, z))) for x in (-3.4, 3.4)]
    for r in range(9):
        z = 58 - r * 5.4
        for x in (-4.72, -2.36, 0, 2.36, 4.72):
            m = hk.Matrix.Translation(S(x, ROOF_Y + .75, z)) @ hk.turned(x=24)
            parts.append(hk.box((2.24, 2.9, .05), 0, 'solar', m))
        for x in (-5.4, 0, 5.4): parts.append(hk.box((.06, .06, 1.35), 0, 'painted', hk.Matrix.Translation(S(x, ROOF_Y + .66, z - 1.2)))); parts.append(hk.box((.06, .06, .4), 0, 'painted', hk.Matrix.Translation(S(x, ROOF_Y + .2, z + 1.2))))
    ob = hk.join(name, parts)
    hk.shade(ob, 40)
    hk.bake_masks(ob, ground=False, reach=9.0, rays=48, stains=[dict(at=S(x, ROOF_Y - .3, LIP), width=.3, length=.6, strength=.7) for x in (-6, -2, 3, 5)] + [dict(at=S(0, ROOF_Y - 1, 24), width=.8, length=9, strength=.45)])
    # from far: the slab, the rib, the cells as one sheet
    e = [-HALF, HALF]
    far = [grid([across(ROOF_Y, LIP, e), across(ROOF_Y, b, e)], 'concrete'), grid([across(ys(b), b, e), across(ys(30), 30, e), across(ys(LIP), LIP, e)], 'boards'), grid([across(ROOF_Y - .62, LIP, e), across(ROOF_Y + .28, LIP, e)], 'concrete')]
    far.append(fin(rib[:3] + front[::4] + [front[-1]] + rib[-4:], 0, .3))
    for r in range(9): z = 58 - r * 5.4; far.append(hk.box((11.7, 2.9, .05), 0, 'solar', hk.Matrix.Translation(S(0, ROOF_Y + .75, z)) @ hk.turned(x=24)))
    far = hk.join(name + '_far', far)
    return [ob, hk.bake_masks(hk.shade(far, 40), ground=False, reach=9.0, rays=24)]


def strip():
    """One tube that still burns, drawn over a dead one."""
    return hk.bake_masks(hk.shade(hk.join('strip', [hk.box((5.44, .15, .12), 0, 'warmlamp')])), ground=False, rays=8)


def section(up=0.0):
    """The stand's outline from the promenade to the concourse, (z, y), `up` over the rows."""
    p, (y, z) = [(DECK, Y0), (Z0, Y0)], (Y0, Z0)
    for i, n in enumerate(TIERS):
        y, z = y + (n - 1) * RISE, z - n * ROW
        p.append((z, y))
        z -= WALK if i < 2 else 5.2
        p.append((z, y))
        if i < 2: y += WALL; p.append((z, y))
    return [(a, b + up) for a, b in p]


def wing():
    """The stand's end: a thick concrete wall that climbs with the rows and goes to the ground, a planter stepping up along it."""
    top = section(1.25)
    prof = [(DECK + .4, -1)] + [(DECK + .4, top[0][1])] + top + [(top[-1][0], ROOF_Y - 1.2), (top[-1][0] - 9, ROOF_Y - 1.2), (top[-1][0] - 9, 60), (40, 40), (85, 18), (118, 2), (126, -1)]
    parts = [fin(prof, 0, .55)]
    # planters: a trough on every eighth row, against the wall's inner side
    y, z = Y0, Z0
    for i, n in enumerate(TIERS):
        for k in range(1, n - 5, 8):
            t, a = y + k * RISE, z - k * ROW
            parts.append(hk.box((1.6, 5.6, 1.0), .03, 'concrete', hk.Matrix.Translation(S(1.35, t + 1.3, a - 3))))
        y, z = y + (n - 1) * RISE, z - n * ROW - (WALK if i < 2 else 5.2)
        if i < 2: y += WALL
    ob = hk.join('wing', parts)
    hk.modifier(ob, 'TRIANGULATE')
    hk.shade(ob, 40)
    hk.bake_masks(ob, reach=4.0, rays=32, stains=[dict(at=S(-.55, 40, z), width=.7, length=14, strength=.8) for z in (70, 96, 112)])
    return [ob, hk.far_copy(ob, 120, 'wing_far')]


def box():
    """The glass box over the first walk: three bays wide, hung out over the rows on two fins, where the talkers and the clock-watchers sit."""
    w, parts = 38.0, []
    y1, z1 = Y0 + (TIERS[0] - 1) * RISE + WALL, Z0 - TIERS[0] * ROW - WALK
    f, h, front, back = y1 + 2.6, 4.2, z1 + 5.5, z1 - 9.5
    T = lambda x, y, z: hk.Matrix.Translation(S(x, y, z))
    parts.append(hk.box((w, front - back, .45), .04, 'concrete', T(0, f, (front + back) / 2), cuts=20))
    parts.append(hk.box((w + 3, front - back + 4.5, .35), .04, 'concrete', T(0, f + h, (front + back) / 2 + 1.0), cuts=20))
    parts.append(hk.box((w, .35, h), .02, 'concrete', T(0, f + h / 2, back + .2), cuts=20))
    for s in (-1, 1): parts.append(hk.box((.35, 7, h), .02, 'concrete', T(s * (w / 2 - .2), f + h / 2, back + 3.7), cuts=12))
    lean = .9
    parts.append(grid([across(f + .22, front - .5, [-w / 2 + .2, 0, w / 2 - .2]), across(f + h - .17, front - .5 + lean, [-w / 2 + .2, 0, w / 2 - .2])], 'glass'))
    for k in range(20):
        x = -w / 2 + .2 + (w - .4) * k / 19
        parts.append(hk.sweep([S(x, f + .2, front - .46), S(x, f + h - .15, front - .46 + lean)], [(-.03, -.07), (.03, -.07), (.03, .07), (-.03, .07)], 'painted'))
    for s in (-1, 1): parts.append(grid([[(s * (w / 2 - .2), f + .22, back + 7), (s * (w / 2 - .2), f + .22, front - .5)][::s], [(s * (w / 2 - .2), f + h - .17, back + 7), (s * (w / 2 - .2), f + h - .17, front - .5 + lean)][::s]], 'glass'))
    for x in (-HALF, HALF): parts.append(fin([(z1 - .4, y1 - WALL), (z1 + 1.2, y1 - WALL)] + curve((z1 + 1.2, y1 - .3), (front - .6, f - .2), 0) + [(back + 1, f - .2), (z1 - 1, y1 + 1)], x, .3))
    for x in (-15, -9, -3, 3, 9, 15): parts.append(hk.box((3.4, .14, .08), 0, 'warmlamp' if abs(x) == 3 else 'deadlamp', T(x, f + h - .25, front - 3)))
    for i, x in enumerate((-16, -12.5, 11, 15.5)): parts.append(hk.box((1.8, 1.1, .9), .04, 'painted', T(x, f + h + .62, back + 3 + (i % 2) * 1.6)))
    ob = hk.join('box', parts)
    hk.shade(ob, 40)
    hk.bake_masks(ob, ground=False, reach=5.0, rays=40, stains=[dict(at=S(x, f + h, front + 3.2), width=.2, length=.5) for x in (-14, -5, 6, 17)])
    return [ob, hk.far_copy(ob, 500, 'box_far')]


def tuft(name, blades, seed):
    """A clump of dry bunch grass, some 0.9 m across: thin bent blades from one root."""
    rnd, v, f = random.Random(seed), [], []
    for _ in range(blades):
        a, out, h, w = rnd.uniform(0, math.tau), rnd.uniform(.08, .46), rnd.uniform(.25, .7), 5 / blades * rnd.uniform(.16, .32)
        c, s, r = math.cos(a), math.sin(a), rnd.uniform(0, .1)
        k = len(v)
        for t, wide in ((0, .5), (.55, 1), (1, .15)):
            q, y = r + out * t * t, h * t * (1.25 - .25 * t)
            v += [(c * q - s * w * wide, s * q + c * w * wide, y), (c * q + s * w * wide, s * q - c * w * wide, y)]
        f += [(k, k + 1, k + 3, k + 2), (k + 2, k + 3, k + 5, k + 4)]
    ob = hk.join(name, [hk.mesh(v, f, 'leaf')])
    return hk.bake_masks(hk.shade(ob, 80), reach=.6, rays=16)


hk.reset()
nodes = [tuft('tuft', 80, 4), tuft('tuft_far', 14, 4), bay('bay', False, 3), bay('bay_door', True, 8), bay_far(), *roof(), strip(), *wing(), *box()]
hk.export_glb(nodes, os.path.join(hk.args()[0], 'stand.glb'))
