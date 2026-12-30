from pathlib import Path
source = Path(__file__).resolve().parents[1]
build = source / 'build'
build.mkdir(exist_ok=True)
import bpy,math,mathutils as mu,os,sys
from math import *
from mathutils import Vector as V
from bpy_extras.object_utils import world_to_camera_view
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.render.engine='CYCLES';sc.cycles.samples=23;sc.cycles.use_denoising=False;sc.cycles.max_bounces=5;sc.cycles.use_adaptive_sampling=True
sc.render.resolution_percentage=100;sc.render.film_transparent=True
sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA'
sc.world=bpy.data.worlds.new('Studio');sc.world.use_nodes=True;n=sc.world.node_tree
env=n.nodes.new('ShaderNodeTexEnvironment');env.image=bpy.data.images.load(str(Path(bpy.utils.system_resource('DATAFILES'))/'studiolights'/'world'/'studio.exr'));n.links.new(env.outputs[0],n.nodes.get('Background').inputs[0]);n.nodes['Background'].inputs[1].default_value=.57
sc.view_settings.look='AgX - Medium High Contrast'
def mat(name,c,metal=.8,rough=.3,glow=0):
 a=bpy.data.materials.new(name);a.use_nodes=True;n=a.node_tree;p=n.nodes.get('Principled BSDF')
 p.inputs['Base Color'].default_value=(*c,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
 if glow:
  p.inputs['Emission Color'].default_value=(*c,1);p.inputs['Emission Strength'].default_value=glow
 else:
  t=n.nodes.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=111;t.inputs['Detail'].default_value=3
  b=n.nodes.new('ShaderNodeBump');b.inputs['Strength'].default_value=.15;b.inputs['Distance'].default_value=.0015
  n.links.new(t.outputs['Fac'],b.inputs['Height']);n.links.new(b.outputs['Normal'],p.inputs['Normal'])
 return a
blk=mat('Carbon',(.012,.019,.024),.45,.385);ink=mat('Inside',(.002,.004,.005),.08,.55)
st=mat('Cerakote',(.073,.098,.11),.77,.31);br=mat('Brass',(.47,.227,.081),.87,.29);cu=mat('Copper',(.51,.124,.037),.85,.23)
sl=mat('Alloy',(.398,.46,.495),.91,.25);iv=mat('Ceramic',(.75,.67,.492),.12,.24)
am=mat('Orange',(.95,.134,.009),.46,.29);hot=mat('Plasma',(1,.139,.008),0,.21,5.2);ice=mat('Arc',(.025,.78,1),0,.18,4.2);white=mat('White',(.7,.98,1),.02,.2,4)
rub=mat('Rubber',(.013,.016,.019),.04,.41)
def seal(o,m,b=0):
 o.data.materials.append(m)
 if b:
  mod=o.modifiers.new('radius','BEVEL');mod.width=b;mod.segments=3;mod.harden_normals=True
  mod=o.modifiers.new('norm','WEIGHTED_NORMAL')
 return o
def box(p,d,m,b=.018,r=(0,0,0)):
 bpy.ops.mesh.primitive_cube_add(size=1,location=p);o=bpy.context.object;o.dimensions=d
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.rotation_euler=r
 return seal(o,m,b)
def cyl(p,r,h,m,b=.007,n=48,ax=(0,0,0)):
 bpy.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=h,location=p,rotation=ax);o=bpy.context.object
 for q in o.data.polygons:q.use_smooth=abs(q.normal.z)<.1
 return seal(o,m,b)
def tube(path,r,m):
 a=bpy.data.curves.new('loom','CURVE');a.dimensions='3D';a.resolution_u=12;a.bevel_depth=r;a.bevel_resolution=4
 s=a.splines.new('BEZIER');s.bezier_points.add(len(path)-1)
 for p,x in zip(s.bezier_points,path):p.co=x;p.handle_left_type='AUTO';p.handle_right_type='AUTO'
 o=bpy.data.objects.new('loom',a);sc.collection.objects.link(o);return seal(o,m)
def lathe(rows,m,flute=0):
 v=[];f=[];n=180
 for i,(z,r) in enumerate(rows):
  for j in range(n):
   a=j*tau/n;rr=r*(1+flute*cos(12*a))
   v.append((rr*sin(a),-rr*cos(a),z))
   if i:
    x=(i-1)*n+j;y=(i-1)*n+(j+1)%n;f.append((x,y,y+n,x+n))
 d=bpy.data.meshes.new('tooling');d.from_pydata(v,[],f);d.update()
 for p in d.polygons:p.use_smooth=True
 o=bpy.data.objects.new('tooling',d);sc.collection.objects.link(o);return seal(o,m)
def tag(p,txt,size,m):
 d=bpy.data.curves.new('badge','FONT');d.body=txt;d.font=bpy.data.fonts.load(str(source/'fonts'/'BebasNeue_400Regular.ttf'));d.align_x='CENTER';d.align_y='CENTER';d.size=size;d.extrude=.001
 o=bpy.data.objects.new('badge',d);sc.collection.objects.link(o);o.location=p;o.rotation_euler.x=pi/2;return seal(o,m)
