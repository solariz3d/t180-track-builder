# tools/blender/props_pits/pits.py: THE RACE CIRCUIT'S PIT BUILDING AND PIT WALL, in the lengths they repeat in, near and far, on one sheet of pictures. After photographs of the old pits at Reims and of
# working pit lanes. app/home/world/areas/circuit_pits/pits.js stands them.
#   node tools/hub-assets.cjs props_pits        writes pits.glb, pits_c.dds, pits_n.dds and gear's three        (with HUB_LOOK=<folder> also the sheets as .png, for the eye)
# The frame is that place's own: x along the lane, y up, z into the building with the garages' front at 0, which looks to -z. A bay is 7 m wide, its middle at x 0. What the code still makes there: the glass
# (its rooms light up by night), the lamps, the numbers.
#   front . inside (one garage's walls, ceiling, floor; the row's paint is the band round its walls) . back . roof . pitwall (5.75 m of it; the row's paint is on the low barrier's block), pitfence on it (it throws no shadow: a set of its own) . endwall . pitgate . shutter
import os, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _looks import *

hk.reset(); F = Family(hk.args()[0], 'pits'); ONLY = os.environ.get('HUB_ONLY', '').split()
BAY, DEEP, FIRST, SILL, HEAD, VALLEY, RIDGE, EAVE = 7.0, 18.0, 4.7, 5.5, 7.35, 7.72, 8.52, -1.3
BACK, E = DEEP + 2.4, -BAY / 2
TEAL, ORANGE, CREAM, BONE, OCHRE = (.045, .215, .205), (.50, .150, .035), (.60, .505, .365), (.56, .52, .44), (.52, .275, .055)
between = lambda k, v, a, b, e=.012: k.mul(k.step(a - e, a + e, v), k.step(b + e, b - e, v))


