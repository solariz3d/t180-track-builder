# build_testpiece.py: the drivable test piece for the hub building, made in Blender and written as one .glb.
#
#   blender -b --factory-startup --python blender/testpiece/build_testpiece.py -- --out <file.glb> [--grade 0.12]
#
# WHAT IT IS: one flat pad with two things to drive on it, each ending on a walled deck with room to turn round:
#   the ramp    a straight lane: a transition at half the grade, the ramp at the grade, a transition at half the grade;
#   the helix   a quarter turn of the centre helix at the grade on its centre line, with a straight transition at each end.
# It is the parking-ramp rule the building is designed to (ramp at most 12% on the centre line, transitions at half the
# grade, a one-way curve's inside radius at least 5.5 m) at the lane the helix is planned with (6.9 m), so that one
# drive says whether a T-180 scrapes on a seam or fits the turn before the building is drawn to it.
#
# THE FRAME: metres. Blender is Z up; the file is written Y up (the exporter's own turn: Blender (x, y, z) is the file's
# (x, z, -y)), with the origin on the ground on the helix's axis, which is the building's centre.
#
# THE NAMES are the game's physics classes, by prefix (src/export/markers.js isDrivable, src/export/trackfiles.js):
#   1ROAD_<part>   a surface the car drives on: the pad, the ramp, the decks, the helix and its two transitions
#   1WALL_<part>   a wall: it stands on the open edge of a road surface, from the ground to WALL_H above the road
# Nothing here is drawn only: every mesh is one of the two.
#
# THE CHORDS: the helix is rows of straight chords, so an edge's middle lies inside its ends' radius by r(1 - cos(step/2)).
# R_IN and LANE are the rule's 5.5 m and 6.9 m with that taken up, so the chords' middles keep the rule too.
# THE SPANS: a helicoid cut into one quad across would be two flat triangles a row that disagree by a centimetre; SPANS
# quads across keep the facets under a millimetre off the true surface, and an even count puts a vertex line on the centre.
#
# --grade is the ramp's and the helix's centre-line grade (0.12). The geometry test's red copy is this script at 0.13.
import argparse
import math
import sys

import bpy

LANE = 6.901          # the clear lane, wall to wall (6.9 m at the chords' middles)
R_IN = 5.501          # the helix's inside edge (5.5 m at the chords' middles)
R_OUT = R_IN + LANE
ROWS = 60             # the quarter turn in 1.5 degree rows
SPANS = 12            # quads across the lane on the helix and its transitions
TRANS_LEN = 4.0       # a transition's length: longer than the car's 3.43 m wheelbase, so it never spans two seams
RAMP_LEN = 21.0       # the ramp between its transitions
DECK = 12.0           # a deck's side
WALL_H = 1.0
WALL_T = 0.3
PAD = (-80.0, -40.0, 30.0, 30.0)   # x0, y0, x1, y1
PAD_CELL = 10.0
RAMP_X0 = -46.0       # the ramp's foot; it climbs toward +x
RAMP_YC = -21.55      # the ramp lane's centre


def parse_args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    p = argparse.ArgumentParser(prog='build_testpiece.py')
    p.add_argument('--out', required=True, help='the .glb to write')
    p.add_argument('--grade', type=float, default=0.12, help='the centre-line grade of the ramp and the helix')
    a = p.parse_args(argv)
    if not (0 < a.grade < 0.5):
        p.error(f'--grade {a.grade} is not a grade between 0 and 0.5')
    if not a.out.lower().endswith('.glb'):
        p.error(f'--out {a.out} is not a .glb path')
    return a


def linspace(a, b, n):
    return [a + (b - a) * i / n for i in range(n)] + [b]


