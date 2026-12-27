# tools/blender/props_cinema/cinema.py: THE DRIVE-IN'S HUT, SCREEN TOWER, SIGN, SPEAKERS AND FENCE, near and far, on one sheet of pictures, after photographs of real ones. app/home/world/areas/cinema/index.js stands them.
#   node tools/hub-assets.cjs props_cinema        writes cinema.glb, cinema_c.dds, cinema_n.dds        (with HUB_LOOK=<folder> also the sheet as .png, for the eye; HUB_ONLY="hut sign" makes only those)
# A place that is still used by the one who lives there: plaster cracked and off in patches, paint sun-dead, rust where there is iron and nowhere else.
import os, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'props_stop'))
from _hands import *

hk.reset(); F = Family(hk.args()[0], 'cinema'); ONLY = os.environ.get('HUB_ONLY', '').split()
INK, TEAL, CORAL, CREAM = (.028, .024, .022), (.085, .235, .225), (.50, .135, .085), (.60, .52, .39)


# ---- looks of its own ----
def plaster(name, wall=CREAM, dado=None, marks=None, fell=1.0):
    """Lime plaster on block, painted: hair cracks, patches fallen to the block and its joints, dirt run down from the roof's edge, sand thrown up from the ground. dado: (height, colour), a band of paint from the ground up."""
    k = Look(name); x, y, z = k.xyz(); big, mid, fine = k.noise(.9, 6), k.noise(5, 6), k.noise(60, 4); op, near, ed = k.open(.6), k.open(.08), k.edge(.012); low = k.step(.75, 0, z)
    runs = k.step(.50, .74, k.noise(1, 4, k.at((9, 9, .35)))); tone = k.add(.70, k.mul(big, .34), k.mul(mid, .18)); c = k.shade(wall, tone); c = k.mix(c, k.shade((.40, .27, .15), tone), k.mul(k.step(.50, .74, k.noise(1.7, 6)), .40))
    c = k.mix(c, k.shade(c, .52), k.mul(runs, .60)); peel = k.add(k.mul(big, .34), k.mul(mid, .50), k.mul(low, .05), k.mul(ed, .07))
    if dado:
        h, colour = dado; on = k.mul(k.step(h + .006, h - .006, z), k.step(.505, .49, peel)); c = k.mix(c, k.shade(colour, k.add(.66, k.mul(big, .40), k.mul(mid, .22), k.mul(runs, -.16))), on)
    for m, col in (marks(k) if marks else ()): c = k.mix(c, col, k.mul(m, k.step(.60, .53, peel)))
    vein = k.do('ABSOLUTE', k.add(k.noise(.9, 5, rough=.62), -.5)); crack = k.mul(k.step(.0055, .0015, vein), k.step(.44, .56, k.noise(.6, 2))); c = k.mix(c, k.shade(c, .30), crack)
    off = k.mul(k.step(.622, .630, k.add(k.mul(big, .52), k.mul(mid, .34), k.mul(k.noise(16, 4), .10), k.mul(low, .035), k.mul(ed, .045))), fell)
    course = k.do('ABSOLUTE', k.do('SUBTRACT', k.do('PINGPONG', z, .1), .0)); joint = k.step(.012, .006, course); block = k.mix(k.shade((.30, .26, .22), k.add(.7, k.mul(fine, .6))), (.17, .145, .12), joint); c = k.mix(c, block, off)
    d = k.mul(k.add(k.mul(low, low, .85), k.mul(k.step(.95, .4, near), .20)), k.step(.25, .62, k.add(k.mul(big, .5), k.mul(mid, .5)))); c = k.mix(c, EARTH, k.do('MINIMUM', d, .8))
    return k.out(k.shade(c, k.add(.26, k.mul(op, .32), k.mul(near, .42))), .90, 0.0, k.add(k.mul(off, -.012), k.mul(off, joint, -.006), k.mul(crack, -.003), k.mul(fine, .0009), k.mul(mid, .003)), .007).name


def slab(name, base=(.40, .37, .32), every=2.2):
    k = Look(name); x, y, z = k.xyz(); big, mid, fine = k.noise(.8, 6), k.noise(5, 6), k.noise(90, 3); near, ed = k.open(.12), k.edge(.012); vein = k.step(.005, .0015, k.do('ABSOLUTE', k.add(k.noise(.7, 5, rough=.6), -.5)))
    cut = k.step(.012, .005, k.do('PINGPONG', k.add(x, every / 2), every / 2)); c = k.shade(base, k.add(.62, k.mul(big, .45), k.mul(mid, .22), k.mul(fine, .10))); c = k.mix(c, (.10, .08, .065), k.mul(k.step(.60, .72, k.noise(2.6, 5)), .55)); c = k.mix(c, k.shade(c, .35), k.do('MAXIMUM', cut, vein))
    d = k.mul(k.step(.40, .66, k.add(k.mul(big, .6), k.mul(mid, .4))), .60); c = k.mix(c, EARTH, d); return k.out(k.shade(c, k.add(.35, k.mul(near, .65))), .92, 0.0, k.add(k.mul(k.do('MAXIMUM', cut, vein), -.006), k.mul(fine, .0008)), .012).name


