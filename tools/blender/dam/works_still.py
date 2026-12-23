# tools/blender/dam/works_still.py: A LOOK AT A PROP. Loads a written .glb back, stands one prop on sand under a sky, renders it with Cycles in the kit's scans.
#   blender -b --factory-startup -P tools/blender/dam/works_still.py -- <file.glb> <scans folder> <out folder> <name> <node[+node]> <yaw> <height> <distance> [aim height] [samples] [scale %] [tint r,g,b] [aim x,y]
# yaw: degrees round from the front (0 looks at the file's +z face, 90 at its +x end). The masks are drawn as app/home/world/kit/surface.js draws them, roughly.
import math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.dont_write_bytecode = True
import hubkit as hk
import bpy
from mathutils import Vector

SCAN = {'sandstone': ('Rock029/Rock029_2K-JPG_%s.jpg', 2.5, (.5, .21, .11), .75), 'concrete': ('wood_textured_concrete/%s.jpg', 1.8, (.32, .285, .24), .85), 'steel': ('Rust007/Rust007_2K-JPG_%s.jpg', 2.0, (.17, .08, .045), .8),
        'painted': ('green_metal_rust/%s.jpg', 1.0, (.5, .5, .48), .5), 'adobe': ('clay_plaster/%s.jpg', 2.0, (.48, .285, .18), .92), 'timber': ('old_planks_02/%s.jpg', 2.0, (.25, .2, .155), .67)}
RUST, DUST = (.26, .10, .045), (.6, .36, .22)
LOW = {'sandstone': (1.2, .35), 'concrete': (.9, .7), 'steel': (.3, .4), 'painted': (.4, .3), 'adobe': (.7, .55), 'timber': (.4, .4)}


def surface(m, folder, layer, tint):
    name = m.name.split('.')[0]; scan, size, colour, rough = SCAN[name]
    m.use_nodes = True; m.use_backface_culling = True; t = m.node_tree; t.nodes.clear()
    def N(kind, ins=(), out=0, **p):
        n = t.nodes.new('ShaderNode' + kind)
        for k, v in p.items(): setattr(n, k, v)
        for k, v in dict(ins).items():
            if isinstance(v, bpy.types.NodeSocket): t.links.new(v, n.inputs[k])
            else: n.inputs[k].default_value = v
        return n.outputs[out]
    M = lambda op, a, b=0.0: N('Math', {0: a, 1: b}, operation=op, use_clamp=op != 'ADD')
    def mix(f, a, b, mode='MIX'):
        c = lambda v: v if isinstance(v, bpy.types.NodeSocket) else (*v, 1)
        return N('Mix', {0: f, 6: c(a), 7: c(b)}, 2, data_type='RGBA', blend_type=mode)
    ramp = lambda x, a, b, lo=0.0, hi=1.0: N('MapRange', {0: x, 1: a, 2: b, 3: lo, 4: hi}, interpolation_type='SMOOTHSTEP')
    uv = N('UVMap'); st = N('Mapping', {0: uv, 3: (1 / size,) * 3})
    acg = 'JPG' in scan
    pic = lambda w, srgb: N('TexImage', {0: st}, image=load(os.path.join(folder, scan % w), srgb))
    diff = pic('Color' if acg else 'diff', True)
    im = load(os.path.join(folder, scan % ('Color' if acg else 'diff')), True)
    small = im.copy(); small.scale(8, 8); px = list(small.pixels); lin = lambda c: c / 12.92 if c < .04 else ((c + .055) / 1.055) ** 2.4
    mean = [max(.02, sum(lin(px[i]) for i in range(k, len(px), 4)) / 64) for k in range(3)]
    if name == 'painted': grey = N('RGBToBW', {0: diff}); diff = N('CombineColor', {0: grey, 1: grey, 2: grey}); mean = [.2126 * mean[0] + .7152 * mean[1] + .0722 * mean[2]] * 3
    if name == 'painted': colour = [c * k for c, k in zip(colour, tint)]
    alb = mix(1.0, diff, [c / q for c, q in zip(colour, mean)], 'MULTIPLY')
    if name == 'painted': alb = mix(.55, alb, colour)
    big = N('TexNoise', {'Vector': uv, 'Scale': .5}); alb = mix(1.0, alb, N('CombineColor', {k: ramp(big, .3, .7, .78, 1.2) for k in range(3)}), 'MULTIPLY')
    col = N('SeparateColor', {0: N('VertexColor', layer_name=layer)}).node.outputs; ao, wear, stain = col[0], col[1], col[2]
    fine = N('TexNoise', {'Vector': uv, 'Scale': 14, 'Detail': 5})
    geo = N('NewGeometry').node; up = N('SeparateXYZ', {0: geo.outputs['Normal']}, 2); z = N('SeparateXYZ', {0: geo.outputs['Position']}, 2)
    alb = mix(M('MULTIPLY', ramp(M('ADD', wear, M('MULTIPLY', M('SUBTRACT', fine, .5), 1.0)), .45, .8), .5), alb, RUST if name == 'painted' else [min(1, c * 1.7) for c in colour])
    if name == 'painted':
        r = M('ADD', M('ADD', N('TexNoise', {'Vector': uv, 'Scale': 1.7, 'Detail': 6, 'Roughness': .65}), M('MULTIPLY', wear, .1)), M('MULTIPLY', stain, .2)); alb = mix(ramp(r, .63, .67, 0, .85), alb, RUST)
    run = N('TexNoise', {'Vector': N('Mapping', {0: uv, 3: (9, .4, 1)}), 'Scale': 1})
    alb = mix(M('MULTIPLY', M('MULTIPLY', stain, ramp(run, .3, .65, .35, 1.2)), .5 if name == 'concrete' else .8), alb, RUST)
    h, k = LOW[name]; alb = mix(ramp(z, h, 0, 0, k), alb, [c * .8 for c in DUST])
    alb = mix(M('MULTIPLY', ramp(up, .55, .95), ramp(N('TexNoise', {'Vector': geo.outputs['Position'], 'Scale': 1.2, 'Detail': 6}), .35, .65, .1, .55)), alb, DUST)
    alb = mix(1.0, alb, N('CombineColor', {k: ramp(ao, 0, .9, .02, 1) for k in range(3)}), 'MULTIPLY')
    nor = N('NormalMap', {1: pic('NormalGL' if acg else 'nor', False), 0: .8})
    b = N('BsdfPrincipled', {'Base Color': alb, 'Roughness': rough, 'Normal': nor, 'Metallic': .15 if name == 'painted' else 0})
    cull = N('MixShader', {0: geo.outputs['Backfacing'], 1: b, 2: N('BsdfTransparent')})   # the app draws one side only: a hole here is a hole there
    t.links.new(cull, t.nodes.new('ShaderNodeOutputMaterial').inputs[0])


