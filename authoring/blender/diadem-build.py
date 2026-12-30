from pathlib import Path
source = Path(__file__).resolve().parents[1]
build = source / 'build'
build.mkdir(exist_ok=True)
import bpy,math,random,struct,sys,time
from math import *
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
bpy.ops.wm.read_factory_settings(use_empty=True)
v=[];f=[];m=[];fm=[]
def loft(rows,mat):
 n=len(rows[0]);base=len(v)
 for i,row in enumerate(rows):
  for j,p in enumerate(row):
   v.append(V(p));m.append(mat)
   if i>0:
    l=base+(i-1)*n
    a=l+j;b=l+(j+1)%n
    f.extend([(a,b,a+n),(a+n,b,b+n)])
    fm.extend([mat,mat])
def spline(points,t):
 u=(len(points)-1)*t;i=min(int(u),len(points)-2);q=u-i
 a,b,c,d=[points[max(0,min(len(points)-1,i+j))] for j in [-1,0,1,2]]
 return b+0.5*q*(c-a+q*(2*a-5*b+4*c-d+q*(3*b-a+d-3*c)))
def tube(ps,mat=1,k=12,n=10,ratio=1,ribs=0):
 p=[V(q) for q in ps]
 pts=[spline(p,i/k) for i in range(k+1)]
 rows=[];u=None
 for i,(x,y,z,r) in enumerate(pts):
  t=i/k
  d=(pts[min(k,i+1)].xyz-pts[max(0,i-1)].xyz).normalized()
  if u==None:u=V((0,0,1)) if abs(d.z)<.9 else V((1,0,0))
  u=(u-u.dot(d)*d).normalized();b=d.cross(u)
  row=[]
  for j in range(n):
   a=2*pi*j/n;rad=max(.0002,r)
   if ribs:rad*=1-.11*(.5+.5*cos(t*2*pi*ribs+.68*sin(a*2)+.12*cos(5*a)))**3+.034*sin(6*a+t*9)
   row.append(V((x,y,z))+rad*(cos(a)*u*ratio+sin(a)*b))
  rows.append(row)
 loft(rows,mat)
def egg(x,y,z,w,h,d,mat=1,sl=0,n=14,k=10):
 rows=[]
 for i in range(k+1):
  a=pi*(i/k-.5)*.999
  row=[]
  for j in range(n):
   b=2*pi*j/n
   dx=w*cos(a)*sin(b)
   row.append((x+dx,y+sin(a)*h+sl*dx,z+d*cos(a)*cos(b)))
  rows.append(row)
 loft(rows,mat)
def skull(data,n,steps,jaw=False):
 rows=[];data=list(map(V,data))
 for i in range(steps+1):
  y,w,center,depth=spline(data,i/steps)
  row=[]
  for j in range(n):
   a=2*pi*j/n;c=cos(a)
   x=sin(a)*w;u=abs(x);z=center+depth*c
   def g(cx,cy,rx,ry,slope=0):
    return exp(-((u-cx)/rx)**2-((y-cy-(u-cx)*slope)/ry)**2)
   if c>0:
    if jaw:
     z+=c*(.042*g(.09,-.504,.08,.09)-.06*g(.0,-.425,.08,.028)-.085*g(.19,-.425,.08,.083))
    else:
     z+=c*(.105*g(.21,.229,.22,.065,.31)-.235*g(.2,.12,.133,.099,.25)-.09*g(.08,.115,.05,.06)+.074*g(.027,.043,.037,.12)-.116*g(.043,-.059,.038,.068,-.83)+.077*g(.289,-.021,.173,.076,.34)-.085*g(.274,-.114,.08,.076)-.047*g(.401,.125,.06,.075)+.025*cos(94*x)*g(.024,-.18,.195,.058))
    z+=.0045*sin(34*x+3*sin(y*9))*sin(45*y)
   row.append((x,y,z))
  rows.append(row)
 loft(rows,1)