def render(name,eye,look,scale,w,h,ortho=False):
 def point(o,p):o.rotation_euler=(V(p)-o.location).to_track_quat('-Z','Y').to_euler()
 bpy.ops.object.camera_add(location=eye);cam=bpy.context.object;point(cam,look);cam.data.sensor_fit='VERTICAL';cam.data.sensor_height=24
 if ortho:cam.data.type='ORTHO';cam.data.ortho_scale=scale
 else:cam.data.lens=24*(V(look)-V(eye)).length/scale
 sc.camera=cam;sc.render.resolution_x=w;sc.render.resolution_y=h
 for p,en,c,s,t in [((-3,-4,2.4),540,(.91,.96,1),2,4),((2,1.2,1.4),525,(.31,.68,1),.43,3.6),((-2,.4,-.7),348,(1,.235,.035),.38,4),((3,-3,-2.7),267,(1,.79,.61),1.2,2.7)]:
  bpy.ops.object.light_add(type='AREA',location=p);o=bpy.context.object;o.data.energy=en;o.data.color=c;o.data.shape='RECTANGLE';o.data.size=s;o.data.size_y=t;point(o,look)
 bpy.context.view_layer.update()
 for pt in [(0,0,1.97),(0,0,1.81),(0,0,-1.92),(.88,0,-.82)]:
  p=world_to_camera_view(sc,cam,V(pt));print('COORD',pt,p.x*w,(1-p.y)*h,flush=True)
 sc.render.filepath=str(build/(name+'.png'));bpy.ops.render.render(write_still=True)
mode=sys.argv[-1]
if mode not in ('rod','pack'):raise ValueError('Specify -- rod or -- pack')
front=(pi/2,0,0)
if mode=='rod':
 def ring(z,r,d,m,b=.007):return cyl((0,0,z),r,d,m,b,72)
 def radial(a,r,z,dim,m,b=.008):box((r*sin(a),-r*cos(a),z),dim,m,b,(0,0,a))
 # emitter bell
 rows=[(-1.48,.242),(-1.45,.294),(-1.387,.326),(-1.256,.392),(-1.09,.448),(-.91,.47),(-.77,.467),(-.61,.445),(-.47,.408),(-.29,.35),(-.137,.304),(.05,.258),(.24,.231),(.432,.201),(.66,.192)]
 lathe(rows,st,.023)
 for a in [j*pi/6 for j in range(12)]:
  tube([((r*1.024)*sin(a),-(r*1.024)*cos(a),z) for z,r in rows[1:-2]],.009,br)
 for z,r,d,m in [(-1.941,.157,.18,rub),(-1.84,.201,.09,br),(-1.678,.235,.286,blk),(-1.529,.267,.073,sl),(-1.458,.309,.103,blk),(-1.366,.352,.057,br),(-1.28,.411,.078,blk),(-1.222,.417,.026,am),(-.984,.487,.04,sl),(-.865,.493,.171,blk),(-.756,.486,.032,br),(-.527,.446,.046,blk),(-.493,.434,.019,br),(-.164,.334,.059,cu),(-.085,.31,.073,blk),(-.02,.294,.026,sl),(.198,.261,.059,blk),(.248,.245,.026,br),(.396,.229,.075,st),(.498,.239,.127,blk),(.555,.245,.033,sl),(.817,.183,.558,ice),(1.091,.229,.067,br),(1.235,.247,.235,st),(1.377,.273,.071,blk),(1.425,.27,.032,br),(1.535,.256,.188,iv),(1.666,.304,.128,st),(1.74,.317,.039,cu),(1.788,.311,.049,blk),(1.833,.256,.053,hot),(1.866,.226,.043,iv),(1.924,.138,.111,ice)]:ring(z,r,d,m,min(.011,d/4))
 for i in range(6):ring(-1.787+i*.042,.25,.022,st)
 for i in range(8):ring(.6+i*.063,.212,.032,cu)
 for i in range(4):ring(1.473+i*.037,.268,.016,cu)
 for i in range(32):
  a=i*tau/32
  radial(a,.491,-.862,(.061,.011,.09),hot if i%8<5 else ink,.004)
  radial(a,.246,1.236,(.027,.014,.146),ink,.003)
 for i in range(8):
  a=i*tau/8
  radial(a,.222,.812,(.037,.029,.527),st)
  radial(a,.268,1.811,(.071,.092,.27),br,.017)
  radial(a,.267,1.931,(.053,.098,.053),sl)
  radial(a,.268,1.755,(.032,.111,.103),blk)
  radial(a,.324,1.793,(.024,.006,.058),ice)
  radial(a,.482,-.87,(.073,.047,.177),st)
  cyl((.511*sin(a),-.511*cos(a),-.86),.021,.028,sl,.002,6,(pi/2,0,a))
 for s in [-1,1]:
  tube([(s*.266,-.06,-1.497),(s*.525,-.09,-1.29),(s*.545,-.091,-.8),(s*.443,-.085,-.37),(s*.26,-.038,.191)],.043,blk)
  tube([(s*.265,-.147,-1.45),(s*.484,-.187,-1.21),(s*.494,-.209,-.78),(s*.412,-.21,-.396),(s*.194,-.111,.218)],.018,cu)
  box((s*.533,-.102,-1.045),(.118,.095,.114),br)
 box((0,-.455,-1.136),(.33,.132,.18),blk,.03)
 box((0,-.529,-1.136),(.269,.027,.12),br,.016)
 tag((0,-.546,-1.13),'ARC   09',.093,ink)
 for j in range(4):box((0,-.45+j*.017,-.689+j*.052),(.17-j*.012,.041,.018),ink,.005)
 ring(-2.072,.113,.192,blk)
 render('rod',(0,-4.8,-4.95),(0,0,-.04),3.34,510,1110)