def cloth(name, c): k = Look(name); return k.out(k.shade(c, k.add(.5, k.mul(k.open(.1), .3), k.mul(k.noise(9, 5), .4))), .8, 0.0, None, .003).name


def cut(ob, *holes):
    """Openings in a wall: (size, middle) each, a hole through it."""
    for size, at in holes: h = box(size, at, ob.data.materials[0].name, 0); hk.modifier(ob, 'BOOLEAN', object=h, operation='DIFFERENCE', solver='EXACT'); bpy.data.objects.remove(h)
    hk.uv_box(ob); return ob
def bolts(pts, mat, r=.014, axis='z'): return [rod(r, .03, p, mat, 6, axis, .004) for p in pts]
def lattice(a, b, r, mat): return box((r, r, 1), (0, 0, 0), mat, .004, None) if a is None else beam(a, b, (r, r), mat)
def beam(a, b, size, mat, r=.006):
    """A squared timber or bar from one world point to another: size across (sideways, deep)."""
    p, q = P(*a), P(*b); v = q - p; turn = v.to_track_quat('Y', 'Z').to_matrix().to_4x4(); return hk.box((size[0], v.length, size[1]), min(r, min(size) * .4), mat, T((p + q) / 2) @ turn, 1)


# ---- where one buys something to eat, and over it the room the film comes out of. Its middle on the origin, its front at z 3 ----
def hut():
    W, D, H = 12, 6, 3; menu = words('menu', [('SNACK BAR', 0, .37, .17), ('POPCORN      25', 0, .12, .12), ('COFFEE        10', 0, -.08, .12), ('ICE              15', 0, -.28, .12), ('PIE               30', 0, -.48, .12)], 1.7, 1.25, 1024); no = words('no', [('NO CREDIT', 0, .02, .07), ('ASK FOR RAY', 0, -.08, .05)], .6, .34, 512)
    wall = plaster('wall', dado=(1.05, TEAL)); up = plaster('upper', fell=.0); floor = slab('floor'); inside = plaster('inside', (.36, .33, .25), fell=0.0)
    tin, dark, white, roof = alloy('tin', .75, .01, .4), black('dark', .01, rust=.8), coat('white', .7, (.60, .59, .53), .42, .4), coat('roofing', .55, (.33, .29, .25), .85, .01, .95, chips=0.0); band = coat('band', .55, CORAL, .55, .01, .35); door = timber('door', 'y', ((.15, .055, .035), (.44, .125, .08))); wood = timber('wood', 'x'); pane = glass('pane', (.030, .042, .045), .45); red = coat('red', .3, (.42, .05, .03), .35, .01, .2)
    board = coat('menu', .25, (.66, .62, .52), .45, .01, .25, chips=.4, marks=lambda k: [(stamp(k, menu, (4.8, 1.86), (1.7, 1.25)), INK)]); note = coat('note', .0, (.64, .60, .48), .8, .01, .1, chips=0.0, marks=lambda k: [(stamp(k, no, (-4.55, 1.02), (.6, .34)), INK)])
    q = [box((W + 1.2, .34, D + 2.4), (0, -.01, .5), floor, .02), box((2.2, .14, .5), (3.1, -.10, 4.45), floor, .02)]
    q += [cut(box((W, H, .2), (0, H / 2 + .14, D / 2 - .1), wall, .012), ((6.4, 1.25, .6), (-1.9, 1.825, D / 2)), ((1.04, 2.12, .6), (3.1, 1.21, D / 2))), box((W, H, .2), (0, H / 2 + .14, -D / 2 + .1), wall, .012)] + [box((.2, H, D - .4), (s * (W / 2 - .1), H / 2 + .14, 0), wall, .012) for s in sides]
    # inside the hatch: a room one can see into, a counter, shelves, the corn machine, the urn, cups
    q += [box((6.9, 2.9, .06), (-1.9, 1.6, .55), inside, 0), box((.06, 2.9, 2.2), (-5.3, 1.6, 1.7), inside, 0), box((.06, 2.9, 2.2), (1.5, 1.6, 1.7), inside, 0), box((6.8, .05, 2.3), (-1.9, 2.85, 1.7), inside, 0), box((6.8, .05, 2.3), (-1.9, .95, 1.7), dark, 0)]
    q += [box((6.7, .055, .95), (-1.9, 1.19, D / 2 + .08), wood, .012), box((6.4, .05, .05), (-1.9, 1.13, D / 2 + .46), tin, .006)] + [beam((x, .72, D / 2 + .02), (x, 1.14, D / 2 + .42), (.05, .05), dark) for x in (-4.9, -2.9, -.9, 1.1)]
    q += [box((5.8, .035, .34), (-1.9, y, .76), wood, .005) for y in (1.72, 2.16)] + [turned([(0, 0), (.055, 0), (.055, .13), (.045, .15), (0, .15)], (-4.5 + i * .17 + .05 * math.sin(i * 7), 1.74, .78), (red, white, tin, dark)[(i * 5) % 4], 8) for i in range(11)] + [box((.20 + .05 * (i % 2), .22 + .05 * (i % 3), .18), (-2.2 + i * .34, 1.86, .78), (white, red, wood, tin)[i % 4], .006, R(4 * math.sin(i * 3), 'Z')) for i in range(9)] + [box((.30, .20, .22), (-4.2 + i * .72, 2.28, .78), (wood, white, red)[i % 3], .006, R(5 * math.sin(i * 5), 'Z')) for i in range(7)]
    x = -3.9; q += [box((.62, .10, .5), (x, 1.27, 2.35), red, .012), box((.62, .20, .5), (x, 1.98, 2.35), red, .02, seg=2), box((.52, .62, .40), (x, 1.62, 2.35), pane, .006), *(box((.03, .62, .03), (x + a * .28, 1.6, 2.35 + b * .22), tin, .004) for a in sides for b in sides)]
    q += [turned([(0, 0), (.15, 0), (.15, .04), (.13, .06), (.13, .46), (.15, .48), (.10, .56), (.03, .58), (0, .62)], (-2.75, 1.22, 2.35), tin, 18), tube([(-2.75, 1.34, 2.48), (-2.75, 1.34, 2.56), (-2.75, 1.29, 2.57)], .014, dark, 6), box((.40, .34, .36), (-.2, 1.39, 2.4), tin, .02, seg=2), box((.34, .10, .26), (-.2, 1.60, 2.36), dark, .012, R(18, 'X'))] + [turned([(.028, 0), (.040, .10), (.036, .10), (.026, .01)], (-2.35 + (i % 3) * .10, 1.22 + (i // 3) * .035, 2.3 + (i % 2) * .09), white, 9) for i in range(9)]
    # the hatch itself: four bays, a frame, a shutter hung up over each, one of them let down
    q += [box((.07, 1.25, .12), (-5.1 + i * 1.6, 1.825, D / 2 - .01), white, .006) for i in range(5)] + [box((6.5, .07, .14), (-1.9, 2.45, D / 2), white, .006)]; q += [box((.68, 1.12, .02), (.12, 1.80, D / 2 - .05), pane, 0), box((.05, 1.14, .04), (.48, 1.80, D / 2 - .03), white, .004)]
    q += [box((1.50, .035, 1.16), (-4.3 + i * 1.6, 2.62, D / 2 + .55), white, .006, R(-10 - i, 'X')) for i in (0, 1, 3)] + [beam((-4.3 + i * 1.6 + s * .70, 1.62, D / 2 + .02), (-4.3 + i * 1.6 + s * .70, 2.70, D / 2 + 1.0), (.018, .018), dark, .002) for i in (0, 1, 3) for s in sides] + [box((1.50, 1.17, .035), (-1.1, 1.82, D / 2 + .03), white, .006), box((.16, .05, .05), (-1.1, 1.32, D / 2 + .07), dark, .006)] + [box((1.44, .012, .012), (-1.1, 1.36 + a * .13, D / 2 + .052), white, .003) for a in range(8)]
    q += [box((.6, .34, .01), (-4.55, 1.02, D / 2 + .012), note, 0)]
    # the door, its frame, a screen door ajar before it
    q += [box((.96, 2.06, .05), (3.1, 1.19, D / 2 - .09), door, .006)] + [box((.07, 2.16, .16), (3.1 + s * .525, 1.22, D / 2 - .01), white, .006) for s in sides] + [box((1.12, .08, .16), (3.1, 2.30, D / 2 - .01), white, .006), rod(.026, .06, (3.44, 1.12, D / 2 - .03), tin, 10, 'z'), box((.96, .22, .008), (3.1, .32, D / 2 - .058), tin, .002)]
    q += [box((1.72, 1.27, .04), (4.8, 1.86, D / 2 + .02), board, .004)] + [box((1.84, .06, .07), (4.8, 1.86 + s * .65, D / 2 + .03), wood, .006) for s in sides] + [box((.06, 1.30, .07), (4.8 + s * .89, 1.86, D / 2 + .03), wood, .006) for s in sides]
    # the roof: boards below, a painted band round its edge, sheets laid on it, two pipes that carry its front
    y = H + .14; q += [box((W + 1.8, .05, D + 2.6), (0, y + .03, .5), wood, .004), box((W + 1.7, .20, D + 2.5), (0, y + .14, .5), roof, .01)]
    for z0, z1, xx in ((D / 2 + 1.8, -D / 2 - .8, 0),): q += [box((W + 1.86, .27, .035), (0, y + .145, z0), band, .006), box((W + 1.86, .27, .035), (0, y + .145, z1), band, .006)] + [box((.035, .27, D + 2.56), (s * (W / 2 + .915), y + .145, .5), band, .006) for s in sides] + [box((W + 1.92, .035, .08), (0, y + a, z0 + .005), tin, .006) for a in (.012, .285)] + [box((.08, .035, D + 2.66), (s * (W / 2 + .92), y + a, .5), tin, .006) for s in sides for a in (.012, .285)]
    q += [box((W + 1.6, .012, .03), (0, y + .246, -3.3 + i * .76), roof, .002) for i in range(11)]
    for s in sides: q += [rod(.045, H - .14, (s * 6.2, H / 2 + .13, 4.35), tin, 12), box((.22, .02, .22), (s * 6.2, .17, 4.35), dark, .003), box((.24, .03, .24), (s * 6.2, H + .12, 4.35), dark, .003), *bolts([(s * 6.2 + a * .08, .19, 4.35 + b * .08) for a in sides for b in sides], dark, .012, 'y')]
    # the room over it: two small windows for the light, a door behind, its own roof, a stack, the cooler, the mast
    b = y + .24; q += [cut(box((4, 2.3, 3.2), (0, b + 1.15, .2), up, .012), ((.62, .42, .5), (-.7, b + 1.46, 1.8)), ((.62, .42, .5), (.7, b + 1.46, 1.8)))] + [box((.60, .40, .02), (s * .7, b + 1.46, 1.60), pane, 0) for s in sides]
    for s in sides: q += [box((.74, .06, .09), (s * .7, b + 1.46 + a * .24, 1.83), dark, .006) for a in sides] + [box((.06, .54, .09), (s * .7 + a * .34, b + 1.46, 1.83), dark, .006) for a in sides]
    q += [box((.70, .03, .36), (-.7, b + 1.80, 1.98), tin, .004, R(24, 'X')), box((4.5, .05, 3.8), (0, b + 2.33, .3), wood, .004), box((4.6, .15, 3.9), (0, b + 2.42, .3), tin, .012)] + [box((4.62, .012, .03), (0, b + 2.50, -1.4 + i * .42), tin, .002) for i in range(9)]
    q += [turned([(.15, 0), (.15, 1.05), (.13, 1.05)], (1.4, b + 2.45, -.5), dark, 14), turned([(.10, 1.02), (.24, 1.10), (.05, 1.26), (0, 1.27)], (1.4, b + 2.45, -.5), tin, 14), turned([(.26, 0), (.17, .06), (.155, .10)], (1.4, b + 2.48, -.5), dark, 14)]
    q += [box((1.05, .95, 1.05), (3.6, b + .62, -1.2), white, .025, seg=2), box((1.12, .10, 1.12), (3.6, b + .10, -1.2), dark, .01), box((.95, .10, .95), (3.6, b + 1.13, -1.2), tin, .02)] + [box((.84, .02, .06), (3.6, b + .32 + i * .075, -.665), white, .004, R(28, 'X')) for i in range(9)] + [box((.50, .40, .40), (2.5, b + .45, -1.2), tin, .01), tube([(4.12, b + .25, -1.2), (4.5, b + .06, -1.6), (4.6, b + .06, -2.6)], .016, dark, 6, .06, 2)]
    q += [tube([(-1.7, b + 2.4, -1.0), (-1.7, b + 4.6, -1.0)], .022, tin, 6)] + [tube([(-1.7 - a, b + h, -1.0), (-1.7 + a, b + h, -1.0)], .008, tin, 5) for a, h in ((.55, 4.5), (.45, 4.3), (.35, 4.1))] + [box((.62, 1.9, .04), (-1.0, b + 1.0, -1.42), door, .006)]
    # its side and its back: a gutter pipe, the meter and its pipe, two frames with last year's posters, the way up
    q += [box((.9, 1.25, .03), (W / 2 + .015, 1.85, z), c, .004) for z, c in ((-1.2, cloth('bill1', (.30, .10, .05))), (.4, cloth('bill2', (.07, .12, .20))))] + [box((.03, 1.25, .9), (W / 2 + .02, 1.85, z), m, .004) for z, m in ((-1.2, 'bill1'), (.4, 'bill2'))]; q = [o for o in q if not (o.dimensions.x > .85 and o.dimensions.x < .95 and abs(o.dimensions.y - .03) < .002)]
    for z in (-1.2, .4): q += [box((.05, 1.35, .05), (W / 2 + .03, 1.85, z + s * .47), wood, .004) for s in sides] + [box((.05, .05, .99), (W / 2 + .03, 1.85 + s * .65, z), wood, .004) for s in sides] + [box((.012, .5, .62), (W / 2 + .042, 1.95, z + .02), note, 0)]
    q += [box((.30, .44, .16), (-3.6, 1.6, -D / 2 - .08), white, .012), turned([(0, 0), (.10, 0), (.10, .10), (.06, .13), (0, .13)], (-3.6, 1.62, -D / 2 - .16), pane, 14, 'z'), tube([(-3.6, 1.82, -D / 2 - .06), (-3.6, H + .4, -D / 2 - .06)], .022, tin, 6), tube([(-5.8, H + .1, -D / 2 - .10), (-5.8, .5, -D / 2 - .10), (-5.8, .32, -D / 2 - .30)], .045, tin, 8, .08, 2), box((.95, 2.0, .06), (1.2, 1.17, -D / 2 + .0), door, .006), box((1.1, .09, .1), (1.2, 2.22, -D / 2 - .01), white, .006)]
    q += [tube([(5.2 + s * .24, -.1, -D / 2 - .96), (5.2 + s * .24, H + 1.35, -D / 2 - .96), (5.2 + s * .24, H + 1.35, -D / 2 - .5), (5.2 + s * .24, H + .4, -D / 2 - .5)], .020, dark, 6) for s in sides] + [rod(.013, .48, (5.2, .30 + i * .30, -D / 2 - .96), dark, 6, 'x') for i in range(14)]
    q += [turned([(0, 0), (.17, 0), (.18, .06), (.18, 1.05), (.12, 1.18), (.04, 1.21), (.04, 1.32), (0, 1.32)], (-1.9 + i * .44, .1, -D / 2 - .32), white, 16) for i in range(2)]
    far = [box((W + 1.2, .34, D + 2.4), (0, -.01, .5), 'floor', 0), box((W, H, D), (0, H / 2 + .14, 0), 'wall', 0), box((6.4, 1.25, .04), (-1.9, 1.825, D / 2 + .005), 'pane', 0), box((1.0, 2.1, .05), (3.1, 1.2, D / 2 + .01), 'door', 0), box((1.8, 1.3, .06), (4.8, 1.86, D / 2 + .01), 'menu', 0), box((W + 1.86, .30, D + 2.6), (0, y + .14, .5), 'band', 0), box((W + 1.7, .02, D + 2.4), (0, y + .30, .5), 'roofing', 0), box((4, 2.3, 3.2), (0, b + 1.15, .2), 'upper', 0), box((4.6, .17, 3.9), (0, b + 2.4, .3), 'tin', 0), box((1.05, 1, 1.05), (3.6, b + .6, -1.2), 'white', 0), box((.3, 1.2, .3), (1.4, b + 3.0, -.5), 'dark', 0)] + [box((.09, H, .09), (s * 6.2, H / 2 + .1, 4.35), 'tin', 0) for s in sides]
    F.make('hut', q, (0, 0), 1280, far, room=dict(menu=1.5, floor=.6, roofing=.35, inside=.5, upper=.8, note=1.6, pane=.6, dark=.8), tight=.002)


# ---- the screen's tower, in pieces: a trestle (seven stand side by side), a bay of its clad back, an end wall, the black rim, the walk under the picture, the lamps over the painted side ----
def bent():
    m, i = timber('leg', 'y', ((.10, .078, .058), (.42, .34, .25))), black('iron', .5, rust=1.0); f = slab('foot', every=9); mz = timber('legz', 'z', ((.10, .078, .058), (.38, .30, .22))); q = [box((.62, 1.3, .62), (0, -.42, z), f, .03, seg=2) for z in (0, -3.1)]
    q += [beam((0, .1, 0), (0, 4.4, 0), (.26, .26), m), beam((0, .1, -3.1), (0, 4.4, -.95), (.20, .24), m), beam((0, 4.28, .16), (0, 4.28, -1.25), (.20, .26), mz)] + [beam((s * .12, 1.55, .20), (s * .12, 1.55, -2.65), (.05, .20), mz) for s in sides] + [beam((.0, 1.62, -.06), (.0, 3.9, -1.10), (.07, .16), m)]
    q += [box((.40, .30, .012), (0, .42, z + s * .135), i, .003) for z in (0,) for s in sides] + bolts([(a * .08, .36 + b * .12, .16) for a in sides for b in (0, 1)] + [(s * .15, 1.55, z) for s in ()for z in ()], i, .018) + [rod(.022, .34, (0, 1.55, z), i, 8, 'x') for z in (-.04, .04)] + [rod(.020, .34, (0, 1.55, -2.36), i, 8, 'x')]
    F.make('bent', q, (0, 1280), 512, [box((.26, 4.4, .26), (0, 2.2, 0), 'leg', 0), beam((0, .0, -3.1), (0, 4.4, -.95), (.20, .24), 'leg', 0), box((.2, .2, 2.8), (0, 1.55, -1.25), 'legz', 0)])


def clad():
    """3.84 m of the tower's back wall, 12.4 high, its face at z 0 looking to +z: tongued boards upright, battens over every joint of the sheets, two rails behind."""
    w = timber('board', 'y', ((.11, .080, .058), (.40, .315, .23)), painted=.55); t = alloy('flash', .8, .01, .4); n = 16; q = [box((3.84 / n - .006, 12.4, .032), (-1.92 + (i + .5) * 3.84 / n, 6.2 + .012 * math.sin(i * 5), -.018 + .005 * math.sin(i * 11)), w, .005, R(.10 * math.sin(i * 7), 'Y')) for i in range(n)]
    q += [box((.09, 12.4, .03), (-1.92, 6.2, .012), w, .005)] + [box((3.84, .05, .16), (0, 12.42, -.04), t, .006), box((3.84, .16, .012), (0, 12.32, .012), t, .003), box((3.84, .10, .05), (0, .03, .0), w, .005)]
    F.make('clad', q, (512, 1280), 512, [box((3.84, 12.4, .04), (0, 6.2, -.02), 'board', 0)], ground=False)


def end():
    """The tower's side, 1.24 deep and 12.4 high, seen from +x: sheets of tin on studs, half of them gone so that one sees the braces."""
    m, t = timber('stud', 'y', ((.10, .076, .056), (.40, .32, .23))), alloy('sheet_', 1.25, .01, .5); q = [box((.12, 12.4, .12), (0, 6.2, z), m, .008) for z in (-.56, 0, .56)] + [box((.10, .12, 1.2), (0, .06 + i * 2.46, 0), m, .008) for i in range(6)]
    for i in range(5): s = 1 if i % 2 else -1; q += [beam((-.02, .15 + i * 2.46, -s * .52), (-.02, 2.4 + i * 2.46, s * .52), (.05, .10), m)]
    for i, whole in enumerate((1, 1, 0, 1, 1)):
        if whole: q += [box((.012, 2.50, .60), (.068 + .004 * j, 1.26 + i * 2.46, -.30 + j * .60), t, .003, R(.5 * math.sin(i * 3 + j), 'X')) for j in range(2) if (i, j) != (3, 1)]
    F.make('end', q, (1280, 768), 512, [box((.12, 12.4, 1.2), (0, 6.2, 0), 'sheet_', 0)], ground=False)


def rim():
    """2 m of the black border round the picture, .5 wide, its face at z 0; and what is behind the picture is never seen."""
    b = coat('rim', .0, (.026, .025, .026), .7, .01, .12, chips=.25); t = alloy('drip', .7, .01); F.make('rim', [box((2, .5, .05), (0, .25, -.025), b, .006), box((2, .03, .11), (0, .515, -.02), t, .004), box((.05, .46, .012), (-.97, .25, .004), b, .003), *bolts([(x, y, .003) for x in (-.6, 0, .6) for y in (.07, .43)], t, .012)], (1536, 1280), 256, [box((2, .53, .06), (0, .26, -.03), 'rim', 0)], ground=False)


def walk():
    """3.84 m of the walk under the picture: planks on brackets, a rail before them."""
    w, i = timber('plank', 'x'), black('walkiron', .01, rust=1.1); q = [box((3.80, .045, .19), (.01 * math.sin(j * 4), 0, .14 + j * .205), w, .005, R(.2 * math.sin(j * 5), 'Y')) for j in range(4)]
    for x in (-1.85, 0): q += [box((.05, .06, .92), (x, -.05, .45), i, .005), beam((x, -.62, .02), (x, -.06, .84), (.045, .045), i), tube([(x, -.05, .90), (x, 1.02, .90)], .021, i, 6)]
    q += [tube([(-1.92, y, .90), (1.92, y, .90)], .019, i, 6) for y in (.55, 1.02)] + [box((3.84, .10, .012), (0, .08, .885), i, .003)]
    F.make('walk', q, (1792, 768), 256, [box((3.84, .05, .85), (0, 0, .45), 'plank', 0), box((3.84, .04, .03), (0, 1.02, .9), 'walkiron', 0), box((3.84, .04, .03), (0, .55, .9), 'walkiron', 0)], ground=False)


def flood():
    """A lamp on an arm that leans out from a wall and looks back at it: the wall at z 0."""
    i, w, l = black('arm', .01, rust=.7), coat('hood', .8, TEAL, .4, .01, .4), lens('lens', (.55, .52, .42)); q = [box((.16, .24, .02), (0, 0, .01), i, .004), tube([(0, 0, .02), (0, .10, .5), (0, .34, 1.25), (0, .30, 1.42)], .024, i, 7, .12, 3)]; M = T(P(0, .18, 1.46)) @ R(38, 'X'); prof = [(0, .20), (.06, .20), (.09, .12), (.25, -.08), (.26, -.10), (.245, -.10), (.08, .09), (0, .10)]
    q += [hk.lathe(prof, 20, w, M), hk.lathe([(.22, -.075), (0, -.06)][::-1], 16, l, M @ R(180, 'X') @ T((0, 0, .13)))]; F.make('flood', q, (1792, 1280), 256, [beam((0, 0, .02), (0, .3, 1.4), (.05, .05), 'arm', 0), hk.lathe([(0, .20), (.26, -.10)], 7, w, M)], ground=False)


# ---- the sign by the road: two columns of steel, a box for the name, the white board with its rails and loose letters under it. Its face at z .2, both sides alike ----
def sign():
    p, iron = coat('column', .9, TEAL, .5, 1.6), black('signiron', .01, rust=.9); name = words('moon', [('MOONRISE', 0, -.54, 1.08)], 9.2, 1.9, 2048); say = words('say', [('TONIGHT', -.9, .35, .52), ('THE ROAD HO E', 0, -.73, .52)], 7, 2.3, 2048); say2 = words('say2', [('OPEN ALL YEAR', 0, .35, .52), ('BRING A FRIEND', 0, -.73, .52)], 7, 2.3, 2048)
    moon = coat('name', .62, TEAL, .45, .01, .35, marks=lambda k: [(k.mul(stamp(k, name, (0, 7.60), (9.2, 1.9)), k.step(-.02, .02, k.xyz()[1])), (.66, .57, .40))]); trim = coat('trimred', .7, CORAL, .5, .01, .4)
    def both(k): y = k.xyz()[1]; f = k.step(.02, -.02, y); return [(k.mul(stamp(k, say, (0, 4.85), (7, 2.3)), f), INK), (k.mul(stamp(k, say2, (0, 4.85), (7, 2.3)), k.less(f)), INK)]
    milk = coat('milk', .30, (.68, .65, .55), .35, .01, .35, chips=.3, marks=both); rail = alloy('rail', .4, .01); f = slab('signfoot', every=9)
    q = [box((.9, 1.0, .9), (s * 3.6, -.37, 0), f, .04, seg=2) for s in sides]
    for s in sides: q += [box((.30, 8.9, .026), (s * 3.6, 4.4, z), p, .005) for z in (-.14, .14)] + [box((.022, 8.9, .27), (s * 3.6, 4.4, 0), p, .003), box((.46, .03, .46), (s * 3.6, .15, 0), iron, .004), *bolts([(s * 3.6 + a * .18, .18, b * .18) for a in sides for b in sides], iron, .018, 'y')]
    q += [beam((-3.5, 1.0, 0), (3.5, 3.3, 0), (.035, .035), iron), beam((-3.5, 3.3, 0), (3.5, 1.0, 0), (.035, .035), iron), box((9.4, 2.0, .36), (0, 7.6, 0), moon, .012), box((9.7, .16, .44), (0, 8.68, 0), trim, .02), box((9.7, .14, .44), (0, 6.53, 0), trim, .02)] + [box((.14, 2.2, .44), (s * 4.78, 7.6, 0), trim, .02) for s in sides]
    q += [box((.012, 1.9, .004), (-4.7 + i * 1.88, 7.6, z * .182), rail, .001) for i in (1, 2, 3, 4) for z in sides]
    q += [box((7.0, 2.3, .28), (0, 4.85, 0), milk, .006)] + [box((7.16, .09, .36), (0, 4.85 + s * 1.16, 0), rail, .01) for s in sides] + [box((.09, 2.4, .36), (s * 3.54, 4.85, 0), rail, .01) for s in sides] + [box((6.95, .022, .022), (0, y, z * .150), rail, .003) for y in (4.06, 4.70, 5.14, 5.78) for z in sides] + [box((.012, 2.2, .006), (x, 4.85, z * .142), rail, .001) for x in (-1.75, 0, 1.75) for z in sides]
    q += [tube([(4.7, 6.6, 0), (4.5, 5.6, .05), (3.75, 5.2, .05), (3.70, 1.2, .16), (3.70, .1, .16)], .02, iron, 6, .1, 2), box((.26, .36, .14), (3.72, 1.5, .24), iron, .01)]
    F.make('sign', q, (1280, 0), 768, [box((.30, 8.9, .30), (s * 3.6, 4.4, 0), 'column', 0) for s in sides] + [box((9.7, 2.3, .40), (0, 7.6, 0), 'name', 0), box((7.1, 2.4, .32), (0, 4.85, 0), 'milk', 0)], room=dict(name=1.25, milk=1.4, signfoot=.5), tight=.002)
    q = [box((.40, .045, .055), (0, .52, 0), 'fallen', .004), *(box((.05, .52, .045), (x, .26, 0), 'fallen', .004) for x in (-.18, .18)), beam((-.17, .50, 0), (0, .16, 0), (.05, .045), 'fallen'), beam((.17, .50, 0), (0, .16, 0), (.05, .045), 'fallen')][1:]; coat('fallen', .2, INK, .5, .01, .6); F.make('letter_m', q, (1408, 1792), 128, 30, ground=False)


# ---- between every two cars: a post in a tin of concrete, its box, and the two speakers that hang on it with their cords ----
def speakers():
    p, c, t = coat('spost', .8, (.60, .55, .42), .45, .5), slab('stin', every=9), alloy('sbox', .5, .01); q = [turned([(0, -.10), (.23, -.10), (.235, .13), (.20, .16), (0, .165)], (0, 0, 0), c, 18), turned([(.036, .14), (.036, 1.20), (0, 1.20)], (0, 0, 0), p, 10), box((.20, .13, .11), (0, 1.12, 0), t, .014, seg=2), box((.34, .03, .05), (0, 1.045, 0), t, .006), turned([(0, 0), (.11, 0), (.10, .03), (.05, .09), (0, .11)], (0, 1.19, 0), coat('shat', .8, CORAL, .45, .01, .4), 14)]
    F.make('speakerpost', q, (1792, 1024), 256, [turned([(.23, -.10), (.21, .15), (0, .16)], (0, 0, 0), 'stin', 7), box((.07, 1.1, .07), (0, .65, 0), 'spost', 0), box((.20, .15, .11), (0, 1.12, 0), 'sbox', 0), turned([(.11, 0), (0, .11)], (0, 1.19, 0), 'shat', 6)])
    s, d, h = coat('speaker', .35, (.40, .41, .39), .35, .01, .35, metal=.6), black('grille', .01), rubber('cord', .01); q = [box((.165, .235, .085), (0, 0, 0), s, .022, seg=3), box((.150, .022, .10), (0, .10, 0), s, .008), box((.115, .125, .008), (0, .025, .042), d, .003)] + [box((.118, .007, .010), (0, -.030 + i * .0155, .046), s, .002) for i in range(8)] + [turned([(0, 0), (.020, 0), (.017, .022), (0, .024)], (0, -.082, .040), d, 12, 'z'), box((.13, .012, .05), (0, .128, -.045), s, .004), box((.13, .06, .010), (0, .10, -.068), s, .003)]
    q += [tube([(-.05, -.115, .0), (-.055, -.20, .012), (-.03, -.33, .02), (.03, -.40, .0), (.085, -.34, -.03), (.10, -.18, -.055), (.105, -.02, -.06)], .0065, h, 5, .05, 3)]; F.make('speaker', q, (1280, 1280), 256, [box((.165, .235, .085), (0, 0, 0), 'speaker', 0)], ground=False)


# ---- 2.4 m of the board fence, two of them: a post at its left end, two rails behind, boards of all lengths, some gone ----
def fence():
    w, r = timber('picket', 'y', ((.12, .088, .064), (.42, .335, .245)), painted=.72), timber('railwood', 'x', ((.10, .078, .058), (.36, .29, .21)))
    for n, gone, at in (('fence_a', (), (1024, 1280)), ('fence_b', (3, 8), (1024, 1536))):
        s = 3 if n == 'fence_a' else 8; q = [box((.11, 2.15, .11), (-1.2, .85, -.07), 'picketpost', .008)] + [box((2.42, .09, .042), (0, y, -.035), r, .005, R(.6 * math.sin(s + y * 9), 'Y')) for y in (.38, 1.55)]; timber('picketpost', 'y', ((.10, .078, .058), (.36, .29, .21)))
        for i in range(12):
            if i in gone: continue
            h = 1.86 + .07 * math.sin(i * 5 * s); q += [box((.178, h, .021), (-1.1 + i * .2, h / 2 - .06 + .02 * math.sin(i * 3 + s), .004 * math.sin(i * 9)), w, .004, R(1.1 * math.sin(i * 7 + s), 'Y'))]
        F.make(n, q, at, 256, [box((.375, 1.86 + .06 * math.sin(i * 4 + s), .024), (-1.0 + i * .4, .87 + .03 * math.sin(i * 4 + s), 0), 'picket', 0) for i in range(6) if i * 2 + 1 not in gone])


# ---- what the wind has left by the walls ----
def litter():
    a, b, k_ = cloth('cup', (.62, .58, .48)), cloth('corn', (.50, .08, .05)), cloth('paper', (.55, .50, .40)); q = []
    for i in range(9):
        x, z, t = .62 * math.sin(i * 2.4) * (.3 + .08 * i), .5 * math.cos(i * 2.4) * (.3 + .08 * i), R(i * 47, 'Z')
        if i % 3 == 0: q.append(hk.lathe([(0, 0), (.028, 0), (.042, .11), (.038, .11), (.026, .008), (0, .008)], 9, a, T(P(x, .040, z)) @ t @ R(88, 'X')))
        elif i % 3 == 1: q.append(box((.13, .055, .17), (x, .025, z), b, .006, t))
        else: q.append(box((.21, .004, .15), (x, .010 + .004 * (i % 2), z), k_, 0, t @ R(4, 'X')))
    F.make('litter', q, (1280, 1536), 256, 12)


def tuft():
    """Dry grass at the foot of a wall: blades of two triangles, seen from both sides."""
    k = Look('straw'); z = k.xyz()[2]; k.out(k.shade(k.mix((.20, .125, .055), (.56, .43, .22), k.step(0, .34, z)), k.add(.6, k.mul(k.part(), .6))), .85, 0.0, None, .001); vs, fs = [], []
    for i in range(46):
        a, d, h, l = i * 2.39996, .15 * (i / 46) ** .6, .16 + .22 * abs(math.sin(i * 12.9)), .05 + .16 * abs(math.sin(i * 4.1)); c, t = math.cos(a), math.sin(a); n = len(vs)
        vs += [(c * d - t * .007, t * d + c * .007, 0), (c * d + t * .007, t * d - c * .007, 0), (c * (d + l * .45) + t * .004, t * (d + l * .45) - c * .004, h * .7), (c * (d + l * .45) - t * .004, t * (d + l * .45) + c * .004, h * .7), (c * (d + l), t * (d + l), h)]; fs += [(n, n + 1, n + 2, n + 3), (n + 3, n + 2, n + 4), (n + 3, n + 2, n + 1, n), (n + 4, n + 2, n + 3)]
    F.make('tuft', [hk.mesh(vs, fs, 'straw')], (1536, 1536), 256, [hk.mesh(vs[:60], [f for f in fs if max(f) < 60], 'straw')])


for n, job in dict(tuft=tuft, hut=hut, bent=bent, clad=clad, end=end, rim=rim, walk=walk, flood=flood, sign=sign, speakers=speakers, fence=fence, litter=litter).items():
    if not ONLY or n in ONLY: job()
F.write()
