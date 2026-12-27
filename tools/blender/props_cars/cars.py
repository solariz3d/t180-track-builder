# tools/blender/props_cars/cars.py: the saloon, its parts, the breaker's shells. All of it is in _make.py.
import os, sys
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _make
_make.main('cars')
