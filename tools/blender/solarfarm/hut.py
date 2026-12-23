# tools/blender/solarfarm/hut.py: THE INVERTER HUT. A thick board-marked concrete niche, open to the road on one side, a planted roof, the machines in its shade.
#   blender -b --factory-startup -P tools/blender/solarfarm/hut.py -- app/home/world/assets/solarfarm
# Writes hut.glb: hut and hut_far (11 x 5.6 m, 4.6 high, its mouth looks along +z), hut_plate (the enamel plate for its number, in place), gatehouse and gatehouse_far, and
# d0 to d9: the painted numerals, 1.05 m high, standing on z 0 with their middle at x 0 and their foot at y 0.
import bpy, math
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import _parts as p
from _parts import box, boards, tube, upright, hk, T

W, D, H = 5.5, 2.8, 4.1       # half the width, half the depth, the roof slab's top


def cabinet(x0, x1, h, z0, z1, doors, vent=True):
    """A white steel cabinet: doors with a gap round each, handles, a louvred part, a lid that overhangs."""
    out = [box(x0, x1, .42, h, z0, z1, 'painted', .01, cuts=3), box(x0 - .04, x1 + .04, h, h + .06, z0 - .04, z1 + .07, 'painted', .008)]
    w = (x1 - x0) / doors
    for i in range(doors):
        a, b = x0 + w * i + .02, x0 + w * (i + 1) - .02
        out.append(box(a, b, .5, h - .06, z1, z1 + .022, 'painted', .006, cuts=2))
        out.append(box(b - .09, b - .065, 1.25, 1.5, z1 + .02, z1 + .05, 'asphalt', .004))
        if vent: out += [box(a + .12, b - .14, y, y + .035, z1 + .02, z1 + .042, 'painted', .003) for y in [h - .75 + .07 * k for k in range(8)]]
    return out


def machines():
    out = [box(-4.6, 1.75, .25, .42, -1.5, .75, 'steel', .008)]
    out += cabinet(-4.4, -1.6, 2.6, -1.35, .3, 3)
    # the transformer: a tank with cooling fins on its front, and three bushings under a guard
    out.append(box(-1.2, .55, .42, 2.0, -1.2, .1, 'painted', .015, cuts=2))
    out += [box(x, x + .02, .62, 1.85, .1, .52, 'painted', .003) for x in [-1.1 + .085 * k for k in range(19)]]
    out.append(box(-1.12, .5, .56, .62, .1, .5, 'painted', .004)); out.append(box(-1.12, .5, 1.85, 1.9, .1, .5, 'painted', .004))
    out += [upright(x, 2.0, 2.42, -.5, .055, 12, 'painted', .035) for x in (-.8, -.32, .16)]
    out += cabinet(.85, 1.65, 2.3, -1.2, .2, 1, False)
    out += [tube([(x, 2.42, -.5), (x, 2.9, -.9), (x, 3.0, -2.3)], .022, 6, 'asphalt') for x in (-.8, -.32, .16)]
    # a cable tray under the roof along the back, and drops to the machines
    out.append(box(-4.7, 4.6, 3.02, 3.1, -2.3, -1.95, 'steel', .003))
    out += [tube([(x, 3.05, -2.1), (x, 2.75, -1.9), (x, 2.55, -1.2)], .03, 6, 'asphalt') for x in (-4, -3.6, -3.2, 1.2)]
    return out


def hut():
    out = [box(-W - .5, W + .5, -.35, .12, -D - .2, D + 1.3, 'concrete', .02, cuts=14), box(-W, W, .1, .25, -D, D, 'concrete', .015, cuts=10)]
    out += boards(-W, -W + .5, .2, H - .5, -D, D - .3) + boards(W - .5, W, .2, H - .5, -D, D - .3) + boards(-W + .5, W - .5, .2, H - .5, -D, -D + .4)
    out += boards(2.1, W - .5, .2, H - .5, D - .85, D - .35)          # the face that carries the number
    # the roof: a slab that looks out over the mouth, its edge turned up to hold the earth
    out.append(box(-W - .15, W + .15, H - .5, H - .05, -D - .1, D + .55, 'concrete', .025, cuts=12))
    for q in ((-W - .15, W + .15, H - .1, H + .5, D + .33, D + .55), (-W - .15, W + .15, H - .1, H + .5, -D - .1, -D + .12), (-W - .15, -W + .07, H - .1, H + .5, -D + .12, D + .33), (W - .07, W + .15, H - .1, H + .5, -D + .12, D + .33)): out += boards(*q, high=.2)
    soil = box(-W + .06, W - .06, H - .06, H + .36, -D + .11, D + .34, 'clay', 0, cuts=14)
    hk.roughen(soil, .09, .7); out.append(soil)
    # spouts through the turned-up edge
    for x in (-3.9, 3.9): out.append(box(x - .09, x + .09, H + .02, H + .12, D + .4, D + .85, 'steel', .004))
    out.append(box(4.62, 4.98, 2.95, 3.12, D - .36, D - .18, 'steel', .01))   # the lamp's hood, over the number
    st = [dict(at=(x, H + .02, D + .56), width=.16, length=1.1, strength=.9) for x in (-3.9, 3.9)] + [dict(at=(x, y, z), width=.25, length=2.4, strength=s) for x, y, z, s in ((-5.51, 3.4, -1, .6), (5.51, 3.5, .6, .6), (5.51, 3.4, -1.9, .4), (-5.51, 3.5, 1.2, .5), (-2, 3.4, -2.81, .5), (2.5, 3.4, -2.81, .6), (4.4, 2.9, 2.46, .4))]
    return p.done('hut', out + machines(), st, angle=40)


