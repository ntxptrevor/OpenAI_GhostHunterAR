// Ghost Scanner • tethered capture cartridge. Same timeline for solo, AR and co-op.
const {sin,cos,PI,min,max}=Math, tau=2*PI
const sat=t=>max(0,min(1,t))
const ease=t=>{t=sat(t);return t*t*(3-2*t)}
const lerp=(a,b,t)=>a+(b-a)*t
const fract=x=>x-Math.floor(x)
const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
export function trapFrame(g){
 const live=g.state==='trap',t=max(0,live?g.age:g.shot?.age??0),fail=!live&&t>=.55
 const travel=live?1:ease(t/.55)*(1-ease((t-.95)/.45))
 const door=live?ease(t/.205)*(1-ease((t-1.665)/.235)):fail?.26*sin(PI*sat((t-.55)/.38)):0
 const power=live?ease((t-.06)/.22)*(1-ease((t-1.51)/.32)):0
 return {t,live,fail,door,travel,power,sealed:live&&t>=1.9}
}
function poly(c,pts,color,edge,width=1){
 c.beginPath();for(let j=0;j<pts.length;j+=2)c.lineTo(pts[j],pts[j+1]);c.closePath()
 c.fillStyle=color;c.fill()
 if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke()}
}
function line(c,x,y,X,Y,color,width=1){
 c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function ellipse(c,x,y,a,b,color,edge,width=1){
 c.beginPath();c.ellipse(x,y,a,b,0,0,tau);c.fillStyle=color;c.fill()
 if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke()}
}
function bloom(c,x,y,r,tint,strength=1){
 if(r<.1||strength<=0)return
 const grad=c.createRadialGradient(x,y,0,x,y,r)
 grad.addColorStop(0,'#ffffff');grad.addColorStop(.14,tint);grad.addColorStop(1,tint+'00')
 c.save();c.globalAlpha*=strength;c.fillStyle=grad;c.fillRect(x-r,y-r,r*2,r*2);c.restore()
}
function alloy(c,y,h,light,mid,dark){
 const g=c.createLinearGradient(0,y,0,y+h)
 g.addColorStop(0,light);g.addColorStop(.17,mid);g.addColorStop(.84,dark);g.addColorStop(1,mid);return g
}
// Both leaves pivot around the long rails. Their projected depth changes sign
// past vertical, exposing the luminous underside as they lock open.
function lid(c,back,q){
 const h=back?-15:2,side=back?1:-1,a=q.door*1.98
 const dx=-side*9*cos(a),dy=side*8.5*cos(a)-20*sin(a),x=back?-30:-48
 const col=q.fail?'#ff513b':q.sealed?'#64fcc2':'#98eaff'
 c.save();c.translate(x,h)
 const metal=alloy(c,min(0,dy),Math.abs(dy)+2,'#cedaee','#5e6a7d','#151e2b')
 poly(c,[0,0,94,0,94+dx,dy,dx,dy],metal,'#080916',1.6)
 if(Math.abs(dy)>.6){
  c.save();c.transform(1,0,dx/12,dy/12,0,0)
  c.beginPath();c.rect(1,1,92,10);c.clip()
  c.fillStyle='#191e29';c.fillRect(0,0,94,12)
  if(back&&q.door>.33){
   for(let i=0;i<8;i++)poly(c,[3+i*11,2,11+i*11,2,10+i*11,9,2+i*11,9],'#44405f','#948cac',.42)
   line(c,2,6,92,6,col,1.4)
  }else for(let i=-1;i<8;i++)poly(c,[i*15+1,0,i*15+9,0,i*15+2,12,i*15-6,12],'#ffb331')
  c.restore()
 }
 line(c,dx,dy,94+dx,dy,'#dbe9f7',1.3)
 line(c,0,0,94,0,'#687d8d',2)
 for(let i=0;i<3;i++)line(c,6+i*36,0,19+i*36,0,'#121521',3.2)
 c.restore()
}
export function drawCartridge(c,q){
 c.save();c.lineCap='round';c.lineJoin='round'
 const status=q.fail?'#ff3723':q.sealed?'#4afaa1':q.live?'#fcbe4c':'#7bd3ff'
 const rail=alloy(c,-6,24,'#758ca5','#2b3647','#0a101e')
 // Trailing wheels, raised grip and cable socket
 for(const x of [-37,43])ellipse(c,x+11,12,11,8,'#03060c','#384256')
 for(const [ink,r] of [['#070b10',6],['#8c9caf',3],['#202f3c',1.6]]){
  line(c,-55,-1,-51,-26,ink,r);line(c,-51,-26,-79,-26,ink,r)
 }
 line(c,-59,-26,-78,-26,'#090b12',8);line(c,-59,-28,-78,-28,'#46516a',1.4)
 for(let x=-77;x<-59;x+=3)line(c,x,-28,x,-24,'#293844',.8)
 poly(c,[-63,-4,-41,-18,56,-18,71,-13,71,9,52,22,-62,21],rail,'#050813',2)
 poly(c,[48,1,71,-13,71,9,48,22],'#141824','#6d748d')
 poly(c,[53,3,68,-6,68,6,53,15],'#02050d','#3a485d')
 for(let i=0;i<5;i++)line(c,54+i*3,5-i*1.8,54+i*3,12-i*1.8,'#607089',1.15)
 poly(c,[-63,0,-41,-18,58,-18,71,-13,49,3,-62,3],'#303547','#8794a4')
 poly(c,[-49,2,-31,-15,65,-15,46,2],q.live?'#faedff':q.fail?'#e43c29':'#070814','#848b9a')
 lid(c,true,q)
 if(q.power>.01){
  c.save();c.globalCompositeOperation='lighter'
  bloom(c,5,-6,36,'#bb84ff',q.power);c.restore()
 }
 lid(c,false,q)
 poly(c,[-63,2,49,2,49,21,-63,21],rail,'#040712',1.35)
 line(c,-62,2,48,2,'#93a8c2',1.3)
 for(const x of [-50,32]){
  ellipse(c,x,20,10,9,'#060913','#293046',1.4)
  ellipse(c,x,20,6,5.5,'#283448','#718099')
  ellipse(c,x,20,2.6,2.4,'#060a17','#919eb2',.8)
 }
 for(let j=0;j<4;j++)line(c,-60,6+j*2.1,-44,6+j*2.1,'#030510',1.3)
 poly(c,[-37,4,20,4,20,19,-37,19],alloy(c,4,15,'#c3cbd4','#8390a2','#465266'),'#1a202d')
 for(let x of [-34,17])for(let y of [6.5,16])ellipse(c,x,y,1.1,1.1,'#1c2635','#c9d4e8',.38)
 c.fillStyle='#091124';c.fillRect(-29,7,31,9)
 for(let i=0;i<8;i++){
  c.fillStyle=i<(q.sealed?8:q.live?1+7*sat(q.t/1.82):q.fail?8:2)?status:'#273444'
  c.fillRect(-27+i*3.5,9,2.1,5)
 }
 ellipse(c,9,11.5,5,5,'#1d2533','#a6b4c6')
 ellipse(c,9,11.5,2.9,2.9,status);bloom(c,9,11.5,9,status,.64)
 line(c,26,8,43,8,'#070913',6);line(c,26,7,43,7,'#db6547',2)
 line(c,-67,9,-61,9,'#beb5b2',6)
 c.restore()
}
function arc(c,ax,ay,bx,by,seed,t,strength){
 const dx=bx-ax,dy=by-ay,n=Math.hypot(dx,dy)||1
 c.beginPath();c.moveTo(ax,ay)
 for(let j=1;j<14;j++){
  const u=j/14,k=strength*sin(PI*u)*(sin(seed*8+u*31+t*18)+.72*cos(seed+u*87-t*13))
  c.lineTo(ax+dx*u+k*dy/n,ay+dy*u-k*dx/n)
 }
 c.lineTo(bx,by)
 for(const [ink,r] of [['#514dff44',7],['#3e98fec0',3],['#defbff',1]]){c.lineWidth=r;c.strokeStyle=ink;c.stroke()}
}
function funnel(c,q,h,w,quiet){
 const t=quiet?.57:q.t,p=q.power,L=min(h*.63,628)*p,R=min(w*.385,233)*p
 if(p<.005)return
 c.save();c.globalCompositeOperation='lighter';c.globalAlpha=p
 const field=c.createLinearGradient(0,-L,0,0)
 for(let [i,k] of [[0,'#9b46ff00'],[.35,'#7465ef30'],[.78,'#ce82ff82'],[1,'#fff1ffff']])field.addColorStop(i,k)
 poly(c,[-R,-L,R,-L,24,0,-24,0],field)
 for(let j=0;j<9;j++){
  const v=(j-4)/4
  line(c,18*v,0,v*R,-L,field,1.1)
 }
 for(let j=0;j<32;j++){
  let u=1-fract(j*.618+t*.73),a=t*6+j*2.4+u*8,x=(18+R*u*.86)*cos(a),y=-L*u
  line(c,x,y,x*.95,y+7,'#ddf5ffb5',1.55)
 }
 for(let i=0;i<4;i++){
  const sign=i%2?1:-1,span=i<2?1:.54
  arc(c,sign*15,-2,sign*(.42+.23*sin(i+t*2))*R*span,-L*span*(.73+.13*cos(i+4*t)),i,t,7)
  arc(c,sign*21,2,sign*(78+span*57),23+17*sin(i+4*t),i+9,t,5)
 }
 bloom(c,0,-19,88,'#6744ff',.57);bloom(c,0,-31,61,'#df72ff',.54);bloom(c,0,-9,26,'#ffffff',.69)
 c.restore()
}
export function deploy(c,g,w,h,foot){
 const q=trapFrame(g),k=q.travel,quiet=!!reduced?.matches
 const floor=foot?.y??h*.8,tx=foot?.x??w*.5
 if(![floor,tx,w,h].every(Number.isFinite)||w<=0||h<=0)return
 const x=lerp(41,tx,k),ground=lerp(h-86,floor,k)
 const hop=quiet?0:h*.052*sin(PI*k)
 const scale=min(w/188,h/165,max(.66,min(1.46,min(w,h)/357)))*lerp(1.17,1,k)
 const y=ground-hop,angle=quiet?0:-.23*(1-k)+.06*sin(k*tau)
 c.save();c.lineJoin='round';c.lineCap='round'
 c.translate(x,y);c.rotate(angle)
 // Anchor the tether to the rear socket even during a missed throw.
 const socket=-67*scale
 for(const [r,col] of [[6,'#050713'],[3.4,'#374154'],[1,'#6e7890']]){
  c.beginPath();c.moveTo(socket,9*scale)
  c.bezierCurveTo(socket-57,12+hop,socket-35,44+hop,-x-18,50+hop)
  c.strokeStyle=col;c.lineWidth=r*scale;c.stroke()
 }
 c.save();c.scale(scale,scale)
 ellipse(c,0,26+hop/scale,86,8,'#05071778')
 drawCartridge(c,q)
 c.restore()
 if(q.power>.001)funnel(c,q,max(0,y-16),w,quiet)
 if(q.fail)bloom(c,0,0,58*scale,'#ff3019',.37)
 if(q.sealed){
  let a=sat((q.t-1.9)/.35)
  c.save();c.globalAlpha=1-a;c.globalCompositeOperation='lighter'
  if(!quiet)ellipse(c,0,8,scale*(65+85*a),scale*(11+19*a),'#8888ff0d','#95fff5',1.5)
  bloom(c,8*scale,11*scale,32*scale,'#59ffc1',.58);c.restore()
 }
 c.restore()
}
// Voice schedule uses the same time origin as the game's throw, trap and miss events.
export function trapSound(id,pulse){
 const p=pulse
 if(id==='throw'){
  p('noise',2800,420,.095,.46)
  p('triangle',135,51,.14,.42)
  p('noise',310,1780,.54,.34,.025)
  for(let j=0;j<6;j++)p('noise',810-j*49,165,.061,.14+j*.024,.075+j*.081)
  p('sine',112,36,.165,.45,.477)
 }else if(id==='trap'){
  p('noise',4090,520,.13,.57);p('triangle',174,48,.19,.34)
  p('noise',310,2600,1.91,.49,.045);p('sine',78,318,1.67,.46,.059)
  p('triangle',164,1240,1.47,.14,.27)
  for(const t of [.19,.31,.59,.77,1.01,1.25,1.41])p('noise',6400,730,.139,.26,t)
  p('noise',1970,120,1.01,.49,.81);p('sine',585,63,.43,.33,1.44)
  p('noise',3100,240,.18,.59,1.795);p('triangle',263,50,.17,.44,1.859)
  p('sine',99,32,.26,.59,1.892);p('sine',936,882,.134,.20,2.04)
 }else if(id==='miss'){
  p('noise',1310,190,.28,.45);p('triangle',241,95,.31,.34,.03)
  p('noise',1700,420,.37,.23,.425)
 }
}

