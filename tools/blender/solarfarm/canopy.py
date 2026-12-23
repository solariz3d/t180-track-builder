# tools/blender/solarfarm/canopy.py: THE RAISED CANOPY'S CONCRETE. A pier that stands on one foot and opens like a hand along the road, the beam it carries, the planters.
#   blender -b --factory-startup -P tools/blender/solarfarm/canopy.py -- app/home/world/assets/solarfarm
# Writes canopy.glb: pier (z along the road, the beam's underside at y 8), beam (one bay, 15 m), planter (8.4 m), and a _far of each.
import math
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import _parts as p
from _parts import box, boards, loft, hk

TOP, REACH, BAY = 8.0, 5.7, 15.0


def arm(side, n):
    """A quarter bend that starts upright in the stem and ends nearly level under the beam, thinning as it goes."""
    rings = []
    for i in range(n + 1):
        t = i / n
        a = t * math.radians(72)
        z = .34 + (REACH - .34) * (1 - math.cos(a)) / (1 - math.cos(math.radians(72)))
        y = 3.3 + (TOP - .42 - 3.3) * math.sin(a) / math.sin(math.radians(72))
        dz = (REACH - .34) * math.sin(a) / (1 - math.cos(math.radians(72)))
        dy = (TOP - .42 - 3.3) * math.cos(a) / math.sin(math.radians(72))
        l = math.hypot(dz, dy)
        rings.append(((0, y, side * z), (1, 0, 0), (0, -dz / l, side * dy / l), .52 - .14 * t, .56 - .2 * t))
    return loft(rings, chamfer=.045)


def pier(n, name):
    foot = [((0, y, 0), (1, 0, 0), (0, 0, 1), .85 - .33 * t ** .8, 1.35 - .48 * t ** .7) for y, t in [(-.5 + 5.0 * k / n, max(0, (-.5 + 5.0 * k / n) / 4.5)) for k in range(n + 1)]]
    parts = [loft(foot, chamfer=.06), arm(-1, n), arm(1, n)]
    # the bearing pads between hand and beam
    parts += [box(-.42, .42, TOP - .12, TOP + .002, s * 5.35 - .35, s * 5.35 + .35, 'concrete', .012) for s in (-1, 1)]
    if n > 8:
        # tie holes in the stem, and the shutter's lift lines
        for y in (1.0, 2.2, 3.4):
            for z in (-.45, .45):
                for s in (-1, 1):
                    t = y / 4.5
                    parts.append(hk.hollow(hk.lathe([(.024, -.01), (.024, .004), (0, .004)], 8, 'concrete', p.T(s * (.85 - .33 * t ** .8), y, z * (1 - .3 * t)) @ hk.turned(y=90 * s), nowear=True)))
        for o in parts[:3]: hk.roughen(o, .007, .5)
    st = [dict(at=(s * .5, TOP - .5, z), width=.22, length=4.5, strength=.55) for s in (-1, 1) for z in (-4.6, 4.9)] + [dict(at=(s * .7, 4.4, .2), width=.3, length=3.5, strength=.5) for s in (-1, 1)]
    return p.done(name, parts, st, angle=45)


def beam(name, far=False):
    w, h = .46, .55
    n = 1 if far else 40
    prof = [(w, .12), (w, h - .03), (w - .03, h), (.03 - w, h), (-w, h - .03), (-w, .12), (.12 - w, 0), (w - .12, 0)]
    ob = hk.sweep([p.P(0, TOP, -BAY / 2 + .01 + (BAY - .02) * k / n) for k in range(n + 1)], prof, 'concrete', up=(0, 0, 1))
    parts = [ob]
    if not far:
        hk.roughen(ob, .006, .6)
        # a cable tray along the inner side on brackets, and its lid
        for s in (-1, 1): parts.append(box(s * .5 - .004, s * .5 + .004, TOP + .16, TOP + .3, -BAY / 2, BAY / 2, 'steel', 0))
        parts += [box(-.62, -.46, TOP + .15, TOP + .165, z - .03, z + .03, 'steel', .002) for z in [-7 + 2 * k for k in range(8)]]
        parts.append(box(-.62, -.5, TOP + .165, TOP + .26, -BAY / 2, BAY / 2, 'painted', .004))
    return p.done(name, parts, [dict(at=(s * .47, TOP + .5, z), width=.12, length=.6, strength=.6) for s in (-1, 1) for z in (-5.6, -1.9, 1.9, 5.6)])


def planter(name, far=False):
    x, z, t = .75, 4.2, .16
    if far: return p.done(name, [box(-x, x, -.2, .6, -z, z, 'concrete', 0)])
    parts = boards(-x, t - x, -.2, .6, -z, z) + boards(x - t, x, -.2, .6, -z, z) + boards(t - x, x - t, -.2, .6, -z, t - z) + boards(t - x, x - t, -.2, .6, z - t, z)
    parts.append(box(t - x, x - t, .4, .5, t - z, z - t, 'clay', 0, cuts=12))
    hk.roughen(parts[-1], .05, .4)
    # a seat along both long sides: three slats on steel legs
    for s in (-1, 1): parts += [box(s * (x - .1) - .045 - .0, s * (x - .1) + .045, .605, .645, a, b, 'timber', .005) for a, b in ((-3.6, -.3), (.3, 3.6))]
    return p.done(name, parts)


def main():
    hk.reset()
    hk.export_glb([pier(16, 'pier'), pier(5, 'pier_far'), beam('beam'), beam('beam_far', True), planter('planter'), planter('planter_far', True)], hk.args()[0] + '/canopy.glb')


if __name__ == '__main__': main()
