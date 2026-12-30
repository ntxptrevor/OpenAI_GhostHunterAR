import {midFX} from './midfx.js'
import {stream} from './stream.js'
import {emitter} from './gear.js'
// The optical layer is drawn in CSS pixels. The shutter and the live HUD use the same frame.
import {clamp,mix} from './hunt.js'
const {PI,sin,cos,abs,min,max,hypot}=Math,TAU=PI*2
const ice='#78f5ff',hot='#ff642c',white='#f2ffff'
const fract=x=>x-Math.floor(x)
const ease=x=>{x=clamp(x);return x*x*(3-2*x)}
const seeds=Array.from({length:100},(_,i)=>fract(sin(1.238+i*7.23)*8364.446))
function stroke(c,color,width=1){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
function line(c,x1,y1,x2,y2,color,width=1){
 c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);stroke(c,color,width)
}
function face(c,points,color,border){
 c.beginPath();c.moveTo(points[0],points[1])
 for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
 c.closePath();c.fillStyle=color;c.fill()
 if(border)stroke(c,border)
}
function ring(c,x,y,r,a,b,color,width){
 c.beginPath();c.arc(x,y,r,a,b);stroke(c,color,width)
}
function glow(c,x,y,r,color,alpha=1){
 if(r<.1)return
 const g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,color);g.addColorStop(.26,color+'6b');g.addColorStop(1,color+'00')
 const a=c.globalAlpha
 c.globalAlpha*=alpha;c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.globalAlpha=a
}
function sparks(c,t,x,y,r,color,count=21){
 c.save();c.translate(x,y)
 for(let i=0;i<count;i++){
  const phase=fract(seeds[i]+t*(2+seeds[i+42]))
  const a=i*2.4+seeds[i+2]*.34,d=r*(.42+.58*seeds[38+i])*phase
  c.globalAlpha=1-phase
  const h=d*sin(a)+r*phase*phase*.25
  line(c,d*cos(a),h,(d+7)*cos(a),h+7*sin(a),i%3?color:'#ffffca',1+seeds[i])
 }
 c.restore()
}
function chevron(c,angle,d,t,color){
 c.save();c.rotate(angle);c.translate(d+sin(t*6)*3,0)
 for(let i=0;i<2;i++){
  c.beginPath();c.moveTo(-9,-9);c.lineTo(0,0);c.lineTo(-9,9)
  stroke(c,'#071214bb',5);stroke(c,color,2.7);c.translate(-10,0)
 }
 c.restore()
}
function sight(c,g,p,w,h,opts){
 const x=w*.5,y=h*.46,sweep=g.state==='sweep',stun=g.state==='stun'
 const r=clamp(min(w,h)*(sweep?.113:.082),24,sweep?60:42)
 const locked=stun&&g.lock,signal=sweep&&g.canSample,charging=g.state==='hunt'&&opts.firing&&opts.hit
 const aligned=signal&&abs(g.offset)<(g.quick?15:10)
 const tint=locked||aligned?ice:stun||signal||charging?hot:white
 c.save();c.translate(x,y)
 if(signal&&!aligned){
  chevron(c,g.offset>0?0:PI,min(max(r+35,abs(g.offset)*3.7),w*.5-80),g.time,hot)
 }else if(!sweep&&p&&!p.rush&&g.state!=='peek'&&!locked){
  const dx=p.x-x,dy=p.y-y
  if(hypot(dx,dy)>max(r+22,p.size*(stun?.125:.24)))
   chevron(c,Math.atan2(dy,dx),r+34,g.time,hot)
 }
 // Dark under-strokes keep the sight visible against both white walls and the practice hall.
 c.beginPath()
 for(let j=0;j<4;j++){
  const a=j*PI/2
  c.moveTo(cos(a+.31)*r,sin(a+.31)*r);c.arc(0,0,r,a+.31,a+PI/2-.31)
  c.moveTo(cos(a)*(r-6),sin(a)*(r-6));c.lineTo(cos(a)*(r+8),sin(a)*(r+8))
 }
 stroke(c,'#061015a8',3.6);stroke(c,tint,1.6)
 ring(c,0,0,r-6,0,TAU,'#cdfff74f',1)
 if(sweep){
  const sweepAngle=g.time*1.6
  for(let i=0;i<28;i++){
   const a=i*TAU/28,len=i%7===0?7:3
   line(c,(r+13)*cos(a),(r+13)*sin(a),(r+13+len)*cos(a),(r+13+len)*sin(a),'#d4f5ef88',1)
  }
  ring(c,0,0,r+13,sweepAngle,sweepAngle+.36,tint,2)
  if(g.time-g.lastFound<.65){
   const k=(g.time-g.lastFound)/.65
   c.save();c.globalAlpha=1-k;ring(c,0,0,r*(1+1.1*k),0,TAU,ice,3);c.restore()
  }
 }
 const amount=sweep?g.focus:stun?clamp(g.left/8):g.charge
 if(amount>0){
  ring(c,0,0,r+6,-PI/2,-PI/2+TAU*amount,'#061315cc',6)
  ring(c,0,0,r+6,-PI/2,-PI/2+TAU*amount,stun&&g.left<2?hot:stun||sweep?ice:hot,3.3)
 }
 ring(c,0,0,2,0,TAU,'#061315cc',5);ring(c,0,0,1.5,0,TAU,tint,2.5)
 if(charging)for(let i=0;i<4;i++){
  const a=(i+.5)*PI/2
  line(c,10*cos(a),10*sin(a),18*cos(a),18*sin(a),white,2)
 }
 c.restore()
}
function haunt(c,g,p,w,h,boss){
 const {x,y,size:s}=p,t=g.time
 if(s<4||x<-s||x>w+s||y<-s||y>h+s)return
 const fire=boss&&!p.stun,light=p.skin?.color&&!p.stun?p.skin.color:fire?'#ff5520':p.stun?ice:['#75e8f9','#ab8bff','#8dffd1'][p.variant%3]||ice
 c.save()
 if(p.clip){c.beginPath();c.rect(p.clip,0,p.side*w,h);c.clip()}
 c.globalCompositeOperation='lighter'
 // Slow drifting embers with coherent trajectories, including flares on the player's hands.
 for(let i=0;i<(fire?64:31);i++){
  const u=fract(seeds[i]+t*(.13+.15*seeds[i+17]))
  const xx=x+(i%2?1:-1)*s*(.065+seeds[i+9]*.20+.044*sin(8*u+i))
  const yy=y+s*(.5-u)
  c.globalAlpha=sin(u*PI)*.83
  line(c,xx,yy,xx+sin(t+i)*1.4,yy+1.5+seeds[i+3]*(fire?9:3),light,.7+seeds[i+1])
  if(i%5===0)glow(c,xx,yy,7,light,.38)
 }
 c.globalAlpha=1
 if(fire){
  const faceY=y-s*.32
  for(const hand of p.hands||[]){
   if(!hand||!Number.isFinite(hand.x)||!Number.isFinite(hand.y))continue
   const radius=clamp(s*.12,16,85)
   glow(c,hand.x,hand.y,radius*1.7,'#ff4511',.65)
   glow(c,hand.x,hand.y,radius*.46,'#ffb350',.85)
   sparks(c,t*.55,hand.x,hand.y,radius,hot,12)
  }
  c.save();c.translate(x,faceY);c.rotate(p.roll||0)
  // Ember halo and a serrated crown flare with the tracked head.
  const a=clamp(s*.19,24,195)
  for(let side of [-1,1]){
   glow(c,side*a*.77,-a*.28,a*.82,'#ff4c0b',.25)
   for(let i=0;i<5;i++){
    const k=.59+i*.09,v=sin(t*3+side+i*3.2)*.06
    c.beginPath();c.moveTo(side*a*k,a*.25)
    c.quadraticCurveTo(side*a*(k+.41),-a*.45,side*a*(k+v),-a*(1.19-i*.14+v))
    stroke(c,'#ff471420',5);stroke(c,'#ff9d5188',1)
   }
  }
  c.restore()
 }
 if(p.stun&&!p.sink){
  for(let k=0;k<3;k++){
   const yy=y+s*(-.21+k*.22+.035*sin(t*5+k))
   c.beginPath()
   for(let i=0;i<=38;i++){
    const a=PI*i/38
    c.lineTo(x+s*(.26*cos(a)+.009*sin(t*41+i*10)),yy+s*(.05*sin(a)+.009*cos(i*6.7+t*37)))
   }
   stroke(c,'#258bff68',6);stroke(c,'#9ceeff',1.5)
  }
 }
 c.restore()
}
// Dual hinged lids, spring rail, ribbed tread and pressure lamps in perspective.
function unit(c,open,red){
 const slit=32*open
 c.fillStyle='#090d12'
 for(let s of [-1,1])c.fillRect(s*44-8,10,16,13)
 face(c,[-62,3,-49,-20,49,-20,62,3,62,16,57,20,-57,20,-62,16],'#0c171e','#769298')
 face(c,[-61,2,61,2,61,15,-61,15],'#26383d','#688186')
 face(c,[-50,-18,50,-18,56,1,-56,1],'#050e15','#c1d4ce')
 if(open>.02){
  c.fillStyle=red?'#ff5730':ice
  c.fillRect(-slit,-13,slit*2,13)
 }
 for(let side of [-1,1]){
  c.save();c.scale(side,1)
  face(c,[39,-16,47,-16,54,1,47,1],'#71909a','#172427')
  const a=1+open*48,b=-1-open*32,d=39+open*2
  c.save()
  face(c,[a,b,a*.86,b-17,d,-18,46,0],'#f7a72d','#050b0d')
  c.clip();c.fillStyle='#10181c';c.rotate(.57)
  for(let i=-55;i<70;i+=12)c.fillRect(i,-94,6,158)
  c.restore()
  line(c,a,b,46,0,'#ffdda3',1.2)
  c.fillStyle='#081014';c.fillRect(27,5,27,8)
  for(let i=0;i<6;i++)line(c,30+i*4,7,29+i*4,11,'#728282',1.7)
  c.fillStyle='#9eacb1';c.fillRect(57,7,2,3)
  c.restore()
 }
 c.fillStyle='#050b0f';c.fillRect(-20,4,40,10)
 for(let j=0;j<7;j++){
  c.fillStyle=red?'#ff4925':j<5?ice:'#ffad47';c.fillRect(-16+j*5,7,3,4)
 }
}
function deploy(c,g,w,h,foot){
 const live=g.state==='trap',age=live?g.age:g.shot.age,fail=!live&&age>=.55
 const phase=live?1:clamp(age/.55)*(1-ease((age-.95)/.45))
 const x=mix(41,foot?.x??w*.5,phase),floor=foot?.y??h*.8,y=mix(h-86,floor,phase)-sin(PI*phase)*h*.18
 const scale=clamp(min(w,h)/365,.74,1.44)*mix(1.24,1,phase)
 const open=live?ease(age/.18)*(1-ease((age-1.67)/.24)):fail?.43*sin(PI*clamp((age-.55)/.4)):0
 c.save()
 c.translate(x,y)
 c.save();c.translate(0,(floor-y)*phase+21*scale);c.scale(1,.19)
 glow(c,0,0,111*scale,'#000000',.85);c.restore()
 if(live&&open>0){
  const length=min(h*.68,655)*open
  const width=min(w*.41,245)*open
  c.save();c.globalCompositeOperation='lighter';c.globalAlpha=open
  const beam=c.createLinearGradient(0,-length,0,0)
  beam.addColorStop(0,'#2295ff00');beam.addColorStop(.55,'#48c5ff35');beam.addColorStop(1,'#82fffec4')
  face(c,[-28,0,-width,-length,width,-length,28,0],beam)
  for(let i=0;i<8;i++){
   const dx=width*(i/3.5-1)
   line(c,dx*.11,0,dx,-length,beam,1.7)
  }
  for(let i=0;i<49;i++){
   const u=1-fract(i*.217+age*(.81+.4*seeds[i]))
   const a=u*9+tween(i,age),radius=width*(.09+.7*u)
   const px=cos(a)*radius,py=-length*u+sin(a)*radius*.15
   c.globalAlpha=open*sin(PI*u)
   line(c,px,py,px+sin(a)*9,py+11,ice,2)
  }
  c.globalAlpha=open
  glow(c,0,-13,102*scale,'#17bbff',.9);glow(c,0,-13,48*scale,'#e5ffff')
  c.restore()
 }
 c.rotate(-.4*(1-phase)+.29*sin(phase*TAU))
 c.scale(scale,scale)
 unit(c,open,fail)
 c.globalCompositeOperation='lighter'
 if(fail)glow(c,0,1,62,'#ff3919',.54)
 if(open>.1&&!fail)glow(c,0,-10,56,ice,open*.78)
 if(live&&age>1.81){
  const q=clamp((age-1.81)/.44)
  c.globalAlpha=1-q
  glow(c,0,-5,85,ice,.7)
  c.scale(1,.25);ring(c,0,0,60+140*q,0,TAU,ice,4)
 }
 c.restore()
}
function tween(i,t){return i*2.4+t*6}
export function drawFX(c,g,p,w,h,opts={}){
 c.save();c.lineCap='round';c.lineJoin='round'
 if(p?.mid)midFX(c,p,w,h,opts.reduced)
 if(p)haunt(c,g,p,w,h,opts.boss)
 if(g.run&&g.state==='hunt')threat(c,g.run,p,w,h,g.time)
 if(!opts.duo&&(g.state==='hunt'||g.state==='stun')){
  const m=emitter(c,w,h,g.time,1,w*.5,h*.46,opts.firing)
  if(opts.firing&&g.state==='hunt')stream(c,g.time,m,w*.5,h*.46,{hit:opts.hit})
 }
 if((g.shot||g.state==='trap')&&(!opts.duo||opts.foot))deploy(c,g,w,h,opts.foot)
 if(!opts.duo&&g.state!=='trap'&&g.state!=='won')sight(c,g,p,w,h,opts)
 c.restore()
}