# ---- the face to the lane: the pier with its painted foot, the beam and the gallery's edge over the door, the gallery's rail, the wall and the window frames that stand back behind it ----
def front():
    runs = lambda top, deep: lambda k: k.mul(k.step(top - deep, top, k.xyz()[2]), k.step(.42, .66, k.noise(1, 5, k.at((4.5, 4.5, .25)))))
    pier = cast('pier', band=lambda k: k.step(1.115, 1.10, k.xyz()[2]), paint=TEAL, foot=.7, wet=runs(4.4, 2.6)); beam = cast('beam', boards='x', foot=.01, wet=runs(4.75, .5)); edge = cast('edge', (.40, .365, .31), None, band=lambda k: between(k, k.xyz()[2], 4.42, 4.56), paint=ORANGE, foot=.01, wet=runs(4.72, .34))
    wall = cast('low', (.42, .37, .30), None, band=lambda k: 1.0, paint=CREAM, foot=.01); bone = coat('rail', .75, BONE, .5, .01, .35); frame = black('frame', .01, rust=.25); door = coat('door', .55, TEAL, .4, .01, .3); pipe = coat('pipe', 1.1, (.30, .115, .06), .6, 1.2); trim = alloy('trim', .3, .01)
    q = [box((1.0, 4.4, .70), (E, 2.2, .35), pier, .035, seg=2), box((1.06, .10, .78), (E, .05, .35), pier, .02), box((BAY - 1.0, .40, .40), (0, 4.20, .30), beam, .025), box((BAY - 1.0, .05, .10), (0, 4.02, .06), beam, .008)]
    q += [box((BAY - .012, .30, .62), (0, 4.55, .15), edge, .018), box((BAY, .028, .05), (0, 4.386, -.12), edge, .004), box((BAY, .02, 1.6), (0, 4.695, 1.2), edge, .004)]
    # rain comes down from the valley of the roof: a pipe with its hoppers and straps, let go at the foot
    q += [tube([(E + .34, 4.38, -.06), (E + .34, .22, -.06), (E + .34, .10, -.20)], .048, pipe, 9, .06, 3)] + [rod(.060, .07, (E + .34, y, -.06), pipe, 9) for y in (4.3, 2.95, 1.5)] + [box((.16, .025, .03), (E + .34, y, -.015), pipe, .003) for y in (3.6, 2.2, .8)]
    # the struts that hold the eave, each in a shoe on the slab
    for z1, r in ((EAVE + .35, .058), (1.5, .046)): q += [tube([(E, FIRST + .05, .12), (E, VALLEY - .10, z1)], r, bone, 9)]
    q += [box((.26, .02, .26), (E, FIRST + .015, .13), trim, .003), box((.022, .20, .20), (E, FIRST + .11, .13), bone, .004)] + [rod(.013, .07, (E, FIRST + .12, .13), trim, 6, 'x')]
    # the rail: three pipes through posts
    q += [tube([(E, y, .05), (0, y, .05), (-E, y, .05)], r, bone, 7) for y, r in ((5.05, .017), (5.38, .017), (5.72, .028))] + [box((.045, 1.0, .045), (x, FIRST + .5, .05), bone, .005) for x in (E, E + BAY / 3, E + 2 * BAY / 3)] + [box((.13, .015, .13), (x, FIRST + .01, .05), trim, .003) for x in (E, E + BAY / 3, E + 2 * BAY / 3)]
    # behind it: a low wall, five frames, a sill and a head, a door with a pane in it
    q += [box((BAY, SILL - FIRST, .12), (0, (SILL + FIRST) / 2, 1.95), wall, .008), box((BAY, .20, .16), (0, HEAD + .10, 1.95), wall, .012), box((BAY, .05, .24), (0, SILL + .02, 1.90), trim, .006)] + [box((.065, HEAD - SILL, .13), (E + .05 + i * 1.38, (HEAD + SILL) / 2, 1.93), frame, .006) for i in range(5)] + [box((BAY, .055, .11), (0, y, 1.93), frame, .006) for y in (SILL + .07, 6.85, HEAD - .03)]
    q += [box((1.06, 2.24, .13), (2.75, FIRST + 1.12, 1.90), frame, .008)] + [box((w, h, .05), (2.75 + x, FIRST + y, 1.825), door, .006) for x, y, w, h in ((0, .52, .94, 1.0), (0, 2.03, .94, .20), (-.36, 1.48, .20, .94), (.36, 1.48, .20, .94))] + [box((.72, .72, .014), (2.75, FIRST + .52, 1.798), door, .010), box((.03, .13, .05), (2.36, FIRST + 1.02, 1.78), trim, .006), rod(.012, .11, (2.41, FIRST + 1.04, 1.76), trim, 7, 'x')]
    # what a pier carries: a lamp in a cage, a box of switches, a hook with an air hose on it
    q += [box((.16, .24, .10), (E - .22, 2.95, -.04), frame, .01), rod(.055, .20, (E - .22, 2.80, -.10), trim, 10), box((.24, .34, .10), (E - .24, 1.72, -.045), trim, .012, seg=2), box((.18, .26, .012), (E - .24, 1.72, -.10), trim, .004), tube([(E - .24, 1.90, -.04), (E - .24, 2.84, -.04)], .013, trim, 6)]
    hose = rubber('airhose', .4); q += [tube([(E - .18 + .15 * math.cos(a) * (1 + .05 * n), 1.22 + .19 * math.sin(a) * (1 + .05 * n) - .03, -.045 - .018 * n) for n in range(3) for a in [i * math.tau / 12 for i in range(13)]], .013, hose, 5), box((.05, .05, .10), (E - .18, 1.40, -.05), trim, .008)]
    far = [box((1.0, 4.4, .70), (E, 2.2, .35), 'pier', 0), box((BAY, .60, .66), (0, 4.40, .17), 'edge', 0), box((BAY, .02, 1.6), (0, 4.695, 1.2), 'edge', 0), box((BAY, SILL - FIRST, .12), (0, (SILL + FIRST) / 2, 1.95), 'low', 0), box((BAY, .20, .16), (0, HEAD + .10, 1.95), 'low', 0), box((.95, 2.15, .08), (2.75, FIRST + 1.08, 1.86), 'door', 0), box((BAY, .06, .05), (0, 5.72, .05), 'rail', 0), box((BAY, .05, .04), (0, 5.2, .05), 'rail', 0), tube([(E, FIRST, .12), (E, VALLEY - .1, EAVE + .35)], .07, 'rail', 4)] + [box((.08, HEAD - SILL, .1), (E + .05 + i * 1.38, 6.42, 1.93), 'frame', 0) for i in range(5)]
    F.make('front', q, (0, 0), 1024, far, ground=False, tight=.002, room=dict(pier=1.7, edge=1.25, beam=1.1, rail=.8, trim=.8, airhose=.6, low=.9))


