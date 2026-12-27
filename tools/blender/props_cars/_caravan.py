# tools/blender/props_cars/_caravan.py: THE CARAVAN of the same maker: lapped sheet on a frame, two colours with a bright strip between, a riveted strip where the sides meet the roof, windows that
# tip out, the half-round lamps behind. Nose (the drawbar) to +z, its floor at 0.5.
from _shell import *
from _elders import dusk_at

SIDE = [(-2.30, .50), (2.12, .50), (2.46, .78), (2.62, 1.30), (2.55, 1.92), (2.24, 2.34), (1.62, 2.52), (-1.68, 2.52), (-2.28, 2.32), (-2.58, 1.84), (-2.62, 1.05), (-2.50, .64)]
BELT, WIDE = 1.15, 1.06
WINDOWS = {1: [(1.45, 1.38, 1.05, .62), (-1.55, 1.42, .95, .56)], -1: [(.90, 1.38, 1.20, .62), (-1.40, 1.42, .80, .50)]}   # by side: its middle (z), its sill, how wide, how high
DOOR = (-.76, -.10, .60, 2.30); ARCH = (-1.40, .33, .43)


def shape(fine=1):
    A = lambda n, least=6: max(least, int(round(n * fine))); round_ = rounded(SIDE, .30, A(5, 2)); inner = [(z * .982, 1.5 + (y - 1.5) * .965) for z, y in round_]
    out = hk.bevel(prism(round_, 'side', -WIDE, WIDE, 'white'), .035, A(3, 1), 60); cut(out, prism(inner, 'side', -WIDE + .035, WIDE - .035, 'inner'))
    for k in (-1, 1): cut(out, tube_x(ARCH[0], ARCH[1], ARCH[2], k * .80, k * 1.3, A(26, 12), 'dark'))
    hole = lambda z, y, w, h: rounded([(z - w / 2, y), (z + w / 2, y), (z + w / 2, y + h), (z - w / 2, y + h)], .06, A(3, 2)); wells = []
    for k, rows in WINDOWS.items():
        for z, y, w, h in rows: cut(out, prism(hole(z, y, w, h), 'side', k * .9, k * 1.3))
    cut(out, prism(rounded([(-.75, 1.42), (.75, 1.42), (.75, 2.0), (-.75, 2.0)], .08, A(3, 2)), 'front', 2.2, 3)); cut(out, prism(rounded([(-.45, 1.45), (.45, 1.45), (.45, 1.92), (-.45, 1.92)], .07, A(3, 2)), 'front', -3, -2.2))
    # the door is the piece cut out of its side, moved so that its hinge is at 0
    z0, z1, y0, y1 = DOOR; leaf = rounded([(z0, y0), (z1, y0), (z1, y1), (z0, y1)], .09, A(4, 2)); less = rounded([(z0 + .004, y0 + .004), (z1 - .004, y0 + .004), (z1 - .004, y1 - .004), (z0 + .004, y1 - .004)], .09, A(4, 2)); door = cut(copy(out, 'caravan_door'), prism(less, 'side', .9, 1.3), 'INTERSECT'); cut(out, prism(leaf, 'side', .9, 1.3))
    cut(door, prism(rounded([(z0 + .15, 1.70), (z1 - .15, 1.70), (z1 - .15, 2.12), (z0 + .15, 2.12)], .05, A(3, 2)), 'side', .9, 1.3))
    for o in (out, door):   # two colours, parted by an edge of the shape itself
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=(0, 0, BELT), plane_no=(0, 0, 1)); bm.to_mesh(o.data); bm.free(); names = [m.name for m in o.data.materials]
        if 'paint' not in names: o.data.materials.append(hk.material('paint')); names.append('paint')
        for f in o.data.polygons:
            if names[f.material_index] == 'white' and f.center.z < BELT: f.material_index = names.index('paint')
        tidy(o)
    P, D = [out], [door]; edge = rounded(SIDE, .30, A(6, 3)); i = next(j for j in range(len(edge)) if edge[j][1] < .501 and edge[(j + 1) % len(edge)][1] < .501); half = math.sqrt(ARCH[2] ** 2 - (.5 - ARCH[1]) ** 2)
    edge = [(ARCH[0] + half, .50), *edge[i + 1:], *edge[:i + 1], (ARCH[0] - half, .50)]   # it stops at the wheel's arch
    for k in (-1, 1):   # the strips: at the corner all round, and the bright one along the belt
        P.append(hk.tube([B((k * (WIDE - .002), 1.5 + (y - 1.5) * 1.002, z * 1.001)) for z, y in edge], .014, A(5, 4), 'zinc'))
        for a, b in (((-2.60, DOOR[0] - .02), (DOOR[1] + .02, 2.56)) if k > 0 else ((-2.60, 2.56),)): P.append(hk.box((.012, b - a, .05), .004, 'chrome', Matrix.Translation(B((k * (WIDE + .006), BELT, (a + b) / 2)))))
        for z, y, w, h in WINDOWS[k]: P += frame(k, z, y, w, h, A)
        P.append(hk.tube([B((k * .62, .53, 2.30)), B((k * .05, .50, 3.40))], .042, A(8, 5), 'iron')); P += dusk_at(k * .80, .84, -2.575, .085); P.append(hk.box((.05, 4.6, .09), .006, 'iron', Matrix.Translation(B((k * .62, .455, -.1)))))
        P.append(hk.lathe([(0, 0), (.05, 0), (.05, .02), (.022, .03), (.022, .40), (0, .40)], A(8, 6), 'iron', Matrix.Translation(B((k * .85, .06, -2.25)))))
    D.append(hk.box((.012, DOOR[1] - DOOR[0] - .03, .05), .004, 'chrome', Matrix.Translation(B((WIDE + .006, BELT, (z0 + z1) / 2))))); D += frame(1, (z0 + z1) / 2, 1.70, z1 - z0 - .30, .42, A, False); D.append(bar([(WIDE - .004, 1.32, z1 - .09), (WIDE + .035, 1.32, z1 - .08), (WIDE + .035, 1.32, z1 - .17), (WIDE - .004, 1.32, z1 - .18)], .014, .022, 'chrome', n=A(6, 4)))
    for s, w, y, h, zf in ((1, 1.5, 1.42, .58, 2.61), (-1, .9, 1.45, .47, -2.60)): P += [hk.box((w + .07, .035, .035), .006, 'zinc', Matrix.Translation(B((0, q, zf + (s * -.03 if q > 1.7 else 0))))) for q in (y - .015, y + h + .015)]
    # drawbar: the coupling, its jockey wheel, the gas bottle on it
    P.append(hk.box((.09, .30, .07), .015, 'iron', Matrix.Translation(B((0, .50, 3.44))))); P.append(hk.lathe([(0, 0), (.055, 0), (.055, .02), (.024, .05), (.024, .62), (0, .62)], A(8, 6), 'iron', Matrix.Translation(B((0, .02, 3.18))))); P.append(hk.lathe([(0, 0), (.13, .0), (.155, .04), (.155, .44), (.12, .55), (.05, .60), (.05, .66), (0, .66)], A(16, 8), 'zinc', Matrix.Translation(B((.0, .52, 2.86))))); P.append(turned_axle(A))
    # the roof: a hatch, a pipe with its hat
    P.append(hk.box((.62, .62, .07), .015, 'zinc', Matrix.Translation(B((.1, 2.55, .5))))); P.append(hk.lathe([(0, 0), (.05, 0), (.05, .22), (.10, .24), (.04, .31), (0, .31)], A(10, 6), 'zinc', Matrix.Translation(B((-.4, 2.51, -1.0)))))
    # inside, as much as a window shows: floor, a bench and table in the nose, a cupboard with its sink, the bed
    b = lambda w, d, h, x, y, z, m, e=.012: P.append(hk.box((w, d, h), e, m, Matrix.Translation(B((x, y, z)))))
    b(2.0, 4.6, .03, 0, .56, 0, 'timber', 0); b(1.9, .55, .42, 0, .78, 2.05, 'cloth', .04); b(1.0, .6, .04, 0, 1.18, 1.45, 'timber'); b(.50, 1.5, .85, -.77, 1.0, .1, 'timber'); b(.50, 1.5, .04, -.77, 1.45, .1, 'zinc'); b(1.9, 1.2, .22, 0, .95, -1.75, 'cloth', .05); b(1.9, 1.2, .30, 0, .70, -1.75, 'timber'); b(1.9, .35, .40, 0, 2.18, -2.05, 'timber')
    door = hk.join('caravan_door', D); door.data.transform(Matrix.Translation(B((-1.06, 0, -z0)))); return {'caravan': hk.join('caravan', P), 'caravan_door': door}


