"""Cycles stills of a hub blockout (.blend) from a list of camera poses, and what each pose can see.

Run by stills.js (never by hand):
  blender -b --factory-startup --python render_stills.py -- --job <job.json> --out <folder>

job.json (written by stills.js, Blender coordinates: metres, Z up):
  blend, size [w, h], samples, mask_size [w, h], view, look, exposure_base, sun {to_sun [x, y, z], strength, angle_deg}, sky [r, g, b, strength],
  car {length, width, height}, slots [{x, y, heading}] (slot 0 is the chosen car), spoke {phi, r0}, plant [...], render [names] or null,
  poses [{name, pos, target, vfov_deg, ev}]

Writes <out>/<pose>.png (Cycles) and <out>/reads.json: the device Cycles used, and per pose:
  car     the chosen car's box: share in frame, share seen by ray (BVH) and share seen in a flat mask render (a second instrument)
  columns every column top in view, and whether each meets a solid head across its whole width (rays up into the head object only)
  ring    the ring road's centre circle and the spoke's centre line: samples in frame and samples seen

Plants (each must turn its read red; none touches the saved .blend):
  wall       a 10 m x 4 m wall across the chosen car's bay, between the car and the cameras outside it
  thinheads  every head narrowed in plan to 0.55 m, thinner than its column (a capital under a thin beam)
  noroad     the ring road mesh removed
  spokewall  a 10 m x 3 m wall across the spoke
"""
import bpy
import bmesh
import json
import math
import os
import sys

import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

GREY = {"structure": 0.45, "deck": 0.38, "road": 0.16, "car": 0.12, "ground": 0.35, "plant": 0.45}   # the routes (ring road, spiral, pit road) darker than the decks, so they read as roads
HEAD_PROBE_M = 0.0005   # a head-meet ray starts this far under the column's top and must hit the head within 3x this
SEEN_TOL_M = 0.02       # a sample counts as seen when the first thing on its ray lies no nearer than the sample less this


def args():
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    out = {}
    for i in range(0, len(a) - 1, 2):
        out[a[i].lstrip("-")] = a[i + 1]
    if "job" not in out or "out" not in out:
        raise SystemExit("usage: blender -b --factory-startup --python render_stills.py -- --job <job.json> --out <folder>")
    return out