class Mesh:
    """Triangles as they will be written: the script picks every diagonal and every winding, not the exporter."""

    def __init__(self):
        self.verts, self.tris = [], []

    def grid(self, xs, ys, zf):
        """An up-facing sheet over ascending xs and ys; zf(x, y) is its height."""
        base, ny = len(self.verts), len(ys)
        for x in xs:
            for y in ys:
                self.verts.append((x, y, zf(x, y)))
        for i in range(len(xs) - 1):
            for j in range(ny - 1):
                a, b, c, d = base + i * ny + j, base + (i + 1) * ny + j, base + (i + 1) * ny + j + 1, base + i * ny + j + 1
                self.tris += [(a, b, c), (a, c, d)]

    def sheet(self, rows):
        """An up-facing sheet from rows of points; rows[i][k] and rows[i+1][k] turn left of rows[i][k] -> rows[i][k+1]."""
        base, n = len(self.verts), len(rows[0])
        for r in rows:
            assert len(r) == n
            self.verts += r
        for i in range(len(rows) - 1):
            for k in range(n - 1):
                a, b, c, d = base + i * n + k, base + i * n + k + 1, base + (i + 1) * n + k + 1, base + (i + 1) * n + k
                self.tris += [(a, b, c), (a, c, d)]

    def tri(self, a, b, c, out):
        """One triangle, wound so its normal points along `out`."""
        n = cross(sub(b, a), sub(c, a))
        base = len(self.verts)
        self.verts += [a, b, c] if dot(n, out) >= 0 else [a, c, b]
        self.tris.append((base, base + 1, base + 2))

    def quad(self, a, b, c, d, out):
        self.tri(a, b, c, out)
        self.tri(a, c, d, out)

    def wall(self, edge, back, tops):
        """A wall along a road's edge. edge[i] and back[i] are (x, y): the wall's face on the road's edge and its far face;
        tops[i] is its top's height there. It stands on the ground (z = 0) whatever the road's height."""
        n = len(edge)
        for i in range(n - 1):
            e0, e1, b0, b1, t0, t1 = edge[i], edge[i + 1], back[i], back[i + 1], tops[i], tops[i + 1]
            face = (e0[0] - b0[0] + e1[0] - b1[0], e0[1] - b0[1] + e1[1] - b1[1], 0.0)   # from the far face toward the road
            self.quad((*e0, 0.0), (*e1, 0.0), (*e1, t1), (*e0, t0), face)
            self.quad((*b0, 0.0), (*b1, 0.0), (*b1, t1), (*b0, t0), (-face[0], -face[1], 0.0))
            self.quad((*e0, t0), (*e1, t1), (*b1, t1), (*b0, t0), (0.0, 0.0, 1.0))
        for i, j in ((0, 1), (n - 1, n - 2)):   # the two ends
            along = (edge[i][0] - edge[j][0], edge[i][1] - edge[j][1], 0.0)
            self.quad((*edge[i], 0.0), (*back[i], 0.0), (*back[i], tops[i]), (*edge[i], tops[i]), along)

    def box(self, x0, y0, x1, y1, top, face):
        """A straight wall over the rectangle, level top; `face` is the side its road is on: 'x0', 'x1', 'y0' or 'y1'."""
        if face == 'y1':
            self.wall([(x0, y1), (x1, y1)], [(x0, y0), (x1, y0)], [top, top])
        elif face == 'y0':
            self.wall([(x0, y0), (x1, y0)], [(x0, y1), (x1, y1)], [top, top])
        elif face == 'x1':
            self.wall([(x1, y0), (x1, y1)], [(x0, y0), (x0, y1)], [top, top])
        else:
            self.wall([(x0, y0), (x0, y1)], [(x1, y0), (x1, y1)], [top, top])