if mode=='pack':
 def dial(x,y,z,r,h,m,n=56):cyl((x,y,z),r,h,m,.006,n,front)
 box((0,.04,0),(1.23,.51,1.83),blk,.121)
 box((0,-.185,.0),(1.184,.22,1.64),st,.087)
 box((0,-.327,.04),(.838,.171,1.59),blk,.065)
 tube([(-.27,.006,.866),(-.258,.006,1.034),(.263,.006,1.034),(.27,.006,.866)],.046,st)
 cyl((0,.006,1.041),.058,.34,rub,.009,48,(0,pi/2,0))
 for s in [-1,1]:
  tube([(s*.31,.18,.78),(s*.56,.27,.93),(s*.731,.369,.561),(s*.74,.416,-.56),(s*.492,.218,-.83)],.07,rub)
  box((s*.495,-.299,.043),(.137,.112,1.51),st,.028)
  for i in range(13):box((s*.49,-.353,.627-i*.103),(.103,.026,.041),ink,.006)
  cyl((s*.684,-.08,-.061),.148,1.413,br,.041)
  cyl((s*.684,-.08,.069),.15,.886,st,.02)
  for z in [-.64,-.53,-.394,.494,.569]:
   cyl((s*.684,-.08,z),.163,.051,blk,.01)
  for i in range(5):
   cyl((s*.684,-.08,.15-i*.087),.157,.029,cu)
  for z in [-.686,.675]:
   box((s*.643,-.16,z),(.252,.254,.17),blk,.035)
   dial(s*.643,-.299,z,.048,.047,sl,6)
  tube([(s*.686,-.091,.61),(s*.731,-.07,.852),(s*.512,-.179,.946),(s*.402,-.272,.696)],.035,cu)
  tube([(s*.563,-.208,-.614),(s*.601,-.397,-.756),(s*.355,-.385,-.882),(s*.224,-.341,-.61)],.037,am)
  tube([(s*.589,-.062,.794),(s*.757,-.114,.919),(s*.863,-.193,.601),(s*.84,-.243,-.081),(s*.779,-.241,-.479)],.027,rub)
 for z in [-.66,.741]:
  box((0,-.397,z),(.951,.102,.1),br,.013)
  for x in [-.425,-.317,.317,.425]:dial(x,-.457,z,.029,.025,sl,6)
 box((0,-.424,.53),(.708,.092,.29),st,.025)
 box((-.074,-.484,.53),(.446,.05,.199),ink,.014)
 tag((-.074,-.519,.578),'FIELD   CELL',.068,iv)
 for i in range(9):box((-.238+.041*i,-.521,.49),(.023,.021,.062),ice if i<6 else st,.004)
 for i in range(3):dial(.236,-.471,.61-.082*i,.026,.041,[hot,am,ice][i])
 for r,d,m in [(.393,.463,st),(.367,.482,sl),(.357,.489,blk),(.291,.503,br),(.261,.514,ink),(.218,.54,ice),(.193,.549,st),(.145,.567,blk),(.108,.579,ice),(.067,.592,white)]:
  dial(0,-d,-.107,r,.061,m)
 for i in range(28):
  a=i*tau/28
  box((.316*sin(a),-.533,-.107+.316*cos(a)),(.047,.056,.07),cu if i%7 else ink,.004,(0,a,0))
  box((.316*sin(a),-.563,-.107+.316*cos(a)),(.016,.013,.056),hot if i%7 else sl,.003,(0,a,0))
 for i in range(8):
  a=i*tau/8
  dial(.163*sin(a),-.599,-.107+.163*cos(a),.014,.022,sl,6)
 box((0,-.42,-.546),(.521,.124,.10),ink,.014)
 tag((0,-.489,-.543),'09    //    FLUX',.067,iv)
 for z,r,h,m in [(-.861,.137,.117,br),(-.949,.116,.116,blk),(-1.008,.12,.052,sl)]:
  cyl((.364,-.088,z),r,h,m)
 tube([(.364,-.088,-1.031),(.543,-.155,-1.186),(.933,-.115,-.916),(.904,-.159,-.538),(.756,-.189,-.501)],.046,blk)
 render('pack',(2.2,-6.4,1.56),(0,0,-.05),2.51,845,930,True)
