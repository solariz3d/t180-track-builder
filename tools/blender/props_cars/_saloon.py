# tools/blender/props_cars/_saloon.py: THE SALOON of the one maker whose cars lie about this desert, from the years when the wings had just been drawn into the side. No real maker's.
# WHAT THE WHOLE FAMILY WEARS: a low sun of upright bars in the nose with a lamp sunk in the wing at each end of it, a pressed spear from the lamp that dies in the rear wing, a visor over the
# screen, louvres along the bonnet, a grooved roof, and two half-round lamps behind. sun(), lamp(), visor(), dusk(), press() here serve all of them.
#   saloon         the body, open where bonnet, door and glass were: floor, benches, steering wheel, bulkhead, engine, bumpers, lamps
#   saloon_bonnet, saloon_door   the pieces cut out of it (the driver's door, +x), in their places: each can wear another car's colour, or be gone
#   saloon_glass   the panes          wheel  one wheel, its middle at 0 and its outside to +x
from mathutils.bvhtree import BVHTree
from _shell import *

BODY = dict(ends=(-2.245, 2.245), round=(4.6, 5.6),
            wide=curve([(-2.245, .765), (-1.95, .845), (-1.40, .892), (-.7, .876), (0, .872), (.9, .872), (1.45, .884), (1.9, .855), (2.245, .79)]),
            shoulder=curve([(-2.1, 0), (-1.4, .35), (-.4, .85), (.6, 1), (2.245, 1)]), valley=curve([(-2.245, .35), (-1.8, .45), (-1.3, .1), (.9, .1), (1.25, .8), (2.0, 1), (2.245, .7)]),
            low=curve([(-2.245, .43), (-1.95, .36), (-1.4, .31), (0, .29), (1.4, .30), (2.0, .35), (2.245, .41)]),
            crown=curve([(-2.245, .835), (-1.95, .90), (-1.4, .972), (-.6, .950), (.4, .950), (1.2, .965), (1.8, .965), (2.245, .925)]),
            middle=curve([(-2.245, .80), (-1.98, .895), (-1.6, .97), (-1.1, .99), (.6, 1.0), (1.0, 1.015), (1.6, 1.0), (2.0, .965), (2.245, .915)]))
CABIN = [(.80, -1.74, 1.00, .74), (.94, -1.72, .955, .766), (1.12, -1.64, .85, .752), (1.28, -1.49, .71, .712), (1.39, -1.32, .56, .655), (1.455, -1.12, .37, .57), (1.49, -.88, .12, .44), (1.505, -.66, -.14, .24), (1.508, -.46, -.34, .03)]
AXLES, WHEEL, TRACK = (-1.36, 1.40), .335, .75
# the openings and the gaps: side views are (z, y), the bonnet and the boot lie in (x, z)
PANES = {'front': [(-.215, 1.02), (.70, 1.02), (.45, 1.335), (-.215, 1.365)], 'back': [(-.315, 1.02), (-1.42, 1.02), (-1.19, 1.31), (-.315, 1.365)]}
SCREEN, REAR = [(-.63, 1.05), (.63, 1.05), (.51, 1.345), (-.51, 1.345)], [(-.55, 1.07), (.55, 1.07), (.43, 1.325), (-.43, 1.325)]
DOORS = {'front': [(-.265, .40), (.80, .40), (.86, .55), (.86, .92), (.79, .985), (-.265, .985)], 'back': [(-.265, .40), (-.265, .985), (-1.50, .985), (-1.36, .82), (-1.02, .74), (-.93, .56), (-.90, .40)]}
DOOR = [(-.265, .40), (.80, .40), (.86, .55), (.86, .92), (.50, 1.375), (-.265, 1.405)]
FRAMES = [[(-.265, .985), (-.265, 1.405)], [(.79, .985), (.50, 1.375), (-.265, 1.405), (-1.22, 1.355), (-1.50, .985)]]   # the doors' upper halves
BONNET, BOOT = [(-.60, 1.16), (.60, 1.16), (.60, 1.70), (.52, 2.00), (.36, 2.10), (-.36, 2.10), (-.52, 2.00), (-.60, 1.70)], [(-.58, -1.80), (.58, -1.80), (.56, -2.03), (.44, -2.175), (-.44, -2.175), (-.56, -2.03)]
SPEAR = [(2.0, .775), (.9, .785), (-.6, .765), (-1.95, .70)]


