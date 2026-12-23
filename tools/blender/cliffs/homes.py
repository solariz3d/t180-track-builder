# tools/blender/cliffs/homes.py: THE NEW HOMES in the alcove: raw concrete cells tinted by the local sand, stepped up the ledge on tapering walls, with a road's
# width left free behind them, glass to the sun, roofs planted, cloth that makes power stretched over the terraces.
#   blender -b --factory-startup -P tools/blender/cliffs/homes.py -- app/home/world/assets/cliffs
# Writes homes.glb. Nodes, each standing on its own origin with its front toward Blender -y (the file's +z, the way the alcove looks out):
#   home_a, home_b, home_c   one cell each: 8.4, 11.2 and 8.4 m wide (c has a deep curved porch), 7 deep, 3.6 high, made to stack and to stand in terraces
#   wall                     the tapering wall a stack stands on: 0.9 thick, 9 deep, 9.4 high, a round-headed way through its back half
#   stair, sail, tank, planter, lamp, bench, turbine, bridge     what stands between them; <name>_far where it is seen from the hub
# Materials: concrete, floor, glass, frame, timber, zinc, sail, soil, leaf_a, leaf_b, warm (a lit room), dark
import math, os, random, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.dont_write_bytecode = True
import hubkit as hk
from mathutils import Matrix, Vector

T = Matrix.Translation
D, H, SLAB = 7.0, 3.6, .42


def b(x, y, z, w, d, h, mat='concrete', bevel=.025, cuts=0, turn=None):
    """A box by its middle in x and y and its foot in z."""
    m = T((x, y, z + h / 2))
    if turn: m = m @ hk.turned(*turn)
    return hk.box((w, d, h), bevel, mat, m, cuts=cuts)


def arch_plate(outline, thick, mat, matrix=None, rows=.6):
    """A flat plate cut to an outline of (x, z), `thick` deep along y, its long edges cut into rows for the masks."""
    pts = [Vector((p[0], 0, p[1])) for p in outline]
    fine = []
    for i, p in enumerate(pts):
        q = pts[(i + 1) % len(pts)]
        n = max(1, math.ceil((q - p).length / rows))
        fine += [p.lerp(q, k / n) for k in range(n)]
    n = len(fine)
    vs = [(p.x, -thick / 2, p.z) for p in fine] + [(p.x, thick / 2, p.z) for p in fine]
    fs = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
    ob = hk.mesh(vs, fs, mat, None, matrix)
    import bmesh
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); bm.to_mesh(ob.data); bm.free()
    hk.uv_box(ob)
    return ob


def leaf_clump(x, y, z, r, h, n, rnd, mat, droop=0.0):
    """A plant of bent blades, two-sided by its material: grass, succulents, things that hang."""
    vs, fs = [], []
    for _ in range(n):
        a, lean, tall = rnd.random() * math.tau, rnd.uniform(.15, 1.0), h * rnd.uniform(.55, 1)
        px, py = x + rnd.gauss(0, r * .4), y + rnd.gauss(0, r * .4)
        w = .04 + .075 * h
        base = len(vs)
        for q in range(3):
            t = q / 2
            out = r * lean * t * 1.4
            zz = z + tall * (t - droop * t * t * 2.4)
            ww = w * (1.05 - t) + .004
            cx, cy = px + math.cos(a) * out, py + math.sin(a) * out
            vs += [(cx - math.sin(a) * ww, cy + math.cos(a) * ww, zz), (cx + math.sin(a) * ww, cy - math.cos(a) * ww, zz)]
        fs += [(base + 2 * q, base + 2 * q + 1, base + 2 * q + 3, base + 2 * q + 2) for q in range(2)]
    return hk.mesh(vs, fs, mat, None, None, True)


