# tools/blender/props_stop/stop.py: WHAT STANDS AT A FILLING STOP, near and far, on one sheet of pictures, after photographs of real ones. app/home/world/props/stop.js stands them.
#   node tools/hub-assets.cjs props_stop        writes stop.glb, stop_c.dds, stop_n.dds        (with HUB_LOOK=<folder> also the sheet as .png, for the eye)
# Of these only what a row calls paint takes its colour: a pump's cap and stripe, an ice box's band, the edge of a roof, a post.
import os, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _hands import *

hk.reset(); F = Family(hk.args()[0], 'stop'); ONLY = os.environ.get('HUB_ONLY', '').split()
INK, RED, WHITE = (.03, .028, .027), (.42, .035, .022), (.66, .65, .60)


# ---- the pump of the seventies: a cabinet, a neck one sees through to the works, a wider head with silver sides and two counters, two hoses at its right ----
def pump():
    body = coat('enamel', .6, WHITE, foot=.5); cap = coat('cap', .45, foot=0.01); steel, dark, hose = alloy('trim', foot=.4), black('works', oil=.4), rubber('hose', .3)
    im = words('face', [('THIS SALE', -.22, .150, .026), ('GALLONS', -.22, .028, .026), ('PRICE PER GALLON', -.20, -.086, .016), ('$', -.405, .078, .045), ('REGULAR', .27, .130, .040), ('LEADED FUEL', .27, .095, .018), (.12, .070, .42, .074), ('STOP ENGINE', .27, .030, .020), ('NO SMOKING', .27, -.002, .020), (-.42, -.178, .42, -.174)], .88, .40, 1024)
    num = words('count', [('0 7 4 2', -.20, .073, .052), ('1 3 8 6', -.20, -.047, .052), ('5 3 9', -.20, -.146, .030)], .88, .40, 1024)
    face = coat('face', .3, (.70, .69, .64), .30, .01, .2, chips=.3, marks=lambda k: [(stamp(k, im, (0, 1.30), (.88, .40)), INK)]); count = coat('count', 0.0, INK, .22, .01, .15, chips=0.0, marks=lambda k: [(stamp(k, num, (0, 1.30), (.88, .40)), (.75, .74, .68))])
    q = [box((.88, .09, .48), (0, .045, 0), dark), box((.78, .80, .44), (0, .49, 0), body, .014, seg=2), box((.60, .13, .30), (0, .94, 0), dark), box((.84, .025, .48), (0, .895, 0), steel, .004), box((.96, .035, .54), (0, 1.012, 0), steel, .005)]
    q += [box((.92, .56, .47), (0, 1.31, 0), dark, .006), box((1.0, .17, .60), (0, 1.685, 0), cap, .022, seg=2)] + [box((.035, .60, .56), (s * .475, 1.315, 0), steel, .006) for s in sides]
    for s in sides:
        q += [box((.70, .66, .014), (0, .50, s * .223), body, .005), box((.79, .07, .012), (0, .845, s * .222), cap, .003), box((.045, .06, .014), (.27, .55, s * .234), steel, .004), box((.88, .42, .014), (0, 1.30, s * .243), face, .004)]
        q += [box((.70, .014, .012), (0, .20 + i * .032, s * .232), body, .003, R(s * 28, 'X')) for i in range(4)] + [box((.36, .072, .010), (-s * .20, 1.30 + y, s * .252), count, .003) for y in (.097, -.023)] + [box((.20, .044, .010), (-s * .20, 1.30 - .133, s * .252), count, .003)]
        z = s * .13; q += [tube([(.49, 1.60, z), (.56, 1.63, z), (.70, 1.50, z * 1.1), (.76, .85, z * 1.3), (.73, .36, z * 1.4), (.66, .27, z * 1.35), (.60, .36, z * 1.2), (.565, .87, z)], .017, hose, 7, .05, 3), rod(.026, .07, (.505, 1.60, z), steel, 8, 'x')]
        q += [box((.05, .20, .10), (.415, .92, z), dark, .008), box((.045, .17, .05), (.56, .93, z), steel, .012, R(8, 'Y'), 2), tube([(.56, .99, z), (.54, 1.07, z), (.49, 1.09, z)], .011, steel, 6, .02, 2), tube([(.585, 1.0, z), (.62, .95, z), (.60, .85, z)], .006, dark, 5, .02, 2)]
    F.make('pump', q, (0, 0), 768, [box((.78, .92, .44), (0, .46, 0), 'enamel', 0), box((.96, .60, .52), (0, 1.29, 0), 'face', 0), box((1.0, .17, .60), (0, 1.685, 0), 'cap', 0), box((.03, 1.2, .30), (.68, .95, 0), 'hose', 0)], room=dict(face=2.0, count=2.4, works=.5, hose=.6))


