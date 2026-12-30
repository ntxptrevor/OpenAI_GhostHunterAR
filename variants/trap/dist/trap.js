// The throw, mechanical action and seal all use simulation seconds, including co-op.
const {PI,sin,cos,min,max}=Math
export const LAND=.55, SEAL=1.88, CAPTURE=2.25
const clamp=x=>min(1,max(x,0))
const mix=(a,b,t)=>a+(b-a)*t
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)}
const motion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
export function trapFrame(g,reduced=motion?.matches){
 const live=g.state==='trap', t=live?g.age:g.shot.age-LAND
 const miss=!live&&t>=0, sealed=live&&t>=SEAL
 const fly=live?1:clamp(1+t/LAND)*(1-smooth((t-.4)/.45))
 const open=live?smooth(t/.21)*(1-smooth((t-1.64)/(SEAL-1.64))):0
 const power=open*(reduced?.65:.75+.25*smooth((t-.95)/.64))
 return {live,t,miss,sealed,fly,open,power,reduced}
}
function grad(c,x1,y1,x2,y2,...colors){
 const g=c.createLinearGradient(x1,y1,x2,y2)
 colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
 return g
}
function glow(c,x,y,r,color,opacity=1){
 if(r<=0)return
 const g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,color);g.addColorStop(.28,color+'75');g.addColorStop(1,color+'00')
 const a=c.globalAlpha;c.globalAlpha*=opacity
 c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.globalAlpha=a
}
function poly(c,color,edge,...v){
 c.beginPath();c.moveTo(v[0],v[1])
 for(let i=2;i<v.length;i+=2)c.lineTo(v[i],v[i+1])
 c.closePath();c.fillStyle=color;c.fill()
 if(edge){c.lineWidth=.8;c.strokeStyle=edge;c.stroke()}
}
function box(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
function disk(c,x,y,r,color){
 c.beginPath();c.arc(x,y,r,0,PI*2);c.fillStyle=color;c.fill()
}
// Each door rotates about its outside rail. Render in mirrored local coordinates.
function door(c,open){
 const theta=open*1.95, tip=43-42*cos(theta), y=-4-38*sin(theta)
 const rear=tip*.82, backY=y-19+5*open
 poly(c,'#0b101b','#839fae',43,-3,tip,y+1,tip,y+4,43,0)
 c.save()
 poly(c,grad(c,0,backY,0,-3,'#637989','#1c3040','#0d1925'),'#a6cfe7',
  35,-23,rear,backY,tip,y,43,-4)
 c.clip()
 // Inlaid copper chevrons and a glowing edge rather than a flat striped plate.
 const w=tip-43
 for(let i=0;i<3;i++){
  const x=43+w*(.12+.27*i),v=-4+(y+4)*(.12+.27*i)
  poly(c,'#ff9934',null,x,v,x+w*.16,v+(y+4)*.16,(x+w*.16)*.82+6,backY-1,x*.82+6,backY-1)
 }
 c.restore()
 poly(c,open>.3?'#b1e6ff':'#9aa8a8','#071520',rear-1,backY,tip-2,y,tip+1,y+1,rear+1,backY)
 box(c,38,-5,10,4,'#010a10');box(c,39,-5,8,1,'#c1e0e7')
}
function body(c,f){
 const {open,miss,sealed,live,t}=f
 const light=miss?'#ff492e':sealed?'#8fffd2':live?'#99dfff':'#ffac46'
 // Dark ceramic cradle and a recessed well with an elliptical induction coil.
 for(const s of [-1,1]){
  c.save();c.scale(s,1)
  poly(c,'#091019','#496274',33,13,57,13,60,23,57,27,35,27,32,23)
  for(let k=36;k<58;k+=4)box(c,k,21,2,5,'#293a42')
  c.restore()
 }
 poly(c,grad(c,0,-26,0,1,'#7d99a0','#283847','#596981'),'#92b1c5',-63,-2,-47,-26,47,-26,63,-2,58,4,-58,4)
 poly(c,'#010612','#b1b9ba',-45,-4,-36,-23,36,-23,45,-4)
 if(open>0){
  c.save();c.translate(0,-12);c.scale(1,.26)
  glow(c,0,0,47,'#9041ff',open)
  for(let i=0;i<3;i++){c.beginPath();c.arc(0,0,11+i*10,0,PI*2);c.strokeStyle='#c6dfff';c.lineWidth=2;c.stroke()}
  c.restore()
 }
 poly(c,grad(c,0,-3,0,22,'#596d7a','#192837','#0a111c','#30434c'),'#07111a',-63,-3,63,-3,63,14,56,21,-56,21,-63,14)
 box(c,-58,-2,116,1,'#c0d1d3')
 for(const s of [-1,1]){
  c.save();c.scale(s,1)
  poly(c,'#0a131e','#8ba0aa',51,-3,41,-24,47,-24,61,-3)
  for(let i=0;i<5;i++)box(c,44+i*2,-22+i*4,5,1.6,'#50637a')
  poly(c,grad(c,22,0,54,0,'#304456','#8ea5a8','#384759'),'#132233',21,1,55,1,57,12,52,17,24,17,21,13)
  box(c,25,3,20,12,'#0a1620')
  for(let j=0;j<5;j++)box(c,27+3.6*j,4,1.4,10,'#435766')
  disk(c,50,9,4.4,'#0c1420');disk(c,50,9,2.6,light)
  disk(c,50,8.5,1.1,'#ffffff')
  door(c,open);c.restore()
 }
 poly(c,'#050d15','#8599a5',-20,1,20,1,20,14,16,18,-16,18,-20,14)
 const bars=sealed?9:live?min(9,1+Math.floor(8*t/1.62)):miss?1:3
 for(let i=0;i<9;i++)box(c,-17+4*i,5,2.5,7,i<bars?light:'#283842')
 if(live||miss){
  c.save();c.globalCompositeOperation='lighter'
  for(const s of [-1,1])glow(c,s*50,9,11,light,.6)
  glow(c,0,8,24,light,sealed?.7:.2);c.restore()
 }
}
// Compact, seeded electrical branches. One draw per stroke layer, no pixel filters.
function arc(c,x,y,X,Y,seed,amount){
 const a=X-x,b=Y-y,len=Math.hypot(a,b)||1
 c.beginPath();c.moveTo(x,y)
 for(let i=1;i<15;i++){
  const u=i/15,j=sin(PI*u)*amount*(sin(i*18.75+seed)+.49*cos(i*4.9-seed*2))
  const px=x+a*u-j*b/len,py=y+b*u+j*a/len
  c.lineTo(px,py)
  if(i===9){
   c.lineTo(px+a*.09+5,py+b*.1+3);c.lineTo(px+a*.16,py+b*.16+8)
   c.moveTo(px,py)
  }
 }
 c.lineTo(X,Y)
 for(const [color,w] of [['#253fff35',7],['#366bffb5',2.6],['#abedff',.86]]){
  c.strokeStyle=color;c.lineWidth=w;c.stroke()
 }
}
function vortex(c,f,length,width){
 const {power,t,reduced}=f
 c.save();c.globalCompositeOperation='lighter';c.globalAlpha=power
 const cone=grad(c,0,-length,0,0,'#6642ff00','#7443ff1f','#6970fa38','#f4ceffbb')
 poly(c,cone,null,-17,0,-width,-length,width,-length,17,0)
 for(let i=0;i<3;i++){
  const phase=i*2*PI/3+(reduced?0:5*t)
  c.beginPath()
  for(let j=0;j<=48;j++){
   const u=j/48,x=sin(phase-u*9)*width*(.05+.57*u)
   c.lineTo(x,-length*u)
  }
  c.strokeStyle=grad(c,0,0,0,-length,'#fff4bf','#fe8f4c98','#fc713200')
  c.lineWidth=1.6;c.stroke()
 }
 if(!reduced){
  for(let i=0;i<44;i++){
   const u=1-(i*.618+t*(.6+.15*cos(i)))%1
   const a=u*9+i*2.4+t*5,r=width*(.05+.79*u)
   const x=cos(a)*r,y=-length*u+.15*r*sin(a)
   c.globalAlpha=power*sin(PI*u);c.beginPath();c.moveTo(x,y)
   c.lineTo(x+sin(a)*4,y+3+6*(i%3===0))
   c.strokeStyle=i%3?'#95ccff':'#ffab47';c.lineWidth=i%2?1:1.7;c.stroke()
  }
  c.globalAlpha=power
  for(const s of [-1,1]){
   const seed=Math.floor(t*14)*2+s
   arc(c,s*22,0,s*width*(.41+.22*sin(t*9+s)),-length*(.48+.12*cos(t*7+s)),seed,6)
  }
 }
 glow(c,0,-6,88,'#8b36ff',.8)
 glow(c,0,-7,42,'#ff99ee',1)
 c.restore()
}
export function deploy(c,g,w,h,foot,zoom=1){
 const f=trapFrame(g),{fly,miss,sealed,reduced,t,power}=f
 const x=mix(41,foot?.x??w*.5,fly),floor=foot?.y??h*.8
 const y=mix(h-86,floor,fly)-(reduced?0:sin(PI*fly)*h*.18)
 const scale=min(1.58,max(.74,min(w,h)/340))*mix(1.17,1,fly)*zoom
 c.save();c.lineCap='round';c.lineJoin='round'
 c.translate(x,y)
 c.save();c.translate(0,(floor-y)*fly+23*scale);c.scale(1,.19)
 glow(c,0,0,113*scale,'#000000',.95)
 if(power>0)glow(c,0,0,130*scale,'#5b74ff',.52*power)
 c.restore()
 if(!reduced)c.rotate(-.35*(1-fly)+.27*sin(fly*PI*2))
 c.scale(scale,scale)
 if(!reduced&&f.live&&t<.16)c.translate(0,-3*sin(PI*t/.16))
 body(c,f)
 if(power>0){
  c.save();c.translate(0,-13)
  vortex(c,f,min(h*.7,645)/scale,min(w*.42,265)/scale)
  c.globalCompositeOperation='lighter';c.globalAlpha=power
  if(!reduced){
   for(let s of [-1,1]){
    const seed=Math.floor(16*t)*1.7+s
    arc(c,s*40,6,s*(86+18*cos(seed)),38,seed,6)
    arc(c,s*42,3,s*56,-24+7*sin(seed),seed*.9,3)
   }
  }
  c.scale(1,.095)
  glow(c,0,0,131,'#5799ff',.95);glow(c,0,0,66,'#fbfcff',1)
  c.restore()
 }
 if(miss)glow(c,0,9,46,'#ff3717',.44)
 if(sealed&&!reduced){
  const u=clamp((t-SEAL)/(CAPTURE-SEAL))
  c.globalCompositeOperation='lighter';c.globalAlpha=1-u
  c.scale(1,.24);c.beginPath();c.arc(0,0,53+108*u,0,PI*2)
  c.lineWidth=3;c.strokeStyle='#81ffe6';c.stroke()
 }
 c.restore()
}