def glazing(x0, x1, y, z0, z1, bays, door=None):
    """Glass in slim bronze frames, a room behind it with a warm back wall, one bay slid open."""
    out, w = [], (x1 - x0) / bays
    for k in range(bays + 1): out.append(b(x0 + k * w, y, z0, .07, .12, z1 - z0, 'frame', .006))
    for z in (z0, z1 - .08): out.append(b((x0 + x1) / 2, y, z, x1 - x0, .12, .08, 'frame', .006))
    out.append(b((x0 + x1) / 2, y, z0 + (z1 - z0) * .74, x1 - x0, .09, .05, 'frame', .004))
    for k in range(bays):
        if k == door: out.append(b(x0 + (k + 1.42) * w, y + .13, z0 + .08, w * .94, .025, z1 - z0 - .16, 'glass', 0)); continue
        out.append(b(x0 + (k + .5) * w, y, z0 + .08, w - .07, .025, z1 - z0 - .16, 'glass', 0))
    return out


def cell(w, seed, porch=1.7, curved=False, bays=5, door=1, green=1.0, round_window=False):
    """One home: two side walls, a roof slab that is the next one's garden, a porch in its own shade, the glass set back behind it."""
    rnd = random.Random(seed)
    p, hw, front = [], w / 2, -D / 2
    for s in (-1, 1):   # the side walls lean in a hand's breadth over their height, as a cast wall may
        p.append(hk.mesh(*_wall(s, hw), 'concrete'))
    p.append(b(0, .1, H - SLAB, w + .3, D + .5, SLAB, bevel=.05, cuts=8))
    p.append(b(0, 0, 0, w - .7, D, .16, 'floor', .01, cuts=6))
    # the parapet of the roof garden, thicker at its foot, with a trough let into it
    rim = [(x, front - .05 - (1.15 * math.cos(x / hw * math.pi / 2) if curved else 0)) for x in [(-hw - .1) + (w + .2) * k / 14 for k in range(15)]]
    p.append(hk.sweep([(x, y, H) for x, y in rim], [(-.13, 0), (.13, 0), (.09, .78), (-.09, .78)], 'concrete', up=(0, 0, 1)))
    if curved:
        n = len(rim)
        vs = [(x, y - .1, H - SLAB) for x, y in rim] + [(x, front + .2, H - SLAB) for x, _ in rim] + [(x, y - .1, H) for x, y in rim] + [(x, front + .2, H) for x, _ in rim]
        fs = [(k + 1, k, n + k, n + k + 1) for k in range(n - 1)] + [(k, k + 1, 2 * n + k + 1, 2 * n + k) for k in range(n - 1)] + [(2 * n + k, 2 * n + k + 1, 3 * n + k + 1, 3 * n + k) for k in range(n - 1)]
        p.append(hk.mesh(vs, fs, 'concrete'))
    inner = [(x, y + .85) for x, y in rim[1:-1]]
    p.append(hk.sweep([(x, y, H) for x, y in inner], [(-.06, 0), (.06, 0), (.05, .5), (-.05, .5)], 'concrete', up=(0, 0, 1)))
    vs = [(x, y + .1, H + .44) for x, y in rim[1:-1]] + [(x, y - .05, H + .44) for x, y in inner]
    n = len(inner)
    p.append(hk.mesh(vs, [(k, k + 1, n + k + 1, n + k) for k in range(n - 1)], 'soil'))
    # the glass, the room behind it
    gy = front + porch
    p += glazing(-hw + .45, hw - .45, gy, .16, H - SLAB, bays, door)
    p.append(b(0, gy + 3.4, .16, w - .8, .06, H - SLAB - .16, 'warm', 0, cuts=4))
    p.append(b(-hw * .3, gy + 2.6, .16, 2.4, .9, .78, 'timber', .03)); p.append(b(hw * .45, gy + 2.9, .16, 1.6, .5, 2.1, 'timber', .02))
    p.append(b(hw * .12, gy + 1.5, .16, 1.5, .8, .74, 'timber', .02))
    for s in (-1, 1): p.append(b(s * (hw - .42), gy + 1.8, .16, .05, 3.4, H - SLAB - .16, 'warm', 0, cuts=3))
    # timber slats over part of the porch, a rail where there is no trough
    x0 = hw * .35
    for k in range(9): p.append(b(x0 + k * (hw - .55 - x0) / 8, front + .35, .16, .045, .11, H - SLAB - .2, 'timber', .006, turn=(0, 0, rnd.uniform(-9, 9) + 28)))
    # the back: a door and a small deep window to the lane, a spout, the meter box
    p.append(b(0, D / 2 - .12, .1, w - .7, .24, H - SLAB - .1, 'concrete', .02, cuts=7))
    p.append(b(-hw * .4, D / 2 + .01, .16, 1.05, .06, 2.15, 'timber', .01)); p.append(b(-hw * .4, D / 2 + .1, 2.42, 1.6, .55, .12, 'concrete', .02))
    p.append(b(hw * .35, D / 2 + .005, 1.2, 1.5, .03, .8, 'glass', 0)); p.append(b(hw * .35, D / 2 + .08, 2.02, 1.8, .3, .08, 'concrete', .01)); p.append(b(hw * .35, D / 2 + .08, 1.1, 1.8, .3, .08, 'concrete', .01))
    p.append(b(hw * .78, D / 2 + .12, .9, .5, .22, .8, 'zinc', .015)); p.append(hk.tube([(hw * .78, D / 2 + .12, 1.7), (hw * .78, D / 2 + .12, H - .1)], .03, 6, 'zinc'))
    p.append(b(hw * .92, front - .28, H - SLAB + .06, .16, .7, .12, 'concrete', .015))   # the spout: its stain runs below
    # what grows
    for k in range(n):
        x, y = rim[1 + k][0], (rim[1 + k][1] + inner[k][1]) / 2
        if rnd.random() < .8 * green:
            p.append(leaf_clump(x + rnd.uniform(-.2, .2), y, H + .42, .38, rnd.uniform(.35, .9), 7, rnd, rnd.choice(('leaf_a', 'leaf_a', 'leaf_b'))))
        if rnd.random() < .62 * green:   # over the edge
            p.append(leaf_clump(x, rim[1 + k][1] - .12, H + .72, .34, rnd.uniform(.7, 1.5), 6, rnd, 'leaf_a', 1.0))
    stains = [dict(at=(hw * .92, front - .1, H - SLAB), width=.28, length=3.4)] + [dict(at=(rnd.uniform(-hw, hw), front - .15, H + .6), width=.2, length=rnd.uniform(.7, 1.6), strength=.7) for _ in range(6)]
    stains += [dict(at=(s * hw, rnd.uniform(-3, 3), H - .4), width=.3, length=2.6, strength=.6) for s in (-1, 1) for _ in (0, 1)]
    return p, stains