# ---- the old one: a foot that narrows, a glass between four rods with a day's fuel in it, a hat; the ball of light on it is its place's ----
def pump_old():
    p, steel, hose = coat('old', .8, foot=.6), chrome('oldtrim', .5), rubber('oldhose', .3); fuel = glass('fuel', (.16, .055, .012), .15)
    plaque = coat('plaque', .3, WHITE, .3, .01, marks=lambda k: [(stamp(k, words('plq', [('CLEAR', 0, .02, .034), ('GASOLINE', 0, -.035, .024)], .2, .16, 256), (0, .86), (.2, .16)), RED)])
    q = [turned([(0, 0), (.33, 0), (.33, .045), (.30, .07), (.29, .15), (.255, .19), (.20, 1.24), (.225, 1.28), (.24, 1.29), (.24, 1.345), (0, 1.345)], (0, 0, 0), p, 28), turned([(.165, 1.345), (.165, 1.86)], (0, 0, 0), fuel, 24), turned([(0, 1.86), (.24, 1.86), (.245, 1.90), (.22, 1.935), (.10, 1.975), (.085, 2.03), (0, 2.03)], (0, 0, 0), p, 28)]
    q += [turned([(.236, 1.275), (.252, 1.285), (.252, 1.30), (.236, 1.31)], (0, 0, 0), steel, 28), turned([(.24, 1.855), (.254, 1.865), (.254, 1.88), (.24, 1.89)], (0, 0, 0), steel, 28)] + [rod(.011, .53, (.205 * math.cos(a), 1.60, .205 * math.sin(a)), steel, 6) for a in (.785, 2.356, 3.927, 5.498)]
    q += [turned([(.168, y), (.172, y + .004), (.168, y + .008)], (0, 0, 0), steel, 20) for y in (1.45, 1.55, 1.65, 1.75)] + [plate(rounded(-.095, .78, .095, .94, .02, 2), .012, plaque, .003, axis='z', at=.232), plate(rounded(-.12, .30, .12, .66, .03, 3), .010, p, .003, axis='z', at=.252)]
    q += [tube([(.21, 1.20, 0), (.30, 1.20, 0), (.44, 1.0, .03), (.46, .42, .06), (.38, .32, .06), (.30, .60, .03), (.285, .84, .02)], .020, hose, 8, .08, 4), tube([(.275, .80, .02), (.275, .98, .02), (.25, 1.05, .02), (.215, 1.06, .02)], .015, steel, 7, .03, 3), box((.05, .07, .05), (.24, .80, .02), steel, .006), tube([(-.22, .72, 0), (-.30, .72, 0), (-.34, 1.10, 0)], .014, steel, 6, .03, 3), rod(.022, .12, (-.345, 1.13, 0), hose, 8)]
    F.make('pump_old', q, (768, 0), 512, [turned([(.31, 0), (.20, 1.28), (.23, 1.345)], (0, 0, 0), 'old', 8), turned([(.17, 1.345), (.17, 1.86)], (0, 0, 0), 'fuel', 8), turned([(.24, 1.86), (0, 2.02)], (0, 0, 0), 'old', 8)])


