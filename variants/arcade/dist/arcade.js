// Shared attack timeline. Step once on the authority, render from the snapshot on each client.
const {PI, min, max, sin, cos, hypot}=Math
const tau=2*PI
const clamp=(v,lo=0,hi=1)=>min(hi,max(lo,v))
const cyan='#73fff2',red='#ff385f',amber='#ff9147',ink='#041019',white='#f6f9ed'
const pad=v=>String(v).padStart(2,'0')
const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')

export function danger(s,dt,look,onHit){
 if(!s||!look)return
 const bite=look.name==='Blue Maw',boss=!bite&&!!look.final, round=max(1,Number(look.number||look.level)||1)
 const level=clamp((round-1)/max(1,(look.count||6)-2))
 // The arena already resolves standard attacks for both players.
 s.bite=0
 if(s.state!=='hunt'||s.blast||s.inhibit||(!boss&&!bite&&Array.isArray(s.life))||look.intro>0){
  s.danger=null
  return
 }
 let d=s.danger
 if(!d||d.round!==round||d.boss!==boss||d.bite!==bite||s.time-d.last>.8||s.age<d.lastAge){
  d=s.danger={round,boss,bite,phase:'watch',age:0,wait:boss?.95:bite?.6:6.1-level*2.6,
   windup:boss?1.8:bite?1.6:2.2-level*.55,damage:boss?25:bite?20:8+Math.round(level*8),
   safe:false,evade:0,serial:0}
 }
 d.last=s.time;d.lastAge=s.age
 if(!(dt>0)||!Number.isFinite(dt)){
  s.bite=d.lunge||0
  return
 }
 s.bite=d.lunge=0
 // Never resolve an unseen attack by jumping directly from idle to impact after a stall.
 const step=min(.25,dt)
 const visible=s.tracked!==false
 const escaping=!visible||!!s.offTarget
 if(d.phase==='watch'){
  if(!visible)return
  d.age+=step
  if(d.age>=d.wait&&!escaping){
   d.phase='warn';d.age=0;d.evade=0;d.safe=false;d.serial++
  }
  return
 }
 d.age+=step
 if(d.phase==='warn'){
  // A deliberate break in aim commits the escape. A tracking glitch of a
  // frame or two does not force another attack or damage the player.
  d.evade=escaping?d.evade+step:0
  if(d.evade>=.16)d.safe=true
  if(bite)s.bite=d.lunge=.38*clamp(1-(d.windup-d.age)/.82)**2
  if(d.age>=d.windup){d.phase='fire';d.age=0}
  return
 }
 if(d.phase==='fire'){
  // Last-moment evasion remains valid through the projectile's flight.
  if(escaping)d.safe=true
  const flight=boss?.21:.15
  if(bite)s.bite=d.lunge=d.safe?.38*(1-clamp(d.age/flight)):.38+.62*clamp(d.age/flight)
  if(d.age>=flight){
   d.phase=d.safe?'miss':'hit';d.age=0
   if(!d.safe)onHit?.(d.damage)
  }
  return
 }
 if(bite&&d.phase==='hit'){
  const retreat=clamp(d.age/.65)
  s.bite=d.lunge=1-retreat*retreat*(3-2*retreat)
 }
 if(d.age>=.98){
  d.phase='watch';d.age=0;d.wait=boss?2.65:bite?3.55:6.8-2.6*level
  d.safe=false;d.evade=0
 }
}

function line(c,x,y,X,Y,color,width){
 c.strokeStyle=color;c.lineWidth=width
 c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()
}
function glow(c,x,y,r,color){
 if(r<=0)return
 const g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,color);g.addColorStop(.2,color+'91');g.addColorStop(1,color+'00')
 c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
}
function plate(c,x,y,w,h,fill,trim){
 c.beginPath();c.moveTo(x+7,y);c.lineTo(x+w,y);c.lineTo(x+w,y+h-7)
 c.lineTo(x+w-7,y+h);c.lineTo(x,y+h);c.lineTo(x,y+7);c.closePath()
 c.fillStyle=fill;c.fill()
 c.strokeStyle=trim;c.lineWidth=1;c.stroke()
}
function text(c,str,x,y,font,color,width,align='center'){
 c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.font=font
 c.fillText(str,x,y,width)
}
function bar(c,x,y,w,h,health,base){
 const pct=clamp((Number(health)||0)/100)
 c.fillStyle='#29383f';c.fillRect(x,y,w,h)
 c.fillStyle=pct<=.25?red:base;c.fillRect(x,y,pct*w,h)
 c.fillStyle=ink
 for(let j=1;j<10;j++)c.fillRect(x+w*j/10-1,y,1.5,h)
}

