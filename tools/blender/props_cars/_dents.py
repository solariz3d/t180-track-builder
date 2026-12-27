# tools/blender/props_cars/_dents.py: WHAT HIT IT. One list of blows a wreck, read twice: creased() draws the folds and the cracked paint into the sheet while the shape is still whole
# (so a door's gap and a rust stain stay where they belong), and bend() then pushes the metal itself in, sheet and all. thicken() gives the metal the points it needs to be bent, before the sheet is laid out.
#
# A BLOW: (where on the skin (x, y, z), which way it pushes, how wide, how deep). It presses toward a shallow bowl: what stood out furthest goes in furthest, and where the bowl leaves the
# skin there is a crease, as in sheet metal. Behind the skin its inside goes along, by less, so the two never cross.
from _shell import *
from _wear import noise, step

SALOON = [((.84, .74, 1.80), (-.85, -.30, -.40), .62, .30), ((-.66, .93, 1.55), (.25, -1, -.10), .46, .15), ((-.89, .62, 1.05), (1, 0, -.15), .34, .13), ((-.16, 1.50, -.25), (.10, -1, 0), .74, .21), ((.44, 1.40, -1.05), (-.5, -.9, .3), .34, .11),
          ((-.89, .72, -1.52), (1, -.15, .25), .50, .19), ((.60, .86, -2.10), (-.35, -.55, .8), .44, .20), ((-.88, .66, -.10), (1, 0, 0), .40, .12), ((.89, .60, -.55), (-1, 0, .1), .36, .10), ((.88, .52, .42), (-1, .1, 0), .30, .08)]
WRECK = [((.60, .50, 2.10), (-.35, -.20, -1), .75, .34), ((.88, .36, 1.05), (-1, 0, 0), .55, .22), ((-.88, .38, -.35), (1, 0, 0), .70, .28), ((.10, 1.21, -.35), (-.1, -1, 0), .70, .20), ((-.60, .45, -2.05), (.4, -.2, 1), .60, .26), ((.88, .40, -1.35), (-1, -.1, .2), .50, .18), ((-.60, .66, 1.45), (.2, -1, 0), .50, .16)]
WRECK_B = [((-.62, .46, 2.05), (.45, -.35, -1), .70, .30), ((-.88, .40, 1.15), (1, 0, -.2), .60, .24), ((.88, .40, .10), (-1, 0, 0), .75, .30), ((-.35, 1.18, -.70), (.35, -1, .1), .66, .24), ((.66, .55, -1.95), (-.4, -.4, 1), .66, .30), ((-.88, .36, -1.25), (1, -.2, 0), .46, .18), ((.35, .68, 1.60), (-.1, -1, .1), .60, .20)]
RACER = [((.30, .74, 1.55), (-.6, -.8, 0), .32, .10), ((-.40, .50, -.25), (1, 0, 0), .34, .09), ((-.22, .74, -1.40), (.7, -.6, .1), .34, .11), ((.38, .55, -.75), (-1, 0, .1), .26, .07)]
GIVE, HARD = .80, 1.35


def push(P, blows, seed=5):
    """(n, 3) metres each point moves, and how far in all."""
    P = np.asarray(P, np.float32); D = np.zeros_like(P)
    for i, (c, way, r, deep) in enumerate(blows):
        n = np.array(way, np.float32); n /= np.linalg.norm(n); q = P + D - np.array(c, np.float32); a = q @ n; side = np.linalg.norm(q - a[:, None] * n, axis=1) * (1 + .9 * (noise(P, .42, seed + i, 2) - .5)) / r
        buckled = 1 + 1.1 * (noise(P, .45, seed + 20 + i, 1) - .5)   # it does not go in evenly
        D += (GIVE * np.clip(HARD * deep * buckled * (1 - np.clip(side, 0, 1) ** 2.2) - a, 0, None) * (side < 1) * (a > -.45))[:, None] * n
    return D, np.linalg.norm(D, axis=1)


