# tools/blender/solartower/cooling.py: THE AIR-COOLED CONDENSER of the solar tower: twelve fans in a deck on open concrete legs, six A-frames of finned tube
# above them, the steam duct along the top. 65 m along x, 26 m deep, 30 m high.
#   node tools/hub-assets.cjs solartower cooling
# Writes cooling.glb and cooling.json. Origin on the ground at the middle; the front (+z) shows the six gables.
#   cooling_bank (_far)   concrete: legs, cross-heads, deck edge    painted: wind wall, gables, ducts    steel: tube bundles, walks, stairs, fan rings
#   cooling_fan (_far)    one fan, 9 m across, origin at its hub, axis up; `steel` hub, `painted` blades
#   cooling.json          the twelve hubs, [x, y, z] in the file's frame
# The road goes under it along x: clear 14 m wide (file z -7 to 7), 9.8 m high at the legs and 12 m in the middle. The steam comes up out of the ground at the back of the +x end.
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
from tank import T, along, bar, beam, block, drum, export, finish, hk, ibeam, lagged, plate, rail, stair
from mathutils import Matrix, Vector

LONG, N, CELL = 65.0, 6, 65.0 / 6
LEG_Y, LEG = 8.1, 1.5                     # the two rows of legs, and a leg's width
DECK, EDGE = 14.6, 11.6                   # the deck's top; its half depth inside the walk
FAN_R, HUB = 4.5, 13.9
WALL, RIDGE = 21.0, 27.6                  # the wind wall's top; the middle of the ridge ducts
XS = [-LONG / 2 + CELL * (k + .5) for k in range(N)]
GRID = [-LONG / 2 + .9 + (LONG - 1.8) * k / N for k in range(N + 1)]
CENTRES = [(x, y) for x in XS for y in (-5.8, 5.8)]


def solid(prof, x0, x1, mat='concrete', bevel=.06):
    """A (y, z) outline, counter-clockwise seen from +x, given a thickness along x."""
    n = len(prof)
    v = [(x, y, z) for x in (x0, x1) for y, z in prof]
    f = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))] + [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)]
    ob = hk.mesh(v, f, mat)
    if bevel: hk.bevel(ob, bevel, 1)
    hk.uv_box(ob)
    return ob


def legs():
    """A tapered leg flaring into a head that carries the deck out to both sides, a tie between each pair, a heavy foot."""
    out = []
    for x in GRID:
        for s in (-1, 1):
            i, o = LEG_Y - LEG / 2, LEG_Y + LEG / 2      # inner and outer face
            prof = [(o - .1, .3), (o - .09, 1.4), (o - .05, 3.5), (o, 7), (o + .15, 9.8), (12.4, 12.7), (12.4, 13.4), (.02, 13.4), (.02, 12.3), (3.2, 12.2), (i - .25, 9.8), (i, 7), (i, 3.5), (i, 1.4), (i, .3)]
            prof = [(s * y, z) for y, z in prof]
            out.append(solid(prof if s > 0 else prof[::-1], x - .65, x + .65))
            out.append(block(x - 1.3, x + 1.3, *sorted((s * (LEG_Y - 1.0), s * (LEG_Y + 1.3))), -.4, .45, 'concrete', .06))
    # a precast edge beam and the slab's joists
    for s in (-1, 1): out.append(block(-LONG / 2, LONG / 2, *sorted((s * 11.2, s * 12.0)), 13.35, DECK + .1, 'concrete', .05, (3.6, 0, 0)))
    for s in (-1, 1): out.append(block(*sorted((s * (LONG / 2 - .7), s * LONG / 2)), -11.2, 11.2, 13.35, DECK + .1, 'concrete', .05, (0, 3.7, 0)))
    return out