# ---- one garage inside: two walls of blocks painted to the shoulder in the row's colour, a floor, a ceiling between joists with its pipes ----
def inside():
    w = cast('blocks', (.40, .365, .31), None, band=lambda k: k.step(1.32, 1.305, k.xyz()[2]), foot=.5, soot=.55, blocks=True, room=True)
    c = cast('soffit', (.25, .23, .20), 'z', foot=.01, soot=.4, room=True); fl = floor('shopfloor'); pipe = coat('conduit', .5, (.36, .35, .32), .5, .01, .2); a = 3.40; z0, z1 = .72, DEEP - .62; m = (z0 + z1) / 2; L = z1 - z0
    q = [box((6.80, .02, DEEP - .1), (0, .008, DEEP / 2), fl, 0), box((6.8, .02, L), (0, 4.39, m), c, 0)] + [box((6.8, .20, .16), (0, 4.29, z0 + .9 + i * 1.95), c, .012) for i in range(9)]
    for s in sides:
        q += [box((.02, 4.4, L), (s * a, 2.2, m), w, 0), box((.022, .07, L), (s * (a - .016), .035, m), w, .004), box((.016, .035, L), (s * (a - .014), 1.32, m), pipe, .003)] + [box((.10, 4.2, .30), (s * (a - .05), 2.1, z), w, .015) for z in (6.4, 12.2)]
        q += [tube([(s * (a - .05), .55, z0 + 2.1), (s * (a - .05), 3.9, z0 + 2.1), (s * (a - .05), 4.06, z0 + 2.4), (s * (a - .05), 4.06, z1 - .3)], .018, pipe, 6, .10, 3)] + [box((.05, .11, .08), (s * (a - .04), y, z0 + 2.1), pipe, .008) for y in (.55, 1.55)]
    F.make('inside', q, (1024, 0), 1024, [box((6.8, .02, DEEP - .1), (0, .008, DEEP / 2), 'shopfloor', 0), box((6.8, .02, L), (0, 4.38, m), 'soffit', 0)] + [box((.02, 4.4, L), (s * a, 2.2, m), 'blocks', 0) for s in sides], ground=False, tight=.002)


# ---- the side to the paddock: painted blocks, a strip of high windows, a door, the gallery on its posts ----
def back():
    wall = cast('rear', (.42, .37, .30), None, band=lambda k: 1.0, paint=CREAM, foot=.01, wet=lambda k: k.mul(k.step(6.4, 7.7, k.xyz()[2]), k.step(.46, .66, k.noise(1, 5, k.at((5, 5, .25)))))); slab = cast('reardeck', boards='x', foot=.01, wet=lambda k: k.step(4.45, 4.72, k.xyz()[2])); pier = cast('rearpier', foot=1.2); frame = black('rearframe', .01, rust=.3); door = coat('reardoor', .6, TEAL, .4, .01, .3); bone = coat('rearpost', 1.0, BONE, .5, 1.0)
    z = DEEP - .1; q = [box((BAY, VALLEY - FIRST + .05, .12), (0, (VALLEY + FIRST) / 2 + .02, z), wall, .004), plate([(-3.4, VALLEY), (3.4, VALLEY), (0, RIDGE - .1)], .12, wall, 0, axis='z', at=z), box((1.0, 4.4, .6), (E, 2.2, DEEP - .3), pier, .03, seg=2), box((BAY - 1, .40, .30), (0, 4.20, DEEP - .25), slab, .02), box((BAY, .22, 2.4), (0, 4.59, DEEP + 1.2), slab, .018)]
    q += [box((5.2, .06, .10), (-.5, y, DEEP - .02), frame, .006) for y in (5.87, 6.97)] + [box((.06, 1.10, .10), (-3.07 + i * 1.03, 6.42, DEEP - .02), frame, .006) for i in range(6)] + [box((5.36, .05, .16), (-.5, 5.82, DEEP), slab, .008)]
    q += [box((1.06, 2.24, .08), (2.75, FIRST + 1.12, DEEP - .03), frame, .008), box((.92, 2.12, .05), (2.75, FIRST + 1.06, DEEP + .01), door, .006), box((.70, .70, .014), (2.75, FIRST + .56, DEEP + .04), door, .01), box((.70, .80, .014), (2.75, FIRST + 1.50, DEEP + .04), door, .01), rod(.012, .11, (2.40, FIRST + 1.04, DEEP + .08), frame, 7, 'x')]
    q += [box((.15, 4.46, .15), (E, 2.23, BACK - .2), bone, .012), box((.34, .02, .34), (E, .012, BACK - .2), frame, .003), tube([(E, 3.7, BACK - .2), (E, 4.46, DEEP + 1.2)], .044, bone, 8), box((.30, .02, .24), (E, 4.47, BACK - .2), frame, .003)]
    F.make('back', q, (0, 1024), 640, [box((BAY, VALLEY - FIRST + .4, .12), (0, (VALLEY + FIRST) / 2 + .2, z), 'rear', 0), box((1.0, 4.4, .6), (E, 2.2, DEEP - .3), 'rearpier', 0), box((BAY, .40, .30), (0, 4.20, DEEP - .25), 'reardeck', 0), box((BAY, .22, 2.4), (0, 4.59, DEEP + 1.2), 'reardeck', 0), box((.92, 2.12, .05), (2.75, FIRST + 1.06, DEEP + .01), 'reardoor', 0), box((.15, 4.46, .15), (E, 2.23, BACK - .2), 'rearpost', 0)], ground=False, tight=.003)


