# tools/blender/solarfarm/yard.py: THE POWER YARD. Battery container, transformer, steel gantry, a busbar on its insulators, a lightning mast, a yard lamp.
#   blender -b --factory-startup -P tools/blender/solarfarm/yard.py -- app/home/world/assets/solarfarm
# Writes yard.glb: battery (8.8 x 1.65 m, 2.79 high, doors toward +z), transformer (fins along x), gantry (15 m wide, 12.2 high, across x), busbar (9 m along z), mast, lamp, and a
# _far of the big ones.
import math
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import _parts as p
from _parts import box, tube, upright, hk, T


def battery(name, low=False):
    if low: return p.done(name, [box(-4.4, 4.4, .25, 2.785, -.82, .82, 'painted', 0), box(-4.5, 4.5, -.3, .25, -1, 1, 'concrete', 0)])
    out = [box(-4.55, 4.55, -.3, .16, -1.05, 1.05, 'concrete', .02, cuts=6), box(-4.38, 4.38, .16, .32, -.78, .78, 'steel', .006), box(-4.4, 4.4, .32, 2.7, -.8, .79, 'painted', .012, cuts=6), box(-4.42, 4.42, 2.66, 2.73, -.825, .825, 'painted', .008)]
    for i in range(8):
        a = -4.36 + 1.09 * i
        out.append(box(a + .012, a + 1.078, .38, 2.62, .79, .815, 'painted', .006, cuts=1))
        out.append(box(a + .96, a + .985, 1.3, 1.62, .81, .845, 'asphalt', .004))
        if i % 2 == 0: out += [box(a + .15, a + .85, y, y + .03, .813, .833, 'painted', .003) for y in [.6 + .065 * k for k in range(10)]]
    # fans on the roof in their round guards
    for i in range(6):
        x = -3.65 + 1.46 * i
        out.append(hk.lathe([(.47, 2.72), (.5, 2.72), (.5, 2.785, .008), (.44, 2.785, .004), (.42, 2.74)], 24, 'painted', T(x, 0, 0)))
        out.append(hk.hollow(hk.lathe([(.43, 2.735), (0, 2.735)], 20, 'asphalt', T(x, 0, 0), nowear=True), .4))
    out += [box(x, x + .05, .05, .32, .86, .92, 'steel', .003) for x in (-4.2, 4.1)]
    return p.done(name, out, [dict(at=(-4.36 + 1.09 * i + .5, .62, .83), width=.3, length=.3, strength=.35) for i in (0, 2, 4, 6)] + [dict(at=(-4.36 + 1.09 * i + .97, 1.3, .83), width=.035, length=.7, strength=.4) for i in range(8)])


def insulator(x, y, z, h, r=.1):
    """A post insulator: ribbed, on a steel cap."""
    prof = [(r * .5, 0)]
    n = max(4, round(h / .09))
    for i in range(n):
        a = h * i / n
        prof += [(r * .55, a + .01), (r, a + h / n * .45), (r * .55, a + h / n * .85)]
    return [hk.lathe(prof + [(r * .55, h), (0, h)], 12, 'painted', T(x, y, z), nowear=True)]


def transformer(name, low=False):
    if low: return p.done(name, [box(-4.2, 4.2, -.3, .15, -3.2, 3.2, 'concrete', 0), box(-1.8, 1.8, .3, 3.5, -1.1, 1.1, 'painted', 0), box(-1.7, 1.7, .8, 3.2, -2.2, 2.2, 'painted', 0), box(-1.6, 1.6, 4.0, 4.8, -.5, .4, 'painted', 0)])
    out = [box(-4.2, 4.2, -.3, .1, -3.2, 3.2, 'concrete', .02, cuts=8)] + [box(*q, 'concrete', .015, cuts=8) for q in ((-4.2, 4.2, .05, .4, 3.0, 3.2), (-4.2, 4.2, .05, .4, -3.2, -3.0), (-4.2, -4.0, .05, .4, -3, 3), (4.0, 4.2, .05, .4, -3, 3))]
    out += [box(-1.9, 1.9, .1, .38, z - .15, z + .15, 'steel', .01) for z in (-.7, .7)]
    out.append(box(-1.8, 1.8, .38, 3.4, -1.05, 1.05, 'painted', .03, cuts=6))
    out += [box(-1.86, 1.86, y, y + .1, -1.12, 1.12, 'painted', .006) for y in (1.2, 2.3, 3.36)]
    # two banks of cooling panels a side, hung from header pipes
    for s in (-1, 1):
        for x0 in (-1.6, .15):
            out += [box(x0 + .115 * k, x0 + .115 * k + .035, .85, 3.05, s * 1.65 - .42, s * 1.65 + .42, 'painted', .006) for k in range(13)]
            for y in (.98, 2.92): out.append(tube([(x0 - .05, y, s * 1.65), (x0 + 1.47, y, s * 1.65)], .055, 10, 'painted')); out.append(tube([(x0 + .7, y, s * 1.65), (x0 + .7, y, s * 1.0)], .055, 10, 'painted'))
    # the oil drum above on legs, its pipe down
    out.append(hk.lathe([(0, -1.5), (.4, -1.5), (.44, -1.46), (.44, 1.46), (.4, 1.5), (0, 1.5)], 24, 'painted', T(0, 4.55, -.75) @ hk.turned(y=90)))
    out += [box(x - .05, x + .05, 3.4, 4.2, -.85, -.65, 'painted', .004) for x in (-1.1, 1.1)] + [tube([(.6, 4.2, -.75), (.6, 3.8, -.6), (.6, 3.42, -.3)], .05, 8, 'painted')]
    for x in (-1.2, 0, 1.2):
        out += [hk.lathe([(.16, 3.4), (.16, 3.62), (.1, 3.7), (0, 3.7)], 14, 'painted', T(x, 0, .55))] + insulator(x, 3.68, .55, 1.5, .13) + [upright(x, 5.18, 5.5, .55, .02, 8, 'steel')]
    for x in (-1.45, -1.15, -.85): out += insulator(x, 3.42, .0, .5, .07)
    out.append(box(1.8, 2.15, .9, 2.4, -.5, .5, 'painted', .01))
    return p.done(name, out, [dict(at=(x, 1.2, s * 1.07), width=.12, length=.9, strength=.8) for x in (-1.2, .4, 1.5) for s in (-1, 1)] + [dict(at=(.6, 3.4, .2), width=.4, length=.8, dir=(0, -1, 0), strength=.6)])