def far():
    out = [box(-W - .5, W + .5, -.3, .12, -D - .2, D + 1.3, 'concrete', 0), box(-W, -W + .5, .1, H - .5, -D, D - .3, 'concrete', 0), box(W - .5, W, .1, H - .5, -D, D - .3, 'concrete', 0), box(-W, W, .1, H - .5, -D, -D + .4, 'concrete', 0),
           box(2.1, W - .5, .1, H - .5, D - .85, D - .35, 'concrete', 0), box(-W - .15, W + .15, H - .5, H + .5, -D - .1, D + .55, 'concrete', 0), box(-W + .05, W - .05, H + .3, H + .52, -D + .1, D + .35, 'clay', 0),
           box(-4.4, -1.6, .2, 2.65, -1.35, .3, 'painted', 0), box(-1.2, .55, .2, 2.0, -1.2, .5, 'painted', 0), box(.85, 1.65, .2, 2.3, -1.2, .2, 'painted', 0)]
    return p.done('hut_far', out)


def plate():
    z = D - .35
    ob = box(2.42, 4.68, 1.15, 2.75, z, z + .035, 'painted', .012, cuts=6)
    return p.done('hut_plate', [ob, *[hk.bolt(T(x, y, z + .034) @ hk.turned(x=90), .02, 'painted') for x in (2.52, 4.58) for y in (1.25, 2.65)]], [dict(at=(x, 1.3, z + .04), width=.05, length=.4) for x in (2.52, 4.58)], ground=False)


def digits():
    out = []
    for n in range(10):
        cu = bpy.data.curves.new(f'c{n}', 'FONT'); cu.body = str(n); cu.size = 1.45; cu.extrude = .006; cu.offset = .028; cu.resolution_u = 5; cu.align_x = 'CENTER'
        ob = bpy.data.objects.new(f'c{n}', cu); bpy.context.scene.collection.objects.link(ob)
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        ys = [v.co.y for v in me.vertices]; k = 1.05 / (max(ys) - min(ys)); y0 = min(ys); xs = [v.co.x for v in me.vertices]; mid = (min(xs) + max(xs)) / 2
        out.append(p.done(f'd{n}', [hk.mesh([p.P((v.co.x - mid) * k, (v.co.y - y0) * k, v.co.z + .004) for v in me.vertices], [tuple(f.vertices) for f in me.polygons], 'painted')], ground=False))
        bpy.data.objects.remove(ob)
    return out


def gatehouse(name, low=False):
    """A small room in the same concrete by the gate, a window toward the road, its roof a deep slab."""
    if low: return p.done(name, [box(-3, 3, -.3, 3.0, -2, 2, 'concrete', 0), box(-3.4, 3.4, 3.0, 3.5, -2.4, 2.4, 'concrete', 0)])
    out = boards(-3, -2.65, -.3, 3, -2, 2) + boards(2.65, 3, -.3, 3, -2, 2) + boards(-2.65, 2.65, -.3, 3, -2, -1.65)
    out += boards(-2.65, -1.2, -.3, 3, 1.65, 2) + boards(-1.2, 1.4, -.3, 1.0, 1.65, 2) + boards(-1.2, 1.4, 2.4, 3, 1.65, 2) + boards(2.35, 2.65, -.3, 3, 1.65, 2) + boards(1.4, 2.35, 2.2, 3, 1.65, 2)
    out += [box(-1.2, 1.4, 1.0, 2.4, 1.72, 1.75, 'asphalt', 0), box(1.42, 2.33, .02, 2.19, 1.74, 1.79, 'painted', .006), box(-3.4, 3.4, 3.0, 3.45, -2.4, 2.4, 'concrete', .03, cuts=8), box(-2.9, 2.9, .0, .1, -1.9, 1.9, 'concrete', 0)]
    out += [box(x - .03, x + .03, 1.0, 2.4, 1.7, 1.8, 'painted', .004) for x in (-1.17, .1, 1.37)]
    return p.done(name, out, [dict(at=(x, 3, 2.01), width=.2, length=2, strength=.5) for x in (-2, 2.5)])


def main():
    hk.reset()
    hk.export_glb([hut(), far(), plate(), *digits(), gatehouse('gatehouse'), gatehouse('gatehouse_far', True)], hk.args()[0] + '/hut.glb')


if __name__ == '__main__': main()