# ---- its fold of the roof: tin with a wave in it, boards beneath between the rafters, a painted board along either end that makes the building's long zigzag ----
def roof():
    tin = iron('tin', .75, along='x'); wood = timber('lining', 'z', ((.30, .22, .145), (.52, .42, .29)), marks=None); raft = timber('rafter', 'z', ((.20, .135, .085), (.36, .26, .17))); board = coat('fascia', .45, OCHRE, .55, .01, .3); gut = alloy('gutter', .8, .01)
    tilt = math.degrees(math.atan2(RIDGE - VALLEY, BAY / 2)); slope = math.hypot(RIDGE - VALLEY, BAY / 2); at = lambda x, z: RIDGE - abs(x) * (RIDGE - VALLEY) / (BAY / 2) - 0.0; z0, z1 = EAVE, BACK + .4; q = []
    for s in sides:
        n = 4; run = (z1 - z0) / n; ends = sorted((s * .02, s * BAY / 2))
        for i in range(n): q.append(ribbed(*ends, z0 - .05 + i * run, z0 + (i + 1) * run + .06, .035 + .006 * (n - i), tin, .19, .026, axis='x', slope=at))
        m = 12
        for i in range(m): u = (i + .5) / m * slope; q.append(box((slope / m - .006, .016, z1 - z0), (s * u * math.cos(math.radians(tilt)), RIDGE - u * math.sin(math.radians(tilt)) - .055, (z0 + z1) / 2), wood, .002, R(s * tilt, 'Y')))
        for u in (.9, 2.3): q.append(box((.07, .15, z1 - z0 - .06), (s * u, at(u, 0) - .145, (z0 + z1) / 2), raft, .006, R(s * tilt, 'Y')))
        for z in (z0 - .03, z1 + .03): q.append(box((slope + .04, .23, .042), (s * BAY / 4, (RIDGE + VALLEY) / 2 - .055, z), board, .008, R(s * tilt, 'Y')))
    q += [tube([(0, RIDGE + .05, z0 - .04), (0, RIDGE + .05, z1 + .04)], .075, gut, 8)] + [box((.22, .02, z1 - z0), (E, VALLEY + .012, (z0 + z1) / 2), gut, .004)] + [box((.13, .20, .05), (x, y, z0 - .055), gut, .006) for x, y in ((0, RIDGE - .06), (E, VALLEY - .06))]
    f = [plate([(-BAY / 2, VALLEY - .08), (0, RIDGE - .08), (BAY / 2, VALLEY - .08), (BAY / 2, VALLEY), (0, RIDGE), (-BAY / 2, VALLEY)], z1 - z0, 'lining', 0, axis='z', at=(z0 + z1) / 2)] + [box((slope + .04, .23, .045), (s * BAY / 4, (RIDGE + VALLEY) / 2 - .055, z), 'fascia', 0, R(s * tilt, 'Y')) for s in sides for z in (z0 - .03, z1 + .03)] + [box((slope, .02, z1 - z0), (s * BAY / 4, (RIDGE + VALLEY) / 2 + .03, (z0 + z1) / 2), 'tin', 0, R(s * tilt, 'Y')) for s in sides]
    F.make('roof', q, (640, 1024), 768, f, ground=False, tight=.002, room=dict(lining=1.15, tin=.8, fascia=1.6, rafter=.6))


