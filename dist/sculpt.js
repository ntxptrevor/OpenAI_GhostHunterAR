// Parametric 3D bestiary. Y is up, +Z faces the camera. Every surface has
// normals, a material and an articulation group, including individual fangs.
import {random} from './roster.js'
const {sin,cos,PI,hypot}=Math,TAU=PI*2
const unit=a=>{const k=hypot(...a)||1;return a.map(n=>n/k)}
const cross=(a,b)=>[a[1]*b[2]-b[1]*a[2],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const SKIN=0,BONE=1,VOID=2,EYE=3,STEEL=4,FIRE=5,HAIR=6,IVORY=7,MEMBRANE=8
export function sculpt(id,seed=0){
 const rand=random(seed),v=[],i=[],sides=[-1,1]
 // 7 floats match the original mesh format. A negative tag under -10
 // identifies the extra materials, separate from the Gravewarden diadem.
 function grid(rows,cols,fn,mat,part){
  const base=v.length/7
  for(let y=0;y<=rows;y++)for(let x=0;x<=cols;x++){
   const [p,n]=fn(y/rows,x/cols*TAU,y)
   v.push(...p,...n,-10-mat-10*part)
   if(y&&x){const k=base+y*(cols+1)+x;i.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1)}
  }
 }
 function orb(x,y,z,a,b,c,m=SKIN,part=0,angle=0,n=14){
  grid(n/2,n,(u,l)=>{
   const q=PI*(u-.5),X=cos(q)*cos(l),Y=sin(q),Z=cos(q)*sin(l)
   const rot=(x,y,z)=>[x*cos(angle)-y*sin(angle),x*sin(angle)+y*cos(angle),z]
   const p=rot(X*a,Y*b,Z*c)
   return [[x+p[0],y+p[1],z+p[2]],unit(rot(X/a,Y/b,Z/c))]
  },m,part)
 }
 function tube(path,m=SKIN,part=0,n=8){
  let right
  const frames=path.map((p,k)=>{
   const a=path[Math.max(0,k-1)],b=path[Math.min(k+1,path.length-1)]
   const t=unit([b[0]-a[0],b[1]-a[1],b[2]-a[2]])
   const up=unit(cross(t,right||(Math.abs(t[2])>.9?[1,0,0]:[0,0,1])))
   right=unit(cross(up,t))
   return [right,up,(a[3]-b[3])/(hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])||1),t]
  })
  grid(path.length-1,n,(u,l,j)=>{
   const [a,b,s,t]=frames[j],p=path[j]
   const d=a.map((x,k)=>x*cos(l)+b[k]*sin(l))
   return [d.map((x,k)=>p[k]+x*p[3]),unit(d.map((x,k)=>x+t[k]*s))]
  },m,part)
 }
 function ring(x,y,z,r,w,m,part=0,aspect=1){
  tube(Array.from({length:33},(_,i)=>[x+r*cos(i*TAU/32),y+r*aspect*sin(i*TAU/32),z,w]),m,part,6)
 }
 function eye(x,y,z,r,angle=0,aspect=.7,part=0){
  orb(x,y,z,r*1.38,r*aspect*1.66,r*.54,VOID,part,angle)
  orb(x,y,z+r*.36,r,r*aspect,r*.44,EYE,part,angle)
  orb(x,y,z+r*.81,r*.15,r*aspect*.85,r*.08,VOID,part,angle,8)
 }
 function jaws(x,y,z,w,h,count,part=1){
  orb(x,y,z,w,h,.062,VOID,part,0,24)
  ring(x,y,z+.033,w,.022,HAIR,part,h/w)
  for(let s of sides)for(let k=0;k<count;k++){
   const u=(k+.5)*2/count-1,X=x+w*.94*u,Y=y+s*h*Math.sqrt(1-u*u)*.93
   const len=h*(.23+.18*Math.abs(u)+.14*sin(k*20+1)**2)
   tube([[X,Y,z+.051,w/count],[X-.009*u,Y-s*len*.52,z+.068,w/count*.58],[X-u*.019,Y-s*len,z+.061,.001]],IVORY,s===1?0:part,6)
  }
 }
 function claw(x,y,z,s,scale,part=2){
  orb(x,y,z,.094*scale,.123*scale,.058*scale,SKIN,part,s*.26)
  for(let j=0;j<4;j++){
   let dx=(j-1.5)*.046,L=.19-.014*(j-1)**2
   tube([[x+dx*scale,y-.045*scale,z,.029*scale],[x+dx*scale*1.4,y-L*.69*scale,z+.033,.021*scale],[x+(dx*1.6-s*.015)*scale,y-L*scale,z+.099,.013*scale],[x+dx*scale*1.26,y-L*scale+.01,z+.155,.001]],BONE,part,6)
  }
 }
 function ribs(y,w,count){
  for(const s of sides)for(let j=0;j<count;j++){
   const a=w*(1-j*.068),h=y-j*.073
   tube([[0,h-.071,.188,.009],[s*a*.52,h-.036,.183,.023],[s*a*.92,h,.113,.026],[s*a,h+.02,0,.018],[s*a*.58,h+.03,-.08,.012]],BONE,0,7)
  }
 }
 function legs(w,y,part=4){
  for(const s of sides){
   tube([[s*.09,y,0,.115],[s*w,y-.18,.08,.073],[s*w*.94,-.68,-.025,.047],[s*w*1.28,-.86,0,.058],[s*w*1.32,-.965,.165,.004]],SKIN,part,10)
   orb(s*w,y-.17,.102,.077,.093,.057,STEEL,part)
   for(let j=-1;j<=1;j++)tube([[s*w*1.28+j*.03,-.87,.045,.028],[s*w*1.35+j*.048,-.936,.17,.022],[s*w*1.35+j*.054,-.965,.232,.001]],BONE,part,6)
  }
 }
 function wings(s,l,part=3){
  const tip=[s*l,.78,-.18]
  tube([[s*.14,.14,-.12,.061],[s*l*.53,.48,-.22,.038],[...tip,.026],[s*l*.92,.59,-.13,.005]],STEEL,part)
  for(let j=0;j<6;j++){
   const t=j/5,xx=s*l*(1-.64*t),yy=.32-.85*t
   const mid=[s*l*(.91-.41*t),.52-.28*t,-.32]
   tube([[...tip,.012],[...mid,.036],[xx,yy,-.24,.002]],BONE,part,6)
   for(let k=0;k<3;k++){
    const d=(k+1)*.04
    tube([[s*l*(1-d),.69,-.22,.02],[mid[0]-s*d,mid[1]-.025,-.31,.074],[xx-s*d,yy+.078,-.25,.002]],MEMBRANE,part,7)
   }
  }
 }
 function strands(count,w,y,z,len,mat,part=5){
  for(let j=0;j<count;j++){
   const x=w*(2*j/(count-1)-1),phase=4.87*j
   tube(Array.from({length:9},(_,k)=>{const u=k/8;return [x+.11*sin(6*u+phase)*u,y-len*u*(.8+.2*cos(phase)),z+.085*cos(5*u+phase),.001+.039*(1-u)]}),mat,part,6)
  }
 }
 if(id==='gazer'){
  for(const s of sides)wings(s,.82)
  orb(0,.1,0,.35,.36,.3,SKIN,0,0,24)
  strands(13,.21,-.105,0,.86,HAIR)
  for(let j=0;j<14;j++){
   const a=TAU*j/14
   tube([[.27*cos(a),.1+.27*sin(a),.06,.059],[.39*cos(a),.1+.39*sin(a),.15,.032],[.45*cos(a+.08),.1+.45*sin(a+.08),.27,.002]],BONE)
  }
  ring(0,.13,.225,.266,.052,BONE)
  eye(0,.13,.272,.198,0,1)
  for(let j=0;j<3;j++)eye((j-1)*.098,-.151,.193,.036)
 }else if(id==='widow'){
  orb(0,-.08,-.2,.32,.49,.32,SKIN)
  orb(0,.16,.04,.265,.243,.204,BONE)
  for(let j=0;j<3;j++)for(const s of sides){
   const a=.54+j*.13,b=.81-j*.36,X=s*(.37+j*.185),Y=-.29-j*.21,part=j%2?3:2
   tube([[s*.1,.19-j*.1,-.1,.087],[s*a*.82,b*.73,-.1,.057],[s*a,b,0,.045],[s*a*1.1,b-.17,.09,.048],[X,Y,.18,.036]],BONE,part)
   orb(s*a,b,0,.067,.069,.065,STEEL,part)
   claw(X,Y,.18,s,.83,part)
   eye(s*(.07+j*.045),.28-.047*j,.227,.033,s*.36)
  }
  jaws(0,.007,.233,.11,.109,8)
  ribs(-.13,.255,5)
 }else if(id==='maw'){
  orb(0,-.115,0,.174,.374,.138,SKIN)
  legs(.173,-.317)
  for(const s of sides){
   tube([[0,.108,-.033,.092],[s*.255,.146,0,.096],[s*.361,-.21,.054,.062],[s*.43,-.27,.114,.071],[s*.41,-.55,.23,.047]],SKIN,2,12)
   claw(s*.41,-.58,.233,s,1)
   for(let k=0;k<9;k++)tube([[s*(.202-k*.009),.73-k*.076,-.04,.058],[s*(.32-.007*k),.76-k*.08,-.14,.028],[s*(.359-.006*k),.83-k*.08,-.18,.001]],HAIR,5,6)
  }
  orb(0,.496,0,.288,.44,.239,SKIN,0,0,24)
  orb(0,.32,.122,.277,.21,.154,SKIN,1)
  for(let s of sides)eye(s*.101,.724,.194,.079,s*.36)
  jaws(0,.433,.266,.242,.215,15)
  for(let s of sides)tube([[s*.13,.8,0,.058],[s*.18,.947,-.04,.027],[s*.223,.982,-.05,.001]],SKIN)
 }else if(id==='stag'){
  orb(0,.015,-.08,.235,.36,.139,VOID)
  ribs(.153,.233,6);legs(.225,-.27)
  tube([[0,.12,-.05,.17],[0,.41,-.058,.115],[0,.49,.062,.1]],SKIN)
  orb(0,.444,.103,.17,.196,.144,BONE)
  orb(0,.332,.217,.091,.161,.099,IVORY)
  for(let s of sides){
   eye(s*.09,.456,.211,.05,s*.49)
   orb(s*.039,.24,.291,.021,.042,.025,VOID)
   tube([[s*.098,.53,.028,.049],[s*.28,.629,0,.044],[s*.45,.746,-.08,.031],[s*.55,.96,.03,.002]],BONE)
   for(let j=0;j<4;j++){
    const x=.2+j*.073,y=.58+j*.05
    tube([[s*x,y,0,.023],[s*(x-.022),y+.096,.006,.016],[s*(x-.087),y+.202,-.04,.001]],BONE)
   }
   tube([[s*.16,.148,0,.091],[s*.385,-.07,-.07,.052],[s*.33,-.36,.046,.035]],SKIN,2)
   claw(s*.33,-.375,.044,s,.86)
  }
  eye(0,.027,.173,.071,0,1)
 }else if(id==='oracle'){
  strands(19,.24,-.078,-.026,.95,STEEL)
  for(let j=0;j<3;j++)ring(0,.229,-.2,.47+j*.093,.019,j===1?FIRE:STEEL,3)
  for(let k=0;k<12;k++){
   const a=k*TAU/12
   orb(.555*sin(a),.229+.555*cos(a),-.17,.052,.11,.057,STEEL,3,-a)
   orb(.555*sin(a),.229+.555*cos(a),-.11,.026,.035,.021,EYE,3)
  }
  orb(0,.2,0,.33,.4,.259,STEEL,0,0,20)
  for(const s of sides){
   for(let j=0;j<3;j++){
    const x=s*(.11+.066*j),y=.44-.09*j
    ring(x,y,.212,.078,.019,BONE)
    eye(x,y,.211,.053,0,1)
   }
   tube([[s*.22,.18,0,.065],[s*.4,-.23,.05,.046],[s*.51,-.09,.145,.039],[s*.51,.04,.22,.03]],STEEL,2)
   claw(s*.51,.025,.22,s,.89)
  }
  for(let j=0;j<5;j++)ring(0,.082,.24+j*.029,.195-j*.017,.023,j%2?FIRE:STEEL)
  eye(0,.08,.37,.091,0,1)
 }else if(id==='queen'||id==='king'){
  const king=id==='king',width=king?.369:.28
  const span=.39+rand()*.16,curl=.09+rand()*.19,prongs=3+Math.floor(rand()*5)
  if(king)for(const s of sides)wings(s,.887+rand()*.058)
  orb(0,-.056,-.03,width,.381,.227,SKIN)
  orb(0,-.325,0,.181,.191,.133,STEEL)
  ribs(.144,width*.91,6);legs(.244,-.36)
  for(const s of sides){
   const X=king?.548:.49
   orb(s*width,.153,0,.166,.164,.142,STEEL,2)
   tube([[s*width,.14,-.04,.126],[s*X,-.139,.03,.091],[s*(X+.035),-.195,.149,.125],[s*X,-.365,.216,.082]],SKIN,2,12)
   claw(s*X,-.376,.21,s,1.36)
   for(let j=0;j<prongs;j++){
    const x=width-.064+j*.19/prongs,y=.23-j*.028
    tube([[s*x,y,0,.051],[s*(x+.074),y+.069,.05,.031],[s*(x+.106+j*.02),y+.218-j*.013,.087,.001]],BONE,2)
   }
   for(let j=0;j<6;j++)tube([[s*(X+.075),-.146-j*.037,.132,.044],[s*(X+.17),-.113-j*.037,.105,.024],[s*(X+.249),-.059-j*.032,.06,.001]],STEEL,2,7)
   if(king){
    tube([[s*.12,.49,-.033,.101],[s*.27,.536,0,.085],[s*span,.742,-.047,.062],[s*(span-.039),.879,-.039,.036],[s*(span-curl),.992,.051,.001]],BONE,0,12)
    for(let j=0;j<prongs;j++){
     const x=.027+j*.132/prongs
     tube([[s*x,.53,.01,.033],[s*x*1.29,.691,0,.02],[s*x*1.18,.902-j*.038,.031,.001]],STEEL)
    }
   }else{
    for(let j=0;j<12;j++){
     const x=.098+.136*j/12
     tube(Array.from({length:10},(_,k)=>[s*(x+.057*sin(k*.62+j*.29)+.014*k),.568-k*(.109+.028*cos(j*4)),.08+.098*sin(j*6+k*.6),.028-.0029*k]),j%3?HAIR:FIRE,5,6)
    }
    for(let j=0;j<5;j++)tube([[s*j*.042,.53,0,.045],[s*(.04+j*.063),.682,0,.027],[s*(.04+j*.082),.98-j*.062,0,.001]],FIRE)
   }
  }
  orb(0,.383,.044,.196,.253,.17,king?BONE:SKIN,0,0,22)
  for(const s of sides){
   eye(s*.084,.427,.196,.057,s*.39)
   tube([[s*.007,.449,.227,.02],[s*.124,.501,.192,.037],[s*.264,.538,.099,.002]],STEEL)
  }
  jaws(0,.275,.195,.139,.119,12)
  eye(0,.005,.215,.066,0,1)
 }else throw Error('Unknown creature '+id)
 if(v.length/7>=65536||!v.every(Number.isFinite))throw Error('Invalid creature geometry')
 return {v:new Float32Array(v),i:new Uint16Array(i)}
}
