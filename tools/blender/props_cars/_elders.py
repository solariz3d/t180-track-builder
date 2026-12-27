# tools/blender/props_cars/_elders.py: THE MAKER'S FIRST AGE, lorry and pickup: a cab, a narrow bonnet that ends in a tall sun, round wings of their own with a lamp barrel on each. elder(M) makes
# either from its measures. And what the lorry carries: a box, or a bed of planks.
from _shell import *
from _saloon import sun, lamp, dusk, visor, barrel, Skin

# cab: level rows (height, back, front, half width)    nose: (z, half width, top)    wing: from, to (x), the arch's radius, how high its middle stands, its angles from the front round to the back
LORRY = dict(name='lorry', cab=[(.70, 2.06, 3.36, .98), (1.0, 2.03, 3.40, 1.06), (1.68, 2.03, 3.38, 1.075), (1.80, 2.04, 3.33, 1.065), (2.14, 2.08, 3.20, 1.02), (2.37, 2.14, 3.05, .95), (2.48, 2.24, 2.91, .83), (2.54, 2.40, 2.74, .55), (2.555, 2.54, 2.60, .06)],
    nose=[(3.2, .74, 1.68), (3.7, .69, 1.66), (4.2, .60, 1.60), (4.50, .53, 1.54)], low=.78, side=[(2.36, 1.74), (3.12, 1.74), (2.96, 2.25), (2.36, 2.27)], screen=(.10, .86, 1.78, 2.27), wing=(.56, 1.15, .60, .53, -28, 186), axle=3.75, lamp=(.86, 1.21, .145, 3.86, 4.36), sun=(.86, .43, 1.42, 11),
    door=[(2.30, .84), (3.26, .84), (3.26, 1.66), (2.98, 2.33), (2.30, 2.35)], visor=(.84, 2.34, .22), spear=[(4.3, 1.33), (3.3, 1.40), (2.08, 1.33)], bump=(4.70, .62, 1.10, .19), louvre=(3.45, 4.15, 1.22, 1.42), wheel=.5)
PICKUP = dict(name='pickup', cab=[(.42, -.32, .98, .74), (.62, -.345, 1.02, .795), (1.10, -.345, 1.01, .81), (1.18, -.34, .975, .80), (1.40, -.31, .85, .765), (1.53, -.26, .70, .70), (1.60, -.18, .55, .60), (1.635, -.02, .38, .38), (1.64, .14, .22, .04)],
    nose=[(.85, .57, 1.115), (1.3, .53, 1.10), (1.8, .45, 1.05), (2.16, .39, .995)], low=.50, side=[(-.12, 1.15), (.80, 1.15), (.63, 1.455), (-.12, 1.47)], screen=(.05, .64, 1.17, 1.465), wing=(.43, .87, .43, .38, -26, 188), axle=1.46, lamp=(.645, .84, .118, 1.50, 1.95), sun=(.55, .315, 1.22, 11),
    door=[(-.18, .54), (.90, .54), (.90, 1.10), (.66, 1.51), (-.18, 1.53)], visor=(.62, 1.50, .15), spear=[(1.9, .86), (1.0, .90), (-.3, .86)], bump=(2.24, .44, .80, .125), louvre=(1.12, 1.80, .80, .94), wheel=.36)


def wing(x0, x1, r, zc, yc, a0, a1, A, k):
    """A round wing over a wheel: a sheet carried round the arch, falling away at its outer edge."""
    w = x1 - x0; cross = [(0, .105), (.30, .125), (.58, .115), (.80, .075), (.94, .015), (1.0, -.075)]; s = r / .6; n = A(18, 8); v, f, m = [], [], 2 * len(cross)
    for i in range(n + 1):
        t = math.radians(a0 + (a1 - a0) * i / n); low = max(0, abs((i / n) - .5) - .38) / .12 * .05   # its two ends draw in a little
        for d, row in ((0, cross), (-.018, cross[::-1])):
            for u, h in row: R = r + (h + d) * s - low; v.append((k * (x0 + w * u - (d * -.6 if u > .9 else 0)), yc + R * math.sin(t), zc + R * math.cos(t)))
    for i in range(n): f += [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for j in range(m)]
    c = len(cross)
    for i in (0, n): f += [(i * m + j, i * m + j + 1, i * m + m - 2 - j, i * m + m - 1 - j) for j in range(c - 1)]
    return mesh(v, f, 'paint')