# ---- the family's own ------------------------------------------------------------------------------------------------------------------------------------

class Skin:
    """Where the body's skin lies, for what is set on it: front(x, y) and back(x, y) give z, side(z, y, k) gives x, top(x, z) gives y."""
    def __init__(self, ob):
        self.t = BVHTree.FromPolygons([v.co for v in ob.data.vertices], [tuple(f.vertices) for f in ob.data.polygons])
    def ray(self, p, d):
        h = self.t.ray_cast(Vector(B(p)), Vector(B(d)))[0]
        if h is None: raise ValueError(f'no skin from {p} along {d}')
        return h
    def front(self, x, y): return -self.ray((x, y, 9), (0, 0, -1)).y
    def back(self, x, y): return -self.ray((x, y, -9), (0, 0, 1)).y
    def side(self, z, y, k=1): return self.ray((9 * k, y, z), (-k, 0, 0)).x
    def top(self, x, z): return self.ray((x, 9, z), (0, -1, 0)).z


def blade(a, b, t, mat):
    """A sheet between two lines of points, t thick."""
    n = len(a); a, b = np.array(a, float), np.array(b, float); v = [*a, *b, *(b - (0, t, 0)), *(a - (0, t, 0))]; f = []
    for i in range(n - 1):
        for q in range(4): r = (q + 1) % 4; f.append((q * n + i, q * n + i + 1, r * n + i + 1, r * n + i))
    return mesh(v, f + [tuple(q * n for q in range(4)), tuple(q * n + n - 1 for q in range(3, -1, -1))], mat)


def sun(skin, foot, r, squash, bars, A, wide=.021, bent=None):
    """The low sun: bars from one foot, bowed out a little, a lip round them, the dark behind. bent: by bar, how far it is knocked in and to the side, or None where it is gone. Returns the parts and the outline of its mouth (x, y)."""
    n = A(24, 12); arc = [(r * math.cos(math.pi * k / n), foot + r * squash * math.sin(math.pi * k / n)) for k in range(n + 1)]; parts = []; z = lambda x, y: skin.front(max(-.74, min(.74, x)), y)
    for i in range(bars):
        if bent and i in bent and bent[i] is None: continue
        kick, lean = (bent or {}).get(i, (0, 0)); a = math.pi * (i + .5) / bars; c, s = math.cos(a), math.sin(a); path = []
        for t in np.linspace(.24, .985, A(5, 3)): x, y = c * r * t, foot + s * r * squash * t; path.append((x - s * lean * math.sin(math.pi * t), y + c * lean * math.sin(math.pi * t), z(x, y) - .030 + (.022 - kick) * math.sin(math.pi * t)))
        P = [np.array(p) for p in path]; across = np.array((-s, c, 0)); v, f = [], []
        for q, p in enumerate(P):
            w = wide * (.45 + .55 * q / (len(P) - 1)); v += [tuple(p + across * w), tuple(p + (0, 0, .016)), tuple(p - across * w), tuple(p - (0, 0, .010))]
        for q in range(len(P) - 1): f += [(q * 4 + e, q * 4 + (e + 1) % 4, q * 4 + 4 + (e + 1) % 4, q * 4 + 4 + e) for e in range(4)]
        parts.append(mesh(v, f + [(0, 1, 2, 3), tuple(4 * (len(P) - 1) + e for e in (3, 2, 1, 0))], 'chrome'))
    hub = r * .25; parts.append(mesh([(hub * math.cos(math.pi * k / 8), foot + hub * squash * math.sin(math.pi * k / 8), z(0, foot) + d) for d in (-.05, .006) for k in range(9)], [tuple(range(9)), tuple(range(9, 18))] + [(k, (k + 1) % 9, 9 + (k + 1) % 9, 9 + k) for k in range(9)], 'chrome'))
    parts.append(hk.tube([B((x, y, z(x, y) + .004)) for x, y in arc], .014, A(6, 4), 'chrome'))
    back = min(z(x, y) for x, y in arc) - .09; parts.append(mesh([(x * .98, y, back) for x, y in arc], [tuple(range(n + 1))], 'dark'))
    return parts, arc


