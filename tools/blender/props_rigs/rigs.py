# tools/blender/props_rigs/rigs.py: THE LONG LORRIES THAT CALL AT A STOP, near and far, on one sheet, after photographs of real ones. app/home/world/props/rigs.js puts them together.
#   node tools/hub-assets.cjs props_rigs        writes rigs.glb, rigs_c.dds, rigs_n.dds        (with HUB_LOOK=<folder> also the sheet as .png, for the eye)
# They are the desert's own maker's (../props_cars): a low sun of upright bars in the nose, a cream spear along the side. Nose to +z; a rig is 17.6 m long, its middle at 0.
#   cab_flat, cab_long, chassis (the tractor's own frame, tanks, pipes) . rig_wheel (its middle at 0, its outer face to +x), rig_wheel_in (the inner of a pair)
#   under (all that is beneath a trailer) . and the trailers in lengths of 2 m, their middles at 0: box_bay, tank_bay, flat_bay, stock_bay . box_rear, box_front, tank_end, flat_front, stock_end, log, reefer
import os, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'props_stop'))
from _hands import *

hk.reset(); F = Family(hk.args()[0], 'rigs'); ONLY = os.environ.get('HUB_ONLY', '').split()
TAU = math.tau


def spear(y, z0, z1, h=.075):
    """The cream line along a side: as wide as h at the nose, gone at its end; and a thin one under it."""
    def f(k): x, up, zz = k.xyz(); z = k.mul(up, -1.0); y_ = zz; t = k.do('MULTIPLY', k.add(z, -z0), 1 / (z1 - z0)); w = k.mul(t, h); d = k.do('ABSOLUTE', k.add(y_, -y)); return k.mul(k.step(.004, -.004, k.add(d, k.mul(w, -1.0))), k.step(0, .01, t), k.step(1.02, 1.0, t))
    return f


def sun_grille(z, y0, h, w, frame, bar, dark, n=13):
    """The maker's sign, tall: upright bars under a half round."""
    r = w / 2; top = [(r * math.cos(math.pi * i / 14), y0 + h - r * .55 + r * .55 * math.sin(math.pi * i / 14)) for i in range(15)]; out = [(r, y0), *top, (-r, y0)]; k = .90; inn = [(x * k, y0 + .05 if y == y0 else y - .05) for x, y in out]
    q = [plate(inn, .02, dark, 0, axis='z', at=z + .004)]; m = len(out)
    q += [tube([(*p, z + .02) for p in (*out, out[0])], .032, frame, 7)]
    for i in range(n):
        x = (i - (n - 1) / 2) * (2 * r * k) / n; t = y0 + h - r * .55 + r * .55 * math.sqrt(max(0, 1 - (x / r) ** 2)) - .03; q.append(box((.026, t - y0 - .03, .035), (x, (t + y0 + .03) / 2, z + .022), bar, .006))
    return q + [box((w * .9, .03, .03), (0, y0 + h * .45, z + .024), bar, .005)]


def lamp(x, y, z, r, rim, face, body=None):
    q = [turned([(r, -.02), (r + .022, 0), (r + .022, .02), (r, .035), (r * .9, .02)], (x, y, z), rim, 18, 'z'), turned([(0, .028), (r * .6, .022), (r * .92, .008)][::-1], (x, y, z), face, 16, 'z')]
    return q

LOOKS = {}
def looks():
    if LOOKS: return LOOKS
    LOOKS.update(chrome=chrome('rigchrome', .3, .9), alloy=alloy('rigalloy', .2, .9), black=black('rigblack', 1.0, oil=.5), gum=rubber('gum', .8), glass=glass('screen', dust=.35), lens=lens('headlamp', (.60, .60, .56)), amber=lens('amber', (.62, .17, .012)), red=lens('redlens', (.36, .016, .010)), dark=black('hollow', .01)); return LOOKS


def nose_wear(name, y, z0, z1): return coat(name, .45, None, .26, 2.3, 1.0, bands=spear(y, z0, z1))


def pane(pts, axis, at, L, grow=.035):
    """A pane in its rubber: the outline (z, y) on a side or (x, y) in front; the rubber stands out round it."""
    c = np.mean(pts, 0); big = [tuple(np.array(p) + (np.array(p) - c) / np.linalg.norm(np.array(p) - c) * grow) for p in pts]; s = 1 if at > 0 else -1; return [plate(big, .030, L['gum'], .010, 1, axis, at + s * .002), plate(pts, .034, L['glass'], .005, 1, axis, at + s * .003)]


