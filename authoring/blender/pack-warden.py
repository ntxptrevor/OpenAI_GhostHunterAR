"""Run blender -b -P authoring/blender/pack-warden.py -- preview or -- bake [yaw_degrees].
 +Y upright, +Z facing, +X right in the packed game mesh. In Blender +Z is up.
"""
import bpy,bmesh,math,mathutils as mu,struct,os,sys
from pathlib import Path
source = Path(__file__).resolve().parents[1]
build = source / 'build'
build.mkdir(exist_ok=True)
from mathutils.bvhtree import BVHTree
from math import cos,sin,sqrt,pi
V=mu.Vector
root=source/'meshes'
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
mode=args[0] if args else 'preview'
yaw=float(args[1]) if len(args)>1 else 0
src=root/(args[2] if len(args)>2 else 'Gravewarden.glb')
assert mode in ('bake','preview','face','depth')
if mode=='bake':assert src.name=='Gravewarden.glb'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(src))
bpy.context.view_layer.update()
sc=bpy.context.scene;dg=bpy.context.evaluated_depsgraph_get()
# Apply all node transforms before normalization. Include all visible mesh parts.
pos=[];faces=[]
rot=mu.Matrix.Rotation(math.radians(yaw),4,'Z')
for o in list(sc.objects):
 if o.type=='MESH' and not o.hide_render:
  ev=o.evaluated_get(dg)
  mesh=ev.to_mesh();mesh.calc_loop_triangles()
  offset=len(pos);world=rot@ev.matrix_world
  pos.extend(world@x.co for x in mesh.vertices)
  flip=world.to_3x3().determinant()<0
  for tri in mesh.loop_triangles:
   idx=tuple(offset+n for n in tri.vertices)
   faces.append(idx[::-1] if flip else idx)
  ev.to_mesh_clear()
 bpy.data.objects.remove(o,do_unlink=True)
minv=V(tuple(min(p[j] for p in pos) for j in range(3)))
maxv=V(tuple(max(p[j] for p in pos) for j in range(3)))
print('SOURCE',src.name,'bounds',*minv,*maxv,'triangles',len(faces),'vertices',len(pos),flush=True)
center=(minv+maxv)/2;center.z=minv.z
scale=2/(maxv.z-minv.z)
data=bpy.data.meshes.new('Warden')
data.from_pydata([(p-center)*scale for p in pos],[],faces)
data.validate();data.update()
obj=bpy.data.objects.new('Warden',data);sc.collection.objects.link(obj)
bpy.context.view_layer.objects.active=obj;obj.select_set(True)
bm=bmesh.new();bm.from_mesh(data)
bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000003)
bmesh.ops.dissolve_degenerate(bm,edges=list(bm.edges),dist=.000002)
bmesh.ops.delete(bm,geom=[p for p in bm.verts if not p.link_faces],context='VERTS')
bmesh.ops.triangulate(bm,faces=list(bm.faces))
bm.normal_update()
if bm.calc_volume(signed=True)<0:bmesh.ops.reverse_faces(bm,faces=list(bm.faces))
bm.to_mesh(data);bm.free();data.update()
if len(data.polygons)>48000 or len(data.vertices)>63000:
 mod=obj.modifiers.new('Mobile','DECIMATE');mod.ratio=min(47000/len(data.polygons),58000/len(data.vertices));mod.use_collapse_triangulate=True
 bpy.ops.object.modifier_apply(modifier=mod.name)
 data=obj.data
