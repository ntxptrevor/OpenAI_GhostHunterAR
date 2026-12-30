import {stream} from './stream.js'
import {emitter} from './gear.js'
// Local dual-player optical effects. All coordinates here are CSS pixels.
const {PI,sin,cos,abs,hypot,min,max,pow}=Math, TAU=2*PI
const players=[
 {label:'P1',color:'#66f4ff',ion:'#168bff',edge:'#0c2d42',origin:.12,side:-1},
 {label:'P2',color:'#ff8b47',ion:'#ff3a13',edge:'#451b10',origin:.88,side:1}
]
const clamp=(v,lo=0,hi=1)=>min(hi,max(lo,v))
const ease=v=>{v=clamp(v);return v*v*(3-2*v)}
const fract=v=>v-Math.floor(v)
// Reuse the same spray pattern across frames to avoid random high-frequency flicker.
const seed=Array.from({length:160},(_,i)=>fract(sin(48.12*i+4.42)*75821.738))
function stroke(c,color,width){c.lineWidth=width;c.strokeStyle=color;c.stroke()}
function segment(c,x,y,x2,y2,color,width){
 c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);stroke(c,color,width)
}
function ellipse(c,x,y,rx,ry,angle,color,width){
 c.beginPath();c.ellipse(x,y,rx,ry,angle,0,TAU);stroke(c,color,width)
}
function flare(c,x,y,r,color,opacity=1){
 if(r<=.01||opacity<=0)return
 const alpha=c.globalAlpha
 const wash=c.createRadialGradient(x,y,0,x,y,r)
 wash.addColorStop(0,color);wash.addColorStop(.24,color+'8a');wash.addColorStop(1,color+'00')
 c.fillStyle=wash;c.globalAlpha=alpha*opacity;c.fillRect(x-r,y-r,2*r,2*r);c.globalAlpha=alpha
}
// Use the intersection if the two live segments cross. For parallel beams on
// the same target, the energy coalesces between the two impact points.
function junction(a,b,w,h){
 const dx=a.x-.12,dy=a.y-.92,ex=b.x-.88,ey=b.y-.92
 const det=dx*ey-dy*ex
 if(Math.abs(det)>1e-5){
  const u=.76*ey/det,v=.76*dy/det
  if(u>=0&&u<=1&&v>=0&&v<=1)return [(.12+dx*u)*w,(.92+dy*u)*h]
 }
 return [(a.x+b.x)*w*.5,(a.y+b.y)*h*.5]
}
function synergy(c,t,x,y,scale){
 c.save();c.translate(x,y);c.scale(scale,scale);c.globalCompositeOperation='lighter'
 flare(c,0,0,86,'#a76bff',.54);flare(c,0,0,26,'#fff4c2',.92)
 for(let i=0;i<3;i++){
  const angle=t*1.7+PI*i/3,rx=34+3*sin(t*4+i),ry=11
  ellipse(c,0,0,rx,ry,angle,'#b394ff7b',3)
  ellipse(c,0,0,rx,ry,angle,'#fff8c3',.9)
  const a=t*5+i*2.4
  flare(c,rx*cos(a)*cos(angle)-ry*sin(a)*sin(angle),rx*cos(a)*sin(angle)+ry*sin(a)*cos(angle),7,i===2?'#fff8c3':players[i].color)
 }
 for(let i=0;i<18;i++){
  const q=fract(t*.87+seed[i]),r=72*(1-q)+5,a=i*2.4+q*q*2
  c.globalAlpha=sin(q*PI)*.85
  segment(c,r*cos(a),r*sin(a),(r+5)*cos(a-.12),(r+5)*sin(a-.12),players[i%2].color,1.5)
 }
 c.restore()
}
function sight(c,b,p,w,h,joined){
 const x=b.x*w,y=b.y*h,side=p.side,r=b.fire&&b.hit?14:18,angle=side<0?0:PI
 c.save();c.translate(x,y)
 // Opposed brackets and offset tags let both players see their aim at an overlap.
 c.beginPath()
 for(let i=0;i<4;i++){
  const a=i*PI/2+angle
  const radius=joined?(i===0||i===3?r+5:r):r
  if(joined&&i!==1&&i!==2)continue
  c.moveTo(cos(a+.21)*radius,sin(a+.21)*radius)
  c.arc(0,0,radius,a+.21,a+PI*.5-.21)
  c.moveTo(cos(a)*(radius-4),sin(a)*(radius-4));c.lineTo(cos(a)*(radius+4),sin(a)*(radius+4))
 }
 stroke(c,'#06141bca',4.5);stroke(c,p.color,2)
 if(!joined){
  segment(c,-4,0,4,0,p.color,2);segment(c,0,-4,0,4,p.color,2)
 }
 const tagX=clamp(x+side*30,16,w-16)-x,tagY=clamp(y+side*23,12,h-12)-y
 c.translate(tagX,tagY)
 c.fillStyle=b.fire&&b.hit?p.color:p.edge
 c.beginPath();c.moveTo(-14,-9);c.lineTo(10,-9);c.lineTo(14,-5);c.lineTo(14,9);c.lineTo(-10,9);c.lineTo(-14,5);c.closePath();c.fill()
 stroke(c,p.color,1)
 c.font='bold 12px Mono, monospace';c.textBaseline='middle';c.textAlign='center'
 c.fillStyle=b.fire&&b.hit?'#041114':p.color;c.fillText(p.label,0,.6)
 c.restore()
}
// A dark rim, lit underside and hot center give each rolling cloud lobe volume.
function lobe(c,x,y,r,heat,opacity){
 if(r<=.01||opacity<=0)return
 const prev=c.globalAlpha
 c.globalAlpha*=opacity
 const g=c.createRadialGradient(x-r*.15,y+r*.34,.01*r,x,y,r)
 g.addColorStop(0,heat>.61?'#fff6c0':heat>.3?'#ffab4f':'#af6851')
 g.addColorStop(.34,heat>.61?'#ffc147':heat>.3?'#e55d25':'#754639')
 g.addColorStop(.71,heat>.61?'#f0601d':heat>.3?'#9c351e':'#452d32')
 g.addColorStop(.94,heat>.61?'#9e3315c4':'#30242eaa')
 g.addColorStop(1,'#201b2000')
 c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
 c.globalAlpha=prev
}
function detonation(c,blast,w,h){
 const t=blast.age
 if(!(t>=0&&t<2))return
 const x=w*blast.x,y=h*blast.y
 const u=min(w,h)*.003
 const rise=1-pow(1-clamp(t/1.45),2),size=1-pow(1-clamp(t/.75),3)
 const strength=1-ease((t-1.42)/.58)
 const height=min(120,y/u*.79)*rise,rx=89*size+14*rise
 c.save();c.translate(x,y);c.scale(u,u)
 c.globalAlpha=strength
 c.save();c.globalCompositeOperation='lighter'
 flare(c,0,0,118+50*size,'#ff611f',.85*(1-ease(t/1.18)))
 // One smooth pressure front, plus a trailing ripple hugging the ground.
 for(let j=0;j<2;j++){
  const q=clamp((t-j*.13)/1.22)
  if(q<=0||q>=1)continue
  const r=235*(1-pow(1-q,2))
  c.globalAlpha=strength*pow(1-q,1.4)
  ellipse(c,0,0,r,r*.31,-.018,'#ff692e7a',10)
  ellipse(c,0,0,r,r*.31,-.018,'#fff4b1',2.6)
 }
 c.restore()
 // Ground plume and the rising column.
 for(let i=0;i<18;i++){
  const a=i*2.4
  lobe(c,cos(a)*size*88,sin(a)*size*14,seed[i]*14+size*12,.78-t*.46,.62*size)
 }
 for(let i=0;i<17;i++){
  const v=fract(seed[i]+t*.47),a=i*2.4+t*2.1
  const width=(.48+1.3*abs(v-.55))*size*19
  lobe(c,cos(a)*width,-v*height,width*(1+.52*seed[i+5]),1-t*.34+seed[i+4]*.22,.89*size)
 }
 // Rolling mushroom cap. The hot torus cools first at its outer edge.
 const top=-height
 lobe(c,0,top-.08*rx,.68*rx,1.21-t*.49,.99)
 for(let i=0;i<22;i++){
  const v=i/21,a=v*PI,turn=t*2.2+i*2.4
  const px=cos(a)*rx*.76,py=top-sin(a)*rx*.27+cos(turn)*rx*.045
  const r=rx*(.18+.14*seed[i+20]+.04*sin(turn))
  lobe(c,px,py,r,1.08+seed[i+2]*.18-t*.57,.97)
 }
 for(let i=0;i<14;i++){
  const a=i*2.4+t*.5
  lobe(c,cos(a)*rx*.81,top+rx*(.09+.1*sin(a)),rx*(.15+.07*seed[i]),1.22-t*.52,.95)
 }
 c.save();c.globalCompositeOperation='lighter'
 const q=clamp(t/.64)
 flare(c,0,-height*.4,71*size,'#ff682c',1-ease((t-.61)/.91))
 flare(c,0,top+rx*.1,rx*.66,'#ffba46',.61*(1-ease(t/1.55)))
 if(t<.64)flare(c,0,0,8+74*ease(q),'#fff4b9',1-q)
 if(t>.29){
  const ringAge=clamp((t-.29)/1.25)
  c.globalAlpha=strength*sin(ringAge*PI)*.79
  ellipse(c,0,top+rx*.16,rx*(.91+.34*ringAge),rx*.17,-.043,'#ffde9299',1.5)
 }
 for(let i=0;i<63;i++){
  const time=t*(.6+.9*seed[i+12])
  if(time>=1.5)continue
  const a=i*2.4,speed=78+seed[i]*141
  const dx=cos(a)*speed,dy=-(.56+.62*abs(sin(a)))*speed
  const px=dx*time,py=dy*time+112*time*time
  c.globalAlpha=strength*(1-time/1.5)
  segment(c,px,py,px-dx*.032,py-(dy+224*time)*.032,i%3?'#ff9532':'#fff1a5',.5+seed[i+1])
 }
 c.restore();c.restore()
}
export function drawDuo(c,s,w,h){
 if(!s?.lasers||s.lasers.length<2||w<=0||h<=0)return
 const [a,b]=s.lasers,t=s.time||0
 c.save();c.lineCap='round';c.lineJoin='round'
 for(let i=0;i<2;i++){
  const b=s.lasers[i],local=s.role==null||s.role==='both'||i===s.role
  const muzzle=local?emitter(c,w,h,t,i,b.x*w,b.y*h,b.fire,true):{x:w*players[i].origin,y:h*.92}
  if(b.fire)stream(c,t,muzzle,b.x*w,b.y*h,{hit:b.hit,player:i,duo:true,boost:s.boost})
 }
 if(s.boost){
  const [x,y]=junction(a,b,w,h)
  synergy(c,t,x,y,clamp(min(w,h)/390,.75,1.45))
 }
 if(s.blast)detonation(c,s.blast,w,h)
 const joined=hypot((a.x-b.x)*w,(a.y-b.y)*h)<16
 sight(c,a,players[0],w,h,joined);sight(c,b,players[1],w,h,joined)
 c.restore()
}
