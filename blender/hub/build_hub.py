"""build_hub.py: the hub's grey blockout in Blender, built AROUND the drive mesh (Blender batch, run by build_hub.js).

    blender -b --factory-startup --python build_hub.py -- --layout <layout.json> --drive <drive.glb> --blend <out.blend> --glb <out.glb>

The drive mesh (every surface a wheel touches, laid by the builder's geometry in node: drive.js) is imported READ-ONLY: no object of it is moved or edited,
and the combined export carries it as it came (the check reads its vertices back against drive.glb). Everything no wheel touches is built here from
layout.json, which drive.js wrote from the same numbers and from the drive mesh's own vertices (the mouths, the pit road's first row):

  walls (<digit>WALL_, the game's physics):
    1WALL_well_<k>      the well's wall, from the helix's outside edge to the decks' hole, the ground to the roof's parapet, cut open at each floor's mouth;
                        one object a floor's height, its faces cut every metre (a sliver from the ground to the roof misreads in float32)
    1WALL_core_<k>      the core's face on the helix's inside edge, the same way (its top, hub_core_cap, is drawn only)
    1WALL_helix_ends    the two cross walls at the helix's start (P1) and end (the roof)
    1WALL_parapet_<L>   each floor's parapet, its inside face on the deck's square edge (P1's cut for the pit road)
    1WALL_pit           the pit road's two side walls and its end wall (where a track will join)
    1WALL_columns_<L>   the columns, on rings clear of every lane (layout.js)
  drawn only (hub_, no physics):
    hub_heads_<L>       a solid head over each column, as wide as three columns, from the beams' underside to the soffit: one structural system, a waffle
                        slab whose ribs and heads carry the load, so every column's top meets solid concrete across its whole width
    hub_soffit_<L>      the waffle's ribs at RIB_PITCH, and a ring beam round the well
    hub_slab_<L>        the slab's underside (the deck above, its thickness down, facing down) and its edge band
    hub_helix_under     the helix's underside
    hub_fins_<L>, hub_planters_<L>, hub_turntables, hub_blades, hub_marker_must12
No materials: plain grey. Prints one @@JSON@@ line.
"""
import argparse
import json
import math
import sys

import bpy

MARK = "@@JSON@@"
WALL_T = 0.3
RIB_PITCH, RIB_W = 3.0, 0.3
PLANTER_W, PLANTER_H = 1.0, 0.9
RING_BEAM_W = 0.6
RIB_UP = 0.05
WALL_STEP_M = 1.0


def bl(p):
    """The world frame (x, y up, z) to Blender's (X, Y, Z up): the glTF importer's own turn."""
    return (p[0], -p[2], p[1])


def make(name, verts, faces):
    me = bpy.data.meshes.new(name)
    me.from_pydata([bl(v) for v in verts], [], faces)
    me.validate(clean_customdata=False)
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if ob.name != name:
        raise SystemExit(f"object name {name} came back as {ob.name}")
    return ob


class Acc:
    """Faces gathered for one object."""

    def __init__(self):
        self.v, self.f = [], []

    def quad(self, a, b, c, d):
        n = len(self.v)
        self.v += [a, b, c, d]
        self.f.append((n, n + 1, n + 2, n + 3))

    def poly(self, pts):
        n = len(self.v)
        self.v += pts
        self.f.append(tuple(range(n, n + len(pts))))

    def box(self, cx, cz, y0, y1, w, d, rot=0.0, top=True, bottom=True):
        """A box w by d in its own plan (x, z), from y0 to y1, turned rot about the vertical, every face facing out. top=False or bottom=False leaves
        that face out where it would lie hidden against another (a head's top on the slab, a column's top in its head)."""
        c, s = math.cos(rot), math.sin(rot)
        pts = []
        for lx, lz in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)):
            pts.append((cx + lx * c - lz * s, cz + lx * s + lz * c))
        lo = [(x, y0, z) for x, z in pts]
        hi = [(x, y1, z) for x, z in pts]
        n = len(self.v)
        self.v += lo + hi
        # the plan points run toward +z from -z, which seen from above (y up, right-handed) is clockwise: so the bottom keeps that order (facing down),
        # the top reverses it, and each side runs top-first (wound the other way, all six faced inward)
        if bottom:
            self.f.append((n, n + 1, n + 2, n + 3))
        if top:
            self.f.append((n + 7, n + 6, n + 5, n + 4))
        for i in range(4):
            j = (i + 1) % 4
            self.f.append((n + 4 + i, n + 4 + j, n + j, n + i))

    def aabb(self, x0, x1, z0, z1, y0, y1, top=True, bottom=True):
        self.box((x0 + x1) / 2, (z0 + z1) / 2, y0, y1, x1 - x0, z1 - z0, 0.0, top, bottom)

    def done(self, name):
        if not self.f:
            raise SystemExit(f"{name}: no faces")
        return make(name, self.v, self.f)