skull([(-.236,.01,.235,.023),(-.203,.177,.213,.186),(-.16,.236,.169,.248),(-.104,.285,.08,.344),(-.058,.383,.013,.398),(.008,.439,-.018,.413),(.111,.417,-.042,.451),(.244,.434,-.045,.424),(.381,.386,-.048,.372),(.487,.305,-.053,.274),(.555,.18,-.046,.169),(.59,.01,-.06,.02)],88,60)
skull([(-.62,.014,.201,.015),(-.588,.104,.201,.098),(-.544,.17,.205,.142),(-.49,.235,.19,.184),(-.425,.269,.127,.226),(-.372,.272,.10,.192),(-.344,.14,.125,.05)],44,16,True)
# Shadow within the jaw behind teeth
egg(0,-.284,.204,.24,.178,.094,4,n=28)
egg(0,-.138,-.058,.263,.252,.268,4,n=22)
# Obsidian crown base
egg(0,.362,-.016,.46,.183,.415,2,n=42,k=14)
random.seed(21)
for s in [-1,1]:
 def T(p,*args,**kw):tube([(s*x,y,z,r) for x,y,z,r in p],*args,**kw)
 def E(x,y,z,w,h,d,mat=1,sl=0,**kw):egg(s*x,y,z,w,h,d,mat,sl*s,**kw)
 # Ram horn swept back, then coiling forward in a scythe outside the ears
 T([(.26,.258,-.069,.15),(.488,.408,-.12,.179),(.716,.402,-.121,.149),(.888,.265,-.04,.134),(.953,.054,.048,.107),(.896,-.113,.198,.078),(.738,-.132,.309,.057),(.645,-.026,.354,.03),(.673,.139,.43,0)],2,106,16,ribs=25)
 # Secondary spurs
 T([(.335,.308,-.056,.124),(.553,.55,-.176,.111),(.71,.647,-.12,.064),(.79,.813,-.025,.027),(.774,.955,.054,.0001)],2,40,12,ribs=10)
 T([(.314,-.009,-.054,.127),(.458,-.173,-.049,.101),(.588,-.318,.037,.052),(.695,-.341,.144,.017),(.786,-.297,.247,0)],2,32,10,ribs=8)
 # Ornate metal binding bands
 for idx,(x,y,z,w,dx,dy,dz) in enumerate([(.47,.402,-.123,.185,.95,.333,-.04),(.513,.414,-.128,.177,.987,.182,0),(.946,.118,.016,.123,.184,-.922,.404),(.924,-.059,.14,.092,-.5,-.67,.57),(.913,-.078,.158,.094,-.56,-.65,.62)]):
  T([(x+dx*q,y+dy*q,z+dz*q,w*k) for q,k in [(-.024,.68),(-.013,.98),(0,1),(.012,.98),(.02,.68)]],3,6,16)
 # jaw ramus, cheek blades and eye ridges
 T([(.133,-.509,.242,.058),(.24,-.401,.174,.091),(.31,-.339,.076,.083),(.333,-.165,.019,.074),(.345,-.026,.004,.071)],1,18)
 T([(.133,-.085,.364,.013),(.235,-.024,.373,.059),(.368,.019,.29,.081),(.46,.093,.185,.031),(.528,.203,.117,0)],1,22,10,.82)
 T([(.033,.132,.399,.023),(.102,.181,.418,.057),(.221,.246,.38,.069),(.344,.301,.295,.066),(.443,.355,.193,.036),(.548,.441,.11,0)],1,20,12,.92)
 T([(.052,.139,.386,.007),(.18,.222,.46,.018),(.297,.277,.382,.023),(.421,.337,.268,.022),(.515,.425,.188,0)],3,18,7)
 T([(.379,.031,.238,.042),(.418,-.082,.234,.04),(.438,-.198,.268,.011),(.439,-.256,.292,0)],1)
 T([(.117,.074,.367,.014),(.178,.033,.391,.02),(.301,.073,.334,.031),(.369,.142,.285,.014),(.403,.221,.24,0)],1,14,8)
 E(.193,.12,.32,.136,.086,.063,4,.34,n=24)
 E(.19,.119,.391,.084,.028,.028,5,.34,n=18)
 E(.045,-.049,.42,.033,.064,.014,4,-.54)
 T([(.008,-.134,.424,.018),(.078,-.126,.424,.035),(.157,-.147,.382,.049),(.205,-.123,.323,.037),(.245,-.081,.287,.004)],1)
 T([(.091,-.19,.338,.047),(.175,-.201,.317,.04),(.238,-.167,.271,.044),(.291,-.133,.18,.006)],4)
 # crooked upper and lower teeth interlock
 for j in range(6):
  x=.023+j*.042;u=x/.257
  z=.379-u*u*.135;h=-.18+u*u*.022
  L=[.113,.122,.112,.208,.148,.119][j]*random.uniform(.94,1.07)
  r=.026 if j!=3 else .034
  T([(x,h+.036,z-.014,r*.5),(x,h,z,r),(x*.98,h-L*.36,z+.017,r*.84),(x*.9,h-L*.76,z+.024,r*.49),(x*.74,h-L,z+.007,0)],6,9,8,.91)
  x+=.008;z-=.029;h=-.422+u*u*.071
  L=[.113,.122,.101,.11,.154,.094][j]
  T([(x,h-.031,z-.037,.014),(x,h,z-.019,.025),(x*.98,h+L*.52,z+.009,.018),(x*.89,h+L,z+.021,0)],6,8,8)
 # crown diadem and small sculpted prongs
 T([(.0,.269,.404,.035),(.163,.306,.377,.053),(.31,.385,.292,.063),(.433,.406,.132,.049),(.443,.366,-.08,.032),(.316,.346,-.31,.022),(.0,.347,-.426,.03)],3,32,9)
 for j in range(4):
  x=.093+j*.099;z=.385-(x/.47)**2*.306
  Y=[.707,.895,.697,.58][j]
  w=[.067,.083,.063,.059][j]
  T([(x,.298+j*.014,z-.012,.025),(x,.405,z,w),(x*1.19,.485,z-.029,w*.81),(x*1.34,Y-.088,z-.039,w*.46),(x*1.31,Y,z-.005,0)],3,14,6,.8)
  E(x,.362+j*.016,z+.042,.021,.03,.026,2,n=8,k=5)
  if j in (0,1,2):
   T([(x,.38,z+.028,.016),(x,.444,z+w*.69,.013),(x*1.23,.533,z+.019,.012),(x*1.326,Y-.053,z-.003,0)],2,8,6)
 T([(.063,.333,.429,.008),(.03,.231,.458,.021),(.073,.332,.451,.032),(.106,.43,.424,.016),(.01,.499,.431,.009)],3,14,8)
 T([(.128,-.465,.325,.035),(.171,-.584,.305,.036),(.174,-.685,.359,.015),(.143,-.744,.392,0)],2,14,8)