def side_things(paint, L, zs, X, door, step):
    """What a cab has on either side: the door that stands a little proud, its handle, a rail to climb by, steps, a mirror on two arms."""
    z0, z1, y0, y1 = door; q = []
    for s in sides:
        q += [plate(rounded(z0, y0, z1, y1, .07, 3), .016, paint, .006, axis='x', at=s * (X + .004)), box((.03, .035, .15), (s * (X + .022), y0 + .78, z0 + .16), L['chrome'], .008), tube([(s * X, y0 + .35, z0 - .08), (s * (X + .05), y0 + .38, z0 - .08), (s * (X + .05), y1 - .25, z0 - .08), (s * X, y1 - .22, z0 - .08)], .014, L['chrome'], 6, .03, 2)]
        q += [box((.12, .03, .42), (s * (X - .04), y, (z0 + z1) / 2), L['alloy'], .006) for y in step] + [tube([(s * X, y1 - .12, z1 + .04), (s * (X + .24), y1 - .16, z1 + .16), (s * (X + .24), y1 - .82, z1 + .16), (s * X, y1 - .88, z1 + .04)], .014, L['chrome'], 6, .04, 2), box((.19, .44, .06), (s * (X + .25), y1 - .48, z1 + .14), L['chrome'], .025, seg=2), box((.16, .40, .008), (s * (X + .25), y1 - .48, z1 + .108), L['glass'], .003)]
    return q


# ---- the cab over the engine: one tall face, two panes in fat rubber, amber lamps along its brow ----
def cab_flat():
    L = looks(); p = nose_wear('flatpaint', 1.86, 4.7, 7.9); X = 1.2; prof = [(4.6, .95), (7.80, .95), (7.90, 1.10), (7.93, 2.15), (7.80, 3.20), (7.62, 3.50), (7.40, 3.58), (4.6, 3.58)]; q = [plate(prof, 2.4, p, .085, 3)]
    # its front leans back above the elbow: the panes lie on it
    a = -math.degrees(math.atan2(.13, 1.05)); cy, cz = 2.70, 7.878
    for s in sides:
        o = [tuple(v) for v in rounded(-.50, -.44, .50, .42, .10, 4)]; big = rounded(-.545, -.485, .545, .465, .14, 4); m = T(P(s * .575, cy, cz)) @ R(a, 'X')
        for pts, t, mat in ((big, .05, L['gum']), (o, .056, L['glass'])): ob = plate(pts, t, mat, .010, 1, 'z'); ob.data.transform(m); q.append(ob)
        q += [tube([(s * .30, 2.20, 7.965), (s * .62, 2.46, 7.945)], .009, L['black'], 5), tube([(s * .42, 2.40, 7.955), (s * .84, 2.62, 7.935)], .012, L['black'], 5)]
        q += [*lamp(s * .80, 1.36, 7.935, .088, L['chrome'], L['lens']), *lamp(s * 1.02, 1.36, 7.93, .088, L['chrome'], L['lens']), box((.52, .27, .03), (s * .91, 1.36, 7.915), L['chrome'], .012), box((.17, .07, .05), (s * 1.02, 1.60, 7.925), L['amber'], .012)]
        q += pane(rounded(6.66, 2.38, 7.52, 3.14, .09, 3), 'x', s * X, L) + pane(rounded(5.02, 2.55, 5.62, 3.05, .08, 3), 'x', s * X, L)
        q += [plate([(6.26, .62), (6.30, 1.02), (6.52, 1.24), (6.9, 1.32), (7.28, 1.24), (7.50, 1.02), (7.54, .62), (7.46, .62), (7.42, .98), (7.22, 1.16), (6.9, 1.23), (6.58, 1.16), (6.38, .98), (6.34, .62)], .34, L['black'], .012, axis='x', at=s * 1.045)]   # the arch over its wheel
    q += sun_grille(7.925, .98, 1.12, 1.02, L['chrome'], L['alloy'], L['dark']) + [box((2.3, .035, .02), (0, 2.18, 7.935), p, .006)] + side_things(p, L, None, X, (6.42, 7.62, 1.30, 3.28), ())
    q += [box((2.44, .40, .16), (0, .64, 8.03), L['chrome'], .035, seg=3), box((2.2, .22, .10), (0, .90, 7.88), L['black'], .02), box((.46, .15, .012), (0, .64, 8.115), L['amber'], .004)] + [turned([(0, 0), (.05, 0), (.05, .012), (0, .014)], (s * .62, .64, 8.112), L['dark'], 12, 'z') for s in sides] + [box((.14, .30, .5), (s * .42, .56, 7.75), L['black'], .01) for s in sides]
    q += [box((.17, .085, .12), (i * .46, 3.60, 7.36), L['amber'], .03, seg=2) for i in (-2, -1, 0, 1, 2)] + [box((2.1, .02, .30), (0, 3.28, 7.93), p, .006, R(14, 'X'))] + [turned([(.02, 0), (.022, .42), (.035, .52), (.085, .62), (.075, .62), (.02, .52)], (x, 3.68, 6.55), L['chrome'], 12, 'z') for x in (-.42, -.22)] + [box((.05, .10, .05), (x, 3.62, 6.8), L['black'], .005) for x in (-.42, -.22)]
    q += [box((1.9, .035, .02), (0, y, 4.59), p, .006) for y in (1.6, 2.6)] + [box((.75, .52, .02), (0, 2.7, 4.592), L['glass'], .004)]
    F.make('cab_flat', q, (0, 0), 768, 1100, ground=False, thin=.025, room=dict(rigblack=.6, hollow=.4, gum=.7, screen=.8))


