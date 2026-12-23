# tools/blender/rock/surfaces.py: A ROCK ROOF SEEN FROM BELOW, for the two places that live inside the canyon's walls (areas/cave, areas/cliffs): a CC0 scan of
# massive rock with long undercut ledges, made into the kit's two files and a table (tools/blender/kit/surfaces.py says how they are packed). It is drawn half
# as big again as it is. The walls' own scan is the land's (tools/blender/ground).
#   blender -b --factory-startup -P tools/blender/rock/surfaces.py -- <outDir> <dlDir>
import json, os, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'kit'))
import surfaces as kit

ROCKS = {'blocks': ('marble_cliff_03', kit.PH, 'Amal Kumar', 8.6)}


def main(out, dl):
    table = {}
    for name, row in ROCKS.items():
        kit.SURFACES[name] = row
        color, normal, mean = kit.surface(dl, name)
        kit.write_dds(os.path.join(out, name + '_c.dds'), b'DX10', kit.bc7, color)
        kit.write_dds(os.path.join(out, name + '_n.dds'), b'DXT5', kit.bc3, normal)
        table[name] = {'size': row[3], 'mean': [round(float(v), 4) for v in mean[:3]], 'rough': round(float(mean[3]), 4)}
    kit.write_json(os.path.join(out, 'surfaces.json'), json.dumps(table) + '\n')


if __name__ == '__main__': main(*sys.argv[sys.argv.index('--') + 1:][:2])
