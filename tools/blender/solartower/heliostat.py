# tools/blender/solartower/heliostat.py: ONE MIRROR OF THE FIELD. 11.23 m high by 10.3 m wide, 35 facets, on trusses hung from a level torque tube, on a post.
#   node tools/hub-assets.cjs solartower heliostat
# Writes heliostat.glb. Origins: the head's is its pivot (6 m over the ground), its glass toward the file's +z; the post's is on the ground, its box toward +z.
#   tuft, tuft_far     dry grass for the posts' feet
#   head, head_mid     surfaces `mirror` (the glass, dressed by the area) and `painted` (the frame behind it)      post, post_mid
import math, os, random, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.dont_write_bytecode = True
import hubkit as hk
from mathutils import Matrix, Vector

T = Matrix.Translation
W, H, NX, NY, GAP = 10.3, 11.23, 7, 5, .035
FRONT = -.62                                          # the glass stands this far in front of the pivot (Blender -y is the file's +z)


def bar(a, b, w, mat='painted'):
    """A square bar with open ends: eight triangles."""
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); s = d.cross(Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((1, 0, 0))).normalized() * w / 2; u = d.cross(s).normalized() * w / 2
    v = [p + i * s + j * u for p in (a, b) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    f = [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)]
    ob = hk.mesh([tuple(p) for p in v], f, mat, nowear=True)
    n = ob.data.polygons[0]; c = sum((Vector(v[i]) for i in f[0]), Vector()) / 4 - (a + b) / 2
    if n.normal.dot(c) < 0: ob.data.flip_normals()
    return ob


def slab(x, z, w, h, y0, y1, mat):
    """The glass in front (y0), a back and four thin sides."""
    a, b, c, d = x - w / 2, x + w / 2, z - h / 2, z + h / 2
    v = [(a, y0, c), (b, y0, c), (b, y0, d), (a, y0, d), (a, y1, c), (b, y1, c), (b, y1, d), (a, y1, d)]
    return hk.mesh(v, [(0, 1, 2, 3), (5, 4, 7, 6), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], mat, nowear=True)


def head():
    out = []
    w, h = W / NX, H / NY
    for i in range(NX):
        for j in range(NY): out.append(slab((i + .5) * w - W / 2, (j + .5) * h - H / 2, w - GAP, h - GAP, FRONT, FRONT + .045, 'mirror'))
    out.append(hk.tube([(x, 0, 0) for x in (-3.3, -3.05, -1.4, -.75, .75, 1.4, 3.05, 3.3)], .3, 12, 'painted'))
    for s in (-1, 1): out.append(hk.box((.05, .8, .8), .01, 'painted', T((s * 3.33, 0, 0))))
    for x in (-3.7, -2.2, 0, 2.2, 3.7):              # the trusses, deep at the tube and thin at the ends
        f, n = FRONT + .16, 4
        for s in (-1, 1):
            back = lambda t: Vector((x, .42 - (.42 - f - .14) * t ** 1.3, s * 5.3 * t)); face = lambda t: Vector((x, f, s * 5.3 * t))
            out.append(bar(face(0), face(1), .09)); 
            for k in range(n):
                a, b = k / n, (k + 1) / n
                out += [bar(back(a), back(b), .08), bar(face(a), back(b), .05), bar(back(b), face(b), .05)]
    for j in range(NY):                               # two rails behind every row of glass
        for o in (-.62, .62): z = (j + .5) * h - H / 2 + o; out.append(bar((-W / 2 + .2, FRONT + .1, z), (W / 2 - .2, FRONT + .1, z), .07))
    return out


def post(sides=10, small=True):
    out = [hk.lathe([(.95, -.2), (.95, .22, .03), (.62, .25), (.62, .3), (.46, .32), (.46, 5.1), (.6, 5.14), (.6, 5.3), (0, 5.32)], sides, 'painted', nowear=True)]
    out.append(hk.lathe([(0, 5.38), (.4, 5.38, .02), (.4, 6.3, .03), (0, 6.32)], sides, 'painted', nowear=True))      # the turning head: round and small, so the glass clears it whichever way it faces
    if small:
        out.append(hk.box((.62, .3, .95), .03, 'painted', T((0, -.62, 1.45)))); out.append(hk.box((.12, .05, .16), .01, 'painted', T((.12, -.79, 1.6))))
        out.append(hk.tube([(.22, -.52, .9), (.24, -.6, .3), (.3, -1.0, .02)], .035, 6, 'timber')); out.append(hk.tube([(-.1, -.5, 1.95), (-.12, -.49, 4.6), (-.2, -.5, 5.3), (-.4, -.35, 5.75)], .03, 6, 'timber'))
        for k in range(8): out.append(hk.bolt(hk.at(45 * k, .78, .22), .05, 'painted'))
    return out


def tuft(n, wide):
    random.seed(3); v, f = [], []
    for i in range(n):
        a, lean, h = random.uniform(0, 2 * math.pi), random.uniform(.15, .75), random.uniform(.22, .5); d = Vector((math.cos(a), math.sin(a), 0)); s = Vector((-d.y, d.x, 0)) * wide; o = d * random.uniform(0, .1); k = len(v)
        v += [o - s, o + s, o + d * lean * h * .5 + s * .7 + Vector((0, 0, h * .7)), o + d * lean * h * .5 - s * .7 + Vector((0, 0, h * .7)), o + d * lean * h * 1.3 + Vector((0, 0, h))]
        f += [(k, k + 1, k + 2, k + 3), (k + 3, k + 2, k + 4)]
    return hk.mesh([tuple(p) for p in v], f, 'painted')


def open_up(ob, least):
    """A bar's corners lie inside the bars it meets, so the rays find no sky there and the whole bar comes out black: give every corner at least this much."""
    for c in ob.data.color_attributes[hk.MASKS].data: v = c.color; c.color = (least + (1 - least) * v[0], v[1], v[2], v[3])


out = hk.args()[0]
hk.reset()
near = hk.join('head', head()); hk.bake_masks(near, ground=False, rays=48, reach=2.0); open_up(near, .55)
mid = [slab(0, 0, W, H, FRONT, FRONT + .05, 'mirror'), bar((-3.3, 0, 0), (3.3, 0, 0), .6)] + [slab(x, 0, .08, 10.4, FRONT + .1, -.3, 'painted') for x in (-3.7, -2.2, 0, 2.2, 3.7)] + [bar((-W / 2 + .2, FRONT + .1, z), (W / 2 - .2, FRONT + .1, z), .1) for z in (-4.5, -2.25, 2.25, 4.5)]
mid = hk.join('head_mid', mid); hk.bake_masks(mid, ground=False, rays=32, reach=2.0); open_up(mid, .55)
p = hk.join('post', post()); hk.shade(p); hk.bake_masks(p, rays=48)
q = hk.join('post_mid', [hk.lathe([(.46, 0), (.46, 5.3), (.4, 5.4), (.4, 6.3)], 6, 'painted', nowear=True)]); hk.shade(q); hk.bake_masks(q, rays=16)
t = [hk.join(n, [tuft(c, w)]) for n, c, w in (('tuft', 34, .012), ('tuft_far', 6, .05))]
for o in t: hk.bake_masks(o, rays=16, reach=.6)
hk.export_glb([near, mid, p, q, *t], out + '/heliostat.glb')