# ---- the long nose: a bed behind, the cab, a bonnet between round wings, a lamp in a barrel on each ----
def cab_long():
    L = looks(); p = nose_wear('longpaint', 1.62, 4.1, 8.5); q = [plate([(3.95, .98), (5.18, .98), (5.18, 3.28), (5.04, 3.42), (4.10, 3.42), (3.95, 3.28)], 2.36, p, .06, 3), plate([(5.17, .98), (6.85, .98), (6.85, 2.20), (6.44, 3.06), (6.28, 3.18), (5.17, 3.22)], 2.14, p, .06, 3)]
    def bonnet(z, w, y0, top, n=9): return [((w / 2) * c, y0 if s < 0 else top - .22 + .22 * s) for c, s in [(1, -1)] + [(math.copysign(abs(math.cos(math.pi * i / n)) ** .5, math.cos(math.pi * i / n)), math.sin(math.pi * i / n) ** .7 if 0 < i < n else 0) for i in range(n + 1)] + [(-1, -1)]]
    v, f, rows = [], [], [(6.80, 1.46, .98, 2.24), (7.4, 1.40, .98, 2.18), (8.0, 1.32, .98, 2.10), (8.42, 1.26, .98, 2.04), (8.50, 1.22, .99, 2.00)]
    for z, w, y0, t in rows: v += [P(x, y, z) for x, y in bonnet(z, w, y0, t)]
    m = len(v) // len(rows); f = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(len(rows) - 1) for j in range(m)] + [tuple(range((len(rows) - 1) * m, len(rows) * m))]; b = hk.mesh(v, f, p); bm = bmesh.new(); bm.from_mesh(b.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(b.data); bm.free(); hk.uv_box(b); q.append(b)
    q += [box((.012, .02, 1.62), (0, 2.205, 7.55), L['chrome'], .003, R(math.degrees(math.atan2(.2, 1.6)), 'X'))] + sun_grille(8.50, .98, 1.02, 1.12, L['chrome'], L['alloy'], L['dark'])
    a = -math.degrees(math.atan2(.41, .86))
    for s in sides:
        big, o = rounded(-.475, -.415, .475, .415, .12, 4), rounded(-.435, -.375, .435, .375, .09, 4); m4 = T(P(s * .50, 2.665, 6.655)) @ R(a, 'X')
        for pts, t, mat in ((big, .06, L['gum']), (o, .068, L['glass'])): ob = plate(pts, t, mat, .010, 1, 'z'); ob.data.transform(m4); q.append(ob)
        # the wing: a sheet carried round the wheel, falling away behind into the step
        arc = [(7.72 + .86 * math.cos(t), .60 + .80 * math.sin(t)) for t in np.linspace(.10, math.pi * .97, 13)]; low = [(7.72 + .80 * math.cos(t), .57 + .745 * math.sin(t)) for t in np.linspace(math.pi * .97, .10, 13)]; q += [plate(arc + low, .50, p, .035, 2, 'x', s * .93), box((.48, .05, .95), (s * .93, .70, 6.40), L['alloy'], .012), box((.44, .20, .80), (s * .92, .58, 6.36), L['alloy'], .02)]
        q += [turned([(0, -.34), (.06, -.33), (.115, -.24), (.145, -.06), (.150, .04), (.135, .05)], (s * .89, 1.50, 8.30), L['chrome'], 18, 'z'), *lamp(s * .89, 1.50, 8.345, .118, L['chrome'], L['lens']), box((.05, .14, .06), (s * .89, 1.37, 8.14), L['chrome'], .008), box((.06, .06, .12), (s * .93, 1.46, 7.72), L['amber'], .02)]
        q += [box((.012, .28, .014), (s * .725, 1.62, 6.98 + i * .075), L['dark'], .003) for i in range(9)] + pane(rounded(5.52, 2.24, 6.34, 2.92, .09, 3), 'x', s * 1.07, L) + pane(rounded(4.30, 2.40, 4.84, 2.86, .08, 3), 'x', s * 1.18, L)
        q += [turned([(0, .0), (.16, .0), (.175, .04), (.175, .46), (.16, .50), (0, .50)], (s * .90, 1.60, 6.92), L['chrome'], 18), box((.02, 1.15, .72), (s * 1.186, 1.75, 4.57), p, .006)]   # the air filter beside the bonnet; the bed's own hatch
    q += side_things(p, L, None, 1.07, (5.36, 6.46, 1.10, 3.05), (.84,)) + [box((2.46, .40, .16), (0, .60, 8.66), L['chrome'], .04, seg=3), box((.46, .15, .012), (0, .60, 8.745), L['amber'], .004)] + [box((.14, .30, .5), (s * .42, .56, 8.38), L['black'], .01) for s in sides]
    q += [box((.16, .085, .12), (i * .42, 3.24, 6.05), L['amber'], .03, seg=2) for i in (-2, -1, 0, 1, 2)] + [box((2.0, .02, .32), (0, 3.09, 6.60), p, .006, R(20, 'X'))] + [turned([(.02, 0), (.022, .42), (.035, .52), (.085, .62), (.075, .62), (.02, .52)], (x, 3.31, 5.45), L['chrome'], 12, 'z') for x in (-.40, .40)] + [box((.05, .10, .05), (x, 3.25, 5.6), L['black'], .005) for x in (-.40, .40)]
    F.make('cab_long', q, (768, 0), 768, 1200, ground=False, thin=.025, room=dict(rigblack=.6, hollow=.4, gum=.7, screen=.8, rigalloy=.8))


