// Only small descriptors travel with the encounter. All sculpture and rendering
// happen locally. A fixed seed and round give both phones the same creature.
const cast=[
 null,
 ['Wailer',[.18,.82,1],[.49,1,1]],
 ['Blue Maw',[.045,.33,1],[.11,.88,1]],
 ['Night Nurse',[.94,.12,.41],[1,.24,.38]],
 ['Bell Widow',[.96,.49,.05],[1,.74,.06]],
 ['Hexwing',[.52,.19,.95],[.96,.32,1]],
 ['Widow Queen',[.12,.61,.59],[.32,1,.78]],
 ['Night Baron',[.91,.06,.14],[1,.45,.08]]
]
const infernal=[
 ['Cinder Regent',[.88,.08,.025],[1,.38,.035]],
 ['Iron Regent',[.22,.31,.63],[.33,.83,1]],
 ['Bone Regent',[.76,.38,.19],[1,.32,.035]],
 ['Blood Regent',[.72,.028,.14],[1,.12,.32]]
]
function hash(value){
 let h=2166136261
 for(const ch of String(value))h=Math.imul(h^ch.charCodeAt(0),16777619)
 h=Math.imul(h^(h>>>16),0x7feb352d)
 h=Math.imul(h^(h>>>15),0x846ca68b)
 return (h^(h>>>16))>>>0
}
function random(seed){
 let s=seed>>>0
 return ()=>{
  s=(Math.imul(s,1664525)+1013904223)>>>0
  return s/4294967296
 }
}
function look(seed,level,kind){
 const form=hash(seed+'-'+kind+'-'+(kind===8?0:level))
 const [name,hue,accent]=kind===8?infernal[form%4]:cast[kind]
 return Object.freeze({name,kind,level,seed:form,hue,accent,sub:kind===6||kind===7,final:kind===8})
}
export class Evolution {
 constructor(seed=Math.floor(Math.random()*4294967296)){
  this.seed=hash(seed)
  this.count=3+this.seed%3
  // Keep encounter difficulty increasing even on the shorter routes.
  const middle=[3,4],rng=random(this.seed)
  while(middle.length>this.count-3)middle.splice(Math.floor(rng()*middle.length),1)
  this.order=[1,2,...middle,5]
  this.number=1
  this.current=look(this.seed,1,1)
  this.regent=look(this.seed,this.count+1,8)
  this.ready=false
  this.attempts=0
 }
 get look(){return this.current}
 get name(){return this.look.name}
 get final(){return this.look.final}
 next(allowBoss=true){
  if(this.final)return this.look
  const n=++this.number
  if(n>this.count&&this.ready&&allowBoss)this.current=this.regent
  else this.current=look(this.seed,n,this.order[n-1]??(6+(n-this.count-1)%2))
  return this.look
 }
 start(model){
  return this.work??=this.prepare(model)
 }
 async prepare(model){
  for(let i=0;i<3;i++){
   // Give the first playable frame priority, including on a busy main thread.
   await new Promise(resolve=>{
    if(!i&&typeof requestIdleCallback==='function')requestIdleCallback(resolve,{timeout:450})
    else setTimeout(resolve,[0,120,480][i])
   })
   this.attempts++
   try{
    if(await model.warmup(this.regent)!==true)throw Error('Empty boss render')
    this.error=null
    return this.ready=true
   }catch(error){this.error=error}
  }
  return false
 }
}