def grey_material(name, g):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (g, g, g, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.9
    bsdf.inputs["Specular IOR Level"].default_value = 0.2   # plain grey, no mirror: the stills draw no reflection the hub cannot
    return m


def box_object(name, cx, cy, z0, length, width, height, heading):
    """A box `length` along its local +Y, turned `heading` about +Z, standing on z0 at (cx, cy)."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.scale = (width, length, height)
    ob.rotation_euler = (0.0, 0.0, heading)
    ob.location = (cx, cy, z0 + height / 2)
    return ob


def islands(ob):
    """Connected vertex groups of a mesh object, in world coordinates."""
    me = ob.data
    parent = list(range(len(me.vertices)))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i
    for e in me.edges:
        a, b = find(e.vertices[0]), find(e.vertices[1])
        if a != b:
            parent[a] = b
    groups = {}
    mw = ob.matrix_world
    for v in me.vertices:
        groups.setdefault(find(v.index), []).append(mw @ v.co)
    return list(groups.values())


def top_square(pts):
    """The four highest corners of a box island, in order round the square."""
    top = sorted(pts, key=lambda p: -p.z)[:4]
    c = sum(top, Vector()) / 4
    top.sort(key=lambda p: math.atan2(p.y - c.y, p.x - c.x))
    return top


def object_bvh(obs):
    verts, polys = [], []
    for ob in obs:
        mw = ob.matrix_world
        n = len(verts)
        verts += [mw @ v.co for v in ob.data.vertices]
        polys += [[n + i for i in p.vertices] for p in ob.data.polygons]
    return BVHTree.FromPolygons(verts, polys)


def plant(names, job, car):
    done = []
    if "wall" in names:
        s = job["slots"][0]
        r = math.hypot(s["x"], s["y"])
        ux, uy = s["x"] / r, s["y"] / r
        at = r + job["car"]["length"] / 2 + 1.2   # from the job: a new object's dimensions read zero until the depsgraph is evaluated
        box_object("plant_wall", ux * at, uy * at, s["z"], 0.3, 10.0, 4.0, math.atan2(-ux, uy))   # 0.3 m along the radius, 10 m across it
        done.append("wall")
    if "thinheads" in names:
        for ob in [o for o in bpy.data.objects if o.name.startswith("hub_heads_")]:
            me = ob.data
            for grp in islands_index(ob):
                cx = sum(me.vertices[i].co.x for i in grp) / len(grp)
                cy = sum(me.vertices[i].co.y for i in grp) / len(grp)
                k = 0.55 / 3.0
                for i in grp:
                    v = me.vertices[i].co
                    v.x, v.y = cx + (v.x - cx) * k, cy + (v.y - cy) * k
            me.update()
        done.append("thinheads")
    if "noroad" in names:
        for ob in [o for o in bpy.data.objects if o.name.startswith("1ROAD_ringroad")]:
            bpy.data.objects.remove(ob)
        done.append("noroad")
    if "spokewall" in names:
        sp = job["spoke"]
        r = (sp["r0"] + sp["r1"]) / 2
        ux, uy = math.cos(sp["phi_bl"]), math.sin(sp["phi_bl"])
        box_object("plant_spokewall", ux * r, uy * r, sp["z"], 0.3, 10.0, 3.0, math.atan2(-ux, uy))
        done.append("spokewall")
    return done


def islands_index(ob):
    me = ob.data
    parent = list(range(len(me.vertices)))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i
    for e in me.edges:
        a, b = find(e.vertices[0]), find(e.vertices[1])
        if a != b:
            parent[a] = b
    groups = {}
    for v in me.vertices:
        groups.setdefault(find(v.index), []).append(v.index)
    return list(groups.values())


def set_camera(cam, pose, size):
    pos, tgt = Vector(pose["pos"]), Vector(pose["target"])
    cam.location = pos
    cam.rotation_euler = (tgt - pos).to_track_quat("-Z", "Y").to_euler()
    cam.data.sensor_fit = "VERTICAL"
    cam.data.angle_y = math.radians(pose["vfov_deg"])
    cam.data.clip_start = 0.1
    cam.data.clip_end = 12000.0


def seen(scene, dg, cam_pos, p, want):
    """The first thing on the ray from the camera through p is `want`'s, and it lies no nearer than p less SEEN_TOL_M: nothing stands between.
    Judged by distance along the ray, so a surface seen at a grazing angle still counts."""
    d = p - cam_pos
    dist = d.length
    hit, loc, _n, _i, ob, _m = scene.ray_cast(dg, cam_pos, d.normalized(), distance=dist + 1.0)
    return bool(hit) and (loc - cam_pos).length >= dist - SEEN_TOL_M and want(ob)


def in_frame(scene, cam, p):
    v = world_to_camera_view(scene, cam, p)
    return v.z > 0 and 0.0 <= v.x <= 1.0 and 0.0 <= v.y <= 1.0


def box_samples(ob, n=6):
    """Points on the box's six faces, each with its outward normal (world)."""
    mw = ob.matrix_world
    out = []
    for axis in range(3):
        for sgn in (-1, 1):
            for i in range(n):
                for j in range(n):
                    u, v = (i + 0.5) / n - 0.5, (j + 0.5) / n - 0.5
                    loc = [0.0, 0.0, 0.0]
                    loc[axis] = 0.5 * sgn
                    loc[(axis + 1) % 3], loc[(axis + 2) % 3] = u, v
                    nrm = [0.0, 0.0, 0.0]
                    nrm[axis] = sgn
                    wn = (mw.to_3x3() @ Vector(nrm)).normalized()
                    out.append((mw @ Vector(loc), wn))
    return out


def mask_count(scene, path):
    img = bpy.data.images.load(path)
    px = np.empty(img.size[0] * img.size[1] * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    px = px.reshape(-1, 4)
    return int(np.count_nonzero((px[:, 0] > 0.5) & (px[:, 1] < 0.3) & (px[:, 2] < 0.3) & (px[:, 3] > 0.5)))


def main():
    a = args()
    with open(a["job"], encoding="utf-8") as f:
        job = json.load(f)
    out = a["out"]
    os.makedirs(out, exist_ok=True)
    bpy.ops.wm.open_mainfile(filepath=job["blend"])
    scene = bpy.context.scene

    mats = {k: grey_material("stills_" + k, g) for k, g in GREY.items()}
    for ob in list(bpy.data.objects):
        if ob.type != "MESH":
            continue
        kind = ("deck" if ob.name.startswith("1ROAD_deck") else "road") if ob.name.startswith("1ROAD_") else ("plant" if ob.name.startswith("hub_planters") else "structure")
        ob.data.materials.clear()
        ob.data.materials.append(mats[kind])

    # the cars stand on the turntables' top, read from the turntable mesh itself
    tt = bpy.data.objects.get("hub_turntables")
    if tt is None:
        raise SystemExit("no hub_turntables in the .blend")
    tt_top = max((tt.matrix_world @ v.co).z for v in tt.data.vertices)
    car_dims = job["car"]
    cars = []
    for i, s in enumerate(job["slots"]):
        s["z"] = tt_top
        c = box_object(f"stills_car_{i:02d}", s["x"], s["y"], tt_top, car_dims["length"], car_dims["width"], car_dims["height"], s["heading"])
        c.data.materials.append(mats["car"])
        cars.append(c)
    car = cars[0]

    ground = bpy.data.objects.new("stills_ground", bpy.data.meshes.new("stills_ground"))
    g = 2000.0
    ground.data.from_pydata([(-g, -g, -0.02), (g, -g, -0.02), (g, g, -0.02), (-g, g, -0.02)], [], [(0, 1, 2, 3)])
    ground.data.materials.append(mats["ground"])
    scene.collection.objects.link(ground)

    ring = next((o for o in bpy.data.objects if o.name.startswith("1ROAD_ringroad")), None)
    if ring is None:
        raise SystemExit("no ring road mesh (1ROAD_ringroad) in the .blend")
    rv = [ring.matrix_world @ v.co for v in ring.data.vertices]
    rr_in, rr_out = min(math.hypot(p.x, p.y) for p in rv), max(math.hypot(p.x, p.y) for p in rv)
    ring_z = sum(p.z for p in rv) / len(rv)
    job["spoke"].update({"r1": rr_in, "z": ring_z, "phi_bl": math.atan2(-math.sin(job["spoke"]["phi"]), math.cos(job["spoke"]["phi"]))})

    planted = plant(job.get("plant") or [], job, car)
    bpy.context.view_layer.update()

    # columns: every island of every 1WALL_columns_<level>, its top square read from the mesh; the heads of the same level
    columns = []
    for ob in sorted([o for o in bpy.data.objects if o.name.startswith("1WALL_columns_")], key=lambda o: o.name):
        level = ob.name[len("1WALL_columns_"):]
        heads = bpy.data.objects.get("hub_heads_" + level)
        hb = object_bvh([heads]) if heads else None
        for k, pts in enumerate(islands(ob)):
            sq = top_square(pts)
            zt = sum(p.z for p in sq) / 4
            misses = 0
            for i in range(5):
                for j in range(5):
                    u, v = 0.001 + 0.998 * i / 4, 0.001 + 0.998 * j / 4   # the whole width, 1 mm in from each edge
                    p = sq[0].lerp(sq[1], u).lerp(sq[3].lerp(sq[2], u), v)
                    p = Vector((p.x, p.y, zt - HEAD_PROBE_M))
                    hit = hb.ray_cast(p, Vector((0, 0, 1)), 3 * HEAD_PROBE_M) if hb else (None,)
                    if hit[0] is None:
                        misses += 1
            c = sum(sq, Vector()) / 4
            side = []
            for i in range(4):
                p0, p1 = sq[i], sq[(i + 1) % 4]
                outn = Vector(((p1 - p0).y, -(p1 - p0).x, 0)).normalized()
                if outn.dot(Vector((c.x - p0.x, c.y - p0.y, 0))) > 0:
                    outn = -outn
                for t in (0.2, 0.5, 0.8):
                    q = p0.lerp(p1, t)
                    side.append(Vector((q.x, q.y, zt - 0.1)) + outn * 0.01)
            columns.append({"id": f"{level}:{k}", "obj": ob.name, "top_z": zt, "misses": misses, "side": side})

    spoke = job["spoke"]
    spoke_pts = []
    r = spoke["r0"]
    while r <= spoke["r1"] + 1e-9:
        spoke_pts.append(Vector((r * math.cos(spoke["phi_bl"]), r * math.sin(spoke["phi_bl"]), ring_z)))
        r += 0.25
    rc = (rr_in + rr_out) / 2
    ring_pts = [Vector((rc * math.cos(2 * math.pi * i / 720), rc * math.sin(2 * math.pi * i / 720), ring_z)) for i in range(720)]

    cam = bpy.data.objects.new("stills_cam", bpy.data.cameras.new("stills_cam"))
    scene.collection.objects.link(cam)
    scene.camera = cam

    sun = bpy.data.objects.new("stills_sun", bpy.data.lights.new("stills_sun", "SUN"))
    sun.data.energy = job["sun"]["strength"]
    sun.data.angle = math.radians(job["sun"]["angle_deg"])
    sun.rotation_euler = Vector(job["sun"]["to_sun"]).to_track_quat("Z", "Y").to_euler()
    scene.collection.objects.link(sun)
    world = bpy.data.worlds.new("stills_sky")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (*job["sky"][:3], 1.0)
    bg.inputs["Strength"].default_value = job["sky"][3]
    scene.world = world

    dg = bpy.context.evaluated_depsgraph_get()
    reads = {"planted": planted, "turntable_top_z": tt_top, "ring_road": {"inside": rr_in, "outside": rr_out, "z": ring_z},
             "columns_total": len(columns), "columns_meeting_head": sum(1 for c in columns if c["misses"] == 0), "poses": {}}

    for pose in job["poses"]:
        set_camera(cam, pose, job["size"])
        scene.render.resolution_x, scene.render.resolution_y = job["size"]
        bpy.context.view_layer.update()
        cp = cam.matrix_world.translation.copy()
        # the chosen car, by ray
        fr = vis = 0
        blocked = {}   # what the first hit is, for each sample in frame but not seen: count and nearest distance from the camera (m)
        for p, nrm in box_samples(car):
            if nrm.dot(cp - p) <= 0 or not in_frame(scene, cam, p):
                continue
            fr += 1
            if seen(scene, dg, cp, p, lambda o: o.name == car.name):
                vis += 1
            else:
                d = p - cp
                hit, loc, _n, _i, ob, _m = scene.ray_cast(dg, cp, d.normalized(), distance=d.length + 1.0)
                key = ob.name if hit else "(nothing)"
                blocked[key] = blocked.get(key, [0, 1e9])
                blocked[key][0] += 1
                blocked[key][1] = min(blocked[key][1], round((loc - cp).length, 2) if hit else 1e9)
        allfront = sum(1 for p, nrm in box_samples(car) if nrm.dot(cp - p) > 0)
        # columns
        cols_seen = [c for c in columns if any(in_frame(scene, cam, p) and seen(scene, dg, cp, p, lambda o, c=c: o.name == c["obj"]) for p in c["side"])]
        # the ring road and the spoke
        ring_fr = [p for p in ring_pts if in_frame(scene, cam, p)]
        ring_vis = [p for p in ring_fr if seen(scene, dg, cp, p, lambda o: o.name.startswith("1ROAD_"))]
        sp_fr = [p for p in spoke_pts if in_frame(scene, cam, p)]
        sp_vis = [p for p in sp_fr if seen(scene, dg, cp, p, lambda o: o.name.startswith("1ROAD_"))]
        reads["poses"][pose["name"]] = {
            "car": {"front_samples": allfront, "in_frame_samples": fr, "seen_samples": vis,
                    "in_frame_share": round(fr / allfront, 3) if allfront else 0, "seen_share_of_in_frame": round(vis / fr, 3) if fr else None,
                    "blocked_by": {k: {"samples": v[0], "nearest_m": v[1]} for k, v in sorted(blocked.items(), key=lambda kv: -kv[1][0])}},
            "columns": {"tops_in_view": len(cols_seen), "meeting_head": sum(1 for c in cols_seen if c["misses"] == 0),
                        "not_meeting": [c["id"] for c in cols_seen if c["misses"]]},
            "ring_road": {"samples": len(ring_pts), "in_frame": len(ring_fr), "seen": len(ring_vis)},
            "spoke": {"samples": len(spoke_pts), "in_frame": len(sp_fr), "seen": len(sp_vis), "seen_m": round(len(sp_vis) * 0.25, 2)},
        }

    # the second instrument for the car: a flat mask (Workbench), the car red and everything else black, then the car alone
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "FLAT"
    scene.display.shading.color_type = "OBJECT"
    scene.display.shading.show_shadows = False
    scene.display.shading.show_cavity = False
    scene.display.render_aa = "OFF"
    scene.render.film_transparent = True
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.0
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    for ob in bpy.data.objects:
        ob.color = (1.0, 0.0, 0.0, 1.0) if ob == car else (0.0, 0.0, 0.0, 1.0)
    scene.render.resolution_x, scene.render.resolution_y = job["mask_size"]
    mdir = os.path.join(out, "mask")
    os.makedirs(mdir, exist_ok=True)
    others = [o for o in bpy.data.objects if o.type == "MESH" and o != car]
    for pose in job["poses"]:
        set_camera(cam, pose, job["mask_size"])
        scene.render.filepath = os.path.join(mdir, pose["name"] + "_all.png")
        bpy.ops.render.render(write_still=True)
        for o in others:
            o.hide_render = True
        scene.render.filepath = os.path.join(mdir, pose["name"] + "_alone.png")
        bpy.ops.render.render(write_still=True)
        for o in others:
            o.hide_render = False
        n_all = mask_count(scene, os.path.join(mdir, pose["name"] + "_all.png"))
        n_alone = mask_count(scene, os.path.join(mdir, pose["name"] + "_alone.png"))
        reads["poses"][pose["name"]]["car"]["mask_px_all"] = n_all
        reads["poses"][pose["name"]]["car"]["mask_px_alone"] = n_alone
        reads["poses"][pose["name"]]["car"]["mask_seen_share"] = round(n_all / n_alone, 3) if n_alone else None

    # Cycles
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    used = []
    for kind in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = kind
        except TypeError:
            continue
        prefs.get_devices()
        gpus = [d for d in prefs.devices if d.type == kind]
        if gpus:
            for d in prefs.devices:
                d.use = d.type == kind
            used = [f"{d.type}: {d.name}" for d in gpus]
            break
    scene.cycles.device = "GPU" if used else "CPU"
    reads["cycles_device"] = {"scene_device": scene.cycles.device, "compute_device_type": prefs.compute_device_type, "devices_used": used or ["CPU"]}
    scene.cycles.samples = job["samples"]
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.render.film_transparent = False
    scene.display_settings.display_device = "sRGB"
    scene.view_settings.view_transform = job["view"]
    scene.view_settings.look = job["look"]
    scene.render.image_settings.color_mode = "RGB"
    scene.render.resolution_x, scene.render.resolution_y = job["size"]
    scene.render.resolution_percentage = 100
    want = set(job["render"]) if job.get("render") else None
    for pose in job["poses"]:
        if want is not None and pose["name"] not in want:
            continue
        set_camera(cam, pose, job["size"])
        scene.view_settings.exposure = job["exposure_base"] + pose["ev"]
        scene.render.filepath = os.path.join(out, pose["name"] + ".png")
        bpy.ops.render.render(write_still=True)
        reads["poses"][pose["name"]]["png"] = pose["name"] + ".png"
        reads["poses"][pose["name"]]["film_exposure"] = scene.view_settings.exposure
    reads["view"] = {"display": scene.display_settings.display_device, "view": scene.view_settings.view_transform, "look": scene.view_settings.look}
    with open(os.path.join(out, "reads.json"), "w", encoding="utf-8") as f:
        json.dump(reads, f, indent=1)


main()