# ---- what the cab stands on: two rails, the axles, tanks at the sides, pipes that stand up behind it, the plate a trailer rides on ----
def chassis():
    L = looks(); k, c, a = L['black'], L['chrome'], L['alloy']; q = [box((.09, .28, 7.0), (s * .42, .80, 4.40), k, .012) for s in sides] + [box((.76, .16, .10), (0, .80, z), k, .01) for z in (1.1, 2.05, 3.2, 4.4, 5.8, 7.2)] + [rod(.07, 1.7, (0, .52, z), k, 10, 'x') for z in (1.45, 2.65)] + [turned([(0, -.2), (.13, -.17), (.20, -.05), (.20, .05), (.13, .17), (0, .2)], (0, .52, z), k, 14, 'z') for z in (1.45, 2.65)]
    q += [plate([(1.20, 1.0), (2.75, 1.0), (2.85, 1.06), (2.75, 1.10), (1.25, 1.10), (1.05, 1.02)], .92, k, .01), rod(.05, .10, (0, 1.12, 2.05), a, 12), box((.80, .02, 1.05), (0, .96, 3.45), a, .004)] + [box((.52, .035, .50), (s * .92, 1.10, 3.02), k, .01) for s in ()]
    for s in sides:
        q += [turned([(0, -.78), (.30, -.78), (.33, -.75), (.33, .75), (.30, .78), (0, .78)], (s * .95, .76, 4.72), a, 24, 'z')] + [turned([(.331, -.03), (.338, -.03), (.338, .03), (.331, .03)], (s * .95, .76, z), c, 24, 'z') for z in (4.28, 5.14)] + [turned([(0, 0), (.055, 0), (.055, .04), (0, .05)], (s * .95, 1.08, 5.3), c, 12), box((.30, .025, .60), (s * 1.0, 1.105, 4.7), a, .004)]
        q += [tube([(s * .60, .60, 3.9), (s * 1.02, .62, 3.75), (s * 1.02, 1.3, 3.75)], .055, k, 9, .10, 3), turned([(.06, 0), (.12, .06), (.125, .10), (.125, 1.35), (.12, 1.40), (.075, 1.46), (.072, 2.95), (.064, 2.95)], (s * 1.02, 1.25, 3.75), c, 18), tube([(s * 1.02, 4.15, 3.75), (s * 1.02, 4.32, 3.75), (s * 1.05, 4.50, 3.60)], .070, c, 12, .12, 4), box((.62, .60, .025), (s * .95, .50, .78), L['gum'], .006)]
        q += [turned([(.13 + .003 * 0, y), (.133, y), (.133, y + .012), (.13, y + .012)], (s * 1.02, 1.25, 3.75), k, 18) for y in (.3, .6, .9, 1.2)] + [box((.16, .11, .05), (s * .90, .86, .92), L['red'], .012)]
    for x, m in ((-.12, L['red']), (.0, L['gum']), (.12, L['lens'])): q.append(hk.tube([P(x + .035 * math.cos(t * TAU * 9), 1.75 - .30 * math.sin(math.pi * t), 3.86 - t * .72 + .0 * t) + Vector((0, 0, .035 * math.sin(t * TAU * 9))) for t in np.linspace(0, 1, 46)], .008, 3, k if m == L['lens'] else m))
    F.make('chassis', q, (1536, 0), 512, 420, room=dict(rigblack=.7))