def _wall(s, hw):
    """A side wall as a grid, so the masks and the stains have rows to stand on."""
    t, ny, nz = .36, 14, 7
    vs, fs = [], []
    for side in (0, 1):
        for j in range(nz + 1):
            for i in range(ny + 1):
                y, z = -D / 2 + D * i / ny, (H - SLAB) * j / nz
                vs.append((s * (hw - t * side - .05 * (z / H if not side else 0)), y - (.0 if i else .12 * (1 - z / H)), z))
    V = ny + 1
    for side in (0, 1):
        o = side * V * (nz + 1)
        for j in range(nz):
            for i in range(ny):
                f = (o + j * V + i, o + j * V + i + 1, o + (j + 1) * V + i + 1, o + (j + 1) * V + i)
                fs.append(f if (s > 0) != bool(side) else f[::-1])
    o = V * (nz + 1)
    for j in range(nz):   # the front and back ends
        f = (j * V, (j + 1) * V, o + (j + 1) * V, o + j * V); g = (j * V + ny, (j + 1) * V + ny, o + (j + 1) * V + ny, o + j * V + ny)
        fs += [f if s < 0 else f[::-1], g if s > 0 else g[::-1]]
    fs = [f[::-1] if False else f for f in fs]
    return vs, fs


def pier():
    """The wall a stack stands on: thick at the foot, thin at the top, a way through it for people walking the length of the ledge."""
    out, w0, w1, h = [], 9.6, 8.2, 9.4
    pts = [(-w0 / 2, 0), (-.2, 0)] + [(-.2 + 1.5 - 1.5 * math.cos(a), 2.6 + 1.5 * math.sin(a)) for a in [math.pi * k / 10 for k in range(11)]] + [(2.8, 0), (w0 / 2, 0), (w1 / 2, h), (-w1 / 2, h)]
    p = arch_plate(pts, .95, 'concrete', Matrix.Rotation(math.radians(90), 4, 'Z'))
    hk.roughen(p, .02, 2)
    out.append(p); out.append(b(0, 0, h - .5, 1.5, w1 + .3, .5, bevel=.05, cuts=9)); out.append(b(0, 0, 0, 1.5, w0 + .5, .3, bevel=.04, cuts=9))
    return out, [dict(at=(s * .5, y, h - .3), width=.3, length=l) for s in (-1, 1) for y, l in ((-3.2, 5), (-1.1, 2.5), (3.4, 6))]