# ---- the pit wall: 5.75 m of concrete with its painted band, a coping, the platform the signallers stand on, the low barrier to the lane; the fence that leans out over the track's verge ----
def pitwall():
    L, z = 5.75, 9.5; z2 = 12.5 - .2; white = (.60, .585, .53)
    face = cast('barrier', (.38, .345, .285), 'x', band=lambda k: k.mul(between(k, k.xyz()[2], .42, 1.04), k.step(-9.6, -9.55, k.xyz()[1])), paint=white, foot=.5, wet=lambda k: k.mul(k.step(.55, 1.3, k.xyz()[2]), k.step(.48, .70, k.noise(1, 5, k.at((4, 4, .4)))), .8), soot=.35)
    cope = cast('cope', (.42, .37, .30), None, band=lambda k: 1.0, paint=OCHRE, foot=.01); deck = cast('platform', (.40, .365, .31), None, band=lambda k: k.step(-11.12, -11.14, k.xyz()[1]), paint=(.52, .34, .05), foot=.4); low = cast('lowwall', (.40, .365, .31), None, band=lambda k: k.mul(between(k, k.xyz()[2], .34, .67), k.step(2.75, 2.73, k.do('ABSOLUTE', k.xyz()[0]))), foot=.35, soot=.5); steel = alloy('fence', .9, .01, .25); g = black('joint', .3)
    q = [box((L - .02, 1.27, .25), (0, .635, z + .125), face, .022, seg=2), box((L - .006, .10, .33), (0, 1.31, z + .125), cope, .028, seg=2), box((.02, 1.24, .20), (-L / 2, .62, z + .125), g, 0), box((L - .012, .35, 1.5), (0, .175, z + 1.0), deck, .02), box((L - .02, .65, .22), (0, .325, z2), low, .030, seg=2), box((.02, .60, .16), (-L / 2, .30, z2), g, 0)] + [box((.10, .06, .03), (x, .06, z + .005), g, .004) for x in (-1.4, 1.5)]
    x = 0.0; f = [box((.085, 1.72, .085), (x, 2.21, z + .12), steel, .008), box((.20, .02, .20), (x, 1.37, z + .12), steel, .003), tube([(x, 3.05, z + .12), (x, 3.52, z - .36)], .034, steel, 7)] + [rod(.010, .05, (x + a * .07, 1.39, z + .12 + b * .07), steel, 6) for a in sides for b in sides]
    f += [tube([(-L / 2, y, z + d), (0, y, z + d), (L / 2, y, z + d)], t, steel, 5) for y, d, t in ((1.95, .12, .013), (2.25, .12, .013), (2.55, .12, .013), (2.85, .12, .013), (3.05, .1, .026), (3.27, -.13, .013), (3.48, -.35, .026))]
    F.make('pitwall', q, (1408, 1024), 640, [box((L, 1.36, .28), (0, .68, z + .125), 'barrier', 0), box((L, .02, .33), (0, 1.365, z + .125), 'cope', 0), box((L, .35, 1.5), (0, .175, z + 1.0), 'platform', 0), box((L, .65, .22), (0, .325, z2), 'lowwall', 0)], room=dict(barrier=1.5, lowwall=1.3, joint=.4))
    F.make('pitfence', f, (384, 1664), 256, [box((.09, 1.72, .09), (x, 2.21, z + .12), 'fence', 0), box((L, .05, .05), (0, 3.05, z + .1), 'fence', 0), box((L, .05, .05), (0, 3.48, z - .35), 'fence', 0), box((L, .025, .025), (0, 2.25, z + .12), 'fence', 0)], ground=False)
    o = coat('orange', .9, ORANGE, .5, .5); e = cast('gateend', (.38, .345, .285), 'x', band=lambda k: between(k, k.xyz()[2], .30, 1.04), paint=ORANGE, foot=.5); z = 9.62
    q = [tube([(-.95, y, z), (.95, y, z)], .032, o, 8) for y in (.18, 1.27)] + [tube([(-.93 + i * .372, .18, z), (-.93 + i * .372, 1.27, z)], .020, o, 7) for i in range(6)] + [tube([(-.93, .22, z), (.93, 1.23, z)], .016, o, 6)] + [box((.20, 1.30, .28), (s * 1.12, .65, z + .005), e, .02, seg=2) for s in sides] + [rod(.030, .16, (-.98, y, z), steel, 8) for y in (.35, 1.1)] + [box((.10, .05, .09), (.98, .75, z), steel, .01)]
    q += [tube([(-1.02, y, 9.5 + d), (1.02, y, 9.5 + d)], t, steel, 5) for y, d, t in ((1.95, .12, .013), (2.25, .12, .013), (2.55, .12, .013), (2.85, .12, .013), (3.05, .1, .026), (3.27, -.13, .013), (3.48, -.35, .026))] + [box((.05, .35, 1.5), (s * 1.02, .175, 10.5), steel, .006) for s in sides]
    F.make('pitgate', q, (1792, 1664), 256, [box((1.9, .06, .05), (0, y, z), 'orange', 0) for y in (.18, 1.27)] + [box((.20, 1.30, .28), (s * 1.12, .65, z), 'gateend', 0) for s in sides] + [box((2.04, .05, .05), (0, 3.05, 9.6), 'fence', 0)])