def pol(r, a, y):
    return (r * math.cos(a), y, r * math.sin(a))


def heights(y0, y1):
    """y0..y1 cut every WALL_STEP_M or less: a tall wall face is a column of short quads, never one sliver from the ground to the roof."""
    n = max(1, math.ceil((y1 - y0) / WALL_STEP_M - 1e-9))
    return [y0 + (y1 - y0) * k / n for k in range(n + 1)]


def shell(acc, r0, r1, bearings, solid_of, band):
    """The part inside `band` (y0, y1) of a cylindrical shell from radius r0 to r1, cut at `bearings` (sorted, one turn): solid_of(a_mid) -> [(y0, y1)]
    for each facet; a top or bottom face only where a solid interval truly ends (not where the band cuts it); jambs where neighbours differ."""
    b0, b1 = band
    n = len(bearings)
    facets = []
    for i in range(n):
        a, b = bearings[i], bearings[(i + 1) % n] + (2 * math.pi if i == n - 1 else 0.0)
        facets.append((a, b, solid_of((a + b) / 2)))
    for a, b, ivs in facets:
        for y0, y1 in ivs:
            c0, c1 = max(y0, b0), min(y1, b1)
            if c1 <= c0:
                continue
            hs = heights(c0, c1)
            for ya, yb in zip(hs, hs[1:]):
                acc.quad(pol(r0, a, ya), pol(r0, b, ya), pol(r0, b, yb), pol(r0, a, yb))
                acc.quad(pol(r1, b, ya), pol(r1, a, ya), pol(r1, a, yb), pol(r1, b, yb))
            if c1 == y1:
                acc.quad(pol(r0, a, c1), pol(r0, b, c1), pol(r1, b, c1), pol(r1, a, c1))
            if c0 == y0:
                acc.quad(pol(r1, a, c0), pol(r1, b, c0), pol(r0, b, c0), pol(r0, a, c0))
    for i in range(n):
        left, right = facets[i - 1][2], facets[i][2]
        a = bearings[i]
        for y0, y1 in xor_intervals(left, right):
            c0, c1 = max(y0, b0), min(y1, b1)
            if c1 <= c0:
                continue
            hs = heights(c0, c1)
            for ya, yb in zip(hs, hs[1:]):
                acc.quad(pol(r0, a, ya), pol(r1, a, ya), pol(r1, a, yb), pol(r0, a, yb))