def creased(P, blows, seed=5):
    """For the sheet: (heights in metres, how cracked the paint is 0..1). Folds are where a noise crosses its middle: long bent lines that meet, flat metal between them."""
    d = push(P, blows, seed)[1]; m = step(.004, .05, d); a, b = np.abs(noise(P, .34, seed + 40, 2) - .5), np.abs(noise(P, .13, seed + 41, 2) - .5); lip = step(.0, .006, d) * step(.020, .008, d)
    return (m * (.085 * a + .022 * b) + .012 * a).astype(np.float32), np.clip(m * (step(.030, .0, a) + .6 * step(.022, .0, b)) + .5 * lip, 0, 1)


def places(ob): v = np.empty(len(ob.data.vertices) * 3, np.float32); ob.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3); return np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
def put_back(ob, P): ob.data.vertices.foreach_set('co', np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1).astype(np.float32).ravel()); ob.data.update(); return ob


def thicken(ob, blows, long=.10, everywhere=False):
    """Edges longer than `long` are halved where a blow lands."""
    bm = bmesh.new(); bm.from_mesh(ob.data)
    for _ in range(4):
        E = [e for e in bm.edges if e.calc_length() > long * 1.35]
        if not E: break
        if not everywhere:
            M = np.array([(m.x, m.z, -m.y) for m in ((e.verts[0].co + e.verts[1].co) / 2 for e in E)], np.float32); ends = [np.array([(q.x, q.z, -q.y) for q in (e.verts[k].co for e in E)], np.float32) for k in (0, 1)]; hit = np.max([push(p, blows)[1] for p in (M, *ends)], 0) > .004; E = [e for e, h in zip(E, hit) if h]
            if not E: break
        bmesh.ops.subdivide_edges(bm, edges=E, cuts=1); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
        near = [f for f in bm.faces if any(e.calc_length() > long * .8 for e in f.edges)]; flat = [e for e in dict.fromkeys(e for f in near for e in f.edges) if len(e.link_faces) == 2 and e.calc_face_angle(9) < .20 and e.link_faces[0].material_index == e.link_faces[1].material_index]   # in order: the same shape every time, or a sheet baked before would not fit
        for _ in range(2): flat = [e for e in flat if e.is_valid]; bmesh.ops.beautify_fill(bm, faces=list(bm.faces), edges=flat, method='ANGLE' if _ else 'AREA')   # no splinters
    bm.to_mesh(ob.data); bm.free(); return ob


def lining(ob):
    """By point: is it the lining or a wheel's house, and nothing one sees from outside."""
    own = np.ones(len(ob.data.vertices), bool); names = [m.name for m in ob.data.materials]
    for f in ob.data.polygons:
        if names[f.material_index] not in ('inner', 'dark'): own[list(f.vertices)] = False
    return own


def bend(ob, blows, more=None):
    P = places(ob); D, d = push(P, blows); D *= np.where(lining(ob) & (d > 1e-6), 1 + np.minimum(.06, .5 * d) / np.maximum(d, 1e-6), 1)[:, None]; P = P + D   # the inside goes further, or it would show through
    return put_back(ob, more(P) if more else P)


def sprung(P):
    """The bonnet: folded across its middle, one front corner standing off."""
    x, y, z = P.T; t = np.clip((z - 1.16) / .94, 0, 1); y = y + .075 * np.clip(1 - np.abs(z - 1.62 - .10 * x) / .40, 0, 1) + .10 * t ** 2 * np.clip((x + .7) / 1.3, 0, 1); return np.stack([x + .02 * t, y, z + .015 * t], 1)


def leaf(kind):
    """A door as it lies about: its window frame pushed in, or folded down over it."""
    def f(P):
        x, y, z = P.T; t = np.clip((y - .97) / .43, 0, 1)
        if kind == 'in': x = x - .20 * t ** 1.4 * np.clip((z + .5) / 1.2, 0, 1); y = y - .07 * t * np.clip((z + .3) / 1, 0, 1); x = x - .07 * np.clip(1 - np.hypot(z - .30, y - .66) / .42, 0, 1)
        else: a = 1.9 * np.clip((y - .97) / .10, 0, 1); h = np.maximum(y - .99, 0); x, y = x + h * np.sin(a) * .9, np.where(y > .99, .99 + h * np.cos(a), y); x = x - .06 * np.clip(1 - np.hypot(z - .05, y - .60) / .45, 0, 1)
        return np.stack([x, y, z], 1)
    return f
