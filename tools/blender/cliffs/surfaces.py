# tools/blender/cliffs/surfaces.py: THE OLD VILLAGE'S STONE COURSES, the one surface the kit has not got: a CC0 scan of coursed sandstone made into the kit's
# own two files and table (tools/blender/kit/surfaces.py says how they are packed). Drawn at half the scan's size, so a course is 15 cm high.
#   blender -b --factory-startup -P tools/blender/cliffs/surfaces.py -- <outDir> <dlDir>
import json, os, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'kit'))
import surfaces as kit

SCAN, AUTHOR, SIZE = 'sandstone_blocks_05', 'Rob Tuytel', 1.5
NAME = 'adobe'   # the kit's surface maker knows its own names only: this folder's `adobe` is the masonry


def main(out, dl):
    kit.SURFACES[NAME] = (SCAN, kit.PH, AUTHOR, SIZE)
    color, normal, mean = kit.surface(dl, NAME)
    kit.write_dds(os.path.join(out, NAME + '_c.dds'), b'DX10', kit.bc7, color)
    kit.write_dds(os.path.join(out, NAME + '_n.dds'), b'DXT5', kit.bc3, normal)
    table = {'size': SIZE, 'mean': [round(float(v), 4) for v in mean[:3]], 'rough': round(float(mean[3]), 4)}
    kit.write_json(os.path.join(out, 'surfaces.json'), json.dumps({NAME: table}) + '\n')


if __name__ == '__main__': main(*sys.argv[sys.argv.index('--') + 1:][:2])