def sub(a, b):
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def build(grade):
    half = grade / 2
    road, wall = {}, {}

    # the pad
    m = road['1ROAD_pad'] = Mesh()
    x0, y0, x1, y1 = PAD
    m.grid(linspace(x0, x1, round((x1 - x0) / PAD_CELL)), linspace(y0, y1, round((y1 - y0) / PAD_CELL)), lambda x, y: 0.0)
    w = wall['1WALL_pad'] = Mesh()
    t = 0.5
    w.box(x0 - t, y0 - t, x1 + t, y0, WALL_H, 'y1')
    w.box(x0 - t, y1, x1 + t, y1 + t, WALL_H, 'y0')
    w.box(x0 - t, y0, x0, y1, WALL_H, 'x1')
    w.box(x1, y0, x1 + t, y1, WALL_H, 'x0')

    # the ramp: transition, ramp, transition, then its deck
    xa, xb, xc, xd = RAMP_X0, RAMP_X0 + TRANS_LEN, RAMP_X0 + TRANS_LEN + RAMP_LEN, RAMP_X0 + 2 * TRANS_LEN + RAMP_LEN
    za = half * (xb - xa)                 # each height by the expression ramp_z uses, so a seam's two sides are one number
    zb = za + grade * (xc - xb)
    zc = zb + half * (xd - xc)

    def ramp_z(x, y=0.0):
        if x <= xa:
            return 0.0
        if x <= xb:
            return half * (x - xa)
        if x <= xc:
            return za + grade * (x - xb)
        if x <= xd:
            return zb + half * (x - xc)
        return zc

    xs = linspace(xa, xb, 2)[:-1] + linspace(xb, xc, 7)[:-1] + linspace(xc, xd, 2)
    ya, yb = RAMP_YC - LANE / 2, RAMP_YC + LANE / 2
    m = road['1ROAD_ramp'] = Mesh()
    m.grid(xs, [ya, RAMP_YC, yb], ramp_z)
    w = wall['1WALL_ramp'] = Mesh()
    tops = [ramp_z(x) + WALL_H for x in xs]
    w.wall([(x, ya) for x in xs], [(x, ya - WALL_T) for x in xs], tops)
    w.wall([(x, yb) for x in xs], [(x, yb + WALL_T) for x in xs], tops)

    xe, ys0, ys1 = xd + DECK, RAMP_YC - DECK / 2, RAMP_YC + DECK / 2
    m = road['1ROAD_ramp_deck'] = Mesh()
    m.grid(linspace(xd, xe, 2), [ys0, ya, RAMP_YC, yb, ys1], lambda x, y: zc)
    w = wall['1WALL_ramp_deck'] = Mesh()
    top = zc + WALL_H
    w.box(xd, ys0 - WALL_T, xe + WALL_T, ys0, top, 'y1')
    w.box(xd, ys1, xe + WALL_T, ys1 + WALL_T, top, 'y0')
    w.box(xe, ys0, xe + WALL_T, ys1, top, 'x0')
    w.box(xd - WALL_T, ys0 - WALL_T, xd, ya, top, 'x1')
    w.box(xd - WALL_T, yb, xd, ys1 + WALL_T, top, 'x1')

    # the helix: a straight transition up to the +x axis, the quarter turn to the +y axis, a straight transition on
    rs = linspace(R_IN, R_OUT, SPANS)
    rc = (R_IN + R_OUT) / 2
    rise = grade * rc * (math.pi / 2)            # the grade is the centre line's: rise over the centre line's arc
    z0 = half * TRANS_LEN
    z1 = z0 + rise
    z2 = z1 + half * TRANS_LEN
    def turn(i):                                   # the row's direction, exact at the two ends so the transitions weld
        if i == 0:
            return 1.0, 0.0
        if i == ROWS:
            return 0.0, 1.0
        a = (math.pi / 2) * i / ROWS
        return math.cos(a), math.sin(a)

    m = road['1ROAD_helix_entry'] = Mesh()
    m.grid(rs, linspace(-TRANS_LEN, 0.0, 2), lambda x, y: half * (y + TRANS_LEN))
    m = road['1ROAD_helix'] = Mesh()
    m.sheet([[(r * turn(i)[0], r * turn(i)[1], z0 + rise * i / ROWS) for r in rs] for i in range(ROWS + 1)])
    m = road['1ROAD_helix_exit'] = Mesh()
    m.grid(linspace(-TRANS_LEN, 0.0, 2), rs, lambda x, y: z1 + half * (-x))

    w = wall['1WALL_helix'] = Mesh()
    for r, rb in ((R_IN, R_IN - WALL_T), (R_OUT, R_OUT + WALL_T)):
        edge, back, tops = [], [], []
        for y in linspace(-TRANS_LEN, 0.0, 2)[:-1]:
            edge.append((r, y)); back.append((rb, y)); tops.append(half * (y + TRANS_LEN) + WALL_H)
        for i in range(ROWS + 1):
            c, s = turn(i)
            edge.append((r * c, r * s)); back.append((rb * c, rb * s)); tops.append(z0 + rise * i / ROWS + WALL_H)
        for x in reversed(linspace(-TRANS_LEN, 0.0, 2)[:-1]):
            edge.append((x, r)); back.append((x, rb)); tops.append(z1 + half * (-x) + WALL_H)
        w.wall(edge, back, tops)

    xw, xo, yd0, yd1 = -TRANS_LEN - DECK, -TRANS_LEN, rc - DECK / 2, rc + DECK / 2
    m = road['1ROAD_helix_deck'] = Mesh()
    m.grid(linspace(xw, xo, 2), [yd0] + rs + [yd1], lambda x, y: z2)
    w = wall['1WALL_helix_deck'] = Mesh()
    top = z2 + WALL_H
    w.box(xw - WALL_T, yd0 - WALL_T, xw, yd1 + WALL_T, top, 'x1')
    w.box(xw, yd0 - WALL_T, xo, yd0, top, 'y1')
    w.box(xw, yd1, xo, yd1 + WALL_T, top, 'y0')
    w.box(xo, yd0 - WALL_T, xo + WALL_T, R_IN, top, 'x0')
    w.box(xo, R_OUT, xo + WALL_T, yd1 + WALL_T, top, 'x0')
    return road, wall