# ---- the ice box: its upper front leans back, two doors in it, handles, the works behind a grille below ----
def icebox():
    ice = words('ice', [('ICE', 0, -.115, .30)], 1.7, .36, 1024); note = words('note', [('KEEP DOOR SHUT', 0, -.02, .032), ('10 LB   25 LB', 0, -.075, .032)], .7, .3, 512)
    w = coat('icewhite', .7, (.68, .69, .67), .30, .5); band = coat('iceband', .5, foot=.01, marks=lambda k: [(stamp(k, ice, (0, 1.68), (1.7, .36)), (.74, .74, .70))]); d = coat('icedoor', .55, (.70, .71, .69), .28, .4, marks=lambda k: [(stamp(k, note, (.43, .95), (.7, .3)), (.06, .16, .30))]); steel, dark = chrome('icetrim', .3), black('icedark')
    side = [(-.39, .10), (.39, .10), (.39, .42), (.30, 1.47), (.30, 1.86), (-.39, 1.86)]; q = [plate(side, 1.75, w, .018, 2), box((1.77, .36, .03), (0, 1.68, .305), band, .008), box((1.70, .09, .70), (0, .055, 0), dark), box((1.62, .22, .012), (0, .28, .392), dark, .003)]
    q += [box((1.58, .012, .022), (0, .195 + i * .028, .398), w, .003, R(25, 'X')) for i in range(7)]; lean = math.degrees(math.atan2(.09, 1.05))
    for s in sides: q += [box((.82, .98, .045), (s * .43, .94, .365), d, .014, R(lean, 'X'), 2), box((.76, .92, .012), (s * .43, .94, .390), d, .006, R(lean, 'X')), box((.045, .24, .03), (s * .085, .92, .418), steel, .01, R(lean, 'X'), 2)] + [box((.05, .085, .03), (s * .842, y, .352 - (y - .94) * .086), steel, .006, R(lean, 'X')) for y in (.60, 1.28)]
    F.make('icebox', q, (1280, 0), 512, [plate(side, 1.75, 'icewhite', 0), box((1.77, .36, .04), (0, 1.68, .305), 'iceband', 0)], room=dict(iceband=1.3, icedark=.6))


# ---- the roof over the pumps, in pieces that go on for as long as a roof is: its edge (2 m, 1 m high, its face at z 0), its ceiling (2 x 2 m, seen from below), its top (4 x 4 m), a lamp's frame ----
def roof():
    e, lip = coat('edge', .7, foot=.01, dust=.3, bands=None), alloy('edgelip', .2, .01); q = [box((2, .94, .03), (0, .50, -.015), e, .004)] + [box((2, .045, .05), (0, y, .004), lip, .006) for y in (.022, .978)] + [box((.05, .90, .012), (s * .995, .50, .004), e, .003) for s in (-1,)] + [box((2, .02, .24), (0, .012, -.12), lip, .003)]
    q += [box((2, .012, .008), (0, y, .003), e, .002) for y in (.27, .73)]; F.make('edge', q, (0, 768), 512, [box((2, 1, .04), (0, .5, -.02), 'edge', 0)], ground=False)
    s = coat('ceiling', .55, (.60, .59, .55), .50, .01, .10, chips=0.0); q = [box((2, .02, .30), (0, .045, -.85 + i * .3333), s, 0) for i in range(6)] + [box((2, .045, .035), (0, .022, -1 + .0175 + i * .3333), s, 0) for i in range(6)] + [box((2, .02, 2), (0, .062, 0), s, 0)]
    F.make('ceiling', q, (512, 768), 512, [box((2, .05, 2), (0, .04, 0), 'ceiling', 0)], ground=False)
    t = coat('deck', .8, (.40, .385, .36), .55, .01, .85, .30, 0.0); q = [box((4, .02, 4), (0, -.012, 0), t, .002)] + [plate([(-2 + .02 + i * .4 + a, b) for a, b in ((0, -.004), (.03, .045), (.07, .045), (.10, -.004))], 4, t, 0, axis='z') for i in range(10)]
    F.make('deck', q, (1024, 768), 512, [box((4, .04, 4), (0, .01, 0), 'deck', 0)], ground=False)
    f = alloy('frame', .2, .01); q = [box((1.36, .06, .06), (0, -.01, s * .27), f, .008) for s in sides] + [box((.06, .06, .60), (s * .67, -.01, 0), f, .008) for s in sides]; F.make('lampframe', q, (0, 1792), 256, 24, ground=False)