def stair():
    """One storey, 3.6 up, 1.3 wide: cast treads on one folded beam, a thin rail."""
    p, n = [], 20
    for k in range(n): p.append(b(0, -2.8 + 5.6 * k / n + .14, 3.6 * (k + 1) / n - .1, 1.3, .34, .1, 'concrete', .012))
    p.append(hk.sweep([(0, -2.9, -.05), (0, 2.8, 3.42)], [(-.2, -.2), (.2, -.2), (.2, .1), (-.2, .1)], 'concrete', up=(0, 0, 1)))
    for s in (-1, 1):
        p.append(hk.tube([(s * .62, -2.7, 1.0), (s * .62, 2.8, 4.5)], .022, 6, 'frame'))
        for k in range(8): p.append(hk.tube([(s * .62, -2.6 + .76 * k, .1 + .485 * k), (s * .62, -2.6 + .76 * k, 1.07 + .485 * k)], .014, 5, 'frame'))
    return p, []


def sail():
    """Cloth that makes power: 7 x 5 m between four masts, two high corners and two low, dark cells woven in, a pale hem."""
    p, N = [], 16
    corner = {(0, 0): (-3.5, -2.5, 3.0), (1, 0): (3.5, -2.5, 4.4), (1, 1): (3.5, 2.5, 3.2), (0, 1): (-3.5, 2.5, 4.6)}
    pts = []
    for j in range(N + 1):
        for i in range(N + 1):
            u, v = i / N, j / N
            q = sum((Vector(c) * ((u if a else 1 - u) * (v if e else 1 - v)) for (a, e), c in corner.items()), Vector())
            pull = .55 * (math.sin(math.pi * u) ** 1 * (1 if j in (0, N) else 0) + math.sin(math.pi * v) * (1 if i in (0, N) else 0))
            q = q.lerp(Vector((0, 0, 3.7)), .13 * (math.sin(math.pi * u) * (2 * v - 1) ** 6 + math.sin(math.pi * v) * (2 * u - 1) ** 6))
            q.z -= .32 * math.sin(math.pi * u) * math.sin(math.pi * v) + .02 * math.sin(u * 19) * math.sin(v * 23)
            pts.append(q)
    quads = lambda keep: [(j * (N + 1) + i, j * (N + 1) + i + 1, (j + 1) * (N + 1) + i + 1, (j + 1) * (N + 1) + i) for j in range(N) for i in range(N) if keep(i, j)]
    inside = lambda i, j: 0 < i < N - 1 and 0 < j < N - 1
    for keep, mat in ((inside, 'sail'), (lambda i, j: not inside(i, j), 'hem')):
        p.append(hk.mesh(pts, quads(keep), mat, None, None, True)); p.append(hk.mesh([(q.x, q.y, q.z - .05) for q in pts], [f[::-1] for f in quads(keep)], 'hem', None, None, True))
    for x, y, z in corner.values():
        o = 1.12
        p.append(hk.tube([(x * o, y * o, 0), (x * o * 1.03, y * o * 1.03, z + .25)], .055, 8, 'zinc')); p.append(hk.tube([(x, y, z), (x * o * 1.03, y * o * 1.03, z + .1)], .01, 5, 'frame')); p.append(b(x * o, y * o, 0, .3, .3, .06, 'zinc', .01))
    return p, []