def wheel():
    L = looks(); q = [turned([(.28, -.14), (.46, -.145), (.505, -.12), (.52, -.075), (.52, .075), (.505, .12), (.46, .145), (.30, .14)], (0, 0, 0), L['gum'], 40, 'x')]
    q += [box((.085, .012, .052), (x, .5165 * math.sin(a), .5165 * math.cos(a)), L['gum'], 0, R(-math.degrees(a) + 90, 'X')) for i in range(36) for x in (-.09, .09) for a in (i * TAU / 36 + (x > 0) * .087,)]
    q += [turned([(0, .02), (.155, .02), (.175, .03), (.255, .035), (.27, .06), (.285, .13), (.300, .142), (.300, .120), (.29, -.13), (.27, -.13), (0, -.12)][::-1], (0, 0, 0), L['alloy'], 32, 'x', None), turned([(0, .0), (.105, .0), (.105, .10), (.085, .125), (0, .13)], (.01, 0, 0), L['alloy'], 20, 'x')]
    q += [turned([(0, 0), (.026, 0), (.026, .004), (0, .005)], (.034, .215 * math.sin(i * TAU / 10 + .3), .215 * math.cos(i * TAU / 10 + .3)), L['dark'], 10, 'x') for i in range(10)] + [turned([(0, 0), (.015, 0), (.015, .028), (0, .032)], (.024, .135 * math.sin(i * TAU / 10), .135 * math.cos(i * TAU / 10)), L['chrome'], 6, 'x') for i in range(10)]
    F.make('rig_wheel', q, (1536, 512), 512, [rod(.52, .29, (0, 0, 0), 'gum', 12, 'x'), rod(.28, .30, (.004, 0, 0), 'rigalloy', 8, 'x')], ground=False)
    # the inner one of two: nobody sees more of it than its tread and a dark dish
    F.make('rig_wheel_in', [turned([(.28, -.14), (.46, -.145), (.52, -.09), (.52, .09), (.46, .145), (.28, .14)], (0, 0, 0), L['gum'], 24, 'x'), rod(.285, .16, (0, 0, 0), L['alloy'], 12, 'x')], (1792, 1792), 256, [rod(.52, .29, (0, 0, 0), 'gum', 8, 'x')], ground=False)