def lamp(skin, x, y, r, A, whole):
    """A lamp sunk in the wing: its ring on the skin, the bowl, and its glass if it still has one."""
    z = skin.front(x, y); s = r / .115
    parts = [turned_z([(.108 * s, -.07), (.122 * s, -.02), (.127 * s, .010), (.118 * s, .024), (.106 * s, .018), (.100 * s, -.004)], x, y, z, A(24, 10), 'chrome')]
    return parts + ([turned_z([(.102 * s, -.004), (.080 * s, .018), (.045 * s, .032), (0, .037)], x, y, z, A(22, 10), 'lamp')] if whole else [turned_z([(.101 * s, -.004), (.075 * s, -.055), (.03 * s, -.075), (0, -.078)], x, y, z, A(20, 8), 'dark')])


def dusk(skin, x, y, r, A):
    """A half-round lamp behind, flat side down."""
    n = A(12, 6); arc = [(r * math.cos(math.pi * k / n), r * math.sin(math.pi * k / n)) for k in range(n + 1)]; rim = arc + [(-r * .5, -.004), (0, -.004), (r * .5, -.004)]; at = lambda q, s, d: (x + q[0] * s, y + q[1] * s, skin.back(x + q[0] * .9, y + q[1] * .9) - d); m = len(rim)
    v = [at(q, 1.0, -.02) for q in rim] + [at(q, 1.0, .010) for q in rim] + [at(q, .72, .030) for q in rim]; f = [tuple(range(m)), tuple(range(2 * m, 3 * m))] + [(j * m + i, j * m + (i + 1) % m, (j + 1) * m + (i + 1) % m, (j + 1) * m + i) for j in (0, 1) for i in range(m)]
    return [mesh(v, f, 'redlamp'), hk.tube([B(at(q, 1.06, .004)) for q in rim], .010, A(6, 4), 'chrome', closed=True, cap=False)]


def visor(skin, half, y, out, drop, A):
    """The peak over the screen, against a sun that stands in it all day."""
    n = A(13, 6); X = np.linspace(-half, half, n); a = [(x, y - .035 * (x / half) ** 2, skin.front(x, y - .035 * (x / half) ** 2) - .012) for x in X]; b = [(x * 1.02, p[1] - drop - .01 * (x / half) ** 2, p[2] + out * (1 - .45 * abs(x / half) ** 3)) for x, p in zip(X, a)]
    return blade(a, b, .010, 'paint')


def spear_at(z, line=SPEAR):
    """The spear's height and half its width at z, for whole pictures of points: broad at the lamp, nothing at its end."""
    q = np.array(sorted(line)); y = np.interp(z, q[:, 0], q[:, 1]); return y, .042 * np.clip((z - q[0, 0]) / (q[-1, 0] - q[0, 0]), 0, 1) * (z < q[-1, 0])


def barrel(x, y, r, z0, z1, A):
    """What the lamp sits in: it swells out of the wing and ends in a round lip, square to the road ahead."""
    n = A(22, 12); rows = [(z0, .30), (z0 + (z1 - z0) * .30, .66), (z0 + (z1 - z0) * .62, .90), (z1 - .07, 1.0), (z1 - .015, .985), (z1, .93)]
    return loft([[(x + r * s * math.cos(TAU * k / n), y - .03 * (1 - s) + r * s * math.sin(TAU * k / n), z) for k in range(n)] for z, s in rows], 'paint')


# ---- the car ---------------------------------------------------------------------------------------------------------------------------------------------