# ---- what carries it, 4 m of it, to be drawn out or cut; its foot; the pipe that keeps cars off ----
def posts():
    p, d, c = coat('post', .75, foot=.9), black('postfoot'), coat('kick', .3, (.50, .33, .05), .45, .7); q = [box((.30, 4, .30), (0, 2, 0), p, .02, seg=2), box((.16, .22, .010), (0, 1.35, .155), d, .003), box((.05, 3.0, .03), (.10, 2.45, -.16), p, .006)]; F.make('post', q, (1792, 0), 256, [box((.30, 4, .30), (0, 2, 0), 'post', 0)])
    q = [box((.52, .025, .52), (0, .0125, 0), d, .004), box((.36, .80, .36), (0, .42, 0), c, .015, seg=2)] + [turned([(0, 0), (.022, 0), (.022, .02), (.012, .045), (0, .045)], (a * .21, .025, b * .21), d, 6) for a in sides for b in sides]; F.make('postfoot', q, (1792, 256), 256, [box((.36, .82, .36), (0, .41, 0), 'kick', 0)])
    b = coat('bollard', .95, foot=.5, chips=1.3); q = [turned([(.082, 0), (.082, 1.0), (.075, 1.03), (.05, 1.055), (0, 1.065)], (0, 0, 0), b, 16), turned([(.13, 0), (.13, .012), (.085, .03)], (0, 0, 0), d, 16)]; F.make('bollard', q, (768, 512), 256, [turned([(.082, 0), (.082, 1.0), (0, 1.06)], (0, 0, 0), 'bollard', 7)])


# ---- the yard's lamp: a square pole of 7 m on its plate, and the head that hangs from it, finned above, a glass below (the light itself is its place's) ----
def yardlamp():
    p, h, d = coat('pole', .8, foot=1.2), black('lamphead', .01, rust=.1), alloy('lampin', 0.0, .01); q = [box((.13, 7, .13), (0, 3.5, 0), p, .012), box((.36, .025, .36), (0, .0125, 0), d, .004), box((.10, .20, .008), (0, .55, .066), p, .003)] + [turned([(0, 0), (.02, 0), (.02, .02), (.010, .05), (0, .05)], (a * .14, .025, b * .14), d, 6) for a in sides for b in sides]
    F.make('lamppole', q, (1792, 512), 256, [box((.13, 7, .13), (0, 3.5, 0), 'pole', 0)])
    q = [box((.42, .16, .62), (0, .02, .62), h, .02, seg=2), box((.07, .07, .34), (0, .02, .16), h, .008), box((.36, .02, .54), (0, -.066, .63), d, .003), box((.46, .025, .66), (0, -.052, .62), h, .006)] + [box((.40, .05, .012), (0, .115, .40 + i * .075), h, .003) for i in range(7)]; F.make('lamphead', q, (1024, 512), 256, [box((.44, .20, .64), (0, .02, .62), 'lamphead', 0), box((.07, .07, .34), (0, .02, .16), 'lamphead', 0)], ground=False)


