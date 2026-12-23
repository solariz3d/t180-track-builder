# tools/blender/solartower/yard.py: THE SWITCHYARD'S PIECES for the solar tower: where its power is stepped up and sent out.
#   node tools/hub-assets.cjs solartower yard
# Writes yard.glb; each origin on the ground at the piece's middle, front +z, each with its `_far`.
#   transformer   13 (x) by 12 m, 8 m high: the unit in its oil pit, a concrete blast wall along its -x side. High side (three tall bushings) to the back (-z)
#   gantry        two lattice posts 14 m apart along x, 14 m high, a lattice beam at 12 m, three strings of insulators. Clear 12.4 m wide, 8.6 m high under it
#   breaker       13 (x) by 7 m: one row of three-phase gear, disconnector posts, breakers and a tube bus, its line running front to back
#   control_hut   9 (x) by 4.5 m by 3.7 m: concrete, a deep roof, a door and window to the front
# Surfaces: painted: tanks, cabinets, insulators; steel: frames, radiators; concrete; gravel: stone in the pit; asphalt: dark glass, louvre gaps
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
from tank import T, bar, beam, block, drum, export, finish, hk, ibeam, lagged, plate
from mathutils import Matrix, Vector

SOFT = 87   # degrees: an insulator's sheds shade round, a box stays sharp


def shed(a, b, r=.17, core=.075, sides=6, pitch=.3):
    """An insulator from a to b: a core with skirts, closed by its steel caps."""
    a, b = Vector(a), Vector(b)
    L = (b - a).length
    n = max(2, round((L - .24) / pitch))
    p = [(core, .12)]
    for k in range(n):
        z = .12 + (L - .24) * k / n
        s = (L - .24) / n
        p += [(r if k % 2 else r * .86, z + s * .35), (core, z + s)]
    m = T(a) @ Vector((0, 0, 1)).rotation_difference(b - a).to_matrix().to_4x4()
    return [hk.lathe(p, sides, 'painted', m, nowear=True)] + [hk.lathe([(0, z), (core * 1.7, z), (core * 1.7, z + .13), (0, z + .13)], 6, 'steel', m, nowear=True) for z in (0, L - .13)]


def lattice(a, b, wide, bays, w=.12, up=(0, 1, 0), narrow=None):
    """A square lattice mast or beam from a to b, zigzag laced on its four sides."""
    a, b = Vector(a), Vector(b)
    d = (b - a).normalized()
    u = Vector(up); v = d.cross(u).normalized()
    c = [(1, 1), (-1, 1), (-1, -1), (1, -1)]
    at = lambda k, t: a.lerp(b, t) + (u * c[k % 4][0] + v * c[k % 4][1]) * ((wide + ((narrow or wide) - wide) * t) / 2)
    out = [beam(at(k, 0), at(k, 1), w, w, up=tuple(u)) for k in range(4)]
    for k in range(4):
        for i in range(bays): out.append(beam(at(k + (i % 2), i / bays), at(k + 1 - (i % 2), (i + 1) / bays), w * .55, up=tuple(d)))
    return out


# ---- the transformer -----------------------------------------------------------------------------------------------------------------------------------