# ---- a garage's door, 6 by 4 m, of narrow slats rolled down from a drum, in the row's paint; its face looks to -z at z 0 ----
def shutter():
    s, d, t = coat('slats', .62, foot=.8, dust=.55, marks=lambda k: [(k.mul(k.step(.60, .74, k.noise(2.4, 6)), k.step(1.5, .3, k.xyz()[2]), .55), (.045, .038, .032))]), black('doorfoot', .4), alloy('doorrail', .6, .5); n = 26; h = 3.92 / n; q = []
    for i in range(n): y = .08 + (i + .5) * h; q.append(box((5.96, h - .012, .030), (.004 * math.sin(i * 5), y, .012 + .004 * math.sin(i * 2.3)), s, .011))
    q += [box((5.96, 3.9, .012), (0, 2.02, .030), d, 0), box((5.98, .11, .075), (0, .062, .008), d, .012, seg=2), box((.42, .05, .05), (0, .60, -.022), t, .012, seg=2), box((.10, .16, .02), (.95, .62, -.012), t, .004)] + [box((.085, 4.0, .13), (k * 3.02, 2.0, .01), t, .012) for k in sides]
    F.make('shutter', q, (1408, 1664), 384, [box((5.98, 3.98, .06), (0, 2.0, .01), 'slats', 0)], room=dict(doorfoot=.4))


# ---- the end one meets on the way in: a blind wall, a blue-green field on it for the word (the code writes that). Its face looks to -x at x 0, z from the building's front ----
def endwall():
    field = lambda k: k.mul(between(k, k.xyz()[2], .9, 3.9), between(k, k.xyz()[1], -14.5, -3.5))
    c = cast('end', band=field, paint=TEAL, foot=.9, wet=lambda k: k.mul(k.step(2.2, 4.4, k.xyz()[2]), k.step(.42, .66, k.noise(1, 5, k.at((4.5, 4.5, .25)))))); u = cast('endup', (.42, .37, .30), None, band=lambda k: 1.0, paint=CREAM, foot=.01); q = [box((.30, 4.4, DEEP - 1.2), (.15, 2.2, DEEP / 2), c, .03, seg=2), box((.25, VALLEY - FIRST + .05, DEEP - 1.9), (.3, (VALLEY + FIRST) / 2, DEEP / 2 + .95), u, .01), box((.36, .10, DEEP - 1.2), (.15, .05, DEEP / 2), c, .02)]
    F.make('endwall', q, (0, 1664), 384, [box((.30, 4.4, DEEP - 1.2), (.15, 2.2, DEEP / 2), 'end', 0), box((.25, 3.0, DEEP - 1.9), (.3, 6.2, DEEP / 2 + .95), 'endup', 0)], ground=False)


for n, job in dict(endwall=endwall, front=front, inside=inside, back=back, roof=roof, pitwall=pitwall, shutter=shutter).items():
    if not ONLY or n in ONLY: job()
F.write()