def lattice(a, b, w0, w1, bays, r=.045, fine=True):
    """A four-legged steel lattice from a to b (file frame), w0 and w1 its width at each end."""
    from mathutils import Vector
    a, b = Vector(a), Vector(b)
    d = (b - a).normalized()
    u = (Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((1, 0, 0))).cross(d).normalized(); v = d.cross(u)
    at = lambda t, s, q: a + (b - a) * t + (u * s + v * q) * (w0 + (w1 - w0) * t) / 2
    C = ((-1, -1), (1, -1), (1, 1), (-1, 1))
    out = [tube([at(0, *c), at(1, *c)], r, 4, 'steel', fine) for c in C]
    for i in range(bays):
        t0, t1 = i / bays, (i + 1) / bays
        for k in range(4):
            c, e = C[k], C[(k + 1) % 4]
            out.append(tube([at(t0, *(c if i % 2 else e)), at(t1, *(e if i % 2 else c))], r * .55, 4, 'steel', fine, cap=False))
            out.append(tube([at(t1, *c), at(t1, *e)], r * .5, 4, 'steel', fine, cap=False))
    return out


def gantry(name, low=False):
    n = 4 if low else 12
    out = []
    for s in (-1, 1):
        out += lattice((s * 7, 0, 0), (s * 7, 11.2, 0), 1.3, .7, 3 if low else 9, fine=not low)
        out.append(tube([(s * 7, 11.2, 0), (s * 7, 12.2, 0)], .04, 5, 'steel'))
        out.append(box(s * 7 - .9, s * 7 + .9, -.3, .12, -.9, .9, 'concrete', .02 if not low else 0))
    out += lattice((-7, 10.7, 0), (7, 10.7, 0), .8, .8, n, fine=not low)
    # three strings of discs that take the line
    for x in (-4, 0, 4):
        if low: out.append(tube([(x, 10.3, 0), (x, 8.7, .3)], .09, 5, 'painted'))
        else:
            out += [hk.lathe([(.03, -.05), (.14, -.02), (.13, .03), (.03, .05)], 12, 'painted', T(x, 10.2 - .15 * i, .02 * i), nowear=True) for i in range(10)]
            out.append(tube([(x, 10.3, 0), (x, 8.6, .22)], .02, 5, 'steel'))
    return p.done(name, out)


def busbar():
    out = []
    for z in (-4, 0, 4):
        out += [box(-.09, .09, -.2, 3.2, z - .09, z + .09, 'steel', .006, cuts=4), box(-.45, .45, 3.2, 3.32, z - .1, z + .1, 'steel', .006), box(-.35, .35, -.25, .1, z - .35, z + .35, 'concrete', .015)]
        out += insulator(0, 3.32, z, 1.2, .12)
    out.append(tube([(0, 4.6, -4.5), (0, 4.6, 4.5)], .05, 10, 'painted'))
    return p.done('busbar', out)


def mast():
    return p.done('mast', [upright(0, 0, 12, 0, .16, 12, 'steel', .09), upright(0, 12, 18, 0, .05, 8, 'steel', .015), box(-.4, .4, -.3, .1, -.4, .4, 'concrete', .02), box(-.22, .22, .1, .13, -.22, .22, 'steel', .004)])


def lamp():
    """4.2 m: a post with an arm along +z and a flat head; the glass is a node of its own, so it can shine."""
    out = [upright(0, 0, 4.1, 0, .06, 12, 'painted', .045), box(-.3, .3, -.3, .08, -.3, .3, 'concrete', .02), box(-.12, .12, .08, .1, -.12, .12, 'painted', .003), box(-.05, .05, .6, .95, .05, .09, 'painted', .003)]
    out += [tube([(0, 4.05, 0), (0, 4.18, .1), (0, 4.2, .5)], .032, 8, 'painted'), box(-.13, .13, 4.18, 4.25, .4, .95, 'painted', .015)]
    glass = p.done('lamp_glass', [box(-.105, .105, 4.1, 4.182, .45, .9, 'painted', 0)], ground=False)
    return [p.done('lamp', out), glass]


def main():
    hk.reset()
    hk.export_glb([battery('battery'), battery('battery_far', True), transformer('transformer'), transformer('transformer_far', True), gantry('gantry'), gantry('gantry_far', True), busbar(), mast(), *lamp()], hk.args()[0] + '/yard.glb')


if __name__ == '__main__': main()