def small():
    rnd = random.Random(7)
    planter = [hk.lathe([(.55, 0), (.75, .1, .05), (.95, .78, .05), (.86, .8), (.82, .66), (0, .7)], 28, 'concrete')] + [leaf_clump(rnd.gauss(0, .3), rnd.gauss(0, .3), .66, .6, rnd.uniform(.7, 1.6), 10, rnd, rnd.choice(('leaf_a', 'leaf_b'))) for _ in range(7)]
    bench = [b(0, 0, .4, 2.2, .5, .1, 'timber', .02), b(-.8, 0, 0, .16, .42, .4), b(.8, 0, 0, .16, .42, .4)]
    lamp = [hk.tube([(0, 0, 0), (0, 0, 3.1), (0, -.25, 3.35), (0, -.6, 3.4)], .035, 8, 'frame'), b(0, -.7, 3.34, .16, .42, .07, 'frame', .01), b(0, -.7, 3.325, .12, .36, .02, 'lampglass', 0), b(0, 0, 0, .3, .3, .08, 'concrete', .01)]
    tank = [hk.lathe([(1.5, 0), (1.5, 2.6, .12), (0, 2.85)], 32, 'zinc', step=.5), hk.tube([(1.55, 0, 0), (1.55, 0, 2.2), (1.3, 0, 2.5)], .05, 8, 'zinc'), b(0, 0, -.25, 3.4, 3.4, .25)] + [hk.lathe([(1.52, z), (1.54, z + .03), (1.52, z + .06)], 32, 'zinc') for z in (.7, 1.4, 2.1)]
    # a foot bridge, 14 m long and 2 wide, over the road's gap: a shallow cast arch, thin at its crown
    n = 24
    under = [(-7 + 14 * k / n, -.32 - .55 * abs(2 * k / n - 1) ** 2.2) for k in range(n + 1)]
    bridge = [arch_plate([(x, z) for x, z in under] + [(7, .0), (-7, .0)], 2.0, 'concrete')]
    for s in (-1, 1):
        bridge.append(hk.tube([(-7, s * .93, 1.05), (7, s * .93, 1.05)], .025, 6, 'frame'))
        bridge += [hk.tube([(-6.9 + 1.15 * k, s * .93, 0), (-6.9 + 1.15 * k, s * .93, 1.05)], .014, 5, 'frame') for k in range(13)]
    return dict(planter=planter, bench=bench, lamp=lamp, tank=tank, bridge=bridge)


def far_cell(name, w, curved):
    hw, f = w / 2, -D / 2
    p = [b(s * (hw - .18), 0, 0, .36, D, H - SLAB, bevel=0) for s in (-1, 1)] + [b(0, 0, H - SLAB, w + .3, D + .5, SLAB, bevel=0), b(0, f - (.5 if curved else .05), H, w + .2, .26 + (.8 if curved else 0), .8, bevel=0)]
    p += [b(0, f + 1.7, .1, w - .8, .05, H - SLAB - .1, 'glass', 0), b(0, f + .3, H + .6, w - .6, .7, .6, 'leaf_a', 0), b(0, D / 2 - .1, 0, w - .7, .2, H - SLAB, bevel=0)]
    return hk.join(name + '_far', p)


def main():
    out, objs = hk.args()[0], []
    hk.reset()
    def keep(name, made, rays=64, reach=3.0, angle=45):
        parts, stains = made if isinstance(made, tuple) else (made, [])
        o = hk.shade(hk.join(name, parts), angle)
        hk.bake_masks(o, stains=stains, rays=rays, reach=reach)
        objs.append(o); return o
    keep('home_a', cell(8.4, 3)); keep('home_b', cell(11.2, 5, bays=7, door=4, green=1.0)); keep('home_c', cell(8.4, 8, porch=2.2, curved=True, bays=5, door=0))
    for name, w, c in (('home_a', 8.4, False), ('home_b', 11.2, False), ('home_c', 8.4, True)):
        o = hk.shade(far_cell(name, w, c)); hk.bake_masks(o, rays=32); objs.append(o)
    o = keep('wall', pier()); objs.append(hk.far_copy(o, 60))
    keep('stair', stair()); o = keep('sail', sail()); objs.append(hk.far_copy(o, 160, thin=.02))
    for name, parts in small().items(): keep(name, parts)
    hk.export_glb(objs, os.path.join(out, 'homes.glb'))


if __name__ == '__main__': main()
