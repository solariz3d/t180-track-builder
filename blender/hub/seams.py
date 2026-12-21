"""seams.py: seam-b, the joins of the hub read back from the saved .blend (Blender batch, run by build_hub.js; the file opened with it).

    blender -b --factory-startup <hub.blend> --python seams.py -- --pairs <pairs.json>

Each declared pair is (a, b, sel): every vertex of object `a` that `sel` picks (in the world frame: metres, y up) is measured to the surface of object `b`
(a BVH of b's evaluated mesh, world space), and the most of those distances is the pair's figure. The rule is at most 1 mm a pair (LIMIT_M). A pair whose
selection picks no vertex is a failure too: a seam that cannot be found has not been measured.
The selections are bands wide enough (DriveSeams in build_hub.js: 10 cm) that a crack of a few centimetres keeps its vertices in them, so the crack is measured.
Prints one @@JSON@@ line.
"""
import json
import math
import sys

import bpy
from mathutils.bvhtree import BVHTree

MARK = "@@JSON@@"
LIMIT_M = 1e-3


def world(ob):
    """The object's world-space vertices and its TRIANGLES (Blender's own loop triangles, the ones the glTF export writes). A BVH fed the quads and
    n-gons themselves read up to 23 mm where the exported triangles stand 0.2 mm off."""
    dg = bpy.context.evaluated_depsgraph_get()
    eo = ob.evaluated_get(dg)
    me = eo.to_mesh()
    me.calc_loop_triangles()
    vs = [ob.matrix_world @ v.co for v in me.vertices]
    tris = [tuple(t.vertices) for t in me.loop_triangles]
    eo.to_mesh_clear()
    return vs, tris


def node(v):
    """Blender (X, Y, Z up) to the world frame (x, y up, z)."""
    return (v.x, v.z, -v.y)


def within(x, band):
    return band[0] <= x <= band[1]


def picks(p, s):
    x, y, z = p
    r, b = math.hypot(x, z), math.atan2(z, x) % (2 * math.pi)
    if "r" in s and not within(r, s["r"]):
        return False
    if "y" in s and not within(y, s["y"]):
        return False
    if "bearing" in s and not within(b, s["bearing"]):
        return False
    if "square" in s and not within(max(abs(x), abs(z)), s["square"]):
        return False
    if "x" in s and not within(x, s["x"]):
        return False
    if "z" in s and not within(z, s["z"]):
        return False
    if "xAny" in s and not any(within(x, band) for band in s["xAny"]):
        return False
    for nb in s.get("not", []):
        if all(within({"x": x, "y": y, "z": z, "r": r, "bearing": b}[k], band) for k, band in nb.items()):
            return False
    return True


def main():
    argv = sys.argv[sys.argv.index("--") + 1:]
    pairs = json.load(open(argv[argv.index("--pairs") + 1], encoding="utf-8"))
    cache, trees, rows = {}, {}, []
    for pr in pairs:
        bs = pr["b"] if isinstance(pr["b"], list) else [pr["b"]]
        for n in [pr["a"]] + bs:
            if n not in cache:
                ob = bpy.data.objects.get(n)
                if ob is None:
                    raise SystemExit(f"no object {n} in {bpy.data.filepath}")
                cache[n] = world(ob)
        key = "|".join(bs)
        if key not in trees:   # several objects as one surface: their vertices and triangles joined
            vs, ps = [], []
            for n in bs:
                base = len(vs)
                vs += cache[n][0]
                ps += [tuple(base + i for i in t) for t in cache[n][1]]
            trees[key] = BVHTree.FromPolygons(vs, ps, all_triangles=True, epsilon=0.0)
        vs = cache[pr["a"]][0]
        sel = [v for v in vs if picks(node(v), pr["sel"])]
        d = [trees[key].find_nearest(v)[3] for v in sel]
        worst = max(d) if d else None
        at = node(sel[d.index(worst)]) if d else None
        rows.append({"id": pr["id"], "a": pr["a"], "b": pr["b"], "n": len(sel), "maxM": worst, "meanM": (sum(d) / len(d)) if d else None,
                     "at": [round(c, 4) for c in at] if at else None, "ok": bool(d) and worst <= LIMIT_M})
    print(MARK + json.dumps({"ok": all(r["ok"] for r in rows), "limitM": LIMIT_M, "file": bpy.data.filepath, "pairs": rows}, separators=(",", ":")), flush=True)


main()