# ---- the closed trailer: a length of its side, floor and roof; its end with two doors; its front ----
def box_trailer():
    L = looks(); w = coat('van', .6, (.60, .59, .55), .42, 2.5, .95); r = alloy('vanrail', .25, 1.4, .6); rib = alloy('vanpost', .2, 1.6, .5); q = [plate([(-1.30, 1.15), (1.30, 1.15), (1.30, 3.97), (1.25, 4.0), (-1.25, 4.0), (-1.30, 3.97)], 2.0, w, .010, axis='z')]
    q += [box((.022, .20, 2), (s * 1.312, 1.25, 0), r, .004) for s in sides] + [box((.022, .12, 2), (s * 1.312, 3.92, 0), r, .004) for s in sides] + [box((.014, 2.52, .055), (s * 1.306, 2.60, z), rib, .003) for s in sides for z in (-.75, -.25, .25, .75)] + [turned([(0, 0), (.008, 0), (.006, .005), (0, .006)], (s * 1.313, 1.42 + i * .155, z + d), rib, 5, 'x', R(180, 'Z') if s < 0 else None) for s in sides for z in (-.75, .25) for d in (-.018,) for i in range(16)]
    q += [box((2.52, .012, .05), (0, 4.004, z), w, .003) for z in (-.5, .5)] + [box((.026, .06, .13), (s * 1.326, y, .5), L['amber'], .010) for s in sides for y in (1.25, 3.92)] + [box((2.4, .10, .10), (0, 1.10, z), L['black'], .008) for z in (-.66, 0, .66)]
    F.make('box_bay', q, (0, 768), 768, [plate([(-1.31, 1.15), (1.31, 1.15), (1.31, 4.0), (-1.31, 4.0)], 2.0, 'van', 0, axis='z')], room=dict(rigblack=.4, amber=1.5))
    d = coat('vandoor', .6, (.62, .61, .57), .42, 2.5, 1.0); z = -.02; q = [box((2.60, .16, .10), (0, 1.13, 0), r, .008), box((2.60, .16, .10), (0, 3.94, 0), r, .008)]
    for s in sides:
        q += [box((.09, 2.75, .10), (s * 1.255, 2.55, 0), r, .008), box((1.19, 2.64, .035), (s * .602, 2.54, z - .02), d, .006)] + [box((.13, .075, .035), (s * 1.19, 1.42 + i * .55, z - .05), r, .008) for i in range(5)]
        for x in (.14, .82): q += [rod(.017, 2.72, (s * x, 2.54, z - .075), r, 8)] + [box((.075, .06, .06), (s * x, y, z - .06), r, .008) for y in (1.30, 2.05, 2.95, 3.78)]
        q += [box((.32, .035, .03), (s * .30, 1.98, z - .10), r, .008), box((.20, .10, .05), (s * .98, 1.05, -.06), L['red'], .012), box((.16, .09, .05), (s * .74, 1.05, -.06), L['red'], .012), box((.09, .62, .07), (s * .80, .76, .04), r, .01)]
    q += [box((2.34, .11, .10), (0, .49, .02), r, .015), box((.40, .17, .012), (.0, 1.05, -.056), d, .003)] + [box((.10, .05, .04), (x, 3.95, -.06), L['red'], .010) for x in (-.18, 0, .18)] + [box((.24, .112, .008), (x, .49, -.034), L['red'] if i % 2 else d, .002) for i, x in enumerate((-.96, -.64, -.32, 0, .32, .64, .96))]
    F.make('box_rear', q, (768, 768), 512, [box((2.6, 2.88, .08), (0, 2.56, 0), 'vandoor', 0), box((2.34, .11, .10), (0, .49, .02), 'vanrail', 0)])
    q = [box((2.60, 2.85, .05), (0, 2.575, 0), w, .012)] + [box((.05, 2.7, .02), (x, 2.57, .03), rib, .004) for x in (-.86, -.43, 0, .43, .86)] + [box((.10, 2.85, .09), (s * 1.255, 2.575, .0), r, .02, seg=2) for s in sides] + [box((.50, .22, .05), (0, 1.62, .045), L['black'], .01)]; F.make('box_front', q, (1280, 768), 256, [box((2.6, 2.85, .05), (0, 2.575, 0), 'van', 0)])
    c = coat('coldbox', .4, (.58, .575, .54), .40, .01, .5); q = [box((1.95, 1.62, .55), (0, 3.05, .30), c, .06, seg=3), box((1.55, .70, .02), (0, 3.30, .575), L['dark'], .004), box((.80, .42, .02), (-.45, 2.60, .578), c, .008), box((.62, .42, .02), (.45, 2.60, .578), c, .008)] + [box((1.5, .016, .035), (0, 3.0 + i * .055, .585), c, .003, R(25, 'X')) for i in range(12)] + [rod(.035, .3, (.8, 3.95, .30), L['black'], 8)]
    F.make('reefer', q, (512, 1792), 256, [box((1.95, 1.62, .55), (0, 3.05, .30), 'coldbox', 0)], ground=False)


# ---- the tank: a length of the barrel with its band, walk and rail; its round end ----
def tank():
    L = looks(); t = coat('tank', .45, (.56, .555, .53), .22, 2.4, .9, .55); a = L['alloy']; Y, r = 2.42, 1.22; q = [turned([(r, -1), (r, 1)], (0, Y, 0), t, 40, 'z'), turned([(r, -.05), (r + .016, -.045), (r + .016, .045), (r, .05)], (0, Y, 0), a, 40, 'z')]
    q += [box((.66, .035, 2), (0, 3.665, 0), a, .004)] + [box((.60, .012, .02), (0, 3.688, -.9 + i * .2), a, .002) for i in range(10)] + [tube([(s * .36, 3.93, -1), (s * .36, 3.93, 1)], .018, a, 7) for s in sides] + [box((.025, .27, .025), (s * .36, 3.80, .5), a, .004) for s in sides] + [turned([(.27, 0), (.27, .10), (.31, .11), (.31, .14), (.20, .19), (0, .20)], (0, 3.67, -.35), a, 20), box((.06, .05, .30), (0, 3.89, -.35), L['black'], .01)]
    q += [plate([(-1, 1.00), (1, 1.00), (1, 1.18), (.5, 1.52), (-.5, 1.52), (-1, 1.18)], .05, L['black'], .008, axis='x', at=s * .72) for s in sides] + [box((.026, .07, .14), (s * 1.21, 2.36, .5), L['amber'], .012) for s in sides] + [rod(.075, 1.9, (s * 1.13, 1.32, 0), a, 10, 'z') for s in sides]
    F.make('tank_bay', q, (1536, 1024), 512, [turned([(r, -1), (r, 1)], (0, Y, 0), 'tank', 12, 'z'), box((.70, .10, 2), (0, 3.68, 0), 'rigalloy', 0)], room=dict(rigblack=.5))
    # its far end looks to +z here
    q = [turned([(r, 0), (r, .04), (r * .97, .12), (r * .85, .21), (r * .60, .28), (r * .30, .315), (0, .325)], (0, Y, 0), t, 40, 'z'), turned([(r, .03), (r + .018, .035), (r + .018, .075), (r, .08)], (0, Y, 0), a, 40, 'z'), box((.34, .34, .01), (0, 2.45, .33), L['red'], .003, R(45, 'Y'))] + [tube([(s * .22, 1.3, .36), (s * .22, 3.72, .36), (s * .22, 3.72, .0)], .018, a, 7, .06, 3) for s in sides] + [box((.44, .025, .03), (0, 1.45 + i * .30, .36), a, .005) for i in range(8)]
    F.make('tank_end', q, (1280, 1024), 256, [turned([(r, 0), (r * .85, .21), (0, .32)], (0, Y, 0), 'tank', 12, 'z')], ground=False)