// Read screen insets from the actual controls, not from the camera's pixel ratio.
// Avoid per-frame layout reads while the view, dimensions and mode are unchanged.
let layout
function dock(w,h,duo){
 if(layout&&layout.w===w&&layout.h===h&&layout.duo===duo)return layout
 const short=h<=540&&w>h
 const el=globalThis.document?.querySelector?.(duo?'#duoHud':'.meters')
 const meters=el?.getBoundingClientRect?.()
 const top=meters?.height>0?meters.bottom:(short?54:duo?118:w<=820?142:98)
 let width=min(256,w*.47),y=top+9,x=w*.5-width*.5
 if(w<=720||w/h<1){
  const radar=globalThis.document?.querySelector?.('#mapButton:not(.large)')?.getBoundingClientRect?.()
  const left=radar?.right||min(139,max(105,h*.138+15))
  width=min(235,max(144,w-left-28));x=w-width-14
 }else if(short){
  width=min(230,w*.31);x=w-width-18;y=max(65,top+5)
 }
 return layout={x,y,w,h,width,duo}
}
function readout(c,s,w,h,look){
 const duo=Array.isArray(s.life)
 const {x,y,width}=dock(w,h,duo)
 const d=s.danger
 const accent=look.final?'#ff6681':amber
 const damage=d?.phase==='hit'&&d.age<.55
 c.save();c.translate(Math.round(x),Math.round(y))
 plate(c,0,0,width,45,damage?'#4c0c20ec':'#020b12dc',damage?red:'#83abae6b')
 line(c,7,1,46,1,accent,2)
 const round=look.number||look.level||1
 const label=pad(round)+'/'+pad(max(round,look.count||1))
 text(c,label,10,13,'bold 13px Mono,monospace',accent,44,'left')
 text(c,String(look.name||'Wailer').toUpperCase(),width-9,13,'700 17px Cond,sans-serif',white,width-65,'right')
 if(duo){
  const bw=(width-53)/2
  for(const i of [0,1]){
   const xx=9+i*(bw+19)
   text(c,'P'+(i+1),xx,32,'12px Mono,monospace',i?amber:cyan,15,'left')
   bar(c,xx+17,29,bw,6,s.life[i],i?amber:cyan)
  }
 }else{
  const hp=clamp(Math.ceil(s.health??100),0,100)
  text(c,hp+' HP',10,32,'12px Mono,monospace',hp<=25?red:cyan,44,'left')
  bar(c,60,29,width-70,6,hp,cyan)
 }
 c.restore()
}
function intro(c,w,h,look){
 const alpha=clamp(look.intro||0)
 if(!alpha)return
 const box=min(w*.78,362,h*.66)
 const size=clamp(box*.148,26,48)
 const y=h*.565
 const tint=look.final?'#ff4268':'#ff8439'
 const name=String(look.name||'Wailer').toUpperCase()
 c.save()
 c.translate(w/2,y);c.globalAlpha=alpha
 if(!reduced?.matches)c.translate(0,10*(1-alpha))
 plate(c,-box/2,-size*.71,box,size*1.65,'#040a15e6',tint+'99')
 text(c,look.final?'FINAL BOSS':'ROUND '+pad(look.number||look.level||1),0,-size*.36,'bold 13px Mono,monospace',tint,box-26)
 c.transform(1,0,-.09,1,0,0)
 const face=size+'px Title,Impact,sans-serif'
 text(c,name,2,.34*size+2,face,'#a11c4f',box-24)
 text(c,name,-1,.34*size,face,white,box-24)
 c.restore()
}