def xor_intervals(A, B):
    pts = sorted({y for iv in A + B for y in iv})
    out = []
    inside = lambda L, y: any(lo <= y <= hi for lo, hi in L)
    for y0, y1 in zip(pts, pts[1:]):
        m = (y0 + y1) / 2
        if inside(A, m) != inside(B, m):
            if out and abs(out[-1][1] - y0) < 1e-12:
                out[-1] = (out[-1][0], y1)
            else:
                out.append((y0, y1))
    return out


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser()
    for k in ("--layout", "--drive", "--blend", "--glb"):
        p.add_argument(k, required=True)
    a = p.parse_args(argv)
    L = json.load(open(a.layout, encoding="utf-8"))
    bpy.ops.wm.read_factory_settings(use_empty=True)

    # the drive mesh, read-only
    before = set(bpy.data.objects.keys())
    res = bpy.ops.import_scene.gltf(filepath=a.drive)
    drive = sorted(set(bpy.data.objects.keys()) - before)
    if res != {"FINISHED"} or not drive or any(not n.startswith("1ROAD_") for n in drive):
        raise SystemExit(f"the drive mesh did not import as 1ROAD_ objects: {res} {drive}")

    room, H, lv = L["room"], L["helix"], L["levels"]
    h, top = L["slab"]["half"], lv[-1]["y"] + room["parapet"]
    y_of = {x["name"]: x["y"] for x in lv}
    made = []

    # the well, cut at each floor's mouth from its deck to the beams' underside (the roof's to the top)
    mouths = [(x["mouth"]["lo"], x["mouth"]["hi"], x["y"], (x["y"] + room["beamUnder"]) if x["name"] != "ROOF" else top) for x in lv]
    bearings = sorted(set(L["wellBearings"]) | {m[0] for m in mouths} | {m[1] for m in mouths})

    def well_solid(am):
        cuts = [(y0, y1) for lo, hi, y0, y1 in mouths if lo <= am <= hi]
        ivs = [(0.0, top)]
        for c0, c1 in sorted(cuts):
            nxt = []
            for y0, y1 in ivs:
                if c1 <= y0 or c0 >= y1:
                    nxt.append((y0, y1))
                    continue
                if c0 > y0:
                    nxt.append((y0, c0))
                if c1 < y1:
                    nxt.append((c1, y1))
            ivs = nxt
        return ivs

    # one object a floor's height (a mesh stays under 65,535 vertices), each face cut every WALL_STEP_M
    bands = [(lv[k]["y"] if k else 0.0, lv[k + 1]["y"] if k + 1 < len(lv) else top) for k in range(len(lv))]
    for k, band in enumerate(bands):
        acc = Acc()
        shell(acc, H["outsideM"], H["wellFaceM"], bearings, well_solid, band)
        made.append(acc.done(f"1WALL_well_{k}"))

    # the core: its face on the helix's inside edge, the same bands and steps; its top drawn apart (no wheel reaches it)
    core_b = L["wellBearings"]
    n = len(core_b)
    for k, (y0, y1) in enumerate(bands):
        acc = Acc()
        hs = heights(y0, y1)
        for i in range(n):
            j = (i + 1) % n
            for ya, yb in zip(hs, hs[1:]):
                acc.quad(pol(H["insideM"], core_b[j], ya), pol(H["insideM"], core_b[i], ya), pol(H["insideM"], core_b[i], yb), pol(H["insideM"], core_b[j], yb))
        made.append(acc.done(f"1WALL_core_{k}"))
    acc = Acc()
    acc.poly([pol(H["insideM"], 2 * math.pi * q / 72, top) for q in range(72)])
    made.append(acc.done("hub_core_cap"))

    # the helix's two cross walls: behind its first row (larger bearing: it turns toward smaller) and beyond its last
    acc = Acc()
    for key, sgn in (("start", 1), ("end", -1)):
        e = L["helixEnds"][key]
        b0, db = e["bearing"], sgn * WALL_T / H["insideM"]
        a0, a1 = (b0, b0 + db) if sgn > 0 else (b0 + db, b0)
        y0, y1 = e["y"], e["y"] + room["parapet"]
        r0, r1 = H["insideM"], H["outsideM"]
        acc.quad(pol(r0, b0, y0), pol(r1, b0, y0), pol(r1, b0, y1), pol(r0, b0, y1))
        far = a1 if sgn > 0 else a0
        acc.quad(pol(r1, far, y0), pol(r0, far, y0), pol(r0, far, y1), pol(r1, far, y1))
        acc.quad(pol(r0, a0, y1), pol(r1, a0, y1), pol(r1, a1, y1), pol(r0, a1, y1))
    made.append(acc.done("1WALL_helix_ends"))

    # parapets: the inside face on the deck's edge; P1's south side cut for the pit road
    pit, pr = L["pit"], L["pitRow"]
    for x in lv:
        acc = Acc()
        y0, y1 = x["y"], x["y"] + room["parapet"]
        acc.aabb(-h - WALL_T, h + WALL_T, h, h + WALL_T, y0, y1)
        if x["name"] == "P1":
            acc.aabb(-h - WALL_T, pr["lo"], -h - WALL_T, -h, y0, y1)
            acc.aabb(pr["hi"], h + WALL_T, -h - WALL_T, -h, y0, y1)
        else:
            acc.aabb(-h - WALL_T, h + WALL_T, -h - WALL_T, -h, y0, y1)
        acc.aabb(h, h + WALL_T, -h, h, y0, y1)
        acc.aabb(-h - WALL_T, -h, -h, h, y0, y1)
        made.append(acc.done(f"1WALL_parapet_{x['name']}"))

    # the pit road's walls: both sides and its end
    acc = Acc()
    y0, y1, z_end = y_of["P1"], y_of["P1"] + room["parapet"], pit["z0"] - pit["lengthM"]
    acc.aabb(pr["lo"] - WALL_T, pr["lo"], z_end, -h - WALL_T, y0, y1)   # from the parapet's outer face: the parapet's own cut face holds the first 0.3 m
    acc.aabb(pr["hi"], pr["hi"] + WALL_T, z_end, -h - WALL_T, y0, y1)
    acc.aabb(pr["lo"] - WALL_T, pr["hi"] + WALL_T, z_end - WALL_T, z_end, y0, y1)
    made.append(acc.done("1WALL_pit"))

    # columns and their heads, on every floor with a slab over it; the waffle's ribs and the ring beam round the well
    head = L["opts"]["headM"]
    r_rib = H["wellFaceM"] + RING_BEAM_W
    for x in lv[:-1]:
        y = x["y"]
        cols, heads, soff = Acc(), Acc(), Acc()
        for c in L["columns"]:
            cols.box(c["x"], c["z"], y, y + room["beamUnder"], room["colW"], room["colW"], c["rot"], top=False)
            heads.box(c["x"], c["z"], y + room["beamUnder"], y + room["ceil"], head, head, c["rot"], top=False)
        made.append(cols.done(f"1WALL_columns_{x['name']}"))
        made.append(heads.done(f"hub_heads_{x['name']}"))
        ys0, ys1 = y + room["beamUnder"], y + room["ceil"]
        yr0 = ys0 + RIB_UP   # the ribs stand RIB_UP above the heads' and the edge beam's underside: a head is a drop panel, and no two undersides share a plane
        lines = []
        k = 1
        while -h + k * RIB_PITCH < h - 0.5:
            lines.append(-h + k * RIB_PITCH)
            k += 1

        def spans_of(c):
            if abs(c) < r_rib:
                t = math.sqrt(r_rib * r_rib - c * c)
                return [(-h + RIB_W, -t), (t, h - RIB_W)]
            return [(-h + RIB_W, h - RIB_W)]
        for c in lines:   # the long ribs, along x
            for s0, s1 in spans_of(c):
                soff.aabb(s0, s1, c - RIB_W / 2, c + RIB_W / 2, yr0, ys1, top=False)
        for c in lines:   # the cross ribs, along z, cut where they meet a long rib
            for s0, s1 in spans_of(c):
                cuts = [s0] + [v for q in lines if s0 < q < s1 for v in (q - RIB_W / 2, q + RIB_W / 2)] + [s1]
                for z0, z1 in zip(cuts[::2], cuts[1::2]):
                    if z1 - z0 > 1e-6:
                        soff.aabb(c - RIB_W / 2, c + RIB_W / 2, z0, z1, yr0, ys1, top=False)
        nb = len(core_b)
        for i in range(nb):
            a0, a1 = core_b[i], core_b[(i + 1) % nb] + (2 * math.pi if i == nb - 1 else 0.0)
            r0, r1 = H["wellFaceM"], r_rib
            soff.quad(pol(r0, a0, ys0), pol(r1, a0, ys0), pol(r1, a1, ys0), pol(r0, a1, ys0))
            soff.quad(pol(r1, a0, ys0), pol(r1, a0, ys1), pol(r1, a1, ys1), pol(r1, a1, ys0))
        for s in (-1, 1):   # the edge band of the soffit: a perimeter beam as deep as the heads, the long sides whole and the short ones between them
            soff.aabb(-h, h, s * h - (RIB_W if s > 0 else 0), s * h + (0 if s > 0 else RIB_W), ys0, ys1, top=False)
            soff.aabb(s * h - (RIB_W if s > 0 else 0), s * h + (0 if s > 0 else RIB_W), -h + RIB_W, h - RIB_W, ys0, ys1, top=False)
        made.append(soff.done(f"hub_soffit_{x['name']}"))

    # the slabs' undersides: the deck above, read from the imported drive mesh, its thickness down and facing down; and the edge band
    for x in lv[1:]:
        decks = [bpy.data.objects[n] for n in drive if n.startswith(f"1ROAD_deck_{x['name']}")]
        if x["name"] == "L3":
            decks.append(bpy.data.objects["1ROAD_ringroad"])
        acc = Acc()
        for d in decks:
            me = d.data
            base = len(acc.v)
            for v in me.vertices:
                w = d.matrix_world @ v.co
                acc.v.append((w.x, w.z - room["slab"], -w.y))
            for poly in me.polygons:
                acc.f.append(tuple(base + i for i in reversed(poly.vertices)))
        y = x["y"]
        cant = WALL_T + PLANTER_W
        for s in (-1, 1):
            acc.aabb(-h - cant, h + cant, (s * h if s > 0 else -h - cant), (h + cant if s > 0 else -h), y - room["slab"], y)
            acc.aabb((h if s > 0 else -h - cant), (h + cant if s > 0 else -h), -h, h, y - room["slab"], y)
        made.append(acc.done(f"hub_slab_{x['name']}"))

    # the helix's underside: its surface a slab's thickness down, facing down, where it stands that high
    hx = bpy.data.objects["1ROAD_spiral"]
    acc = Acc()
    me = hx.data
    pts = [hx.matrix_world @ v.co for v in me.vertices]
    keep = {}
    for poly in me.polygons:
        if all(pts[i].z >= room["slab"] for i in poly.vertices):
            idx = []
            for i in reversed(poly.vertices):
                if i not in keep:
                    keep[i] = len(acc.v)
                    acc.v.append((pts[i].x, pts[i].z - room["slab"], -pts[i].y))
                idx.append(keep[i])
            acc.f.append(tuple(idx))
    made.append(acc.done("hub_helix_under"))

    # the facade: fins at the slab's outer edge between floors; planters inside the fins on every floor
    fin = room["fin"]
    edge = h + WALL_T + PLANTER_W
    nfin = max(2, round(2 * edge / fin["pitch"]))
    for x in lv:
        y = x["y"]
        pl = Acc()
        gap = (pr["lo"] - WALL_T, pr["hi"] + WALL_T) if x["name"] == "P1" else None   # the pit road leaves P1 through the south side: nothing stands in it
        for s in (-1, 1):
            z0, z1 = (h + WALL_T, h + WALL_T + PLANTER_W) if s > 0 else (-h - WALL_T - PLANTER_W, -h - WALL_T)
            if s < 0 and gap:
                pl.aabb(-h - WALL_T, gap[0], z0, z1, y, y + PLANTER_H)
                pl.aabb(gap[1], h + WALL_T, z0, z1, y, y + PLANTER_H)
            else:
                pl.aabb(-h - WALL_T, h + WALL_T, z0, z1, y, y + PLANTER_H)
            pl.aabb((h + WALL_T if s > 0 else -h - WALL_T - PLANTER_W), (h + WALL_T + PLANTER_W if s > 0 else -h - WALL_T), -h - WALL_T, h + WALL_T, y, y + PLANTER_H)
        made.append(pl.done(f"hub_planters_{x['name']}"))
        if x["name"] == "ROOF":
            continue
        fa = Acc()
        for k in range(nfin):
            t = -edge + (k + 0.5) * 2 * edge / nfin
            for s in (-1, 1):
                if s < 0 and gap and gap[0] - fin["w"] / 2 < t < gap[1] + fin["w"] / 2:
                    continue
                fa.aabb(t - fin["w"] / 2, t + fin["w"] / 2, (edge if s > 0 else -edge - fin["d"]), (edge + fin["d"] if s > 0 else -edge), y, y + room["ftf"])
                fa.aabb((edge if s > 0 else -edge - fin["d"]), (edge + fin["d"] if s > 0 else -edge), t - fin["w"] / 2, t + fin["w"] / 2, y, y + room["ftf"])
        made.append(fa.done(f"hub_fins_{x['name']}"))

    # the bays on L3: each turntable, its floor ring and its two blades, where ringlayout.js puts them (layout.json slots)
    y3, rules = y_of["L3"], L["ringRules"]
    tt, bl_acc = Acc(), Acc()
    seg = 64
    for sl in L["slots"]:
        cx, cz = sl["x"], sl["z"]
        rim = [(cx + rules["ttR"] * math.cos(2 * math.pi * i / seg), cz + rules["ttR"] * math.sin(2 * math.pi * i / seg)) for i in range(seg)]
        lo = [(px, y3, pz) for px, pz in rim]
        hi = [(px, y3 + 0.16, pz) for px, pz in rim]
        for i in range(seg):
            j = (i + 1) % seg
            tt.quad(lo[j], lo[i], hi[i], hi[j])
        tt.poly(hi)
        r0, r1 = rules["floorRingR"] - 0.045, rules["floorRingR"]
        for i in range(seg):
            a0, a1 = 2 * math.pi * i / seg, 2 * math.pi * (i + 1) / seg
            tt.quad((cx + r0 * math.cos(a1), y3 + 0.012, cz + r0 * math.sin(a1)), (cx + r1 * math.cos(a1), y3 + 0.012, cz + r1 * math.sin(a1)),
                    (cx + r1 * math.cos(a0), y3 + 0.012, cz + r1 * math.sin(a0)), (cx + r0 * math.cos(a0), y3 + 0.012, cz + r0 * math.sin(a0)))
        for b in sl["blades"]:
            bl_acc.box(b[0], b[1], y3, y3 + 3.2 + 0.06, 0.4, 0.08, math.atan2(cz - b[1], cx - b[0]) + math.pi / 2)
    made.append(tt.done("hub_turntables"))
    made.append(bl_acc.done("hub_blades"))

    # Must 12's lopsided marker: an L on the ground, its long arm along +x and its short arm along +z from the long arm's far end, a post at its corner
    m = L["marker"]
    acc = Acc()
    acc.aabb(m["x"], m["x"] + 2.0, m["z"], m["z"] + 0.5, m["y"], m["y"] + 0.5)
    acc.aabb(m["x"] + 1.5, m["x"] + 2.0, m["z"] + 0.5, m["z"] + 1.5, m["y"], m["y"] + 0.5)
    acc.aabb(m["x"], m["x"] + 0.25, m["z"], m["z"] + 0.25, m["y"] + 0.5, m["y"] + 1.5)
    made.append(acc.done("hub_marker_must12"))

    bpy.context.view_layer.update()
    saved = bpy.ops.wm.save_as_mainfile(filepath=a.blend)
    out = bpy.ops.export_scene.gltf(
        filepath=a.glb, export_format="GLB", export_yup=True, use_selection=False, export_apply=False,
        export_texcoords=True, export_normals=True, export_materials="NONE",
        export_animations=False, export_cameras=False, export_lights=False, export_extras=False)
    objs = sorted(o.name for o in bpy.data.objects)
    print(MARK + json.dumps({"ok": saved == {"FINISHED"} and out == {"FINISHED"}, "blend": a.blend, "glb": a.glb, "drive": drive,
                             "made": [o.name for o in made], "objects": objs,
                             "faces": {o.name: len(o.data.polygons) for o in bpy.data.objects if o.type == "MESH"}}, separators=(",", ":")), flush=True)


main()