def deck():
    """The deck: a plate with a round hole over every fan, its ring and bell below, the bridge that carries the motor."""
    out, n = [], 24
    for x, y in CENTRES:
        hx, hy = CELL / 2, 5.8
        ring, rect = [], []
        for k in range(n):
            a = math.tau * k / n
            c, s = math.cos(a), math.sin(a)
            t = min(hx / max(abs(c), 1e-6), hy / max(abs(s), 1e-6))
            ring.append((x + FAN_R * c, y + FAN_R * s)); rect.append((x + t * c, y + t * s))
        for z, flip in ((13.5, True), ):
            v = [(*p, z) for p in ring] + [(*p, z) for p in rect]
            f = [(k, n + k, n + (k + 1) % n, (k + 1) % n) for k in range(n)]
            out.append(hk.mesh(v, [q[::-1] for q in f] if flip else f, 'concrete'))
        m = T((x, y, 0))
        # inside of the ring, seen from below, and its flared outside
        out.append(hk.lathe([(FAN_R, DECK + .3), (FAN_R, 13.2), (FAN_R + .6, 12.55), (FAN_R + .12, 13.5)], 20, 'steel', m, nowear=True))
        for q in (-.55, .55): out.append(beam((x + q, y - FAN_R - .2, 13.05), (x + q, y + FAN_R + .2, 13.05), .14, .3))
        out.append(plate(-.5, .5, -FAN_R, FAN_R, 13.16, 13.2, 'steel', m))
        out.append(hk.lathe([(0, 12.35), (.5, 12.35), (.5, 13.3), (.28, 13.35), (.28, HUB)], 8, 'steel', m, nowear=True))
        out.append(plate(-.32, .32, .5, 1.7, 12.5, 13.1, 'steel', m))
        # the bundles' undersides, seen up through the fan
        out.append(hk.mesh([(hx, -hy, DECK), (-hx, -hy, DECK), (0, -hy, 26.5), (hx, hy, DECK), (-hx, hy, DECK), (0, hy, 26.5)], [(0, 3, 5, 2)[::-1], (1, 2, 5, 4)[::-1], (0, 1, 2), (3, 5, 4)], 'steel', None, m))
    return out


def frames():
    """Six A-frames: bundles of finned tube in steel frames, closed gables, a duct along every ridge."""
    out, w, z0, z1 = [], CELL / 2 - .3, DECK + .5, RIDGE - .75
    top = .55
    for x in XS:
        for s in (-1, 1):
            lean = Vector((s * (top - w), 0, z1 - z0)).normalized()
            nor = Vector((s * (z1 - z0), 0, w - top)).normalized()
            L = math.hypot(w - top, z1 - z0)
            # local: u along +/-y, v up the slope, out = nor
            m = Matrix(((0, lean.x, nor.x, x + s * w), (s, 0, 0, 0), (0, lean.z, nor.z, z0), (0, 0, 0, 1)))
            B = 8
            for b in range(B):
                u0, u1 = -11.4 + 22.8 * b / B, -11.4 + 22.8 * (b + 1) / B
                v, f, uv, cols = [], [], [], 8
                for j in range(2):
                    for i in range(cols + 1): v.append((u0 + (u1 - u0) * i / cols, L * j, -.07 if i % 2 else .07))
                for j in range(1):
                    for i in range(cols): f.append((j * (cols + 1) + i, j * (cols + 1) + i + 1, (j + 1) * (cols + 1) + i + 1, (j + 1) * (cols + 1) + i))
                out.append(hk.mesh(v, f, 'steel', [(v[k][0], v[k][1]) for q in f for k in q], m, nowear=True))
                if b: out.append(hk.mesh([(u0 - .09, 0, .16), (u0 + .09, 0, .16), (u0 + .09, L, .16), (u0 - .09, L, .16), (u0 - .09, 0, 0), (u0 + .09, 0, 0), (u0 + .09, L, 0), (u0 - .09, L, 0)], [(0, 1, 2, 3), (1, 5, 6, 2), (4, 0, 3, 7)], 'steel', None, m, nowear=True))
            for v0, v1 in ((-.1, .3), (L * .49, L * .52), (L - .35, L)): out.append(plate(-11.5, 11.5, v0, v1, -.1, .2, 'steel', m))
        for s in (-1, 1):   # gable: a ribbed triangle standing before the frame's end, and its two raking edges
            y = s * 11.55
            cols, v, f = 16, [], []
            for i in range(cols + 1):
                q = -w + 2 * w * i / cols
                h = z0 + (z1 - z0) * min(1, (w - abs(q)) / (w - top))
                for z in (z0 - .4, min(h, WALL + .5), h): v.append((x + q, y + s * (.06 if i % 2 else 0), z))
            for i in range(cols):
                for a, b in ((3 * i, 3 * i + 3), (3 * i + 1, 3 * i + 4)):
                    if a % 3 == 0 or v[a][2] < v[a + 1][2] or v[b][2] < v[b + 1][2]: f.append((a, b, b + 1, a + 1) if s < 0 else (a + 1, b + 1, b, a))
            out.append(hk.mesh(v, f, 'painted', nowear=True))
            for q in (-1, 1): out.append(beam((x + q * (w + .1), y + s * .06, z0 - .3), (x + q * top, y + s * .06, z1 + .1), .3, .34, 'steel', up=(0, 1, 0)))
        # the ridge duct, narrowing to the front, on saddles
        out.append(hk.lathe([(0, 0), (.6, .02), (.78, .2), (.78, 12), (1.05, 13), (1.05, 24.6)], 12, 'painted', T((x, -12.1, RIDGE)) @ hk.turned(x=-90), step=7))
        for y in (-9, -3.5, 2, 7): out.append(plate(x - .75, x + .75, y - .12, y + .12, RIDGE - 1.15, RIDGE - .3, 'steel'))
    # the header along the back, the riser at the +x end, stiffening rings
    y, r, end = 11.9, 1.35, LONG / 2 - 1.6
    line = hk.fillet([(XS[0] - 2.4, y, RIDGE), (end, y, RIDGE), (end, y, -.2)], 2.6, 6, step=6)
    out.append(hk.tube(line, r, 16, 'painted'))
    for k in range(9):
        x = XS[0] - 1.6 + k * 7.1
        if x < end - 2.6: out.append(hk.lathe([(r, -.2), (r + .13, -.05), (r + .13, .05), (r, .2)], 16, 'painted', T((x, y, RIDGE)) @ hk.turned(y=90), nowear=True))
    for z in (3.5, 7, 10.5, 17.5, 21.5): out.append(hk.lathe([(r, z - .2), (r + .13, z - .05), (r + .13, z + .05), (r, z + .2)], 16, 'painted', T((end, y, 0)), nowear=True))
    out.append(hk.lathe([(r + .85, -.3), (r + .85, .9, .05), (r + .1, .9), (r + .02, .5)], 20, 'concrete', T((end, y, 0))))
    for x in [q + CELL / 2 for q in XS[:-1]]:   # posts that carry the header
        out += [ibeam((x, y, DECK), (x, y, RIDGE - 1.3), .34, .34, .05), beam((x, y - .1, DECK + 6), (x, 8.6, DECK + .3), .16)]
    return out


