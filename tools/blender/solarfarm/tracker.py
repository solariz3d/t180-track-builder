# tools/blender/solarfarm/tracker.py: THE PARTS OF ONE SOLAR TRACKER, close up. index.js strings them along a row; the glass and its cells are drawn there.
#   blender -b --factory-startup -P tools/blender/solarfarm/tracker.py -- app/home/world/assets/solarfarm
# Writes tracker.glb. x runs along the row, y is up, the turning axis lies at y 0 (1.3 m over the ground), z is west.
#   module   one module's aluminium frame, its back boxes, leads and the rail it is clamped to; x 0 its middle, the glass at y 0.15
#   post     an I-section pile with its bearing; `drive` the slew drive and its motor in the middle; `box` the cable box on the last post
import math
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import _parts as p
from _parts import box, tube, hk, P, T

W, L, THICK, TOP = 1.134, 2.274, .035, .15


def frame():
    """Aluminium round the glass: a lip on top, a tall side, a foot turned in below."""
    ring = lambda inset, y: [P(x * (W / 2 - inset), TOP + y, z * (L / 2 - inset)) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    loops = [ring(.012, -.0035), ring(.0115, 0), ring(.0008, 0), ring(0, -.0008), ring(0, -THICK), ring(.028, -THICK), ring(.028, -THICK + .002), ring(.002, -THICK + .002), ring(.002, -.007)]
    verts = [v for r in loops for v in r]
    faces = [(i * 4 + k, i * 4 + (k + 1) % 4, i * 4 + 4 + (k + 1) % 4, i * 4 + 4 + k) for i in range(len(loops) - 1) for k in range(4)]
    return hk.mesh(verts, faces, 'painted')


def module():
    y = TOP - .0075
    parts = [frame()]
    for x in (-.32, 0, .32): parts.append(box(x - .045, x + .045, y - .018, y, -.03, .03, 'asphalt', 0))
    # the leads: from the end boxes to the next module's, sagging under the tube
    for s in (-1, 1):
        z = .05 * s
        parts.append(tube([(s * .36, y - .012, z * .4), (s * .42, y - .05, z), (s * .5, y - .13 - .02 * s, z * 1.6), (s * .574, y - .15, z * 1.8)], .004, 3, 'asphalt', False, cap=False))
    # the rail over the tube at one side of the module, a hat of folded steel, and its two clamps
    x = -.573
    parts.append(box(x - .026, x + .026, TOP - THICK - .045, TOP - THICK, -.36, .36, 'steel', 0))
    for z in (-.3, .3): parts.append(box(x - .02, x + .02, TOP - THICK, TOP + .003, z - .022, z + .022, 'steel', 0))
    parts.append(hk.strip([P(x, .066 * math.sin(a), .066 * math.cos(a)) for a in [math.pi * k / 7 for k in range(-7, 1, 2)]], .03, .005, 'steel', up=(1, 0, 0), chamfer=.001))
    return p.done('module', parts, ground=False, reach=.5)


def post():
    foot, top = -2.0, -.13
    parts = [box(-.045, .045, foot, top, z - .003, z + .003, 'steel', 0, cuts=5) for z in (-.074, .074)]
    parts.append(box(-.003, .003, foot, top, -.071, .071, 'steel', 0))
    # two bracket plates bolted to the pile, slotted for height, and the bearing between them: a split ring with a dark liner
    for s in (-1, 1):
        parts.append(box(s * .052 - .004, s * .052 + .004, -.42, -.06, -.07, .07, 'steel', .002))
        parts += [hk.bolt(T(s * .057, y, z) @ hk.turned(y=90 * s), .016) for y in (-.36, -.24) for z in (-.045, .045)]
    ring = [(.069, -.032), (.118, -.032), (.124, -.026), (.124, .026), (.118, .032), (.069, .032), (.069, -.032)]
    parts.append(hk.lathe(ring, 16, 'steel', hk.turned(y=90)))
    parts.append(hk.lathe([(.062, -.045), (.072, -.045), (.072, .045), (.062, .045)], 12, 'asphalt', hk.turned(y=90)))
    for z in (-.135, .135):
        parts.append(box(-.03, .03, -.03, .03, z - .018, z + .018, 'steel', .003))
        parts.append(hk.bolt(T(0, .03, z), .018, length=.012))
    return p.done('post', parts, ground=False, reach=.6)


def drive():
    parts = [box(-.05, .05, -2.0, -.24, z - .004, z + .004, 'steel', .001, cuts=4) for z in (-.1, .1)] + [box(-.004, .004, -2.0, -.24, -.096, .096, 'steel', 0)]
    parts.append(box(-.12, .12, -.26, -.235, -.14, .14, 'steel', .003))
    parts.append(hk.lathe([(0, -.085), (.17, -.085), (.19, -.07), (.19, .07), (.17, .085), (0, .085)], 28, 'painted', hk.turned(y=90)))
    parts += [hk.bolt(T(s * .085, .15 * math.sin(a), .15 * math.cos(a)) @ hk.turned(y=90 * s), .014, 'steel') for s in (-1, 1) for a in [math.tau * k / 10 for k in range(10)]]
    parts.append(box(-.075, .075, -.27, -.13, -.24, .24, 'painted', .02))      # the worm's housing
    parts.append(hk.lathe([(0, .2), (.055, .2), (.055, .42), (.045, .44), (0, .44)], 16, 'painted', T(0, -.2, 0) @ hk.turned(x=90)))   # its motor, out to the west
    parts.append(box(-.13, .13, -.95, -.6, .11, .22, 'painted', .008))        # the controller
    parts.append(tube([(0, -.6, .165), (.03, -.48, .22), (.03, -.36, .33), (0, -.25, .4)], .008, 6, 'asphalt'))
    return p.done('drive', parts, ground=False, reach=.7)


def cable_box():
    """On the end post: the string's box, its conduit into the ground, a small plate."""
    parts = [box(-.3, .3, -.88, -.28, .1, .3, 'painted', .01), box(-.31, .31, -.28, -.262, .09, .33, 'painted', .004), box(-.28, .28, -.86, -.3, .3, .306, 'painted', .004)]
    parts += [box(.22, .25, y - .03, y + .03, .3, .318, 'asphalt', .003) for y in (-.75, -.4)]
    parts += [tube([(x, -.86, .2), (x, -1.6, .2)], .025, 8, 'asphalt') for x in (-.14, 0, .14)]
    parts += [box(-.35, .35, y - .02, y + .02, .06, .1, 'steel', .003) for y in (-.78, -.38)]
    return p.done('box', parts, ground=False, reach=.6)


def main():
    hk.reset()
    hk.export_glb([module(), post(), drive(), cable_box()], hk.args()[0] + '/tracker.glb')


if __name__ == '__main__': main()