# Recenter after collapse.
for poly in data.polygons:poly.use_smooth=True
data.update();bpy.context.view_layer.update()
low=V(tuple(min(v.co[j] for v in data.vertices) for j in range(3)))
high=V(tuple(max(v.co[j] for v in data.vertices) for j in range(3)))
pivot=(low+high)/2;pivot.z=low.z
for v in data.vertices:v.co=(v.co-pivot)*(2/(high.z-low.z))
data.update();data.calc_loop_triangles();bpy.context.view_layer.update()
vs=[p.co.copy() for p in data.vertices]
ns=[p.normal.copy() for p in data.vertices]
fs=[tuple(p.vertices) for p in data.loop_triangles]
print('OUTPUT','dims',*obj.dimensions,'vertices',len(vs),'triangles',len(fs),flush=True)
assert len(vs)<65536
if mode in ('preview','face'):
 sc.render.engine='CYCLES';sc.cycles.samples=5;sc.cycles.use_denoising=False;sc.render.resolution_percentage=100
 sc.world=bpy.data.worlds.new('Night');sc.world.color=(.08,.088,.12)
 def aim(o,point):o.rotation_euler=(V(point)-o.location).to_track_quat('-Z','Y').to_euler()
 if mode=='preview':
  # Two copies. The left one is seen in game from the front.
  dis=obj.dimensions.x+.12
  for x,a in [(-dis*.5,0),(dis*.5,pi)]:
   copy=obj.copy();sc.collection.objects.link(copy);copy.location.x=x;copy.rotation_euler.z=a
  obj.hide_render=True
  width=2*dis;height=2.14;cx=0;cy=1
  sc.render.resolution_x=round(460*width);sc.render.resolution_y=round(460*height)
  print('PIXELS per unit',sc.render.resolution_x/width,'front center',sc.render.resolution_x/4,sc.render.resolution_y/2)
 else:
  cx=float(args[3]);cy=float(args[4]);width=float(args[5]);height=width
  sc.render.resolution_x=sc.render.resolution_y=720
 bpy.ops.object.camera_add(location=(cx,-5,cy));cam=bpy.context.object;cam.data.type='ORTHO';cam.data.sensor_fit='HORIZONTAL';cam.data.ortho_scale=width;aim(cam,(cx,0,cy));sc.camera=cam
 for p,l,c in [((-2,-2,3.8),235,(.85,.91,1)),((2,1.4,3),390,(.74,.825,1)),((1.6,-2,1.2),61,(1,.83,.68))]:
  bpy.ops.object.light_add(type='AREA',location=p);lamp=bpy.context.object;lamp.data.energy=l;lamp.data.color=c;lamp.data.shape='DISK';lamp.data.size=1.5;aim(lamp,(0,0,1))
 sc.render.filepath=str(build/('warden-'+mode+'.png'));bpy.ops.render.render(write_still=True)
else:
 bvh=BVHTree.FromPolygons(vs,fs,all_triangles=True)
 if mode=='depth':
  cx=float(args[3]);cy=float(args[4]);step=float(args[5])
  print('DEPTH GRID x,y,z (mm), y decreases down each row. Columns x:',' '.join('%4d'%round(1000*(cx+i*step)) for i in range(-12,13)))
  for iy in range(10,-11,-1):
   y=cy+iy*step
   row=[]
   for ix in range(-12,13):
    x=cx+ix*step
    point=bvh.ray_cast(V((x,-4,y)),V((0,1,0)))[0]
    row.append('%4d'%round(-point.y*1000) if point else '   -')
   print('%4d'%round(y*1000),' '.join(row))
 elif mode=='bake':
  rays=[V((cos(i*2.39996323)*sqrt(1-z*z),sin(i*2.39996323)*sqrt(1-z*z),z)) for i in range(144) for z in [(i+.5)/72-1]]
  with open(build/'warden.pending','wb') as out:
   out.write(struct.pack('<2I',len(vs),len(fs)*3))
   for v,n in zip(vs,ns):
    sky=wt=0.
    if n.length<.99:n=V((0,-1,0))
    p=v+n*.0008
    for dr in rays:
     w=n.dot(dr)
     if w<=0:continue
     wt+=w
     hit=bvh.ray_cast(p,dr,.33)[3]
     sky+=w*(1 if hit is None else min(1,hit/.33))
    out.write(struct.pack('<7f',v.x,v.z,-v.y,n.x,n.z,-n.y,max(.02,min(1.,sky/max(.001,wt)))))
   for tri in fs:out.write(struct.pack('<3H',*tri))
  os.replace(build/'warden.pending',build/'warden.bin')
  print('Baked',len(vs),len(fs),flush=True)