def ribbed(a, b, z0, z1, pitch=.8, deep=.12, out=(0, -1)):
    """A profiled sheet wall from a to b (x, y), seen from the side `out` points to."""
    a, b, o = Vector(a), Vector(b), Vector(out)
    n = round((b - a).length / pitch)
    v, f = [], []
    for i in range(2 * n + 1):
        p = a.lerp(b, i / (2 * n)) + o * (deep if i % 2 else 0)
        for z in (z0, (z0 + z1) / 2, z1): v.append((*p, z))
    for i in range(2 * n):
        for j in range(2): f.append((3 * i + j, 3 * i + 3 + j, 3 * i + 4 + j, 3 * i + 1 + j))
    return hk.mesh(v, f, 'painted', nowear=True)


def walls():
    """The wind wall round the deck on posts, clear of it by a dark gap, and the walk outside with its rail."""
    out, X, Y = [], LONG / 2 - .15, 12.0
    c = [(-X, -Y), (X, -Y), (X, Y), (-X, Y)]
    for k, o in enumerate(((0, -1), (1, 0), (0, 1), (-1, 0))):
        a, b = c[k], c[(k + 1) % 4]
        out.append(ribbed(a, b, DECK + .55, WALL, out=o))
        out.append(ribbed(b, a, DECK + .55, WALL, pitch=8, deep=0, out=o))   # its back, seen from above
        for z in (DECK + .5, WALL):
            p, q = Vector(a) + Vector(o) * .06, Vector(b) + Vector(o) * .06
            out.append(beam((*p, z), (*q, z), .26, .2, 'steel', cap=True))
    for x in GRID:
        for s in (-1, 1): out.append(beam((x, s * (Y - .15), DECK), (x, s * (Y - .15), WALL), .22))
    # the walk on the front, out on brackets, and round the -x end to the stair
    y0, y1 = -12.05, -13.0
    out.append(plate(-LONG / 2 - 1.0, LONG / 2, y1, y0, DECK - .12, DECK - .04, 'steel'))
    out += rail(along((LONG / 2, y1, DECK - .04), (-LONG / 2 - 1.0, y1, DECK - .04), 2.75))
    for x in GRID: out += [beam((x, -11.9, DECK - .25), (x, y1, DECK - .25), .12, .2), beam((x, -12.0, DECK - 1.2), (x, y1 + .1, DECK - .3), .1)]
    x0 = -LONG / 2 - 1.0
    out.append(plate(x0, -LONG / 2, y0, 6.0, DECK - .12, DECK - .04, 'steel'))
    out += rail(along((x0, y1, DECK - .04), (x0, -1.0, DECK - .04), 2.75))
    # the stair, inside the plan: up between the leg row and the deck's edge, along x, at the front left
    return out