function threat(c,run,p,w,h,t){
 if(!run.warning&&!run.strike)return
 const block=run.strike?run.blocked:run.guard>=.56
 const color=block?ice:'#ff4325',r=min(42,max(24,min(w,h)*.082))
 const x=w*.5,y=h*.46,q=run.warning||1-run.strike/.49
 c.save()
 c.globalCompositeOperation='lighter'
 if(run.warning){
  ring(c,x,y,r+15,-PI/2,TAU*q-PI/2,color,2.7)
  for(let j=0;j<8;j++){
   const a=TAU*j/8+t*.5,k=r+16+39*(1-q)
   line(c,x+cos(a)*k,y+sin(a)*k,x+cos(a)*(k+7),y+sin(a)*(k+7),color,2)
  }
 }else{
  const haze=c.createRadialGradient(x,y,min(w,h)*.25,x,y,hypot(w,h)*.6)
  haze.addColorStop(0,color+'00');haze.addColorStop(1,color+'ba')
  c.globalAlpha=1-q;c.fillStyle=haze;c.fillRect(0,0,w,h)
  sparks(c,t,x,y,r*1.7,color,30)
  ring(c,x,y,r*(1+q*2),0,TAU,color,3)
 }
 if(p?.size>0){
  const s=p.size,u=p.x,v=p.y,k=run.index
  if(k===8||k===7||k===1){
   const laser=k===8
   for(const sign of laser?[-1,1]:[0]){
    const ox=u+s*(sign*.045+.1*sin(p.spin)),oy=v-s*(laser?.218:.064)
    glow(c,ox,oy,s*.103*q,color,.8)
    if(run.warning){
     c.setLineDash([3,7]);line(c,ox,oy,x,y,color+'9a',1.4);c.setLineDash([])
    }else{
     const ex=x+sign*(block?r:6),ey=block?y-r:y
     for(const [width,ink] of [[23,color+'37'],[9,color],[3,white]])line(c,ox,oy,ex,ey,ink,width)
     if(block)line(c,ex,ey,x+sign*w*.64,y-h*.3,ice,4)
     glow(c,ex,ey,54,color)
    }
   }
  }else if(k===5){
   for(let j=-2;j<=2;j++){
    const f=run.warning?0:q
    const px=mix(u+s*j*.197,x+j*13,f),py=mix(v-s*.15,y,f)-s*.13*sin(PI*f)
    glow(c,px,py,36+q*18,color);glow(c,px,py,12,'#fff7c4')
   }
  }else if(k===3){
   for(let j=0;j<8;j++){
    const a=j*PI/4+t*.3
    line(c,u,v,u+s*q*.5*cos(a),v+s*q*.5*sin(a),color+'8e',1.3)
   }
   for(let j=1;j<4;j++)ring(c,u,v,s*q*.15*j,0,TAU,color+'88',1.2)
  }else{
   ring(c,u,v,s*(.24+q*.16),0,TAU,color+'9f',2.5)
   glow(c,u,v-s*.17,s*.3,color,q*.57)
  }
 }
 c.restore()
}
