from pathlib import Path
source = Path(__file__).resolve().parents[1]
build = source / 'build'
build.mkdir(exist_ok=True)
import bpy,math,mathutils as mu,struct,random,json
from mathutils.bvhtree import BVHTree
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source/'meshes'/'Wailer.glb'))
o=next(o for o in bpy.data.objects if o.type=='MESH')
bpy.context.view_layer.update()
mesh=o.data
mat=o.matrix_world
vs=[mat@v.co for v in mesh.vertices];ns=[(mat.to_3x3()@v.normal).normalized() for v in mesh.vertices]
fs=[p.vertices[:] for p in mesh.polygons]
bvh=BVHTree.FromPolygons(vs,fs,all_triangles=True)
rng=random.Random(9)
rays=[mu.Vector((math.cos(i*2.39996)*math.sqrt(1-z*z),math.sin(i*2.39996)*math.sqrt(1-z*z),z)) for i in range(144) for z in [(i+.5)/72-1]]
# Sky visibility per vertex, used by spectral shader.
with open(build/'wailer.bin','wb') as out:
 out.write(struct.pack('<2I',len(vs),len(fs)*3))
 for v,n in zip(vs,ns):
  sky,wt=0.,0.
  for dr in rays:
   w=n.dot(dr)
   if w<=0:continue
   wt+=w
   hit=bvh.ray_cast(v+n*.001,dr,.36)[3]
   sky+=w*(1 if hit is None else min(1,hit*2.7))
  out.write(struct.pack('<7f',v.x,v.z,-v.y,n.x,n.z,-n.y,sky/max(.01,wt)))
 for f in fs:out.write(struct.pack('<3H',*f))
print(len(vs),len(fs))
for i in range(174,147,-1):
 row=[]
 for j in range(-9,10):
  dx=j*.01
  hit=bvh.ray_cast(mu.Vector((dx,-2,i*.01)),mu.Vector((0,1,0)))[3]
  row.append('%3d'%round(1000*(2-hit)) if hit else '  -')
 print(i,' '.join(row))