def climb():
    """A switchback stair in a steel tower at the -x end, on the back half, clear of the road."""
    out, x0, x1, ya, yb = [], -LONG / 2 - 3.4, -LONG / 2 - 1.05, 7.6, 12.6
    n, rise = 4, (DECK - .04 - .1) / 4
    for x in (x0 - .08, x1 + .08):
        for y in (ya - 1.3, yb + 1.3): out += [beam((x, y, 0), (x, y, DECK + 1.2), .18), block(x - .35, x + .35, y - .35, y + .35, -.2, .25, 'concrete', 0)]
    for k in range(n):
        z0, z1, up = .1 + rise * k, .1 + rise * (k + 1), k % 2 == 0
        x = x0 + .55 if up else x1 - .55
        a, b = (ya, yb) if up else (yb, ya)
        out += stair((x, a, z0), (x, b, z1), 1.0)
        f = b + 1.25 if up else b - 1.25
        out.append(plate(x0, x1, min(b, f), max(b, f), z1 - .14, z1, 'steel'))
        out += rail([(x0, b, z1), (x0, f, z1), (x1, f, z1)] + ([(x1, b, z1)] if k < n - 1 else []))
        for q in (ya - 1.3, yb + 1.3): out.append(beam((x0, q, z1 - .22), (x1, q, z1 - .22), .12, .18))
        out.append(beam((x0 - .08, ya - 1.3 if up else yb + 1.3, z0), (x0 - .08, yb + 1.3 if up else ya - 1.3, z1 - .2), .09))
    out.append(plate(x1 - .1, -LONG / 2, ya - 1.6, ya, DECK - .12, DECK - .04, 'steel'))
    return out


def low_things():
    """The condensate line along the back legs, and its tank."""
    out = lagged([(-29, 10.4, 11.2), (29.5, 10.4, 11.2), (29.5, 10.4, 1.6), (26, 10.4, 1.6)], .32, every=3.5, sides=10)
    out += drum((20.5, 10.6, 1.9), (26.2, 10.6, 1.9), 1.05, 'painted', 18, .3, bands=3)
    for x in (21.8, 24.9): out.append(block(x - .25, x + .25, 9.8, 11.4, -.2, 1.15, 'concrete', .03))
    return out


def fan(name, blades=8, far=False):
    out = [hk.lathe([(0, -.22), (.62, -.22), (.62, .16), (.3, .34), (0, .36)], 8 if far else 14, 'steel')]
    for k in range(blades):
        m = Matrix.Rotation(math.tau * k / blades, 4, 'Z')
        v, f = [], []
        st = ((.5, .30, 34, .1), (1.3, .62, 25, .1), (2.8, .52, 14, .07), (4.36, .40, 8, .04)) if not far else ((.5, .5, 30, .05), (4.36, .5, 10, .05))
        for r, w, a, t in st:
            c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
            for p, q in ((-w, 0), (0, t), (w, 0), (0, -t * .4)): v.append((r, p * c - q * s, p * s + q * c))
        n = len(st)
        for j in range(n - 1):
            for i in range(4): f.append((j * 4 + i, j * 4 + (i + 1) % 4, (j + 1) * 4 + (i + 1) % 4, (j + 1) * 4 + i))
        f.append(tuple((n - 1) * 4 + i for i in range(4)))
        ob = hk.mesh(v, f, 'painted', None, m, nowear=True)
        out.append(ob)
    ob = finish(name, out, ground=False, reach=1.0, rays=24)
    return ob