def frame(k, z, y, w, h, A, tip=True):
    """A window's frame, and the peak of sheet over it."""
    x = k * (WIDE + .006); out = [hk.box((.03, w + .07, .035), .006, 'zinc', Matrix.Translation(B((x, q, z)))) for q in (y - .014, y + h + .014)] + [hk.box((.03, .035, h), .006, 'zinc', Matrix.Translation(B((x, y + h / 2, z + e * (w / 2 + .014))))) for e in (-1, 1)]
    if tip: a = [(k * (WIDE + .01), y + h + .055, z + e * (w / 2 + .05)) for e in (-1, 1)]; from _saloon import blade; out.append(blade(a, [(p[0] + k * .11, p[1] - .05, p[2]) for p in a], .008, 'zinc'))
    return out


def turned_axle(A): return hk.lathe([(0, -.95), (.035, -.95), (.035, .95), (0, .95)], A(8, 6), 'iron', Matrix.Translation(B((0, .33, ARCH[0]))) @ hk.turned(y=90))


def lines(P, N):
    from _wear import to_line
    x, y, z = P.T; far = np.full(len(x), 9., np.float32); side = np.abs(N[:, 0]) > .6; z0, z1, y0, y1 = DOOR; hatch = [(1.62, .62), (2.12, .62), (2.12, 1.02), (1.62, 1.02), (1.62, .62)]
    return [(np.where(side & (x < 0), to_line(z, y, hatch), far), .008, .006), (np.where(~side & (np.abs(N[:, 1]) > .5) & (y > 1.6), np.minimum(np.abs(z - .9), np.abs(z + .9)), far), .006, .004)]


def press(P, N):
    """The laps: every 11.5 cm the sheet above comes out over the one below."""
    x, y, z = P.T; side = np.abs(N[:, 0]) > .6; end = (np.abs(N[:, 2]) > .45) & ~side; k = (y - .5) / .115; return np.where((side | end) & (np.abs(y - BELT) > .03), .009 * (1 - (k % 1)) ** 1.6, 0).astype(np.float32)