# central spine and eye jewel
tube([(0,.127,.434,0),(0,.32,.4,.086),(0,.476,.386,.103),(0,.673,.32,.064),(0,.804,.331,.049),(0,1.008,.316,0)],3,25,8,.78)
tube([(0,.42,.465,.019),(0,.54,.438,.043),(0,.73,.381,.027),(0,.899,.342,0)],2,13,6,.63)
egg(0,.366,.48,.043,.076,.028,5,n=8,k=6)
egg(0,-.513,.344,.058,.096,.034,3,n=7,k=7)
print('geometry',len(v),len(f),flush=True)
mesh=bpy.data.meshes.new('diadem');mesh.from_pydata([(p.x,-p.z,p.y) for p in v],[],f);mesh.update()
obj=bpy.data.objects.new('diadem',mesh);bpy.context.collection.objects.link(obj)
for i,c in enumerate([(.48,.364,.254),(.049,.033,.009),(.412,.212,.057),(.007,.004,.002),(1,.08,.01),(.75,.632,.435)]):
 mat=bpy.data.materials.new(str(i));mat.use_nodes=True
 node=mat.node_tree.nodes.get('Principled BSDF');node.inputs['Base Color'].default_value=(*c,1);node.inputs['Roughness'].default_value=.38
 if i==4:
  e=mat.node_tree.nodes.new('ShaderNodeEmission');e.inputs['Color'].default_value=(1,.05,.008,1);e.inputs['Strength'].default_value=6
  mat.node_tree.links.new(e.outputs[0],mat.node_tree.nodes.get('Material Output').inputs[0])
 mesh.materials.append(mat)
for j,q in enumerate(mesh.polygons):
 q.material_index=fm[j]-1;q.use_smooth=True
ns=[V((u.normal.x,u.normal.z,-u.normal.y)) for u in mesh.vertices]
bvh=BVHTree.FromPolygons(v,f,all_triangles=True)
rays=[V((cos(i*2.39996)*sqrt(1-z*z),sin(i*2.39996)*sqrt(1-z*z),z)) for i in range(54) for z in [(i+.5)/27-1]]
with open(build/'diadem.tmp','wb') as out:
 out.write(struct.pack('<2I',len(v),len(f)*3))
 for p,n,mat in zip(v,ns,m):
  sky=wt=0
  for d in rays:
   w=n.dot(d)
   if w<=0:continue
   wt+=w
   hit=bvh.ray_cast(p+n*.001,d,.25)[3]
   sky+=w*(1 if hit is None else min(1,hit*4))
  out.write(struct.pack('<7f',*p,*n,-mat-max(.06,min(.96,sky/max(.01,wt)))))
 for tri in f:out.write(struct.pack('<3H',*tri))
import os
os.replace(build/'diadem.tmp',build/'diadem.bin')
sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=5;sc.cycles.use_denoising=False
sc.render.resolution_x=700;sc.render.resolution_y=610;sc.render.resolution_percentage=100
sc.world=bpy.data.worlds.new('night');sc.world.color=(.022,.03,.041)
def focus(o):o.rotation_euler=(V((0,0,.11))-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(0,-5.2,.14));cam=bpy.context.object;cam.data.type='ORTHO';cam.data.ortho_scale=2.27;focus(cam);sc.camera=cam
for xyz,en,c in [((-1,-2,3),210,(.89,.94,1)),((2,1,2),300,(1,.49,.21)),((2,-2,0),75,(.48,.62,1))]:
 bpy.ops.object.light_add(type='AREA',location=xyz);l=bpy.context.object;l.data.energy=en;l.data.color=c;l.data.size=1.3;focus(l)
sc.render.filepath=str(build/'diadem-check.png');bpy.ops.render.render(write_still=True)
