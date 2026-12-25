# tools/blender/stones/masters_still.py: A GREY PICTURE OF EACH STONE, for the eye. From the left: every way to lie in lays.json, then the middle and the far
# mesh in the first way, then the near mesh turned belly up. It reads the finished files, so it shows what the app gets. R<n>_back.png is
# the same row with every stone seen from behind.
#   blender -b --factory-startup -P tools/blender/stones/masters_still.py -- app/home/world/assets/stones <picture folder> [R1 ...]
import json, math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.dont_write_bytecode = True
import bpy
import hubkit as hk
from mathutils import Matrix, Quaternion, Vector

src, out, *ids = hk.args()
with open(os.path.join(src, 'lays.json'), encoding='utf-8') as f: rows = json.load(f)
for s, back in [(s, b) for s in ids or rows for b in (False, True)]:
    hk.reset(); bpy.ops.import_scene.gltf(filepath=os.path.join(src, s + '.glb')); sc = bpy.context.scene
    lays = rows[s]['lays']; step = max(l['box'][0] for l in lays) * 1.15
    show = [(s, l) for l in lays] + [(s + '_mid', lays[0]), (s + '_far', lays[0]), (s, None)]
    for o in list(sc.objects): o.hide_render = True
    for i, (name, l) in enumerate(show):
        o = bpy.data.objects[name].copy(); sc.collection.objects.link(o); o.hide_render = False; o.rotation_mode = 'QUATERNION'
        if l: x, y, z, w = l['turn']; q = Quaternion((w, x, -z, y)); up = -l['low'] - l['sink']     # the file's frame to Blender's
        else: q = Quaternion((1, 0, 0), math.radians(150)); up = max(rows[s]['size']) * .6
        o.matrix_world = Matrix.Translation(((i - (len(show) - 1) / 2) * step, 0, up)) @ Matrix.Rotation(math.pi * back, 4, 'Z') @ q.to_matrix().to_4x4()
    bpy.ops.mesh.primitive_plane_add(size=200)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = step * len(show); cam.data.clip_end = 500
    d = Vector((0, -1, .38)).normalized(); cam.location = Vector((0, 0, step * .3)) + d * 60; cam.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    r = sc.render; r.engine = 'BLENDER_WORKBENCH'; r.resolution_x, r.resolution_y = 2400, 2400 // len(show); r.filepath = os.path.join(out, s + '_back' * back + '.png')
    k = sc.display.shading; k.light = 'STUDIO'; k.color_type = 'SINGLE'; k.single_color = (.62, .6, .57); k.show_shadows = True; k.show_cavity = True
    bpy.ops.render.render(write_still=True)
