from pathlib import Path
source = Path(__file__).resolve().parents[1]
build = source / 'build'
build.mkdir(exist_ok=True)
import bpy,math,mathutils
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source/'meshes'/'Wailer.glb'))
sc=bpy.context.scene
o=next(o for o in sc.objects if o.type=='MESH')
print(o.dimensions[:])
for f in o.data.polygons:f.use_smooth=True
sc.render.engine='CYCLES';sc.cycles.samples=3;sc.cycles.use_denoising=False;sc.render.resolution_x=640;sc.render.resolution_y=580;sc.render.resolution_percentage=100
sc.world=bpy.data.worlds.new('night');sc.world.color=(0.06,0.075,0.09)
for x,angle in [(-.56,0),(.56,math.pi)]:
 a=o.copy();sc.collection.objects.link(a);a.matrix_world=mathutils.Matrix.Translation((x,0,0)) @ mathutils.Matrix.Rotation(angle,4,'Z') @ o.matrix_world
o.hide_render=True
def at(obj,p):
 obj.rotation_euler=(mathutils.Vector(p)-obj.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(0,-6,1));cam=bpy.context.object;cam.data.type='ORTHO';cam.data.ortho_scale=2.4;at(cam,(0,0,1));sc.camera=cam
for xyz,en in [((-1,-2,3),120),((2,1,2),280)]:
 bpy.ops.object.light_add(type='AREA',location=xyz);l=bpy.context.object;l.data.energy=en;l.data.shape='DISK';l.data.size=1;at(l,(0,0,1))
sc.render.filepath=str(build/'wailer-check.png');bpy.ops.render.render(write_still=True)