def elder(M, fine=1):
    A = lambda n, least=6: max(least, int(round(n * fine))); seg = 4 if fine > .8 else 2; N = M['name']; g = M['wheel'] / .5
    cab = cabin(M['cab'], 0, A(36, 16), A(14, 7), 'paint', 7); inn = cabin(M['cab'], .04, A(20, 12), A(8, 5), 'inner', 7); at = curve(M['nose']); z0, z1 = M['nose'][0][0], M['nose'][-1][0]; lo = M['low']; rings = []
    for i, z in enumerate([*np.linspace(z0, z1 - .10 * g, A(8, 4)), z1 - .04 * g, z1 - .012 * g, z1]):
        hw, top = at(z); e = {0: 1}.get(0) if z < z1 - .05 * g else 1 - .10 * ((z - (z1 - .05 * g)) / (.05 * g)) ** 2; h = top - lo; half = spline([(0, lo), (.7 * hw, lo), (hw, lo + .02), (hw, lo + .45 * h), (.985 * hw, lo + .70 * h), (.93 * hw, lo + .86 * h), (.74 * hw, top - .035 * g), (.40 * hw, top - .004), (.10 * hw, top + .012 * g), (0, top + .018 * g)], A(14, 8)); c = lo + h / 2
        rings.append([(x * e, c + (y - c) * e, z) for x, y in half] + [(-x * e, c + (y - c) * e, z) for x, y in half[-2:0:-1]])
    out = cut(cut(cab, inn), loft(rings, 'paint'), 'UNION')
    for k in (-1, 1): x, y, r, za, zb = M['lamp']
    skin = Skin(out); parts = []
    # glass, before its holes
    thin = cut(cabin(M['cab'], .016, A(30, 14), A(12, 6), 'glasspane', 7), cabin(M['cab'], .021, A(30, 14), A(12, 6), 'glasspane', 7)); xa, xb, ya, yb = M['screen']; side = rounded(M['side'], .06 * g + .02, seg); glass = []
    scr = [rounded([(k * xa, ya), (k * xb, ya), (k * (xb - .05), yb), (k * xa, yb)], .06 * g + .01, seg) for k in (-1, 1)]; back = rounded([(-xb * .62, ya + .05), (xb * .62, ya + .05), (xb * .58, yb - .04), (-xb * .58, yb - .04)], .07 * g + .02, seg); mid = sum(z for z, _ in M['side']) / 4
    front = (mid + .05, 9) ; rear = (-9, mid - .2)
    for poly, view, (a, b) in ((side, 'side', (-2, 2)), (scr[0], 'front', front), (scr[1], 'front', front), (back, 'front', rear)):
        big = [tuple(np.array(p) * 1.0 + .010 * (np.array(p) - np.mean(poly, 0)) / np.linalg.norm(np.array(p) - np.mean(poly, 0))) for p in poly]; glass.append(cut(copy(thin), prism(big, view, a, b, 'glasspane'), 'INTERSECT')); cut(out, prism(poly, view, a, b))
    bpy.data.objects.remove(thin)
    foot, r, squash, bars = M['sun']; fan, mouth = sun(skin, foot, r, squash, bars, A, .019); cut(out, prism(mouth, 'front', z1 - .14 * g, 9, 'dark')); tidy(out); x0, x1, ra, yc, a0, a1 = M['wing']; ax = M['axle']
    for k in (-1, 1):
        w = wing(x0, x1, ra, ax, yc, a0, a1, A, k); x, y, rr, za, zb = M['lamp']; q = barrel(k * x, y, rr, za, zb, A); s = Skin(q); cut(q, prism([(k * x + rr * .77 * math.cos(TAU * j / 20), y + rr * .77 * math.sin(TAU * j / 20)) for j in range(20)], 'front', zb - .13, 9, 'dark')); parts += [w, tidy(q), *lamp(s, k * x, y, rr * .79, A, k < 0)]
        end = ax + (ra + .03) * math.cos(math.radians(a1)); b = M['cab'][0][1] + .02; parts.append(hk.box((x1 - x0 - .04, end - b, .035), .008, 'paint', Matrix.Translation(B((k * (x0 + x1) / 2, yc - (ra + .06) * .10, (end + b) / 2)))))
        y = yc - (ra + .06) * .10; top = M['cab'][0][0] + .03; parts.append(hk.box((.02, end - b - .02, top - y), .004, 'paint', Matrix.Translation(B((k * (M['cab'][0][3] - .035), (top + y) / 2, (end + b) / 2)))))
    zb, yb_, xb_, hb = M['bump']; parts.append(bar([(-xb_, yb_, zb - .10), (-xb_ * .8, yb_, zb - .01), (0, yb_, zb), (xb_ * .8, yb_, zb - .01), (xb_, yb_, zb - .10)], .05, hb, 'zinc', .5, A(8, 6))); parts += [hk.box((.07 * g + .02, .5 * g, .11 * g + .02), .008, 'iron', Matrix.Translation(B((k * .40 * (.6 + .4 * g), yb_, zb - .28 * g)))) for k in (-1, 1)]
    parts += [out, *fan, visor(skin, *M['visor'][:2], M['visor'][2], .04 * g, A)]
    # inside: floor, bench, wheel, board
    f, bk, fr, hw = M['cab'][1]; sit = ya - .62 * (.55 + .45 * g); parts.append(hk.box((hw * 1.86, fr - bk - .10, .03), 0, 'inner', Matrix.Translation(B((0, f + .02, (fr + bk) / 2))))); parts.append(hk.box((hw * 1.7, .46, .20), .05, 'cloth', Matrix.Translation(B((0, sit, bk + .40))), segments=A(2, 1))); parts.append(hk.box((hw * 1.7, .14, .56), .05, 'cloth', Matrix.Translation(B((0, sit + .33, bk + .15))) @ hk.turned(x=8), segments=A(2, 1)))
    dash = fr - .20; parts.append(hk.box((hw * 1.75, .20, .20), .03, 'paint', Matrix.Translation(B((0, ya - .10, dash))))); c = (-hw * .42, ya - .02, dash - .30); n = A(18, 8); ring = lambda a, q: B((c[0] + q * math.cos(a), c[1] + q * math.sin(a) * .7, c[2] - q * math.sin(a) * .7)); parts.append(hk.tube([ring(TAU * j / n, .20) for j in range(n)], .013, A(6, 4), 'dark', closed=True, cap=False)); parts.append(hk.tube([B(c), B((c[0], c[1] - .14, dash))], .02, A(6, 4), 'dark')); parts += [hk.tube([B(c), ring(a, .195)], .009, 4, 'dark') for a in (.2, math.pi - .2, -math.pi / 2)]
    for k in (-1, 1): X = skin.side(M['door'][0][0] + .05, M['door'][2][1] - .12 * g - .02, k); z = M['door'][0][0] + .04; y = M['door'][2][1] - .12 * g - .02; parts.append(bar([(X - k * .006, y, z), (X + k * .03, y, z + .02), (X + k * .03, y, z + .13), (X - k * .006, y, z + .15)], .016, .024, 'chrome', n=A(6, 4)))
    return parts, tidy(hk.join(N + '_glass', glass)), A, skin