def transformer():
    out = []
    # the pit: a kerb round loose stone, the plinths it stands on
    for a, b, c, d in ((-4.9, 6.4, -5.9, -5.5), (-4.9, 6.4, 5.5, 5.9), (-4.9, -4.5, -5.5, 5.5), (6.0, 6.4, -5.5, 5.5)): out.append(block(a, b, c, d, -.3, .38, 'concrete', .05, (3, 3, 0)))
    out.append(plate(-4.5, 6.0, -5.5, 5.5, -.1, .16, 'gravel'))
    for y in (-1.1, 1.1): out.append(block(-3.6, 5.0, y - .35, y + .35, 0, .62, 'concrete', .04)); out.append(ibeam((-3.6, y, .72), (5.0, y, .72), .2, .2, .04, cap=True))
    # the wall
    out.append(block(-6.5, -5.95, -6.0, 6.0, -.4, 7.6, 'concrete', .07, (0, 2.4, 1.9)))
    for y in (-5.4, 0, 5.4): out.append(block(-6.75, -5.7, y - .3, y + .3, -.4, 7.9, 'concrete', .06, (0, 0, 2.6)))
    # the tank, stiffened, its lid a flange
    x0, x1, y0, y1, z0, z1 = -3.3, 4.4, -1.55, 1.55, .85, 4.35
    out.append(block(x0, x1, y0, y1, z0, z1, 'painted', .06, (1.9, 0, 1.2)))
    out.append(block(x0 - .12, x1 + .12, y0 - .12, y1 + .12, z1, z1 + .16, 'painted', .03)); out.append(block(x0 + .1, x1 - .1, y0 + .1, y1 - .1, z1 + .16, z1 + .42, 'painted', .08))
    for k in range(7):
        x = x0 + .5 + (x1 - x0 - 1) * k / 6
        for y in (y0, y1): out.append(plate(x - .05, x + .05, min(y, y * 1.09), max(y, y * 1.09), z0 + .15, z1 - .05, 'painted'))
    # radiators: banks of thin plates on headers, front and back sides of the ends; fans under them
    for x, s in ((-2.0, 1), (1.0, 1), (3.3, 1), (3.3, -1), (-2.0, -1)):
        ya = s * 1.95
        for z in (1.5, 4.0): out.append(hk.tube([(x, s * 1.5, z), (x, s * 3.7, z)], .1, 8, 'painted'))
        for k in range(7):
            y = ya + s * k * .26
            out.append(plate(x - .75, x + .75, y - .035, y + .035, 1.35, 4.15, 'steel'))
        for q in (-.8, .8): out.append(beam((x + q, ya, 1.25), (x + q, ya + s * 1.7, 1.25), .06, .1))
        out.append(hk.lathe([(0, .95), (.6, .95), (.6, 1.2), (.52, 1.2), (.52, 1.02), (0, 1.02)], 12, 'steel', T((x, ya + s * .85, 0)), nowear=True))
        out.append(beam((x, ya + s * 1.75, .1), (x, ya + s * 1.75, 1.3), .1))
    # the oil drum over one end
    out += drum((-3.6, .2, 6.0), (.2, .2, 6.0), .62, 'painted', 16, .2, bands=2)
    for x in (-2.8, -.6): out.append(beam((x, .2, z1 + .4), (x, .2, 5.5), .2, .7))
    out += lagged([(.4, .2, 5.7), (1.2, .2, 5.7), (1.2, .2, 4.7)], .1, sides=6, bands=False)
    # bushings: three tall ones to the back, three low ones in front, their leads
    for k in range(3):
        x = -1.4 + 2.5 * k
        b = Vector((x, 1.0, z1 + .4)); t = b + Vector((.0, .75, 2.9))
        out.append(hk.lathe([(.34, z1 + .3), (.34, z1 + .8), (.2, z1 + .85)], 10, 'painted', T((x, 1.0, 0)), nowear=True))
        out += shed(b + (t - b) * .12, t, .25, .12, 8)
        out.append(bar([t, t + (t - b).normalized() * .4], .05, 'steel'))
    for k in range(3):
        x = .9 + 1.15 * k
        out += shed((x, -.95, z1 + .4), (x, -.95, z1 + 1.35), .16, .09)
        out.append(plate(x - .05, x + .05, -4.8, -.9, z1 + 1.38, z1 + 1.5, 'steel'))
    out.append(block(.5, 3.6, -5.2, -4.6, .3, 6.0, 'steel', .03)); out.append(block(-3.0, -1.6, -4.6, -4.0, .5, 2.4, 'painted', .03)); out.append(plate(-2.95, -1.65, -4.63, -4.6, .6, 2.3, 'steel'))
    out += [bar([(x0 - .25, -.9 + q, .8), (x0 - .25, -.9 + q, 5.2)], .03) for q in (0, .45)] + [bar([(x0 - .25, -.9, .9 + .32 * k), (x0 - .25, -.45, .9 + .32 * k)], .016) for k in range(14)]
    st = [dict(at=(-6, y, 7.6), width=.5, length=5, strength=.5) for y in (-3.6, 1.7, 3.2)] + [dict(at=(x, y, 4.3), width=.3, length=2.5, strength=.8) for x, y in ((-1.2, -1.56), (2.2, -1.56), (1.6, 1.56))]
    return finish('transformer', out, st, angle=SOFT)