// Field guide. No camera, no game state and no score updates.
export function previewFrame(c,t){
 c.save()
 c.setTransform(c.canvas.width/360,0,0,c.canvas.height/215,0,0)
 c.clearRect(0,0,360,215)
 if(t===null){
  c.translate(188,117);c.scale(1.84,1.84)
  ellipse(c,-3,25,82,8,'#0006')
  drawCartridge(c,trapFrame({state:'hunt',shot:{age:.54}}))
 }else{
  const g=t<.55?{state:'stun',shot:{age:t}}:{state:'trap',age:t-.55}
  deploy(c,g,360,215,{x:181,y:167})
 }
 c.restore()
}
export function previewTrap(canvas,audio,button){
 if(button.disabled)return
 button.disabled=true
 const ctx=canvas.getContext('2d'),start=performance.now()
 audio.init();audio.play('throw')
 let fired=false
 function frame(now){
  if(!canvas.isConnected||canvas.closest('[hidden]')){button.disabled=false;return}
  const t=(now-start)*.001
  if(!fired&&t>=.55&&t<.85){audio.play('trap');fired=true}
  if(t>=2.8){button.disabled=false;previewFrame(ctx,null);return}
  previewFrame(ctx,reduced?.matches?(t<.55?null:t<2.42?1.3:2.7):t)
  requestAnimationFrame(frame)
 }
 requestAnimationFrame(frame)
}