# ---- the open deck, its stakes, a trunk to lie on it; the pen on wheels ----
def open_ones():
    L = looks(); d = timber('deckboard', 'z', ((.09, .062, .042), (.33, .25, .175))); r = coat('rave', .75, None, .5, 1.5, .8); q = [box((.235, .045, 2), (-1.06 + i * .2355, 1.255, 0), d, .005) for i in range(10)] + [box((.075, .16, 2), (s * 1.255, 1.20, 0), r, .010) for s in sides] + [box((2.42, .10, .08), (0, 1.17, z), L['black'], .008) for z in (-.66, 0, .66)]
    q += [box((.05, .10, .10), (s * 1.305, 1.20, z), r, .008) for s in sides for z in (-.75, -.25, .25, .75)] + [box((.026, .06, .13), (s * 1.302, 1.20, .5), L['amber'], .010) for s in sides] + [box((.09, 1.75, .11), (s * 1.24, 2.12, 0), L['alloy'], .012) for s in sides]
    F.make('flat_bay', q, (768, 1280), 512, [box((2.55, .16, 2), (0, 1.20, 0), 'deckboard', 0)] + [box((.09, 1.75, .11), (s * 1.24, 2.12, 0), 'rigalloy', 0) for s in sides], room=dict(rigblack=.5))
    q = [box((2.5, 1.75, .04), (0, 2.12, 0), L['alloy'], .006)] + [box((.10, 1.80, .10), (x, 2.12, -.02), L['alloy'], .012) for x in (-1.2, -.4, .4, 1.2)] + [box((2.5, .09, .10), (0, y, -.02), L['alloy'], .012) for y in (1.30, 2.98)]; F.make('flat_front', q, (1280, 1280), 256, [box((2.5, 1.75, .08), (0, 2.12, 0), 'rigalloy', 0)])
    k = Look('bark'); x, y, z = k.xyz(); rad = k.do('SQRT', k.add(k.mul(x, x), k.mul(z, z))); end = k.step(.7, .8, k.do('ABSOLUTE', k.node('SeparateXYZ', [k.node('NewGeometry', out='Normal')], out=1))); ring = k.add(.5, k.mul(k.do('SINE', k.mul(k.add(rad, k.mul(k.noise(6), .02)), 520.0)), .5)); long = k.noise(1, 6, k.at((22, 2.0, 22)), .65); bare = k.step(.56, .60, k.noise(2.2, 6, k.at((2, .5, 2))))
    c = k.mix(k.mix((.045, .030, .022), (.21, .145, .100), k.step(.3, .75, long)), k.mix((.34, .22, .125), (.48, .34, .21), long), bare); c = k.mix(c, k.mix((.30, .185, .10), (.50, .345, .205), ring), end); k.out(k.shade(c, k.add(.3, k.mul(k.open(.12), .7))), .88, 0.0, k.mul(k.less(end), k.mul(long, .016), k.less(k.mul(bare, .7))), .008)
    log = turned([(0, -5.6), (.215, -5.6), (.225, -5.55), *[(.225 - .035 * i / 12, -5.55 + 11.1 * i / 12) for i in range(1, 13)], (.182, 5.6), (0, 5.6)], (0, 0, 0), 'bark', 14, 'z'); hk.roughen(log, .035, .9, lambda p: 1); F.make('log', [log], (768, 1792), 256, [turned([(0, -5.6), (.21, -5.6), (.18, 5.6), (0, 5.6)], (0, 0, 0), 'bark', 6, 'z')], ground=False)
    s_, e = coat('slat2', .5, (.55, .545, .52), .45, 1.6, .75, .3), L['black']; q = [box((.045, .22, 2), (s * 1.27, 1.62 + i * .325, 0), s_, .012) for s in sides for i in range(7)] + [box((.05, .50, 2), (s * 1.27, 1.29, 0), r, .010) for s in sides] + [box((.05, 2.62, .08), (s * 1.30, 2.55, z), s_, .010) for s in sides for z in (-.5, .5)] + [box((2.60, .06, 2), (0, 3.88, 0), s_, .012), box((2.50, .08, 2), (0, 1.12, 0), e, .01), box((2.2, 2.6, 1.98), (0, 2.5, 0), L['dark'], .01)] + [box((.026, .06, .13), (s * 1.312, 1.40, .0), L['amber'], .010) for s in sides]
    F.make('stock_bay', q, (0, 1536), 512, [box((2.56, 2.78, 2), (0, 2.5, 0), 'slat2', 0)], room=dict(hollow=.25, rigblack=.4))
    q = [box((2.54, .22, .045), (0, 1.62 + i * .325, 0), s_, .012) for i in range(7)] + [box((2.54, .50, .05), (0, 1.29, 0), s_, .01)] + [box((.08, 2.76, .07), (x, 2.49, .02), s_, .010) for x in (-1.27, -.43, .43, 1.27)] + [box((2.45, 2.70, .02), (0, 2.5, -.035), L['dark'], .004)]; F.make('stock_end', q, (1792, 1536), 256, [box((2.6, 2.78, .06), (0, 2.5, 0), 'slat2', 0)], room=dict(hollow=.3))