def shape(fine=1, bare=False):
    """bare: the metal alone, as a breaker leaves it."""
    A = lambda n, least=6: max(least, int(round(n * fine))); seg = 4 if fine > .8 else 2
    out = cut(hull(BODY, 0, A(34, 14), A(24, 9), 'paint'), cabin(CABIN, 0, A(32, 16), A(11, 6), 'paint'), 'UNION')
    for k in (-1, 1): cut(out, barrel(k * .655, .735, .146, 1.52, 2.235, A), 'UNION')
    skin = Skin(out)
    ins = cut(hull(BODY, .035, A(16, 10), A(9, 7), 'inner'), cabin(CABIN, .035, A(20, 12), A(7, 5), 'inner'), 'UNION')
    for z in AXLES:   # the wheels' houses stay closed toward the inside
        for k in (-1, 1): cut(ins, tube_x(z, .36, .445, k * .50, k * 1.0, A(18, 10), 'dark'))
    cut(out, ins)
    for i, z in enumerate(AXLES):
        for k in (-1, 1): cut(out, tube_x(z, .36, .405 if i else .385, k * .53, k * 1.1, A(28, 12), 'dark'))
    panes = {k: rounded(v, .055, seg) for k, v in PANES.items()}; front, rear = rounded(SCREEN, .08, seg), rounded(REAR, .09, seg)
    # the panes first, from a thin skin that lies in the middle of the metal
    thin = cut(cabin(CABIN, .014, A(32, 16), A(11, 6), 'glasspane'), cabin(CABIN, .019, A(32, 16), A(11, 6), 'glasspane')); glass = []
    grown = lambda poly, d: [tuple(np.array(p) + d * (np.array(p) - np.mean(poly, 0)) / np.linalg.norm(np.array(p) - np.mean(poly, 0))) for p in poly]
    for poly, view, lo, hi in ((panes['back'], 'side', -1, 1), (panes['front'], 'side', -1, 1), (front, 'front', .25, 1.5), (rear, 'front', -2.1, -.9)):
        glass.append(cut(copy(thin), prism(grown(poly, .012), view, lo, hi, 'glasspane'), 'INTERSECT'))
    bpy.data.objects.remove(thin)
    for p in panes.values(): cut(out, prism(p, 'side', -1.2, 1.2))
    cut(out, prism(front, 'front', .2, 1.6)); cut(out, prism(rear, 'front', -2.2, -.9))
    # the bonnet and the driver's door: the shell within its outline, a gap smaller all round
    less = lambda poly, d: [tuple(np.array(p) - d * np.sign(np.array(p) - (np.max(poly, 0) + np.min(poly, 0)) / 2)) for p in poly]
    lid = rounded(BONNET, .05, seg); bonnet = cut(copy(out, 'saloon_bonnet'), prism(less(lid, .004), 'top', .82, 1.3, 'cut'), 'INTERSECT'); cut(out, prism(lid, 'top', .82, 1.3, 'cut'))
    leaf = rounded(DOOR, .05, seg); door = cut(copy(out, 'saloon_door'), prism(less(leaf, .004), 'side', .52, 1.2, 'cut'), 'INTERSECT'); cut(out, prism(leaf, 'side', .52, 1.2, 'cut'))
    fan, mouth = sun(skin, .505, .47, .86, 13, A, bent={1: (.03, .02), 2: (.06, .035), 3: (.075, .02), 4: (.05, -.03), 8: None, 9: (.02, .03), 11: None}); cut(out, prism(mouth, 'front', 1.9, 2.6, 'dark'))
    for k in (-1, 1): cut(out, prism([(k * .655 + .112 * math.cos(TAU * q / 20), .735 + .112 * math.sin(TAU * q / 20)) for q in range(20)], 'front', 2.07, 2.6, 'dark'))
    for o in (out, bonnet, door): tidy(o)
    lips = []
    for i, z in enumerate(AXLES):
        r = .411 if i else .391
        for k in (-1, 1): a = [t for t in np.radians(np.linspace(-9, 189, A(19, 10))) if .36 + r * math.sin(t) > BODY['low'](z + r * math.cos(t)) + .02]; lips.append(hk.tube([B((skin.side(z + r * math.cos(t), .36 + r * math.sin(t), k) - k * .002, .36 + r * math.sin(t), z + r * math.cos(t))) for t in a], .010, A(6, 4), 'paint'))
    if bare:
        for o in (bonnet, door, *glass, *lips, *fan): bpy.data.objects.remove(o)
        return {'saloon': out}
    parts = [out, *lips, *fan, visor(skin, .60, 1.405, .15, .028, A)]
    for k in (-1, 1): parts += lamp(skin, k * .655, .735, .115, A, k > 0) + dusk(skin, k * .635, .655, .092, A)
    # bumpers: a blade that follows the body, two horns on it, two irons behind
    for s in (1, -1):
        own = len(parts); end = lambda x: (skin.front if s > 0 else skin.back)(x * .90, .50) + s * .055; y = .425 if s > 0 else .44
        mid = [(x, y, end(x)) for x in np.linspace(-.78, .78, A(17, 8))]; turn = lambda k: [(k * .865, y, mid[0][2] - s * .055), (k * .915, y, mid[0][2] - s * .14), (k * .925, y, mid[0][2] - s * .30)]
        parts.append(bar(turn(-1)[::-1] + mid + turn(1), .035, .125, 'chrome', .55, A(10, 6)))
        for k in (-1, 1):
            parts.append(hk.box((.062, .060, .215), .022, 'chrome', Matrix.Translation(B((k * .36, y + .01, end(.36) + s * .030))), segments=A(3, 1))); parts.append(hk.box((.05, .22, .05), .004, 'iron', Matrix.Translation(B((k * .52, y, end(.52) - s * .085)))))
        for o in parts[own:]: o.data.transform(Matrix.Translation(B((-.5, y, end(.5)))) @ hk.turned(y=9 if s > 0 else -4, z=-4 if s > 0 else 2) @ Matrix.Translation(B((.5, -y, -end(.5)))))   # one end has come down
    grips = []
    for k, z0, to in ((1, -.17, grips), (-1, -.17, parts), (1, -1.12, parts), (-1, -1.12, parts)): X = lambda z: skin.side(z, .885, k); to.append(bar([(X(z0) - k * .006, .885, z0), (X(z0 + .02) + k * .026, .888, z0 + .02), (X(z0 + .11) + k * .026, .888, z0 + .11), (X(z0 + .14) - k * .006, .885, z0 + .14)], .014, .022, 'chrome', n=A(6, 4)))
    door = hk.join('saloon_door', [door, *grips])
    # inside: a floor, two benches, the wheel, the board, the bulkhead, and what is left under the bonnet
    parts.append(hk.box((1.40, 2.55, .02), 0, 'inner', Matrix.Translation(B((0, .345, -.42)))))
    for z in (.02, -.95):
        parts.append(hk.box((1.24, .50, .17), .045, 'cloth', Matrix.Translation(B((0, .56, z + .02))) @ hk.turned(x=-4), segments=A(2, 1))); parts.append(hk.box((1.24, .13, .52), .045, 'cloth', Matrix.Translation(B((0, .83, z - .27))) @ hk.turned(x=14), segments=A(2, 1)))
        parts.append(hk.box((1.12, .42, .13), 0, 'dark', Matrix.Translation(B((0, .42, z)))))
    parts.append(hk.box((1.36, .16, .17), .03, 'paint', Matrix.Translation(B((0, .925, .74))))); parts.append(hk.box((1.42, .02, .56), 0, 'inner', Matrix.Translation(B((0, .64, 1.05)))))
    hub = (.36, .985, .50); at = lambda a, r: B((hub[0] + r * math.cos(a), hub[1] + r * math.sin(a) * .86, hub[2] - r * math.sin(a) * .5)); n = A(18, 8)
    parts.append(hk.tube([at(TAU * k / n, .19) for k in range(n)], .012, A(6, 4), 'dark', closed=True, cap=False)); parts.append(hk.tube([B(hub), B((.36, .90, .68))], .018, A(6, 4), 'dark')); parts += [hk.tube([B(hub), at(a, .185)], .008, 4, 'dark') for a in (.2, math.pi - .2, -math.pi / 2)]
    parts.append(hk.box((.30, .66, .34), .03, 'iron', Matrix.Translation(B((0, .62, 1.56))))); parts.append(hk.box((.17, .60, .07), .02, 'zinc', Matrix.Translation(B((0, .825, 1.56))))); parts.append(turned_y([(0, 0), (.13, 0), (.135, .02), (.135, .075), (.12, .09), (0, .09)], .17, .80, 1.50, A(16, 8), 'dark'))
    for i in range(3): parts.append(hk.tube([B((-.15, .74, 1.36 + i * .2)), B((-.23, .70, 1.36 + i * .2)), B((-.25, .60, 1.40 + i * .16))], .024, A(7, 4), 'iron'))
    parts.append(hk.box((.92, .05, .42), .008, 'iron', Matrix.Translation(B((0, .62, 1.94))))); parts.append(hk.box((1.0, 1.0, .02), 0, 'dark', Matrix.Translation(B((0, .40, 1.62)))))
    return {'saloon': hk.join('saloon', parts), 'saloon_bonnet': bonnet, 'saloon_door': door, 'saloon_glass': hk.join('saloon_glass', [tidy(g) for g in glass])}