# ---- the bench, the bin, the pallet, the packing case ----
def bench():
    w, s = timber('slat', 'x', painted=.95), black('benchiron', .3); q = [box((1.8, .038, .098), (0, .445 + .012 * math.sin(i * 9) * .1, -.17 + i * .112), w, .006) for i in range(4)] + [box((1.8, .098, .034), (0, .60 + i * .125, -.262 - i * .022), w, .006, R(-10, 'X')) for i in range(3)]
    for x in (-.72, .72): q += [tube([(x, .02, .22), (x, .30, .20), (x, .415, .16), (x, .415, -.20), (x, .56, -.225), (x, .92, -.295)], .021, s, 8, .06, 3), tube([(x, .02, -.30), (x, .40, -.17)], .021, s, 8), box((.09, .016, .09), (x, .008, .22), s, .003), box((.09, .016, .09), (x, .008, -.30), s, .003)]
    q += [turned([(0, 0), (.011, 0), (.009, .006), (0, .008)], (x, .465, -.17 + i * .112), s, 6) for x in (-.72, .72) for i in range(4)]; F.make('bench', q, (1536, 768), 512, [box((1.8, .04, .44), (0, .445, -.01), 'slat', 0), box((1.8, .38, .04), (0, .73, -.285), 'slat', 0, R(-10, 'X'))] + [box((.05, .44, .42), (x, .22, -.04), 'benchiron', 0) for x in (-.72, .72)])


def bin_():
    b, l, d = coat('bin', .85, foot=.4, marks=lambda k: [(stamp(k, words('lit', [('LITTER', 0, -.02, .055)], .4, .12, 256), (0, .52), (.4, .12)), WHITE)]), alloy('binlid', .3, .01), black('binin', .01)
    q = [turned([(0, .02), (.265, .02), (.272, .0), (.285, .0), (.285, .02), (.278, .03), (.278, .26), (.288, .275), (.278, .29), (.278, .56), (.288, .575), (.278, .59), (.278, .80), (.288, .815)], (0, 0, 0), b, 26), turned([(.296, .79), (.300, .80), (.300, .84), (.285, .87), (.262, 1.02), (.20, 1.13), (.10, 1.185), (0, 1.20)], (0, 0, 0), l, 26)]
    for s in sides: q += [plate(rounded(-.15, .90, .15, 1.07, .03, 3), .018, d, .003, axis='z', at=s * .268), plate(rounded(-.135, .912, .135, 1.058, .025, 3), .010, l, .003, axis='z', at=s * .280)]
    F.make('bin', q, (1024, 1280), 512, [turned([(.282, 0), (.282, .81)], (0, 0, 0), 'bin', 9), turned([(.298, .81), (.262, 1.02), (0, 1.20)], (0, 0, 0), 'binlid', 9)])


