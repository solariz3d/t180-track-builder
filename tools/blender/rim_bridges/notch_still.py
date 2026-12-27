# tools/blender/rim_bridges/notch_still.py: PICTURES OF A RIM BRIDGE, drawn on the processor (Cycles) in the desert's noon light.
#   blender -b --factory-startup -P tools/blender/rim_bridges/notch_still.py -- <notch.glb> <output folder> <views, commas between, or all> [samples] [width]
# The rock is not there: plain sand-coloured blocks stand where it has to carry a foot (RESTS). The tar is laid in here as the area lays it.
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.dont_write_bytecode = True
import bpy
from mathutils import Vector
import hubkit as hk
import notch as N

SUN = Vector((-.42, -.62, .92)).normalized()      # the desert's noon, on the side one looks from
X = N.X
# from, at, lens in mm (36 mm wide), height over width
VIEWS = {
    'whole': ((95, -455, -8), (3, 0, -37), 44, .42),
    'knee': ((X(120) + 14, -22, -15), (X(120) + .2, -1.5, -8.2), 34, .62),
    'knee_under': ((X(277) - 11, -9, -19), (X(277) + 1, 0, -8), 30, .75),
    'foot': ((X(66) + 15, -24, -65), (X(66) - 1.5, -5.5, -73), 36, .75),
    'brace': ((X(66) + 50, -9, -66), (X(66) + 20.5, 0, -47.5), 42, .75),
    'head': ((X(342) - 13, -15.5, -8.0), (X(342), -.8, -8.7), 40, .75),
    'end': ((X(12) + 13, -17, -5), (X(12) + .5, -4.0, -7.0), 34, .75),
    'column': ((X(33) + 13, -17, -13), (X(33), 0, -10), 36, .75),
}
RESTS = [(X(47), X(72.5), 12.5, N.TOPS[0] - N.SEAT), (X(324.5), X(350), 12.5, N.TOPS[1] - N.SEAT), (X(30.4), X(35.6), 5.6, N.COLUMN_TOP - 2.8), (X(9), X(14.6), 7.4, N.CAP - 5), (X(349.4), X(355), 7.4, N.CAP - 5)]