def load(path, srgb):
    im = bpy.data.images.load(path, check_existing=True)
    if not srgb: im.colorspace_settings.name = 'Non-Color'
    return im


def main():
    a = hk.args(); glb, folder, out, name, nodes, yaw, high, dist = *a[:5], *map(float, a[5:8])
    get = lambda i, d: a[i] if len(a) > i else d
    aim = float(get(8, '2')); samples = int(get(9, '48')); scale = int(get(10, '70')); tint = [float(c) for c in get(11, '.8,.8,.75').split(',')]; ax, ay = [float(c) for c in get(12, '0,0').split(',')]
    hk.reset(); sc = bpy.context.scene; bpy.ops.import_scene.gltf(filepath=glb)
    want = nodes.split('+'); layer = None
    for o in list(sc.objects):
        if o.type != 'MESH' or o.name not in want: bpy.data.objects.remove(o); continue
        layer = o.data.color_attributes[0].name
        if o.name.endswith('_leaf') or '_leaf_' in o.name: o.data.materials[0] = o.data.materials[0].copy(); o.data.materials[0]['leaf'] = 1
    for m in list(bpy.data.materials):
        if m.name.split('.')[0] in SCAN and m.users: surface(m, folder, layer, (.32, .52, .16) if m.get('leaf') else tint)
    g = hk.mesh([(-400, -400, 0), (400, -400, 0), (400, 400, 0), (-400, 400, 0)], [(0, 1, 2, 3)], 'ground')
    m = g.data.materials[0]; m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; tex = m.node_tree.nodes.new('ShaderNodeTexImage'); tex.image = load(os.path.join(folder, 'red_sand/diff.jpg'), True)
    mp = m.node_tree.nodes.new('ShaderNodeMapping'); mp.inputs[3].default_value = (1 / 3,) * 3; u = m.node_tree.nodes.new('ShaderNodeUVMap'); m.node_tree.links.new(u.outputs[0], mp.inputs[0]); m.node_tree.links.new(mp.outputs[0], tex.inputs[0]); m.node_tree.links.new(tex.outputs[0], b.inputs[0]); b.inputs['Roughness'].default_value = .95
    sc.render.engine = 'CYCLES'; pref = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA'):
        pref.compute_device_type = kind; pref.get_devices()
        for d in pref.devices: d.use = d.type == kind
        if any(d.type == kind for d in pref.devices): sc.cycles.device = 'GPU'; break
    sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.denoiser, sc.cycles.transparent_max_bounces = samples, True, 'OPENIMAGEDENOISE', 32
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1600, 1000, scale
    sc.view_settings.view_transform, sc.view_settings.look = 'AgX', 'AgX - Medium High Contrast'
    w = bpy.data.worlds.new('sky'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.42, .56, .8, 1); bg.inputs[1].default_value = .75
    s = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); s.data.energy, s.data.angle, s.data.color = 4.2, .009, (1, .93, .82); sc.collection.objects.link(s); s.rotation_euler = Vector((-.62, .75, -.72)).to_track_quat('-Z', 'Y').to_euler()
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.sensor_fit, cam.data.angle = 'VERTICAL', math.radians(38)
    y = math.radians(yaw); p = Vector((ax + math.sin(y) * dist, ay - math.cos(y) * dist, high)); cam.location = p; cam.rotation_euler = (Vector((ax, ay, aim)) - p).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = os.path.join(out, name + '.png'); bpy.ops.render.render(write_still=True)


if __name__ == '__main__': main()
