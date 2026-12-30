import {skins} from './midboss.js'
const tau=Math.PI*2
export function midFX(c,p,w,h,reduced){
 if(p.size<2||p.sink)return
 const s=p.size,t=p.motionTime,color=skins[p.skin].tint
 c.save()
 if(!p.stun){
  c.save();c.translate(p.x,p.floor);c.scale(s,s*.17)
  const shadow=c.createRadialGradient(0,0,0,0,0,.29)
  shadow.addColorStop(0,'#000713cb');shadow.addColorStop(.64,'#020a145a');shadow.addColorStop(1,'#00071300')
  c.fillStyle=shadow;c.fillRect(-.3,-.3,.6,.6)
  c.globalCompositeOperation='lighter';c.lineWidth=.006
  for(let i=0;i<3;i++){
   const k=(i/3+(reduced?0:t*.37))%1
   c.globalAlpha=.77*(1-k)*p.fade;c.strokeStyle=p.skin?'#ff852a':'#61f9ff'
   c.beginPath();c.arc(0,0,.12+.15*k,0,tau);c.stroke()
  }
  c.restore()
 }
 c.translate(p.x,p.y)
 if(p.warn||p.pulse){
  c.globalCompositeOperation='lighter'
  const r=s*(p.warn?.38-.235*p.warn:.14+(1-p.pulse)*.53)
  c.strokeStyle=color;c.lineWidth=2.5;c.globalAlpha=.84
  for(let j=0;j<8;j++){
   const a=j*tau/8+(reduced?0:t*1.6)
   c.beginPath();c.arc(0,0,r,a,a+.58);c.stroke()
  }
  c.globalAlpha=.5
  const halo=c.createRadialGradient(0,0,.02*s,0,0,s*.52)
  halo.addColorStop(0,color);halo.addColorStop(1,color+'00')
  c.fillStyle=halo;c.fillRect(-.52*s,-.52*s,s*1.04,s*1.04)
 }
 c.restore()
 if(p.hitFlash){
  c.save();c.globalAlpha=p.hitFlash*.88
  const r=Math.max(w,h)*.68,flare=c.createRadialGradient(w/2,h/2,0,w/2,h/2,r)
  flare.addColorStop(.22,color+'00');flare.addColorStop(1,color)
  c.fillStyle=flare;c.fillRect(0,0,w,h)
  c.restore()
 }
}
