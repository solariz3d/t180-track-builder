# tools/blender/props_cars/_racer.py: WHAT THE SAME MAKER RACED, once: a tub, a long nose with the low sun in it, a fairing behind the driver's head that runs out in the tail, the spear along its side.
# Its wheels stand free, and are the saloon's (cars.js puts them on: axles at z -1.05 and 1.30).
from _shell import *
from _saloon import sun, Skin

BODY = [(-2.02, .03, .52, .62), (-1.80, .13, .44, .72), (-1.40, .27, .34, .83), (-.90, .385, .25, .90), (-.40, .42, .23, .90), (.10, .42, .23, .93), (.45, .415, .23, .925), (1.0, .375, .25, .87), (1.5, .315, .29, .80), (1.85, .265, .34, .745), (2.00, .235, .37, .715), (2.045, .20, .40, .69)]
HEAD = [(-1.86, .02, .62, .71), (-1.5, .075, .66, .88), (-1.05, .135, .70, 1.05), (-.78, .155, .72, 1.12), (-.70, .145, .72, 1.11), (-.665, .11, .74, 1.07)]
SPEAR = [(1.80, .585), (.9, .60), (-.2, .60), (-1.70, .60)]


def tub(rows, n, m, mat, soft=.62):
    at = curve(rows); z0, z1 = rows[0][0], rows[-1][0]; rings = []; sg = lambda v: math.copysign(abs(v) ** soft, v)
    for i in range(m + 1): z = z0 + (z1 - z0) * (1 - (1 - i / m) ** 1.5 if i / m > .5 else i / m * 1.2929); w, lo, hi = at(z); rings.append([(w * sg(math.cos(a)), (lo + hi) / 2 + (hi - lo) / 2 * sg(math.sin(a)), z) for a in ((j + .5) / n * TAU for j in range(n))])
    return loft(rings, mat)


def racer(fine=.8):
    A = lambda n, least=6: max(least, int(round(n * fine))); out = cut(tub(BODY, A(30, 14), A(28, 12), 'paint'), tub(HEAD, A(18, 10), A(12, 6), 'paint', .8), 'UNION'); skin = Skin(out); parts = []
    hole = rounded([(-.27, -.60), (.27, -.60), (.25, .06), (-.25, .06)], .10, 4); cut(out, prism(hole, 'top', .34, 1.3, 'inner'))
    parts.append(hk.tube([B((x, skin.top(x, z) + .004, z)) for x, z in hole], .013, A(7, 4), 'paint', closed=True, cap=False))   # the rolled edge one climbs in over
    fan, mouth = sun(skin, .455, .185, .95, 9, A, .011); cut(out, prism(mouth, 'front', 1.9, 2.6, 'dark')); tidy(out)
    box = lambda w, d, h, x, y, z, m, b=.008, tilt=0: parts.append(hk.box((w, d, h), b, m, Matrix.Translation(B((x, y, z))) @ hk.turned(x=tilt), segments=1))
    box(.48, .44, .13, 0, .46, -.36, 'cloth', .04); box(.46, .12, .46, 0, .70, -.55, 'cloth', .04, 12); box(.46, .02, .16, 0, .84, .07, 'zinc', .004)
    ring = lambda a, r: B((r * math.cos(a), .885 + r * math.sin(a) * .85, -.05 - r * math.sin(a) * .45)); n = A(20, 10)
    parts.append(hk.tube([ring(TAU * k / n, .175) for k in range(n)], .011, A(6, 4), 'dark', closed=True, cap=False)); parts += [hk.tube([ring(0, 0), ring(a, .17)], .008, 4, 'zinc') for a in (.3, math.pi - .3, -math.pi / 2)]; parts.append(hk.tube([ring(0, 0), B((0, .80, .10))], .014, 6, 'iron'))
    # the fuel's cap, a strap of the bonnet on either side, the pipes along one side
    parts.append(hk.lathe([(0, 0), (.055, 0), (.055, .025), (.03, .035), (0, .035)], A(14, 8), 'chrome', Matrix.Translation(B((0, skin.top(0, -1.30) - .006, -1.30)))))
    for i in range(4): z = 1.35 - i * .17; x = skin.side(z, .50, 1); parts.append(hk.tube([B((x - .03, .50, z)), B((x + .07, .49, z - .03)), B((x + .125, .45, z - .13)), B((.53, .42, z - .26))], .026, A(8, 5), 'iron'))
    parts.append(hk.tube([B((.53, .42, 1.22)), B((.54, .41, .40)), B((.53, .40, -.6)), B((.52, .41, -1.62)), B((.56, .42, -1.80))], .045, A(10, 6), 'iron'))
    # what carries the wheels: a tube across, a spring under each end, an arm along the body
    for z, w in ((-1.05, .72), (1.30, .70)):
        parts.append(hk.tube([B((-w, .36, z)), B((-.30, .33, z)), B((.30, .33, z)), B((w, .36, z))], .030, A(8, 5), 'iron')); at = curve(BODY)(z)[0]
        for k in (-1, 1):
            back = -1 if z > 0 else 1; parts.append(hk.tube([B((k * (w - .10), .36, z)), B((k * (at + .10), .34, z + back * .30)), B((k * (at - .02), .36, z + back * .62))], .017, A(6, 4), 'iron')); parts.append(hk.tube([B((k * (w - .14), .38, z)), B((k * (at - .02), .60, z + back * .02))], .028, A(8, 5), 'zinc')); parts.append(turned_x([(0, -.05), (.115, -.05), (.125, 0), (.115, .03), (0, .03)], k * (w - .10), .36, z, k, A(14, 8), 'iron'))
    return {'racer': hk.join('racer', [out, *fan, *parts])}


def lines(P, N):
    from _wear import to_line
    x, y, z = P.T; far = np.full(len(x), 9., np.float32); body = (np.abs(x) < .44) & (y > .24); on = body & (np.abs(N[:, 0]) > .4) & (z > .45) & (z < 1.25) & (y > .66) & (y < .76)
    out = [(np.where(body, np.abs(z - q), far), .006, .006) for q in (.30, 1.62, -.80)]; out.append((np.where(body & (z > .30) & (z < 1.62), np.abs(y - .455), far), .006, .006))
    return out + [(np.where(on, np.abs(z - .50 - i * .09), far), .008, .007) for i in range(8)]


def press(P, N):
    from _saloon import spear_at
    x, y, z = P.T; s, w = spear_at(z, SPEAR); d = np.abs(y - s); w = w * .8; return np.where((np.abs(N[:, 0]) > .35) & (np.abs(x) < .45) & (w > .002) & (d < w), .5 * np.minimum(w - d, .016) + .002, 0).astype(np.float32)