// Surface ids 2…11 share the renderer's packed occlusion channel. Negative
// values retain the original skull materials. Head ornaments add 12 so they
// can follow its independent yaw, roar and jaw movement.
const bone=2,iron=3,fire=4,gold=5,skin=6,voidMat=7,mane=8,lens=9,web=10,ice=11
const {sin,cos,PI,hypot}=Math,TAU=2*PI
const unit=([x,y,z])=>{const d=hypot(x,y,z)||1;return [x/d,y/d,z/d]}
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x]
const sides=[-1,1]
class Sculpture {
 constructor(seed){this.rng=random(seed);this.v=[];this.i=[];this.offset=0}
 get length(){return this.v.length/7}
 point(x,y,z,a,b,c,m){this.v.push(x,y,z,a,b,c,m+this.offset)}
 // Join two consecutive rings. All geometry is indexed for WebGL 1.
 band(n,start,closed=true){
  for(let i=0;i<(closed?n:n-1);i++){
   const a=start+i,b=start+(i+1)%n
   this.i.push(a,b,a+n,a+n,b,b+n)
  }
 }
 orb(m,x,y,z,rx,ry=rx,rz=rx,n=9){
  const rings=Math.max(4,Math.round(n*.65))
  for(let k=0;k<=rings;k++){
   const a=PI*(k/rings-.5)
   for(let j=0;j<n;j++){
    const u=cos(a)*cos(j*TAU/n),v=sin(a),w=-cos(a)*sin(j*TAU/n)
    this.point(x+rx*u,y+ry*v,z+rz*w,...unit([u/rx,v/ry,w/rz]),m)
   }
   if(k)this.band(n,this.length-2*n)
  }
 }
 // Transport the cross-section along the spine so tentacles can curl back.
 tube(m,path,n=8){
  let side=[0,0,1]
  for(let k=0;k<path.length;k++){
   const [x,y,z,r]=path[k],a=path[Math.max(0,k-1)],b=path[Math.min(k+1,path.length-1)]
   const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],t=unit([dx,dy,dz])
   let u=cross(side,t)
   if(hypot(...u)<1e-4)u=cross([1,0,0],t)
   u=unit(u);side=cross(t,u)
   const slope=(a[3]-b[3])/(hypot(dx,dy,dz)||1)
   for(let j=0;j<n;j++){
    const c=cos(j*TAU/n),s=sin(j*TAU/n)
    const p=u[0]*c+side[0]*s,q=u[1]*c+side[1]*s,l=u[2]*c+side[2]*s
    this.point(x+p*r,y+q*r,z+l*r,...unit([p+t[0]*slope,q+t[1]*slope,l+t[2]*slope]),m)
   }
   if(k)this.band(n,this.length-2*n)
  }
 }
}
function eye(g,x,y,z,r,round=false){
 g.orb(iron,x,y,z,r*1.24,r*1.23,r*.76)
 g.orb(gold,x,y,z+r*.42,r,r,r*.49)
 g.orb(round?lens:fire,x,y,z+r*.66,r*.79,r*.79,r*.59)
 if(!round)g.orb(voidMat,x,y,z+r*1.19,r*.23,r*.64,r*.14,7)
 g.orb(lens,x-r*.24,y+r*.26,z+r*1.21,r*.14,r*.13,r*.08,6)
}
function teeth(g,x,y,z,rx,ry,count){
 for(let i=0;i<count;i++){
  const a=TAU*(i+.5)/count,c=cos(a),s=sin(a)
  const len=(.25+g.rng()*.36),r=Math.min(rx,ry)*PI/count
  g.tube(bone,[[x+rx*c,y+ry*s,z,r],[x+rx*c*.93,y+ry*s*.85,z+r,r*.74],
   [x+rx*c*(1-len*.57),y+ry*s*(1-len),z+r*.84,.0005]],6)
 }
}
function wailer(g){
 // The broken ice collar and hanging shards follow the folds of the shroud.
 for(const s of sides){
  for(let i=0;i<5;i++){
   const x=.17+i*.045,y=1.34-i*.037,z=.015-i*.042
   g.tube(ice,[[x*s,y-.12,z,.025],[x*s,y,z,.041],[(x+.07+i*.023)*s,y+.25-g.rng()*.14,z-.04,.001]],5)
  }
  for(let i=0;i<4;i++){
   const x=s*(.08+i*.059),y=.94-i*.068
   g.tube(ice,[[x,y,.03,.018],[x*1.29,y-.094,.02,.034],[x*1.48,y-.19-g.rng()*.26,-.045,.001]],5)
  }
 }
 g.orb(iron,0,1.145,.078,.064,.074,.032)
 g.orb(fire,0,1.15,.108,.029,.052,.014,6)
}
function blueMaw(g){
 g.orb(skin,0,1.504,.073,.313,.332,.198,22)
 g.orb(voidMat,0,1.439,.234,.28,.206,.082,24)
 teeth(g,0,1.44,.31,.211,.12,27)
 teeth(g,0,1.44,.31,.265,.186,33)
 for(const s of sides){
  eye(g,s*.176,1.698,.22,.077)
  eye(g,s*.079,1.738,.21,.043)
  g.tube(skin,[[s*.158,1.207,-.057,.106],[s*.439,1.264,.004,.086],[s*.634,.899,.067,.055],[s*.649,.733,.163,.074],[s*.54,.469,.248,.04]],10)
  g.orb(skin,s*.535,.424,.253,.076,.101,.06)
  for(let i=0;i<4;i++){
   const x=s*(.468+.042*i),y=.113+.026*Math.abs(i-1)
   g.tube(skin,[[s*.535,.42,.253,.028],[x,.337,.281,.023],[x*1.09,y+.06,.316,.016]],7)
   g.tube(bone,[[x*1.09,y+.06,.316,.017],[x*1.07,y,.346,.012],[x*.99,y-.036,.364,.001]],6)
  }
  for(let i=0;i<6;i++){
   const y=1.61-.059*i
   g.tube(skin,[[s*.264,y,.091,.04],[s*(.331+.064*g.rng()),y-.069,.137,.001]],6)
  }
 }
}
function nurse(g){
 g.orb(bone,0,1.556,.112,.169,.219,.118,20)
 g.orb(voidMat,0,1.491,.211,.084,.027,.013,12)
 for(let i=-3;i<=3;i++){
  const x=i*.021
  g.tube(iron,[[x-.005,1.461,.225,.004],[x+.006,1.514,.229,.005]],5)
 }
 // Starched cap with a pulse trace, lacquered tear lines and six steel quills.
 g.orb(bone,0,1.786,.102,.259,.085,.128,14)
 g.tube(mane,[[-.211,1.755,.181,.014],[0,1.75,.228,.016],[.211,1.755,.181,.014]])
 g.tube(fire,[[-.14,1.797,.217,.008],[-.042,1.797,.232,.007],[-.01,1.833,.233,.007],[.014,1.766,.234,.007],[.038,1.797,.232,.007],[.14,1.797,.217,.008]],5)
 for(const s of sides){
  g.orb(voidMat,s*.068,1.617,.214,.06,.047,.019)
  g.orb(fire,s*.065,1.618,.235,.017,.032,.012)
  g.tube(mane,[[s*.088,1.59,.221,.008],[s*.088,1.54,.215,.007],[s*.098,1.473,.199,.001]],5)
  for(let j=0;j<3;j++){
   const x=.39+j*.17,y=1.91-.26*j
   const path=[[.15*s,1.214,-.245,.023],[x*s*.83,1.21+(y-1.21)*.69,-.266,.033]]
   g.tube(iron,path)
   const [u,v,z]=path[1]
   g.tube(bone,[[u,v,z,.047],[x*s,y,z,.029]])
   g.tube(mane,[[u,v,z+.046,.012],[x*s,y,z+.027,.01]])
   g.tube(ice,[[x*s,y,z,.017],[(x+.075)*s,y+.108,z,.001]],6)
  }
 }
}
function widow(g,royal){
 g.orb(iron,0,1.54,.095,.204,.237,.129,15)
 for(const s of sides){
  eye(g,s*.068,1.586,.211,.051)
  eye(g,s*.131,1.65,.172,.036)
  eye(g,s*.057,1.704,.17,.026)
  g.tube(gold,[[s*.079,1.493,.208,.043],[s*.108,1.402,.261,.039],[s*.095,1.329,.283,.025],[s*.029,1.281,.299,.001]])
  for(let i=0;i<4;i++){
   const x=.56+.27*sin(.3+i*.921),y=1.82-i*.305,z=-.16+.045*i
   g.tube(iron,[[s*.14,1.33-i*.11,-.17,.07],[s*x*.72,y-.16,z,.042],[s*x,y,z,.055],[s*(x+.12),y-.29,z+.05,.029],[s*(x+.08),y-.57,z+.25,.001]],9)
   g.orb(gold,s*x,y,z,.063,.066,.069)
   g.orb(fire,s*x,y,z+.055,.027)
   if(royal)g.tube(ice,[[s*x,y,z,.052],[s*(x+.183),y+.161,z+.028,.001]],6)
  }
  for(let i=0;i<7;i++){
   const y=1.18-i*.111,r=.19+.028*sin(i*.74)
   g.tube(gold,[[0,y,.099,.017],[s*r*.62,y+.032,.071,.02],[s*r,y+.084,.014,.006]],6)
  }
 }
}
// A scalloped, bowed membrane stretched between articulated spars.
function wings(g,span,rise){
 for(const s of sides){
  const columns=33
  for(let j=0;j<=8;j++){
   const v=j/8
   for(let i=0;i<columns;i++){
    const u=i/(columns-1),a=u*PI
    const x=s*(.14+u*span-(.1+.14*u)*v)
    const y=1.24+rise*u+.19*sin(a)-v*(.7+.32*u-.17*Math.abs(sin(a*4)))
    const z=-.29+.165*sin(a)-.052*Math.abs(sin(a*4))*sin(v*PI)
    g.point(x,y,z,.56*s*cos(a*4),.18,.8,web)
   }
   if(j)g.band(columns,g.length-2*columns,false)
  }
  const path=[]
  for(let i=0;i<=16;i++){
   const u=i/16,x=s*(.14+u*span),y=1.24+rise*u+.19*sin(u*PI),z=-.29+.165*sin(u*PI)
   path.push([x,y,z,.052-u*.034])
   if(i%4===0){
    g.tube(iron,[[x,y,z,.029],[x-.048*s,y-.324,z+.015,.022],[x-(.1+.14*u)*s,y-.7-.32*u,z,.004]],6)
    g.tube(bone,[[x,y,z,.04],[x+.067*s,y+.16,z,.001]],6)
   }
  }
  g.tube(iron,path)
 }
}
function hexwing(g,royal){
 wings(g,royal?.929:.8,.568)
 g.orb(iron,0,1.595,.103,.158,.172,.121,16)
 for(const s of sides){
  g.tube(skin,[[s*.081,1.537,.061,.088],[s*.179,1.682,.091,.071],[s*.259,1.884,.051,.001]])
  g.tube(fire,[[s*.028,1.609,.23,.008],[s*.071,1.624,.216,.023],[s*.134,1.644,.181,.002]])
  g.tube(bone,[[s*.078,1.542,.205,.023],[s*.049,1.407,.249,.001]])
  for(let i=0;i<4;i++){
   const x=s*(.06+i*.046)
   g.tube(gold,[[x,1.663,.151,.024],[x*1.42,1.76,.168,.022],[x*1.83,2.036-.061*i,.17,.001]],6)
  }
  for(let i=0;i<(royal?7:4);i++){
   const x=s*(.334+i*.044),y=1.29-i*.097
   g.tube(ice,[[x,y,.12,.001],[x*1.25,y-.094,.151,.042],[x*1.19,y-.346,.174,.001]],5)
  }
 }
}
function claw(g,s,x,y,z,r){
 g.orb(iron,s*x,y,z,.117*r,.138*r,.101*r,10)
 for(let i=0;i<4;i++){
  const u=x+(.056*i-.091)*r,v=y-.12*r,w=z+.062*r
  const len=(.154+g.rng()*.075)*r
  g.tube(skin,[[s*x,y,z,.044*r],[s*u,v,w,.034*r],[s*(u+.033),v-len*.36,w+.054,.028*r]],7)
  g.tube(bone,[[s*(u+.033),v-len*.36,w+.054,.03*r],[s*u,v-len*.77,w+.12,.018*r],[s*(u-.052),v-len,w+.13,.001]],6)
 }
 g.tube(bone,[[s*(x-.052),y,z,.046*r],[s*(x-.165*r),y-.056,z+.067,.032*r],[s*(x-.181*r),y-.167,z+.12,.001]])
}
function regent(g,archetype){
 const denseSide=g.rng()<.5?-1:1
 if(archetype===1)wings(g,.931,.346+g.rng()*.21)
 for(const s of sides){
  const r=(s===denseSide?1.17:.916)+g.rng()*.127
  const x=.579+g.rng()*.146,y=.581+g.rng()*.188
  const flesh=archetype===2?bone:skin
  g.orb(iron,s*.38,1.289,.05,.18*r,.176*r,.182*r,13)
  g.tube(flesh,[[s*.349,1.334,.024,.174*r],[s*.557,1.197,.063,.122*r],[s*.703,1.048,.094,.101*r],[s*x,y+.116,.27,.094*r]],10)
  g.tube(iron,[[s*.703,1.057,.096,.152*r],[s*(x+.029),y+.185,.191,.139*r],[s*x,y+.031,.309,.084*r]],12)
  claw(g,s,x,y,.322,r)
  for(let i=0;i<(s===denseSide?10:5);i++){
   const a=.2+g.rng()*1.73,dx=sin(a)*s,dy=cos(a),k=.255+g.rng()*.236
   g.tube(i%3?iron:bone,[[s*.383+dx*.094,1.305+dy*.137,.092,.071*r],
    [s*.413+dx*.193,1.301+dy*.219,.125,.042*r],[s*.451+dx*k,1.308+dy*k,.174,.001]])
  }
  for(let i=0;i<5;i++){
   const u=.698+i*.01,v=1.049-i*.046
   g.tube(iron,[[s*u,v,.213,.043],[s*(u+.142+g.rng()*.125),v+.067,.183,.001]])
  }
  for(let i=0;i<6;i++){
   const y=1.204-i*.084,x=.275-i*.018
   g.tube(flesh,[[0,y-.082,.351,.032],[s*x*.68,y-.041,.304,.04],[s*x,y+.016,.181,.027],[s*x*1.07,y-.085,.12,.008]],8)
  }
  if(archetype===2){
   g.tube(bone,[[s*.22,1.33,-.17,.101],[s*.812,1.55,-.091,.074],[s*.932,1.201,.101,.059]],9)
   claw(g,s,.927,1.15,.117,.76)
  }
  if(archetype===3||archetype===0){
   for(let i=0;i<7;i++){
    const x=.34+g.rng()*.51,z=-.37+g.rng()*.29,l=.19+g.rng()*.8,path=[]
    for(let j=0;j<=10;j++){
     const u=j/10
     path.push([s*(.184+x*u+.116*sin(5*u)),1.39+.267*sin(u*PI*1.64)-l*u,z+.159*sin(u*6),.042*(1-u)+.001])
    }
    g.tube(mane,path,6)
   }
  }
 }
 eye(g,0,1.022,.36,.111)
}
function crown(g,type){
 // Coordinates in skull space. Vary horn span, curl, tine count and hair.
 g.offset=12
 const height=.91+g.rng()*.52,width=.97+g.rng()*.48,tines=2+Math.floor(g.rng()*4)
 const jaw=type===3?.51:.416
 g.orb(voidMat,0,-.378,.398,.294,jaw*.573,.078,15)
 teeth(g,0,-.37,.462,.271,jaw*.514,29)
 for(const s of sides){
  g.tube(bone,[[s*.237,-.207,.443,.052],[s*.263,-.348,.488,.041],[s*.227,-.542,.522,.001]])
  const horn=type===2?bone:iron
  g.tube(horn,[[s*.306,.374,.112,.181],[s*width*.59,.623,-.018,.156],
   [s*width*.82,height*.69,-.126,.112],[s*width*.83,height*.914,-.158,.078],
   [s*width*.742,height*1.095,-.093,.041],[s*width*.677,height*1.25,.041,.001]],10)
  for(let i=0;i<tines;i++){
   const u=(i+1)/tines,x=width*(.34+.447*u),y=.366+u*.421
   g.tube(i%2?gold:horn,[[s*x,y,.01,.077],[s*(x+.121),y+.19,.004,.038],[s*(x+.159),y+.399,.058,.001]],7)
  }
  eye(g,s*.213,.132,.464,.097,true)
  eye(g,s*.344,.206,.404,.063,true)
  if(type===1||type===2)eye(g,s*.382,.064,.369,.052,true)
  if(type===0||type===3){
   const n=type===3?19:10
   for(let i=0;i<n;i++){
    const z=.117+.282*g.rng(),x=.28+.38*g.rng(),l=.48+g.rng()*.975,path=[]
    for(let j=0;j<=11;j++){
     const u=j/11
     path.push([s*(.1+.34*sin(PI*u)+x*u),.663-u*(.67+l)+.053*sin(9*u+i),z+.073*sin(8*u+i),(.036+g.rng()*.022)*(1-u)+.002])
    }
    g.tube(mane,path,5)
   }
  }
 }
}
// The warmed mesh, including the eyes, jaw and horn variants, is the mesh
// used in the encounter. The AR friend continues to use its original buffers.
export function sculpt(look,model){
 const g=new Sculpture(look.seed),k=look.kind,base=look.final?model.warden:model
 if(k===1)wailer(g)
 if(k===2)blueMaw(g)
 if(k===3)nurse(g)
 if(k===4||k===6)widow(g,k===6)
 if(k===5||k===7)hexwing(g,k===7)
 if(look.final)regent(g,look.seed%4)
 const bodyCount=base.i.length+g.i.length
 const marks=g.length
 if(look.final)crown(g,look.seed%4)
 const head=look.final?model.head:null
 const vertices=base.v.length/7+g.length+(head?head.v.length/7:0)
 if(vertices>=65536)throw Error('Character geometry exceeds WebGL 1 index range')
 const v=new Float32Array(vertices*7),i=new Uint16Array(base.i.length+g.i.length+(head?head.i.length:0))
 v.set(base.v)
 for(let n=0;n<base.v.length;n+=7){
  const y=v[n+1],x=v[n]-(look.final?0:.035)
  if(look.final)v[n]=x*(1.21+.2*Math.max(0,1-Math.abs(y-1.18)*1.82))
  else{
   v[n]=x*([1,1,.76,.9,1.05,1.13,1.16,1.21][k])
   if(k===2||k===3||k===4||k===6)v[n+1]=Math.min(y,1.58)+Math.max(0,y-1.58)*.39
   if(k===2&&y<1.29)v[n]*=.61
  }
 }
 i.set(base.i)
 v.set(g.v,base.v.length)
 for(let n=0;n<g.i.length;n++)i[base.i.length+n]=g.i[n]+base.v.length/7
 if(head){
  const off=base.v.length/7+g.length
  v.set(head.v,off*7)
  for(let n=0;n<head.i.length;n++)i[base.i.length+g.i.length+n]=head.i[n]+off
 }
 return {v,i,bodyCount,headStart:base.v.length/7+marks}
}