def lorry(fine=1):
    parts, glass, A, skin = elder(LORRY, fine); box = lambda w, d, h, x, y, z, m, b=.006: parts.append(hk.box((w, d, h), b, m, Matrix.Translation(B((x, y, z)))))
    for k in (-1, 1):   # the frame: rails, what crosses them, the springs; mirrors, tanks, the pipe
        box(.10, 9.0, .22, k * .43, .84, -.40, 'iron')
        for z in (3.75, -2.7, -3.75): parts.append(bar([(k * .60, .70, z + .55), (k * .60, .58, z + .25), (k * .60, .555, z), (k * .60, .58, z - .25), (k * .60, .70, z - .55)], .08, .07, 'iron', n=4))
        X = skin.side(3.22, 1.86, k); parts.append(hk.tube([B((X - k * .01, 1.86, 3.22)), B((k * 1.30, 1.90, 3.30)), B((k * 1.34, 2.06, 3.31))], .012, A(6, 4), 'chrome')); box(.16, .03, .28, k * 1.36, 2.14, 3.315, 'chrome', .01)
        parts.append(turned_z2(.24, .95, k * .78, .78, 1.02, A(18, 8), 'zinc'))
    for z in (3.75, -2.7, -3.75): parts.append(turned_x2(.075, 1.9, z, .5, A(10, 6), 'iron'))
    for z in (-2.7, -3.75): parts.append(hk.lathe([(0, -.2), (.12, -.18), (.19, -.05), (.19, .05), (.12, .18), (0, .2)], A(12, 8), 'iron', Matrix.Translation(B((0, .5, z)))))
    for z in (-4.7, -1.2, 1.2): box(.80, .10, .16, 0, .84, z, 'iron')
    parts.append(hk.tube([B((-1.00, .62, 2.3)), B((-1.13, .70, 1.94)), B((-1.13, 3.0, 1.94))], .055, A(10, 6), 'zinc')); parts.append(hk.tube([B((-1.13, 1.45, 1.94)), B((-1.13, 2.35, 1.94))], .10, A(12, 6), 'iron'))
    return {'lorry': hk.join('lorry', parts), 'lorry_glass': glass}