def turned_y(profile, x, y, z, seg, mat): return hk.lathe(profile, seg, mat, Matrix.Translation(B((x, y, z))))


def wheel(fine=1, r=WHEEL, wide=.17, rim=.205):
    """A cross-ply with a tall wall on a pressed rim, a cap in the middle. The outside looks to +x."""
    n = max(10, int(26 * fine)); w = wide / 2
    tyre = [(rim - .004, -w * .72), (rim + .03, -w * .98), (r - .055, -w * 1.06), (r - .018, -w * .90), (r - .002, -w * .62), (r, 0), (r - .002, w * .62), (r - .018, w * .90), (r - .055, w * 1.06), (rim + .03, w * .98), (rim - .004, w * .72)]
    dish = [(rim - .002, -w * .72), (rim - .025, -w * .3), (rim - .025, w * .45), (rim + .006, w * .74), (rim + .004, w * .80), (rim - .016, w * .74), (rim - .032, w * .40), (rim - .075, w * .28), (rim - .105, w * .46), (.088, w * .50)]
    cap = [(.092, w * .50), (.090, w * .62), (.070, w * .80), (.035, w * .90), (0, w * .92)]
    return hk.join('wheel', [turned_x(tyre, 0, 0, 0, 1, n, 'rubber'), turned_x(dish, 0, 0, 0, 1, n, 'rim'), turned_x(cap, 0, 0, 0, 1, max(8, n * 2 // 3), 'chrome')])


# ---- what is pressed into the skin and where it is parted: read by _wear.coat() ------------------------------------------------------------------------

def lines(P, N):
    from _wear import to_line
    x, y, z = P.T; side = np.abs(N[:, 0]) > .45; top = N[:, 1] > .25; far = np.full(len(x), 9., np.float32); out = []; shut = lambda p: [*rounded(p, .05, 4), rounded(p, .05, 4)[0]]
    for d in DOORS.values(): out.append((np.where(side, to_line(z, y, shut(d)), far), .0065, .006))
    for f in FRAMES: out.append((np.where(side, to_line(z, y, f), far), .005, .005))
    out.append((np.where((top | (z < -2.0)) & (z < -1.7), to_line(x, z, shut(BOOT)), far), .0065, .006)); out.append((np.where((x < 0) & side, np.abs(np.hypot(z + 1.72, y - .845) - .062), far), .005, .004))
    for i in range(8): out.append((np.where(top & (np.abs(np.abs(x) - .42) < .085) & (y < 1.1), np.abs(z - 1.30 - i * .09), far), .008, .007))   # the louvres' slits
    return out


def press(P, N):
    """Metres the presses pushed the metal out: the spear, the louvres' hoods, the roof's grooves."""
    x, y, z = P.T; side = np.abs(N[:, 0]) > .35; s, w = spear_at(z); d = np.abs(y - s); H = np.where(side & (w > .002) & (d < w), .50 * np.minimum(w - d, .020) + .002, 0)
    k = (z - 1.30) / .09; on = (np.abs(np.abs(x) - .42) < .08) & (N[:, 1] > .5) & (y < 1.1) & (k > 0) & (k < 7.6); H += np.where(on, .010 * (1 - (k % 1)) * np.clip((.08 - np.abs(np.abs(x) - .42)) / .012, 0, 1), 0)
    for g in (-.30, -.15, 0, .15, .30): H -= np.where((N[:, 1] > .75) & (y > 1.40), .007 * np.exp(-((x - g) / .011) ** 2) * np.clip((.62 - np.abs(z + .42)) / .08, 0, 1), 0)
    return H.astype(np.float32)