def transformer_far():
    out = [block(-6.6, -5.9, -6, 6, 0, 7.7, 'concrete', 0), plate(-4.9, 6.4, -5.9, 5.9, 0, .35, 'concrete'), plate(-4.5, 6.0, -5.5, 5.5, .3, .37, 'gravel'), plate(-3.3, 4.4, -1.55, 1.55, .6, 4.7, 'painted')]
    for x, s in ((-2.0, 1), (1.0, 1), (3.3, 1), (3.3, -1), (-2.0, -1)): out.append(plate(x - .75, x + .75, min(s * 1.9, s * 3.6), max(s * 1.9, s * 3.6), 1.1, 4.15, 'steel'))
    out += [hk.lathe([(0, 0), (.62, .05), (.62, 3.75), (0, 3.8)], 8, 'painted', T((-3.6, .2, 6)) @ hk.turned(y=90), nowear=True), plate(-2.9, -.5, 0, .4, 4.6, 5.6, 'painted'), plate(.5, 3.6, -5.2, -4.6, .3, 6.0, 'steel'), plate(.8, 3.3, -4.8, -.9, 5.75, 5.9, 'steel')]
    for k in range(3): out.append(beam((-1.4 + 2.5 * k, 1.0, 4.6), (-1.4 + 2.5 * k, 1.8, 7.9), .34, mat='painted'))
    return finish('transformer_far', out)


# ---- the gantry ----------------------------------------------------------------------------------------------------------------------------------------

def gantry():
    out = []
    for s in (-1, 1):
        x = s * 7
        out.append(block(x - .9, x + .9, -.9, .9, -.3, .45, 'concrete', .05))
        out += lattice((x, 0, .4), (x, 0, 12.4), 1.25, 8, .14, narrow=.8)
        out += [beam((x + p * .38, q * .38, 12.3), (x, 0, 14.6), .1) for p in (-1, 1) for q in (-1, 1)]
    out += lattice((-7, 0, 12.0), (7, 0, 12.0), .85, 9, .11)
    for k in (-1, 0, 1):
        x = k * 4.2
        for s in (-1, 1):   # a string each way, sagging a little, and the lead that joins them below the beam
            a, b = Vector((x, s * .5, 11.6)), Vector((x, s * 2.75, 11.0))
            out += shed(a, b, .15, .05, 6, .28)
            out.append(bar([b, b + Vector((0, s * .5, -.12))], .04))
        out.append(bar([(x, 3.15 * math.sin(t), 11.05 - 2.2 * math.cos(t)) for t in [math.pi * (i / 12 - .5) for i in range(13)]], .03, 'asphalt'))
    return finish('gantry', out, angle=SOFT)


def gantry_far():
    out = []
    for s in (-1, 1):
        x = s * 7
        for p, q in ((-1, -1), (1, 1), (-1, 1), (1, -1)): out.append(beam((x + p * .6, q * .6, 0), (x + p * .35, q * .35, 12.4), .17))
        for i in range(5): out.append(beam((x - .5 * (-1) ** i, -.5, .5 + 2.4 * i), (x + .5 * (-1) ** i, -.5, 2.9 + 2.4 * i), .11)); out.append(beam((x + .5, -.5 * (-1) ** i, .5 + 2.4 * i), (x + .5, .5 * (-1) ** i, 2.9 + 2.4 * i), .11))
        out.append(beam((x, 0, 12.3), (x, 0, 14.6), .16))
    for p in (-.4, .4): out += [beam((-7, p, 12.4), (7, p, 12.4), .15), beam((-7, p, 11.6), (7, p, 11.6), .15)]
    for i in range(6): out.append(beam((-7 + 14 / 6 * i, -.4, 11.6 if i % 2 else 12.4), (-7 + 14 / 6 * (i + 1), -.4, 12.4 if i % 2 else 11.6), .1))
    for k in (-1, 0, 1):
        for s in (-1, 1): out.append(beam((k * 4.2, s * .5, 11.6), (k * 4.2, s * 2.9, 11.0), .22, mat='painted'))
    return finish('gantry_far', out)