def material(name, grey):
    mat = bpy.data.materials.new(name)
    if mat.node_tree is None:
        mat.use_nodes = True
    bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = (grey, grey, grey, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.9
    bsdf.inputs['Metallic'].default_value = 0.0
    return mat


def add_object(name, m, mat, smooth):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(m.verts, [], m.tris)
    if mesh.validate(verbose=True):
        raise RuntimeError(f'{name}: Blender had to repair the mesh; the script made a bad triangle')
    mesh.update()
    uv =mesh.uv_layers.new(name='UVMap')
    for poly in mesh.polygons:
        n = poly.normal
        for li in poly.loop_indices:
            co = mesh.vertices[mesh.loops[li].vertex_index].co
            # a 4 m tile, laid flat on a road and upright on a wall
            uv.data[li].uv = (co.x / 4, co.y / 4) if abs(n.z) > 0.5 else ((co.x + co.y) / 4, co.z / 4)
    mesh.polygons.foreach_set('use_smooth', [smooth] * len(mesh.polygons))
    mesh.materials.append(mat)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def main():
    args = parse_args()
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0
    road, wall = build(args.grade)
    road_mat, wall_mat = material('testpiece_road', 0.35), material('testpiece_wall', 0.6)
    for name, m in road.items():
        add_object(name, m, road_mat, True)
    for name, m in wall.items():
        add_object(name, m, wall_mat, False)
    bpy.ops.export_scene.gltf(
        filepath=args.out, export_format='GLB', export_yup=True, use_selection=False, export_apply=False,
        export_texcoords=True, export_normals=True, export_materials='EXPORT',
        export_animations=False, export_cameras=False, export_lights=False, export_extras=False)
    tris = sum(len(m.tris) for m in list(road.values()) + list(wall.values()))
    print(f'testpiece: Blender {bpy.app.version_string}, grade {args.grade}, {len(road)} road and {len(wall)} wall meshes, {tris} triangles -> {args.out}')


if __name__ == '__main__':
    main()