# ---- what is under any of them, 12 m of it: rails, two axles on springs, flaps behind them, the legs it stands on alone ----
def under():
    L = looks(); k, a = L['black'], L['alloy']; q = [box((.10, .26, 11.8), (s * .46, .95, -2.8), k, .012) for s in sides] + [box((.84, .14, .09), (0, .95, z), k, .008) for z in (-8.5, -6.7, -4.9, -3.1, -1.3, .5, 2.2)] + [rod(.075, 1.75, (0, .52, z), k, 10, 'x') for z in (-6.1, -7.3)] + [box((.40, .10, .40), (0, 1.0, 2.05), a, .01), rod(.045, .16, (0, 1.0 - .02, 2.05), a, 10)]
    for s in sides:
        q += [plate([(z - .52, .82), (z - .26, .66), (z, .60), (z + .26, .66), (z + .52, .82), (z + .52, .86), (z + .26, .72), (z, .67), (z - .26, .72), (z - .52, .86)], .085, k, .005, axis='x', at=s * .50) for z in (-6.1, -7.3)] + [box((.12, .30, .14), (s * .50, .80, z), k, .01) for z in (-5.45, -6.7, -7.95)] + [box((.62, .64, .025), (s * .95, .56, -8.02), L['gum'], .006), box((.64, .06, .05), (s * .95, .90, -8.02), a, .008)]
        q += [box((.13, .85, .13), (s * .78, .72, .10), a, .012), box((.10, .50, .10), (s * .78, .35, .10), a, .010), box((.32, .035, .32), (s * .78, .10, .10), a, .008), tube([(s * .78, .95, .18), (s * .46, .95, .85)], .022, a, 6), tube([(s * .78, .45, .04), (s * .50, .88, -.6)], .018, a, 6)] + [turned([(0, -.38), (.12, -.38), (.14, -.34), (.14, .34), (.12, .38), (0, .38)], (s * .22, .66, -4.6), k, 14, 'x')]
    q += [tube([(-.72, .82, .10), (.72, .82, .10)], .022, a, 6), tube([(.80, .82, .10), (1.10, .82, .10), (1.10, .62, .10), (1.18, .62, .10)], .012, a, 6, .02, 2), turned([(0, -.55), (.34, -.55), (.36, -.52), (.36, .52), (.34, .55), (0, .55)], (0, .66, -3.7), k, 0 or 14, 'x')][:3]
    F.make('under', q, (1280, 1536), 512, 320, room=dict(rigblack=.8))


for n, job in dict(flat=cab_flat, long=cab_long, chassis=chassis, wheel=wheel, box=box_trailer, tank=tank, open=open_ones, under=under).items():
    if not ONLY or n in ONLY: job()
F.write()