# ---- one row of gear -----------------------------------------------------------------------------------------------------------------------------------

def table(x, y, h, w=.7):
    """A steel stand on its footing."""
    return [beam((x, y, .2), (x, y, h), .26), plate(x - w / 2, x + w / 2, y - .2, y + .2, h - .1, h, 'steel'), block(x - .45, x + .45, y - .45, y + .45, -.3, .25, 'concrete', 0)]


def breaker():
    out = []
    for k in (-1, 0, 1):
        x = k * 4.5
        # the breaker: a cabinet on legs, one column, its chambers across the top in a T
        for q in (-.35, .35): out.append(beam((x + q, 0, .2), (x + q, 0, 2.2), .14))
        out.append(block(x - .6, x + .6, -.45, .45, -.3, .25, 'concrete', 0)); out.append(block(x - .5, x + .5, -.4, .4, .75, 2.0, 'painted', .04)); out.append(plate(x - .5, x + .5, -.25, .25, 2.12, 2.25, 'steel'))
        out += shed((x, 0, 2.25), (x, 0, 4.5), .2, .1); out.append(block(x - .16, x + .16, -.3, .3, 4.45, 4.85, 'steel', .03))
        for s in (-1, 1): out += shed((x, s * .28, 4.68), (x, s * 1.6, 4.95), .17, .1)
        # disconnectors either side: two posts and the blade between
        for s in (-1, 1):
            for y in (2.3, 3.3):
                if y > 3: out += table(x, s * y, 2.5)
                else: out += [beam((x, s * y, 2.42), (x, s * 3.3, 2.42), .16, .2), beam((x, s * y, 2.4), (x, s * 3.3, 1.2), .08)]
                out += shed((x, s * y, 2.5), (x, s * y, 4.3), .15, .07)
            out.append(bar([(x, s * 2.2, 4.36), (x, s * 3.4, 4.36)], .045)); out.append(bar([(x, s * 1.62, 4.98), (x, s * 2.0, 5.02), (x, s * 2.3, 4.36)], .025))
    # a tube bus across the back on the outer posts
    out += [bar([(-6.3, 3.3, 4.75), (6.3, 3.3, 4.75)], .06, sides=6)] + [beam((k * 4.5, 3.3, 4.3), (k * 4.5, 3.3, 4.7), .08) for k in (-1, 0, 1)]
    out += [block(-6.6, -5.7, -2.9, -2.2, -.2, .3, 'concrete', .03), block(-6.5, -5.8, -2.85, -2.3, .3, 1.75, 'painted', .03)]
    out.append(block(-6.4, 6.4, -1.7, -1.2, -.2, .06, 'concrete', .02, (2, 0, 0)))   # the cable trench's lids
    return finish('breaker', out, angle=SOFT)


def breaker_far():
    out = []
    for k in (-1, 0, 1):
        x = k * 4.5
        out += [plate(x - .5, x + .5, -.4, .4, 0, 2.1, 'painted'), beam((x, 0, 2.1), (x, 0, 4.7), .3, mat='painted'), beam((x, -1.6, 4.9), (x, 1.6, 4.9), .28, mat='painted', cap=True)]
        for s in (-1, 1): out += [beam((x, s * 3.3, 0), (x, s * 3.3, 2.5), .26), beam((x, s * 2.2, 2.45), (x, s * 3.4, 2.45), .2), beam((x, s * 3.3, 2.5), (x, s * 3.3, 4.4), .22, mat='painted'), beam((x, s * 2.3, 2.5), (x, s * 2.3, 4.4), .22, mat='painted'), beam((x, s * 2.2, 4.4), (x, s * 3.4, 4.4), .09)]
    out.append(beam((-6.3, 3.3, 4.75), (6.3, 3.3, 4.75), .12))
    return finish('breaker_far', out)