def far():
    out = []
    for x in GRID:
        for s in (-1, 1):
            prof = [(8.85, 0), (8.9, 9.5), (12.4, 12.7), (12.4, 13.4), (.02, 13.4), (.02, 12.3), (3.2, 12.2), (7.2, 9.8), (7.35, 0)]
            prof = [(s * y, z) for y, z in prof]
            out.append(solid(prof if s > 0 else prof[::-1], x - .65, x + .65, bevel=0))
    X, Y = LONG / 2, 12
    out.append(plate(-X, X, -Y, Y, 13.4, DECK + .1, 'concrete'))
    out.append(plate(-X - .02, X + .02, -Y - .02, Y + .02, DECK + .12, DECK + .5, 'asphalt'))
    out.append(plate(-X - .1, X + .1, -Y - .1, Y + .1, DECK + .5, WALL, 'painted'))
    for x, y in CENTRES: out.append(hk.lathe([(0, 13.3), (FAN_R + .4, 13.3), (FAN_R + .4, 13.4)], 12, 'asphalt', T((x, y, 0)), nowear=True))
    w = CELL / 2 - .3
    for x in XS:
        k = (RIDGE - .7 - WALL) / (RIDGE - .75 - DECK - .5) * (w - .55) + .55
        v = [(x - k, -11.6, WALL), (x + k, -11.6, WALL), (x + .55, -11.6, RIDGE - .7), (x - .55, -11.6, RIDGE - .7), (x - k, 11.6, WALL), (x + k, 11.6, WALL), (x + .55, 11.6, RIDGE - .7), (x - .55, 11.6, RIDGE - .7)]
        out.append(hk.mesh(v, [(0, 1, 2, 3), (5, 4, 7, 6)], 'painted', nowear=True)); out.append(hk.mesh(v, [(1, 5, 6, 2), (4, 0, 3, 7)], 'steel', nowear=True))
        out.append(hk.lathe([(0, 0), (.85, .1), (1.0, 24)], 8, 'painted', T((x, -12.1, RIDGE)) @ hk.turned(x=-90), nowear=True))
    end = LONG / 2 - 1.6
    out.append(hk.tube(hk.fillet([(XS[0] - 2.4, 11.9, RIDGE), (end, 11.9, RIDGE), (end, 11.9, 0)], 2.6, 3), 1.4, 10, 'painted'))
    x0, x1 = -LONG / 2 - 3.4, -LONG / 2 - 1.05
    for x in (x0, x1):
        for y in (6.3, 13.9): out.append(beam((x, y, 0), (x, y, DECK + 1), .2))
    r = (DECK - .1) / 4
    for k in range(4):
        a, b = (7.6, 12.6) if k % 2 == 0 else (12.6, 7.6)
        x = x0 + .55 if k % 2 == 0 else x1 - .55
        out += [beam((x, a, r * k), (x, b, r * (k + 1)), 1.0, .25), plate(x0, x1, min(b, b + (1.2 if k % 2 == 0 else -1.2)), max(b, b + (1.2 if k % 2 == 0 else -1.2)), r * (k + 1) - .2, r * (k + 1))]
    out.append(plate(-X - 1, X, -13, -12, DECK - .2, DECK)); out.append(plate(-X - 1, X, -13, -12.94, DECK + .9, DECK + 1.1))
    return finish('cooling_bank_far', out, reach=8)


def stains():
    out = []
    for k, x in enumerate(GRID):
        for s in (-1, 1): out.append(dict(at=(x + (.3 if k % 2 else -.3), s * 12.3, 13.3), dir=(0, -s * .55, -1), width=.7, length=6, strength=.6 if (k + s) % 3 else .9))
    for x in XS: out.append(dict(at=(x + 1.5, -12.1, WALL), width=.5, length=5, strength=.5))
    return out


def near():
    return finish('cooling_bank', [*legs(), *deck(), *frames(), *walls(), *climb(), *low_things()], stains=stains(), reach=6, lift={'steel': .3, 'painted': .15, 'concrete': .12})


if __name__ == '__main__':
    folder = hk.args()[0]
    hk.reset()
    export([near(), far(), fan('cooling_fan'), fan('cooling_fan_far', 8, True)], folder + '/cooling.glb')
    with open(folder + '/cooling.json', 'w', newline='\n') as f: f.write(json.dumps([[round(x, 3), HUB, round(-y, 3) + 0.0] for x, y in CENTRES]) + '\n')
