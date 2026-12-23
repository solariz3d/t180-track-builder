# tools/blender/solarfarm/bits.py: THE SMALL THINGS. The cleaning robot and its dock, fence posts, the gate's leaves and wall, signs, the raised cable tray.
#   blender -b --factory-startup -P tools/blender/solarfarm/bits.py -- app/home/world/assets/solarfarm
# Writes bits.glb: robot (rides the table: x along the row, y 0 the glass, z across), dock (its ledge at the axis' height, 1.3 m, y 0 the ground), post, leaf (7.6 m, x from 0), gatewall,
# sign_shock, sign_slow (faces +z), sign_mark (their black marks), tray (6 m along x).
import math
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import _parts as p
from _parts import box, boards, tube, upright, hk, T, P

L = 2.274


def robot():
    z = L / 2
    out = [box(-.3, .3, .12, .3, -z - .02, z + .02, 'painted', .03, cuts=4), box(-.24, .24, .3, .335, -z + .1, z - .1, 'asphalt', .004)]
    out.append(hk.lathe([(0, -z + .03), (.115, -z + .03), (.115, z - .03), (0, z - .03)], 20, 'asphalt', T(-.36, .1, 0) @ hk.turned(x=90)))     # the brush
    out.append(box(-.52, -.28, .2, .235, -z, z, 'painted', .01))
    for s in (-1, 1):
        out.append(box(-.4, .4, -.14, .22, s * (z + .055) - .035, s * (z + .055) + .035, 'painted', .02))
        for x in (-.28, .28):
            out.append(hk.lathe([(0, -.025), (.07, -.025), (.075, 0), (.07, .025), (0, .025)], 16, 'asphalt', T(x, .07, s * (z - .02)) @ hk.turned(x=90)))
            out.append(hk.lathe([(0, -.02), (.035, -.02), (.035, .02), (0, .02)], 12, 'asphalt', T(x, -.09, s * (z + .0)) @ hk.turned(x=90)))
    out.append(box(-.1, .1, .3, .36, -.08, .08, 'painted', .01))
    out.append(tube([(.05, .34, .3), (.05, .52, .3)], .006, 5, 'asphalt'))
    return p.done('robot', out, ground=False, reach=.6)


def dock():
    """A short bed at the end of a row, at the height the table stows at: two rails on posts, a stop, the charger."""
    out = [box(-.55, .5, 1.42, 1.45, s * (L / 2) - .03, s * (L / 2) + .03, 'painted', .004) for s in (-1, 1)]
    out += [box(x - .03, x + .03, 1.35, 1.42, -L / 2 - .05, L / 2 + .05, 'steel', .004) for x in (-.45, .4)]
    out += [box(x - .04, x + .04, -.2, 1.35, z - .04, z + .04, 'steel', .003, cuts=3) for x in (-.45, .4) for z in (-.8, .8)]
    out += [tube([(-.45, .4, z), (.4, 1.4, z)], .015, 5, 'steel') for z in (-.8, .8)]
    out += [box(.46, .5, 1.42, 1.63, z - .06, z + .06, 'asphalt', .005) for z in (-1, 1)]
    out += [box(.42, .62, .7, 1.25, -.25, .25, 'painted', .01), box(.36, .68, 1.25, 1.27, -.32, .32, 'painted', .004), tube([(.5, .7, 0), (.5, -.1, 0)], .025, 8, 'asphalt')]
    return p.done('dock', out)


def fence():
    """One post: a round pipe with a cap, three wires' arm leaning out."""
    return p.done('post', [upright(0, -.2, 2.12, 0, .03, 8, 'steel'), hk.lathe([(.034, 2.1), (.034, 2.13), (0, 2.15)], 8, 'steel', nowear=True), box(-.02, .02, 2.1, 2.14, -.02, .02, 'steel', 0), tube([(0, 2.1, 0), (0, 2.42, .26)], .014, 4, 'steel')])


def leaf():
    out = [tube([(0, y, 0), (7.6, y, 0)], .03, 8, 'painted') for y in (.16, 1.15, 2.2)] + [tube([(x, .16, 0), (x, 2.2, 0)], .03, 8, 'painted') for x in (.03, 2.55, 5.07, 7.57)]
    out += [tube([(.03, .16, 0), (2.55, 2.2, 0)], .015, 6, 'painted'), tube([(5.07, 2.2, 0), (7.57, .16, 0)], .015, 6, 'painted')]
    out += [hk.lathe([(0, -.03), (.09, -.03), (.1, 0), (.09, .03), (0, .03)], 14, 'asphalt', T(x, .1, 0) @ hk.turned(x=90)) for x in (.5, 7.1)]
    return p.done('leaf', out)


def gatewall():
    """The wall by the gate: thick, board-marked, tapering, a slot of light in it."""
    out = boards(-2.6, 2.6, -.4, 3.4, -.3, .3)
    out.append(box(-2.72, 2.72, 3.4, 3.56, -.42, .42, 'concrete', .02, cuts=8))
    return p.done('gatewall', out, [dict(at=(x, 3.4, .31), width=.22, length=2.6, strength=s) for x, s in ((-2, .5), (.3, .6), (1.9, .45))])


def sign(name, tri):
    out = [upright(0, -.2, 1.95, 0, .025, 8, 'steel')]
    if tri:
        r = .42
        v = [(r * math.sin(a), 1.62 + r * math.cos(a)) for a in (0, math.tau / 3, 2 * math.tau / 3)]
        f = [P(x, y, .03) for x, y in v] + [P(x, y, .026) for x, y in v]
        plate = hk.mesh(f, [(2, 1, 0), (3, 4, 5), (0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)], 'painted')
    else: plate = box(-.32, .32, 1.35, 1.95, .026, .03, 'painted', .001)
    return p.done(name, [*out, plate])


def mark():
    """The black on them: a bolt, and an arrow that turns."""
    bolt = [(.06, .3), (-.12, -.02), (0, -.02), (-.05, -.26), (.13, .07), (.01, .07)]
    a = hk.mesh([P(x * .85, 1.6 + y * .85, .036) for x, y in bolt], [(5, 1, 0), (5, 2, 1), (4, 2, 5), (4, 3, 2)], 'painted')
    return p.done('sign_mark', [a], ground=False)


def tray():
    out = [box(-3, 3, .42, .425, -.15, .15, 'steel', 0)] + [box(-3, 3, .42, .52, s * .15 - .003, s * .15 + .003, 'steel', 0) for s in (-1, 1)]
    out += [box(x - .025, x + .025, -.2, .42, -.1, .1, 'steel', .003) for x in (-2, 1)] + [box(x - .2, x + .2, -.15, .06, -.22, .22, 'concrete', .015) for x in (-2, 1)]
    out += [tube([(-3, .45, z), (-1, .452, z + .01), (1, .448, z - .01), (3, .45, z)], .022, 6, 'asphalt', cap=False) for z in (-.1, -.045, .01, .07, .115)]
    return p.done('tray', out)


def main():
    hk.reset()
    hk.export_glb([robot(), dock(), fence(), leaf(), gatewall(), sign('sign_shock', True), sign('sign_slow', False), mark(), tray()], hk.args()[0] + '/bits.glb')


if __name__ == '__main__': main()