def surface(name, base, rough, metal=0, stain=(.16, .07, .035), grain=.12, streak=.35, scale=1.0):
    """What a part wears: its colour uneven in large and small, rain drawn down it, the masks' rust and worn edges."""
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree; t.nodes.clear(); n, l = t.nodes.new, t.links.new
    out, b, geo = n('ShaderNodeOutputMaterial'), n('ShaderNodeBsdfPrincipled'), n('ShaderNodeNewGeometry')
    l(b.outputs[0], out.inputs[0])
    def cloud(stretch, size, detail=6):
        k = n('ShaderNodeVectorMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = stretch; l(geo.outputs['Position'], k.inputs[0])
        c = n('ShaderNodeTexNoise'); c.inputs['Scale'].default_value = size * scale; c.inputs['Detail'].default_value = detail; l(k.outputs[0], c.inputs['Vector']); return c.outputs[0]
    def math_(op, a, b_=0.0, clamp=False):
        k = n('ShaderNodeMath'); k.operation = op; k.use_clamp = clamp
        for i, v in enumerate((a, b_)):
            if isinstance(v, (int, float)): k.inputs[i].default_value = v
            else: l(v, k.inputs[i])
        return k.outputs[0]
    def blend(f, a, b_):
        k = n('ShaderNodeMix'); k.data_type = 'RGBA'; l(f, k.inputs['Factor'])
        for i, v in ((6, a), (7, b_)):
            if isinstance(v, tuple): k.inputs[i].default_value = (*v, 1)
            else: l(v, k.inputs[i])
        return k.outputs[2]
    masks = n('ShaderNodeVertexColor'); masks.layer_name = MASKS[0]; split = n('ShaderNodeSeparateColor'); l(masks.outputs[0], split.inputs[0])
    big, small, run = cloud((1, 1, 1), .22), cloud((1, 1, 1), 5), cloud((1, 1, .06), 1.6)
    shade = math_('ADD', math_('MULTIPLY', math_('SUBTRACT', big, .5), grain * 4), math_('MULTIPLY', math_('SUBTRACT', small, .5), grain * 1.5))
    c = blend(math_('ADD', .5, shade, True), tuple(v * .72 for v in base), tuple(min(1, v * 1.28) for v in base))
    c = blend(math_('MULTIPLY', math_('MULTIPLY', math_('SUBTRACT', run, .52), 5, True), streak, True), c, tuple(v * .42 for v in base))
    c = blend(math_('MULTIPLY', split.outputs[2], math_('MULTIPLY', run, 1.1), True), c, stain)
    c = blend(math_('MULTIPLY', split.outputs[1], .35, True), c, tuple(min(1, v * 1.5 + .03) for v in base))
    l(c, b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    bump = n('ShaderNodeBump'); bump.inputs['Strength'].default_value = .18; bump.inputs['Distance'].default_value = .02; l(small, bump.inputs['Height']); l(bump.outputs[0], b.inputs['Normal'])


MASKS = ['Color']


def main():
    a = hk.args(); glb, out = a[0], a[1]
    views = list(VIEWS) if a[2] == 'all' else a[2].split(',')
    samples, width = int(a[3]) if len(a) > 3 else 48, int(a[4]) if len(a) > 4 else 1400
    hk.reset(); sc = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=glb)
    for o in list(sc.objects):
        if o.name.endswith('_far'): bpy.data.objects.remove(o)
        elif o.type == 'MESH' and o.data.color_attributes: MASKS[0] = o.data.color_attributes[0].name
    N.block(X(9), X(355), -N.KERB + .01, N.KERB - .01, -.29, 0, 'tar', 0)
    for e in (-1, 1): N.block(X(12), X(352), e * 4.0 - .06, e * 4.0 + .06, .001, .004, 'line', 0)
    for x0, x1, half, top in RESTS: N.block(x0 - .8, x1 + .8, -half - .8, half + .8, top - 9, top - .01, 'rest', .3)
    surface('concrete', (.36, .305, .24), .9)
    surface('leg', (.40, .37, .32), .7, grain=.07, streak=.6)
    surface('steel', (.082, .056, .044), .55, .15, streak=.4)
    surface('rail', (.13, .11, .095), .5, .3)
    surface('tar', (.055, .053, .052), .9, streak=0)
    surface('line', (.6, .58, .5), .8, streak=0)
    surface('rest', (.27, .115, .06), 1, streak=.3, scale=.6)
    light(sc)
    shoot(sc, VIEWS, views, out, samples, width)


def light(sc):
    w = bpy.data.worlds.new('sky'); sc.world = w; w.use_nodes = True
    sky = w.node_tree.nodes.new('ShaderNodeTexSky'); sky.sky_type, sky.sun_disc, sky.altitude, sky.aerosol_density = 'MULTIPLE_SCATTERING', True, 400, 1.3
    sky.sun_elevation, sky.sun_rotation = math.asin(SUN.z), math.atan2(SUN.x, SUN.y)
    w.node_tree.links.new(sky.outputs[0], w.node_tree.nodes['Background'].inputs[0])
    # the red land below throws light back up; far down, so it is not in the picture's way
    N.block(-3000, 3000, -3000, 3000, -240, -235, 'rest', 0).visible_camera = False
    # and behind it one plain sky from top to bottom, for the eye alone
    t = w.node_tree; seen, mixed, path = t.nodes.new('ShaderNodeBackground'), t.nodes.new('ShaderNodeMixShader'), t.nodes.new('ShaderNodeLightPath')
    seen.inputs[0].default_value, seen.inputs[1].default_value = (.38, .56, .78, 1), 15
    t.links.new(path.outputs['Is Camera Ray'], mixed.inputs[0]); t.links.new(t.nodes['Background'].outputs[0], mixed.inputs[1]); t.links.new(seen.outputs[0], mixed.inputs[2]); t.links.new(mixed.outputs[0], t.nodes['World Output'].inputs[0])


def shoot(sc, all_, views, out, samples, width, threads=7):
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 5
    sc.render.threads_mode = 'FIXED'; sc.render.threads = threads
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.exposure = -4.1
    cam = bpy.data.objects.new('eye', bpy.data.cameras.new('eye')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.clip_end = 6000
    for v in views:
        at, to, lens, tall = all_[v]
        cam.location = at; cam.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lens
        sc.render.resolution_x, sc.render.resolution_y = width, round(width * tall)
        sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 93
        sc.render.filepath = os.path.join(out, v + '.jpg'); bpy.ops.render.render(write_still=True); print('STILL', sc.render.filepath)


if __name__ == '__main__': main()