def turned_x2(r, L, z, y, seg, mat): return hk.lathe([(0, -L / 2), (r, -L / 2), (r, L / 2), (0, L / 2)], seg, mat, Matrix.Translation(B((0, y, z))) @ hk.turned(y=90))
def turned_z2(r, L, x, y, z, seg, mat): return hk.lathe([(0, -L / 2), (r * .9, -L / 2), (r, -L / 2 + .03), (r, L / 2 - .03), (r * .9, L / 2), (0, L / 2)], seg, mat, Matrix.Translation(B((x, y, z))) @ hk.turned(x=90))


def lorry_box():
    """The box, 7.1 m long, its floor at 1.12: skin, frame, two doors behind with their bars. Its sides are smooth but for what is pressed in them: a picture may hang there."""
    P = [hk.box((2.42, 7.08, 2.54), .02, 'white', Matrix.Translation(B((0, 2.395, -1.3))))]; b = lambda w, d, h, x, y, z, m='zinc', e=.008: P.append(hk.box((w, d, h), e, m, Matrix.Translation(B((x, y, z)))))
    for k in (-1, 1):
        for y in (1.12, 3.66): b(.05, 7.14, .11, k * 1.20, y, -1.3)
        for z in (-4.85, 2.25): b(.09, .06, 2.46, k * 1.185, 2.39, z)
        for x in (.18, .98): P.append(hk.tube([B((k * x, 1.18, -4.895)), B((k * x, 3.60, -4.895))], .016, 6, 'iron'))
        for y in (1.45, 2.3, 3.2): b(.16, .02, .07, k * 1.08, y, -4.885, 'iron', .004)
        b(.03, .025, .22, k * .18, 2.0, -4.92, 'iron'); P += dusk_at(k * 1.02, 1.00, -4.90)
    for z in (-4.85, 2.25): b(2.30, .06, .10, 0, 3.66, z); b(2.30, .06, .10, 0, 1.12, z)
    for i in range(6): b(2.2, .09, .12, 0, 1.03, -4.5 + i * 1.28, 'iron')
    return {'lorry_box': hk.join('lorry_box', P)}


def dusk_at(x, y, z, r=.075):
    n = 8; arc = [(r * math.cos(math.pi * j / n), r * math.sin(math.pi * j / n)) for j in range(n + 1)]; m = len(arc); v = [(x + p, y + q, z) for p, q in arc] + [(x + p * .8, y + q * .85 + .005, z - .035) for p, q in arc]
    return [mesh(v, [tuple(range(m)), tuple(range(m, 2 * m))] + [(i, (i + 1) % m, m + (i + 1) % m, m + i) for i in range(m)], 'redlamp')]


def lorry_bed():
    import random; q = random.Random(5); P = [hk.box((2.2, .09, .12), .006, 'iron', Matrix.Translation(B((0, .955 - .06, -4.4 + i * 1.2)))) for i in range(6)]
    for i in range(18):
        if i not in (4, 11, 12): P.append(hk.box((2.36 + q.uniform(-.05, .05), .345, .045), .006, 'timber', Matrix.Translation(B((q.uniform(-.02, .02), .985 + q.uniform(-.004, .006), -4.6 + i * .378))) @ hk.turned(z=q.uniform(-1.2, 1.2))))
    for k in (-1, 1): P.append(hk.box((.05, 6.95, .13), .008, 'iron', Matrix.Translation(B((k * 1.215, .955, -1.42))))); P += dusk_at(k * .98, .86, -4.90); P += [hk.box((.07, .07, 1.05), .008, 'iron', Matrix.Translation(B((k * x, 1.50, 1.985)))) for x in (.35, 1.10)]
    P += [hk.box((2.36, .035, .20), .006, 'timber', Matrix.Translation(B((0, 1.12 + j * .235, 1.93))) @ hk.turned(y=q.uniform(-.6, .6))) for j in range(4)]
    return {'lorry_bed': hk.join('lorry_bed', P)}