function laser(c,ax,ay,bx,by,t,strength){
 const dx=bx-ax,dy=by-ay,L=hypot(dx,dy)
 if(L<.01)return
 c.save();c.translate(ax,ay);c.rotate(Math.atan2(dy,dx))
 c.globalCompositeOperation='lighter'
 const width=6+strength*5
 for(const [k,color] of [[2.4,'#ff052628'],[1,'#ff1f5075'],[.46,'#fc355c'],[.15,'#fff7e0']]){
  c.fillStyle=color;c.beginPath();c.moveTo(0,-k*2.1);c.lineTo(L,-k*width)
  c.lineTo(L,k*width);c.lineTo(0,k*2.1);c.closePath();c.fill()
 }
 if(!reduced?.matches)for(let j=0;j<6;j++){
  const q=(j/6+t*1.65)%1
  const x=q*L,y=(j%2?1:-1)*(width*q+3)
  line(c,x,y,max(0,x-16),y,'#ff839d',1.6)
 }
 glow(c,L,0,width*4,'#ff1550')
 c.restore()
}
function impact(c,w,h,d){
 const q=clamp(d.age/.83)
 if(q>=1)return
 const R=min(w,h),x=.5*w,y=.46*h
 c.save();c.globalAlpha=(1-q)**1.5
 // A single pressure ring and edge burn, without full-screen flashes.
 c.translate(x,y);c.scale(w,h)
 const edge=c.createRadialGradient(0,0,.13,0,0,.65)
 edge.addColorStop(0,'#c2001c00');edge.addColorStop(.6,'#c305327d');edge.addColorStop(1,'#ff153e')
 c.fillStyle=edge;c.fillRect(-.5,-.46,1,1)
 c.restore()
 if(reduced?.matches)return
 c.save();c.globalAlpha=(1-q)**1.8
 const r=R*(.08+.71*(1-(1-q)**3))
 c.beginPath();c.arc(x,y,r,0,tau);c.strokeStyle='#ff335a';c.lineWidth=6;c.stroke()
 for(let i=0;i<24;i++){
  const a=i*2.4,k=r*(.7+.32*cos(i*4))
  line(c,x+k*cos(a),y+k*sin(a),x+(k+21)*cos(a),y+(k+21)*sin(a),i%3?'#ff573a':white,1.6)
 }
 c.restore()
}
// A curved blue gum line, long alternating canines and enamel streaks
// close over the view once, then retreat with the creature's body.
function jaws(c,w,h,amount){
 if(!(amount>0))return
 const count=2*Math.round(clamp(w/h*6,4,11))
 const width=w/count
 const tooth=min(width*1.57,h*.139)
 c.save()
 c.globalAlpha*=clamp(amount*3)
 for(const dir of [-1,1]){
  c.save()
  c.translate(0,dir<0?0:h)
  c.scale(1,-dir)
  const edge=(h*.5-tooth*.44)*amount-(1-amount)*tooth
  const curve=x=>edge+((x/w-.5)**2)*h*.29*amount
  const gum=c.createLinearGradient(0,edge-h*.27,0,edge+tooth*.22)
  gum.addColorStop(0,'#010714');gum.addColorStop(.56,'#09366d')
  gum.addColorStop(.78,'#1366a0');gum.addColorStop(.87,'#051731');gum.addColorStop(1,'#350d32')
  c.fillStyle=gum;c.beginPath();c.moveTo(0,-1)
  for(let i=0;i<=count;i++)c.lineTo(i*width,curve(i*width))
  c.lineTo(w,-1);c.closePath();c.fill()
  for(let i=-1;i<=count;i++){
   const x=width*(i+(dir===1?.92:.43))
   const y=curve(x)-tooth*.12
   const height=tooth*(i%3===0?1.35:.88+.10*sin(17*i))
   const tipX=x+width*(.12*sin(i*8)+(.5-x/w)*.34)
   const enamel=c.createLinearGradient(x,y,tipX,y+height)
   enamel.addColorStop(0,'#0c2851');enamel.addColorStop(.16,'#88c4d6')
   enamel.addColorStop(.44,'#fff2d3');enamel.addColorStop(.94,'#b2cecf')
   c.beginPath();c.moveTo(x-width*.47,y+3)
   c.quadraticCurveTo(x,y-tooth*.19,x+width*.45,y+1)
   c.quadraticCurveTo(x+width*.35,y+.56*height,tipX,y+height)
   c.quadraticCurveTo(x-width*.35,y+.63*height,x-width*.47,y+3)
   c.fillStyle=enamel;c.fill();c.lineWidth=1.4;c.strokeStyle='#0b213c';c.stroke()
   line(c,x-width*.22,y+tooth*.19,tipX-width*.05,y+height*.75,'#fff9dbb0',1.7)
  }
  c.restore()
 }
 c.restore()
}
function attack(c,p,s,w,h,d){
 const warn=d.phase==='warn',shoot=d.phase==='fire',hit=d.phase==='hit'
 const progress=warn?clamp(d.age/d.windup):1
 const safe=d.safe||d.phase==='miss'
 const tint=safe?cyan:warn?amber:red
 const x=.5*w,y=.46*h
 const size=min(w,h)
 const hasPose=p&&[p.x,p.y,p.size].every(Number.isFinite)&&p.size>0
 const off=hasPose&&p.x<x?1:-1
 const endX=safe?x+off*w*.55:x
 const endY=safe?y+h*.18:y
 const u=clamp(d.age/(d.boss?.21:.15))
 const recoil=hit||d.phase==='miss'
 if(d.bite&&!safe&&(shoot||hit)){
  const amount=shoot?.33*clamp(d.age/.15):min(.33+.67*clamp(d.age/.11),clamp((.65-d.age)/.45))
  jaws(c,w,h,reduced?.matches?amount*.38:amount)
 }
 if(hit)impact(c,w,h,d)
 if(hasPose&&d.boss&&(!recoil||d.age<.19)){
  const eyeSize=clamp(p.size*.07,14,54)
  const a=p.roll||0
  const xx=p.head?.x??p.x,yy=p.head?.y??p.y-p.size*.30
  for(const side of [-1,1]){
   const r=side*.065*p.size
   const ax=xx+cos(a)*r,ay=yy+sin(a)*r
   if(warn){
    c.save();c.globalAlpha=.45+progress*.55
    c.setLineDash([6,7]);c.lineDashOffset=-s.time*21
    line(c,ax,ay,endX,endY,tint,1.6);c.restore()
   }else{
    c.save()
    if(recoil)c.globalAlpha=clamp(1-d.age/.19)
    const length=recoil?1:u
    laser(c,ax,ay,ax+(endX-ax)*length,ay+(endY-ay)*length,s.time,length)
    c.restore()
   }
   glow(c,ax,ay,eyeSize*(.5+progress*.85),'#ff1548')
   glow(c,ax,ay,eyeSize*.31,'#fff4cd')
  }
 }
 if(warn||shoot){
  const r=clamp(size*.2,65,104)*(1.03-progress*.31)
  if(!safe){
   for(let i=0;i<4;i++){
    const a=i*PI/2+.43
    c.beginPath();c.arc(x,y,r,a,a+.61)
    c.strokeStyle='#0f010ab8';c.lineWidth=5;c.stroke()
    c.strokeStyle=red;c.lineWidth=2.7;c.stroke()
   }
  }
  if(!d.boss&&!d.bite&&shoot){
   const k=clamp(d.age/.15)
   for(let i=-1;i<=1;i++){
    const x0=endX+(i*.058+.18)*size,y0=endY-.17*size
    line(c,x0,y0,x0-k*.36*size,y0+k*.34*size,'#ff1a415e',13)
    line(c,x0,y0,x0-k*.36*size,y0+k*.34*size,'#fff8e1',2.5)
   }
  }
 }
 c.save()
 const compact=h<520
 const evade=Array.isArray(s.life)?'RELEASE':'AIM AWAY'
 const label=recoil?(hit?'HIT   −'+d.damage+' HP':'DODGED'):safe?'CLEAR':shoot?'INCOMING':d.bite?'DODGE THE BITE':(d.boss?'LASER':'STRIKE')+'   •   '+evade
 const bw=clamp(w*.58,162,233)
 const fy=compact?.65*h:min(h*.60,y+104)
 c.translate(x,fy)
 if(recoil)c.globalAlpha=clamp((.98-d.age)/.28)
 plate(c,-bw/2,-15,bw,30,'#100b14ec',tint)
 text(c,label,0,-1,'700 18px Cond,sans-serif',safe?cyan:white,bw-15)
 if(warn&&!safe){
  if(d.bite){
   plate(c,-bw*.39,16,bw*.78,21,'#061630ed','#7eadbe85')
   text(c,Array.isArray(s.life)?'RELEASE TO EVADE':'TURN OR DRAG AWAY',0,27,'bold 12px Mono,monospace',cyan,bw*.72)
  }
  line(c,-bw*.46,12,bw*.46,12,'#663340',3)
  line(c,-bw*.46,12,bw*(progress-.5)*.92,12,red,3)
 }
 c.restore()
}

export function arcadeFX(c,p,s,w,h,look){
 if(!look||!s||!(w>0&&h>0))return
 c.save();c.lineCap='round';c.lineJoin='round'
 const d=s.danger
 if(!s.blast&&d&&d.phase!=='watch'&&(s.state==='hunt'||(s.state==='lost'&&d.phase==='hit')))attack(c,p,s,w,h,d)
 readout(c,s,w,h,look)
 if(!s.blast)intro(c,w,h,look)
 c.restore()
}
