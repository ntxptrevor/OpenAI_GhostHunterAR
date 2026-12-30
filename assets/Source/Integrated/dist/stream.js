// A beam is rendered in its own muzzle-to-aim coordinate system. All strands
// converge at both ends. Game collision always uses the true aim segment.
import {emitter} from './gear.js'
const {PI,sin,cos,max,min,hypot}=Math
const motion=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null
const cap=x=>min(1,max(0,x))
const n=56
const core=new Float32Array(n+1),wire=new Float32Array(n+1),widths=new Float32Array(n+1)
const plasma=[
 ['#472bfc','#148aff','#26eaff','#cbfcff','#faffff'],
 ['#831bd9','#c02580','#ff3056','#ffab54','#fffbd9']
]
function aura(c,x,y,r,tint,power){
 const g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,tint);g.addColorStop(.22,tint+'87');g.addColorStop(.58,tint+'29');g.addColorStop(1,tint+'00')
 c.globalAlpha=power;c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
}
function ribbon(c,length,profile,radius,color,alpha){
 c.beginPath()
 for(let i=0;i<=n;i++)c.lineTo(i*length/n,profile[i]-widths[i]*radius)
 for(let i=n;i>=0;i--)c.lineTo(i*length/n,profile[i]+widths[i]*radius)
 // Round the muzzle end of the glow. A flat cutoff is obvious over dark scenes.
 const r=widths[0]*radius
 c.arc(0,0,r,PI/2,1.5*PI)
 c.closePath();c.fillStyle=color;c.globalAlpha=alpha;c.fill()
}
function contact(c,t,d,width,hot,hit){
 const scale=width*(hit?1:.53)
 aura(c,d,0,52*scale,hot,.74)
 aura(c,d,0,19*scale,'#ffebbc',.88)
 c.save();c.translate(d,0);c.rotate(.3+.075*sin(t*3))
 c.beginPath()
 for(let i=0;i<16;i++){
  const r=scale*(i%2?2.45:(i%4?11:22))*(1+.09*sin(t*9+i))
  c.lineTo(r*cos(i*PI/8),r*sin(i*PI/8))
 }
 c.closePath();c.fillStyle='#fffaf5';c.globalAlpha=.91;c.fill()
 if(hit&&!motion?.matches){
  for(let i=0;i<17;i++){
   const phase=(i*.618+t*(1.25+.59*cos(i*5)))%1
   const a=i*2.4+.2*sin(i*7),r=scale*(8+phase*(30+18*sin(i*23)))
   const drop=phase*phase*17
   c.globalAlpha=(1-phase)*.95;c.lineWidth=width*(1+.32*cos(i))
   c.strokeStyle=i%3?hot:'#fff8bf';c.beginPath()
   c.moveTo(r*cos(a),r*sin(a)+drop);c.lineTo((r+5)*cos(a),(r+5)*sin(a)+drop);c.stroke()
  }
 }
 c.restore()
}
export function stream(c,t,from,x,y,{hit=false,player=1,duo=false,boost=false}={}){
 const dx=x-from.x,dy=y-from.y,d=hypot(dx,dy)
 if(!Number.isFinite(d)||d<1)return
 if(motion?.matches)t=.7
 const k=min(1.38,max(.69,d/216))*(duo?.79:1)*(boost?1.25:1)
 const bend=min(15,d*.052),span=min(32,d*.112)*(duo?.76:1)
 const [haze,corona,edge,heat,white]=plasma[player]
 const a=player?1:-1
 c.save();c.translate(from.x,from.y);c.rotate(Math.atan2(dy,dx))
 c.lineJoin='round';c.lineCap='round'
 for(let i=0;i<=n;i++){
  const u=i/n,v=PI*u,flow=6*u-4.35*t
  const run=sin(v)*(sin(1.2+flow)*.96+.37*cos(11*u-6*t)+.09*sin(25*u-12*t))
  core[i]=bend*a*(run+.28*sin(2*v))
  widths[i]=(1.18-.91*u)*(1+.055*cos(2*flow))
 }
 // A narrow colored edge keeps the stream legible in bright camera footage.
 c.globalCompositeOperation='source-over'
 ribbon(c,d,core,11*k,haze,.22)
 ribbon(c,d,core,7*k,edge,.65)
 c.globalCompositeOperation='lighter'
 for(const [radius,tint,opacity] of [[34,haze,.035],[29,haze,.052],[24,haze,.079],[21,haze,.11],[17,corona,.115],[14,corona,.18],[11,edge,.23],[9,edge,.28],[6,edge,.76],[4.8,heat,.97],[3.6,white,1]])
  ribbon(c,d,core,radius*k,tint,opacity)
 // Broad ion arcs move downstream, breaking into finer asymmetric forks.
 for(let j=0;j<3;j++){
  const velocity=5.4+j*.92
  const s=j===0?1:j===1?-1:.72
  // Two shutter samples smear the wisps without retaining any camera pixels.
  for(let sample=motion?.matches?0:1;sample>=0;sample--){
  const phase=(t-.032*sample)*velocity+j*2.46+a
  for(let i=0;i<=n;i++){
   const u=i/n,env=sin(PI*u)
   const crest=.47*sin(7*u-phase)+.29*sin(13*u-.85*phase+j)+.13*sin(22*u-1.8*phase)
   const ripple=.06*sin(39*u-2*phase)+.045*cos(92*u+phase)+.03*sin(147*u-3*phase)
   wire[i]=core[i]+env*span*(s*(.71+crest)+ripple+.24*cos(4*u+phase))
   widths[i]=(.45+.55*(1-u))*(.82+.2*cos(13*u-phase))
  }
  const w=k*(j===2?.53:1)
  if(sample){ribbon(c,d,wire,5.8*w,'#5c86ff',.21);continue}
  ribbon(c,d,wire,10*w,'#5527f1',.28)
  ribbon(c,d,wire,5.4*w,'#445cff',.47)
  ribbon(c,d,wire,2.8*w,'#668fff',.88)
  ribbon(c,d,wire,1.55*w,'#acfaff',.93)
  }
 }
 aura(c,0,0,46*k,edge,.73)
 aura(c,0,0,17*k,white,.97)
 contact(c,t,d,k,heat,hit)
 c.restore()
}

// Field guide preview invokes the in-game renderer. It never opens a camera.
export function testStream(stage){
 const c=stage.querySelector('canvas').getContext('2d')
 const start=performance.now(),w=360,h=215,x=54,y=69
 c.canvas.width=w*2;c.canvas.height=h*2;c.scale(2,2)
 function frame(now){
  if(!stage.isConnected||stage.preview!==frame)return
  const elapsed=(now-start)/1000
  if(elapsed>2.95){stage.classList.remove('demo');return}
  if(!motion?.matches||elapsed===0){
   c.fillStyle='#08151c';c.fillRect(0,0,w,h)
   const t=motion?.matches ? .8 : elapsed
   for(let i=0;i<2;i++){
    c.beginPath();c.arc(x,y,18+15*i,0,PI*2);c.lineWidth=1;c.strokeStyle='#55c1da63';c.stroke()
   }
   const m=emitter(c,w,h,t,1,x,y,true)
   const u=motion?.matches?1:cap((t-.15)*4.3)
   stream(c,t,m,m.x+(x-m.x)*u,m.y+(y-m.y)*u,{hit:u===1})
  }
  requestAnimationFrame(frame)
 }
 stage.classList.add('demo');stage.preview=frame;frame(start)
}