def pickup(fine=1):
    parts, glass, A, skin = elder(PICKUP, fine); b = lambda w, d, h, x, y, z, m='paint', e=.008: parts.append(hk.box((w, d, h), e, m, Matrix.Translation(B((x, y, z)))))
    # the bed: two sides with a rolled lip, a board, its tailgate down on its chains
    for k in (-1, 1):
        b(.035, 1.96, .50, k * .715, .87, -1.36); parts.append(hk.tube([B((k * .72, 1.125, -.37)), B((k * .72, 1.125, -2.34))], .028, A(8, 5), 'paint')); b(.10, 2.0, .16, k * .34, .54, -.95, 'iron')
        parts.append(wing(.72, .87, .43, -1.45, .38, 4, 176, A, k)); parts += dusk_at(k * .66, .74, -2.345); parts.append(hk.tube([B((k * .69, 1.05, -2.33)), B((k * .69, .90, -2.52)), B((k * .69, .69, -2.72))], .007, 4, 'iron'))
    for i in range(6): b(.215, 1.94, .03, -.575 + i * .23, .645 + .002 * (i % 2), -1.36, 'timber', .004)
    b(1.40, .035, .50, 0, .87, -.40); b(1.40, .50, .035, 0, .635, -2.60); b(1.5, .06, .11, 0, .50, -2.42, 'chrome', .015)
    for z in (1.46, -1.45): parts.append(turned_x2(.045, 1.4, z, .36, A(8, 6), 'iron'))
    return {'pickup': hk.join('pickup', parts), 'pickup_glass': glass}


def lines_of(M):
    """The door's gap, the louvres, on either."""
    def lines(P, N):
        from _wear import to_line
        x, y, z = P.T; side = np.abs(N[:, 0]) > .5; far = np.full(len(x), 9., np.float32); d = rounded(M['door'], .06, 4); a, b, y0, y1 = M['louvre']; hw = np.interp(z, [q[0] for q in M['nose']], [q[1] for q in M['nose']]); on = side & (y > y0) & (y < y1) & (np.abs(x) < hw + .03) & (z > a - .02)
        return [(np.where(side & (np.abs(x) > M['cab'][5][3] * .92), to_line(z, y, [*d, d[0]]), far), .008, .008), *((np.where(on, np.abs(z - a - i * (b - a) / 8), far), .009, .008) for i in range(9))]
    return lines


def press_of(M):
    """The spear on the bonnet's side and the cab's, the louvres' hoods."""
    def press(P, N):
        from _saloon import spear_at
        x, y, z = P.T; side = np.abs(N[:, 0]) > .5; s, w = spear_at(z, M['spear']); w = w * (M['wheel'] / .36); d = np.abs(y - s); hw = np.interp(z, [q[0] for q in M['nose']], [q[1] for q in M['nose']]); skin = (np.abs(x) < hw + .03) | (np.abs(x) > M['cab'][5][3])
        H = np.where(side & skin & (d < w) & (w > .002), .5 * np.minimum(w - d, .022) + .002, 0); a, b, y0, y1 = M['louvre']; k = (z - a) / ((b - a) / 8); on = side & (y > y0) & (y < y1) & (np.abs(x) < hw + .03) & (k > 0) & (k < 8.6)
        return (H + np.where(on, .012 * (1 - (k % 1)) * np.clip(np.minimum(y - y0, y1 - y) / .02, 0, 1), 0)).astype(np.float32)
    return press


def box_press(P, N):
    """The box's posts, pressed through from within: every 78 cm, up its sides and its front."""
    x, y, z = P.T; k = np.where(np.abs(N[:, 0]) > .7, (z + 4.82) / .782, np.where(np.abs(N[:, 1]) > .7, (z + 4.82) / 1.564, (x + 1.2) / .6)); d = np.abs(k - np.round(k)) * .782
    return (np.where((y > 1.18) & ~((N[:, 2] < -.7)), .012 * np.clip((.045 - d) / .012, 0, 1), 0)).astype(np.float32)


def box_lines(P, N):
    x, y, z = P.T; b = (N[:, 2] < -.7) & (z < -4.8); far = np.full(len(x), 9., np.float32); return [(np.where(b, np.abs(x), far), .012, .012), (np.where(b & (np.abs(x) < 1.12), np.abs(y - 3.56), far), .010, .010), (np.where(b & (np.abs(x) < 1.12), np.abs(y - 1.22), far), .010, .010)]