def wood():
    m = timber('pallet', 'x', ((.13, .092, .060), (.44, .345, .245))); n = timber('palletz', 'z', ((.13, .092, .060), (.40, .31, .22))); q = [box((.10 + .02 * (i % 3 == 1), .020, 1.1), (-.545 + i * .1815, .134, .004 * math.sin(i * 7)), n, .003, R(.5 * math.sin(i * 5), 'Z')) for i in range(7)] + [box((.10, .018, 1.1), (x, .009, 0), n, .003) for x in (-.5, 0, .5)] + [box((1.2, .022, .10), (0, .112, z), m, .003) for z in (-.5, 0, .5)] + [box((.14, .083, .10), (x, .060, z), m, .005) for x in (-.52, 0, .52) for z in (-.5, 0, .5)]
    F.make('pallet', q, (1536, 1280), 512, [box((1.2, .144, 1.1), (0, .072, 0), 'pallet', 0)])
    mark = words('case', [('THIS SIDE UP', 0, .16, .075), ('HANDLE WITH CARE', 0, -.24, .055), *((x - .075 * (1 - i / 6), .03 + i * .015, x + .075 * (1 - i / 6), .046 + i * .015) for x in (-.2, .2) for i in range(6)), *((x - .016, -.07, x + .016, .03) for x in (-.2, .2))], 1.0, .7, 512)
    def nails(l): x, y, z = l.xyz(); a = l.do('ABSOLUTE', l.add(l.do('ABSOLUTE', x), -.555)); b = l.do('ABSOLUTE', l.add(l.do('ABSOLUTE', y), -.455)); up = l.do('ABSOLUTE', l.do('SUBTRACT', l.do('PINGPONG', l.add(z, -.03), .075), .037)); f = l.do('MINIMUM', a, b); return l.do('SQRT', l.add(l.mul(f, f), l.mul(up, up)))
    c, p = timber('case', 'x', nails=nails, marks=lambda k: [(stamp(k, mark, (0, .56), (1.0, .7)), (.035, .022, .016))]), timber('casepost', 'y'); cz = timber('casez', 'z', nails=nails); q = []
    for i in range(7): y = .10 + .072 + i * .1485; q += [box((1.18, .142, .022), (.003 * math.sin(i * 7), y, s * .479), c, .003, R(.3 * math.sin(i * 5 + s), 'Y')) for s in sides] + [box((.022, .142, .94), (s * .579, y, 0), cz, .003) for s in sides]
    for s in sides: q += [box((.09, 1.05, .024), (x, .625, s * .502), p, .004) for x in (-.55, .55)] + [box((1.01, .09, .024), (0, y, s * .502), c, .004) for y in (.145, 1.105)] + [box((.024, 1.05, .09), (s * .602, .625, z), p, .004) for z in (-.44, .44)] + [box((.10, .10, 1.0), (s * .48, .05, 0), cz, .005)]
    q += [box((1.23, .024, .138), (0, 1.162, -.435 + i * .145), c, .003, R(.35 * math.sin(i * 4), 'Z')) for i in range(7)] + [box((.09, .024, 1.02), (x, 1.186, 0), cz, .004) for x in (-.42, .42)]
    F.make('case', q, (0, 1280), 512, [box((1.22, 1.1, 1.02), (0, .62, 0), 'case', 0)])


# ---- a sign's box, 2 x 1 m, a face to either side in the row's paint, a frame round it; its post is `post` ----
def signbox():
    f, m = coat('signface', .8, foot=.01, dust=.25), alloy('signframe', .5, .01, .3); q = [box((1.94, .94, .20), (0, .5, 0), f, .004)] + [box((2, .055, .26), (0, y, 0), m, .010) for y in (.0275, .9725)] + [box((.055, .89, .26), (s * .9725, .5, 0), m, .010) for s in sides] + [turned([(0, 0), (.012, 0), (.009, .007), (0, .009)], (x, y, s * .13), m, 6, 'z', R(180, 'Z') if s < 0 else None) for s in sides for x in (-.97, 0, .97) for y in (.028, .972)]
    F.make('signbox', q, (512, 1280), 512, [box((2, 1, .24), (0, .5, 0), 'signface', 0)], ground=False)


def bucket():
    b, w, d = coat('bucket', .1, (.62, .60, .54), .5, .25), glass('water', (.03, .035, .034), .4), black('squeegee', .01); q = [turned([(0, 0), (.115, 0), (.145, .30), (.156, .30), (.156, .325), (.140, .325), (.138, .26)], (0, 0, 0), b, 18), turned([(.138, .26), (0, .26)], (0, 0, 0), w, 18), tube([(.03, .12, 0), (-.13, .62, .02)], .010, d, 6), box((.04, .035, .15), (.03, .12, 0), d, .005)]
    F.make('bucket', q, (256, 1792), 256, [turned([(.12, 0), (.15, .325), (0, .27)], (0, 0, 0), 'bucket', 7)])


for n, job in dict(pump=pump, pump_old=pump_old, icebox=icebox, roof=roof, posts=posts, yardlamp=yardlamp, bench=bench, bin=bin_, wood=wood, signbox=signbox, bucket=bucket).items():
    if not ONLY or n in ONLY: job()
F.write()
