"""TC-02. Run from Blender 4.3 with --background --python to export the animated cartridge."""
import bpy,math
from pathlib import Path
from math import pi
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.fps=60
scene.frame_start=0
scene.frame_end=135
def alloy(name,col,m=.5,e=0):
 mat=bpy.data.materials.new(name)
 mat.use_nodes=True
 p=mat.node_tree.nodes.get('Principled BSDF')
 p.inputs['Base Color'].default_value=(*col,1)
 p.inputs['Metallic'].default_value=m
 p.inputs['Roughness'].default_value=.33
 if e:p.inputs['Emission Color'].default_value=(*col,1);p.inputs['Emission Strength'].default_value=e
 return mat
ink=alloy('Grip',(.009,.013,.022),.06)
steel=alloy('Steel',(.071,.096,.144),.68)
nickel=alloy('Brushed nickel',(.37,.46,.56),.74)
hazard=alloy('Caution',(.95,.415,.018),.21)
led=alloy('Indicator',(.06,.91,.88),0,1.65)
core=alloy('Emitter',(.41,.12,.94),0,2.5)
copper=alloy('Copper',(.65,.082,.027),.6)
def finish(obj,name,mat,bvl=0,parent=None):
 obj.name=name;obj.data.materials.append(mat)
 if bvl:
  mod=obj.modifiers.new('Edge radius','BEVEL');mod.width=bvl;mod.segments=3
 if parent:obj.parent=parent
 return obj
def box(name,pos,size,mat,b=.001,par=None):
 bpy.ops.mesh.primitive_cube_add(size=1,location=pos)
 o=bpy.context.object;o.dimensions=size
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 return finish(o,name,mat,b,par)
def cyl(name,pos,r,d,mat,axis=(pi/2,0,0),b=.0008):
 bpy.ops.mesh.primitive_cylinder_add(vertices=36,radius=r,depth=d,location=pos,rotation=axis)
 return finish(bpy.context.object,name,mat,b)
box('Chassis',(0,0,.066),(.34,.16,.075),steel,.008)
box('Rail',(.002,0,.103),(.351,.17,.012),nickel,.002)
box('Bed',(.008,0,.109),(.274,.14,.007),ink)
box('Field',(.008,0,.112),(.246,.109,.003),core)
box('Feed',(-.152,0,.114),(.045,.161,.02),steel,.003)
box('Nose',(.16,0,.114),(.033,.161,.02),steel,.003)
for side in (-1,1):
 for x in (-.112,.116):
  for name,r,d,y,m in [('Wheel',.029,.024,.083,ink),('Hub',.017,.026,.085,steel),('Axle',.007,.029,.087,nickel)]:
   cyl(name,(x,side*y,.03),r,d,m)
 box('Meter bezel',(-.011,.081*side,.065),(.157,.005,.054),nickel,.002)
 box('Glass',(-.032,.085*side,.065),(.098,.004,.026),ink)
 for i in range(8):box('Segment',(-.073+.0116*i,.088*side,.065),(.006,.003,.017),led if i<5 else steel)
 cyl('Pilot housing',(.042,.086*side,.065),.016,.007,steel)
 cyl('Pilot lamp',(.042,.09*side,.065),.01,.004,led)
 for i in range(6):box('Heat sink',(-.144+i*.008,.082*side,.077),(.004,.006,.021),ink)
 for x in [-.085,.064]:
  for z in [.045,.084]:cyl('Pin',(x,.086*side,z),.002,.003,ink)
 cyl('Return line',(.115,.085*side,.073),.004,.065,copper,(0,pi/2,0))
 cyl('Pivot',(.008,.074*side,.12),.006,.272,nickel,(0,pi/2,0))
 bpy.ops.object.empty_add(type='PLAIN_AXES',location=(.008,.074*side,.12));hinge=bpy.context.object
 hinge.name='Door port' if side<0 else 'Door starboard'
 box('Gate',(0,-.037*side,0),(.266,.071,.008),ink,.001,hinge)
 box('Inner rail',(0,-.041*side,-.005),(.249,.007,.002),led,.0004,hinge)
 for i in range(7):
  mesh=bpy.data.meshes.new('Chevron');x=-.126+i*.036
  mesh.from_pydata([(x+u,-side*y,.0043) for u,y in [(0,.006),(.019,.006),(.035,.067),(.016,.067)]],[],[(0,1,2,3) if side<0 else (3,2,1,0)])
  obj=bpy.data.objects.new('Hazard stripe',mesh);scene.collection.objects.link(obj)
  finish(obj,'Hazard stripe',hazard,0,hinge)
 for frame,q in [(0,0),(12,1),(100,1),(114,0),(135,0)]:
  hinge.rotation_euler.x=-side*q*1.98;hinge.keyframe_insert('rotation_euler',frame=frame)
for i in range(5):box('Vent',(.171,0,.04+.012*i),(.004,.113,.006),ink)
box('Bail',(-.156,0,.145),(.012,.016,.082),nickel,.002)
cyl('Handle',(-.192,0,.18),.011,.092,ink,(0,pi/2,0))
for i in range(7):cyl('Grip ring',(-.23+.009*i,0,.18),.012,.003,steel,(0,pi/2,0))
cyl('Tether socket',(-.178,0,.063),.016,.035,nickel,(0,pi/2,0))
cyl('Tether boot',(-.201,0,.063),.012,.029,ink,(0,pi/2,0))
scene.frame_set(0)
out=Path(__file__).resolve().parents[1]/'build'
out.mkdir(exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(out/'Capture-Trap.glb'),export_format='GLB',export_apply=True,export_animations=True,export_animation_mode='SCENE',export_frame_range=True)

# Blender 4.3 may separate the two door actions even under the SCENE setting.
# Combine their rotation channels so a viewer playing clip 0 opens both doors.
def pair_doors(path):
 import json,struct
 data=path.read_bytes()
 length=struct.unpack_from('<I',data,12)[0]
 model=json.loads(data[20:20+length])
 clip={'name':'Open and seal','samplers':[],'channels':[]}
 for action in model['animations']:
  start=len(clip['samplers'])
  clip['samplers'].extend(action['samplers'])
  for channel in action['channels']:
   channel['sampler']+=start
   clip['channels'].append(channel)
 targets={model['nodes'][c['target']['node']]['name'] for c in clip['channels'] if c['target']['path']=='rotation'}
 if targets!={'Door port','Door starboard'}:
  raise ValueError('Expected paired door rotation channels')
 model['animations']=[clip]
 j=json.dumps(model,separators=(',',':')).encode()
 j+=b' '*(-len(j)%4)
 binary=data[20+length:]
 path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,20+len(j)+len(binary),len(j),b'JSON')+j+binary)
pair_doors(out/'Capture-Trap.glb')