# ---- the hut -------------------------------------------------------------------------------------------------------------------------------------------

def hut():
    out = [block(-4.6, 4.6, -2.35, 2.35, -.3, .3, 'concrete', .05, (3, 0, 0))]
    xs = (-4.3, -1.45, 1.45, 4.3)
    for a, b in zip(xs[:-1], xs[1:]):   # precast panels with open joints
        for y in (-2.0, 2.0): out.append(block(a + .02, b - .02, y - .1, y + .1, .32, 3.15, 'concrete', .05, (0, 0, 1.4)))
    for x in (-4.2, 4.2): out += [block(x - .1, x + .1, a, b, .32, 3.15, 'concrete', .05, (0, 0, 1.4)) for a, b in ((-1.88, -.01), (.01, 1.88))]
    out.append(plate(-4.15, 4.15, -1.95, 1.95, .3, 3.1, 'asphalt'))
    out.append(block(-4.95, 4.95, -2.75, 2.6, 3.2, 3.5, 'concrete', .06, (3.3, 0, 0))); out.append(plate(-4.7, 4.7, -2.5, 2.35, 3.48, 3.54, 'gravel'))
    y = -2.1
    out += [plate(-3.45, -2.35, y - .06, y + .02, .3, 2.55, 'steel'), plate(-3.35, -2.45, y - .1, y, .34, 2.46, 'painted'), plate(-2.6, -2.54, y - .18, y - .1, 1.25, 1.5, 'steel')]
    out += [plate(-.95, .95, y - .07, y + .02, 1.3, 2.5, 'steel'), plate(-.87, -.03, y - .085, y, 1.38, 2.42, 'asphalt'), plate(.03, .87, y - .085, y, 1.38, 2.42, 'asphalt')]
    out += [plate(2.0, 3.6, y - .06, y + .02, 1.0, 2.5, 'steel')] + [plate(2.1, 3.5, y - .12, y - .05, 1.1 + .22 * k, 1.23 + .22 * k, 'steel') for k in range(6)]
    for k in range(2): out.append(block(-3.6, -2.2, -2.95 + .3 * k, -2.3, -.2, .11 + .1 * k, 'concrete', .02))
    for x in (1.2, 2.9): out += [block(x - .55, x + .55, 2.2, 2.75, .5, 1.5, 'painted', .04), hk.lathe([(0, 0), (.38, 0), (.38, .04), (0, .05)], 12, 'asphalt', T((x, 2.75, 1.0)) @ hk.turned(x=-90), nowear=True), block(x - .6, x + .6, 2.35, 2.75, -.2, .5, 'concrete', .03)]
    out += [plate(-3.1, -2.7, -2.32, -2.1, 2.68, 2.85, 'steel'), bar([(4.0, 1.6, 3.5), (4.0, 1.6, 7.0)], .04, sides=6), plate(3.7, 4.3, 1.55, 1.65, 6.6, 6.64, 'steel')]
    return finish('control_hut', out, [dict(at=(x, -2.1, 3.1), width=.3, length=2.2, strength=.6) for x in (-1.4, 1.5, 3.9)], reach=2.5)


def hut_far():
    y = -2.1
    return finish('control_hut_far', [plate(-4.6, 4.6, -2.35, 2.35, 0, .3, 'concrete'), plate(-4.3, 4.3, -2.1, 2.1, .3, 3.2, 'concrete'), plate(-4.95, 4.95, -2.75, 2.6, 3.2, 3.5, 'concrete'),
        plate(-3.4, -2.4, y - .08, y, .3, 2.5, 'painted'), plate(-.95, .95, y - .08, y, 1.3, 2.5, 'asphalt'), plate(2, 3.6, y - .08, y, 1, 2.5, 'steel'), plate(.6, 3.5, 2.1, 2.75, 0, 1.5, 'painted')])


if __name__ == '__main__':
    folder = hk.args()[0]
    hk.reset()
    export([transformer(), transformer_far(), gantry(), gantry_far(), breaker(), breaker_far(), hut(), hut_far()], folder + '/yard.glb')
