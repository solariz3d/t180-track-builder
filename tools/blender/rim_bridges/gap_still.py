# tools/blender/rim_bridges/gap_still.py: PICTURES OF THE BRIDGE OVER THE GAP, in the light and with the camera of notch_still.py.
#   blender -b --factory-startup -P tools/blender/rim_bridges/gap_still.py -- <gap.glb> <output folder> <views, commas between, or all> [samples] [width] [far]
# The rock is not there: plain sand-coloured blocks stand where it has to carry a foot (RESTS, by the seats gap.py tells). `far` draws the far one instead.
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.dont_write_bytecode = True
import bpy
import hubkit as hk
import gap as B
import notch_still as S

up = lambda x, z: z - B.FALL * x
# from, at, lens in mm (36 mm wide), height over width. The sun stands on the side they look from
VIEWS = {
    'whole': ((-2, -138, 1), (-1, 0, -19.5), 20.5, .26),
    'three': ((-66, -92, 8), (12, 0, -17), 30, .56),
    'foot': ((-90, -30, -30), (-104.5, -7.5, -38.5), 40, .72),
    'shoe': ((-99.5, -18, -37.5), (-106.3, -8.7, -40.9), 42, .72),
    'knot': ((B.X(3) + 9, -19, up(B.X(3), -20)), (B.X(3) - .5, -6.4, up(B.X(3), -22.4)), 42, .72),
    'pass': ((B.X(1) + 10, -19, up(-90, -13)), (B.X(1) + 1.2, -6.2, up(-92, -16.2)), 36, .72),
    'crown': ((3, -24, -3.2), (0, -5, -4.6), 38, .5),
    'across': ((B.X(2) + 13, -3.5, up(-80, -20)), (B.X(1) - 1, .5, up(-94, -24)), 24, .72),
    'under': ((B.X(4) + 12, -12, up(-60, -36)), (B.X(3), 0, up(-73, -22)), 27, .72),
    'deck': ((B.X(4) + 7, -17, up(-60, -.2)), (B.X(4) - 1, -5, up(-62, -2.2)), 40, .6),
    'end': ((-107, -20, 0), (-117.5, -4, .6), 32, .72),
}


def main():
    a = hk.args(); glb, out = a[0], a[1]
    views = list(VIEWS) if a[2] == 'all' else a[2].split(',')
    samples, width = int(a[3]) if len(a) > 3 else 48, int(a[4]) if len(a) > 4 else 1400
    hk.reset(); sc = bpy.context.scene
    seats = B.parts(True)[1]                                                # asked of the maker, and what it drew for that thrown away
    for o in list(sc.objects): bpy.data.objects.remove(o)
    for m in list(bpy.data.materials): bpy.data.materials.remove(m)      # or the file's own come in under other names
    bpy.ops.import_scene.gltf(filepath=glb)
    for o in list(sc.objects):
        if o.name.endswith('_far') != ('far' in a): bpy.data.objects.remove(o)
        elif o.type == 'MESH' and o.data.color_attributes: S.MASKS[0] = o.data.color_attributes[0].name
    x0, x1 = B.DECK
    for y0, y1, z0, z1, mat in [(-B.KERB + .01, B.KERB - .01, -.29, 0, 'tar')] + [(e * 4.3 - .06, e * 4.3 + .06, .001, .004, 'line') for e in (-1, 1)]:
        B.loft([[B.V((x, y, up(x, z))) for y, z in ((y0, z0), (y1, z0), (y1, z1), (y0, z1))] for x in (x0 - 3, x1 + 3)], mat)
    for what, a0, a1, half, z in seats: B.block(a0 - .8, a1 + .8, -half - .8, half + .8, z - 7, z - .01, 'rest', .3)
    S.surface('concrete', (.36, .305, .24), .9)
    S.surface('truss', (.25, .262, .275), .5, .1, grain=.06, streak=.4)
    S.surface('web', (.25, .262, .275), .5, .1, grain=.06, streak=.4)         # (its holes are cut in the hub, not here)
    S.surface('rail', (.30, .31, .32), .5, .2)
    S.surface('tar', (.055, .053, .052), .9, streak=0)
    S.surface('line', (.6, .58, .5), .8, streak=0)
    S.surface('rest', (.27, .115, .06), 1, streak=.3, scale=.6)
    S.light(sc)
    S.shoot(sc, VIEWS, views, out, samples, width, 2)


if __name__ == '__main__': main()
