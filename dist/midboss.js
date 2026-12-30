// Solo encounter. Keep the tracked-friend boss, co-op arena and scanner independent.
import {clamp} from './hunt.js'
export const skins=[
 {id:'mandonlax',name:'Mandonlax',tint:'#a7fb59',attack:'Bile surge',tip:'The first form of the solo mid-boss. Release the cannon on the warning. Fire again as soon as the ring fades.'},
 {id:'ratchet-maw',name:'Ratchet Maw',tint:'#ff8b35',attack:'Arc surge',tip:'At half charge, the ghost takes on a mechanical shell. Release during the surge and trap it once stunned.'}
]
const windup=1.55,discharge=.56,recovery=2.35
const getSkin=m=>m.practice??m.phase
export function startMid(g,practice=null){
 if(g.boss||g.mid||!(practice===null||skins[practice]))return false
 // Enter just ahead of the player on the current bearing. Never re-anchor when panning.
 const a=g.heading*Math.PI/180,v=g.quick?null:g.viewer||g.lastViewer
 const distance=g.quick?2.9:3.18
 g.anchor=g.level?{...g.level}:{x:(v?.x||0)+Math.sin(a)*distance,y:(v?.y||0)+Math.cos(a)*distance,z:1.5}
 g.origin=g.heading;g.pitch=0;g.hide=g.destination=g.shot=null
 g.direction='';g.behind=false;g.charge=0;g.rush=false;g.lock=false;g.missUntil=0;g.nextMove=Infinity
 // Suspend the ordinary HP and block rules until the two forms are sealed.
 const campaign=g.run
 g.run=null
 g.mid={practice,campaign,phase:0,pack:3,stage:'enter',left:1.32,age:0,hitTime:-10,swap:false}
 g.mid.skin=getSkin(g.mid)
 g.variant=g.mid.skin?1:2
 g.change('hunt');g.emit(g.mid.skin?'gear':'apparition')
 return true
}
function stage(m,type,duration){
 m.stage=type;m.left=duration
}
export function midUpdate(g,dt,ctx){
 const m=g.mid
 m.age+=dt
 m.left-=dt
 if(m.stage==='enter'){
  if(m.left<=0)stage(m,'open',1.72)
  return
 }
 if(m.stage==='open'&&m.left<=0){
  stage(m,'warn',windup);g.emit('backfeed')
 }else if(m.stage==='warn'&&m.left<=0){
  stage(m,'pulse',discharge);g.emit(m.skin?'spark':'bile')
 }else if(m.stage==='pulse'&&m.left<=0){
  stage(m,'open',recovery)
 }
 const floor=m.phase*.5
 if(m.stage==='pulse'){
  // One hit at most per pulse, even with repeated pointer events.
  if(ctx.firing&&m.age-m.hitTime>discharge){
   m.hitTime=m.age;m.pack--
   g.charge=Math.max(floor,g.charge-.16)
   g.emit('short')
   if(!m.pack){g.shot=null;g.change('lost')}
  }
  return
 }
 if(m.stage==='warn')return
 const hit=ctx.firing&&ctx.hit
 g.charge=clamp(g.charge+dt*(hit?.154:-.017),floor,1)
 if(m.phase===0&&g.charge>=.5){
  m.phase=1;m.swap=m.practice===null;m.skin=getSkin(m)
  g.variant=m.skin?1:2;g.charge=.5;g.shot=null;g.missUntil=0
  stage(m,'enter',1.32);g.emit(m.skin?'gear':'apparition')
 }else if(g.charge>=1){
  g.change('stun');g.left=8;stage(m,'stun',8)
 }
}
export function midEscape(g){
 const m=g.mid
 g.charge=.56;g.shot=null;g.missUntil=0
 stage(m,'open',1.72);g.change('hunt');g.emit('break')
}
export function midPose(g,p,w,h,reduced){
 const m=g.mid,live=g.state==='hunt',t=m.age
 const enter=live&&m.stage==='enter'?clamp(m.left/1.32):0
 const warn=live&&m.stage==='warn'?clamp(1-m.left/windup):0
 const pulse=live&&m.stage==='pulse'?clamp(m.left/discharge):0
 const size=Math.min(p.size,h*.59,w*.94)
 const float=reduced||!live?0:Math.sin(t*2.12)*.026
 // Only the silhouette hovers. The shared floor shadow stays at the room anchor.
 const floor=p.y+size*.568
 return {...p,size,x:p.x,y:p.y+float*size,floor,rush:0,skin:m.skin,mid:true,
  mix:m.swap&&enter?clamp(1-enter*1.45):1,fade:!m.phase&&enter?1-enter:1,
  move:reduced||!live?0:1,motionTime:t,spin:g.state==='trap'?p.spin:0,warn,pulse,
  hitFlash:live?clamp(1-(t-m.hitTime)/.38):0}
}
export function midTip(m){
 const s=skins[m.skin]
 if(m.stage==='enter')return [m.phase?(m.swap?'Armor shift':'Phase two'):'Mid-boss',s.name]
 if(m.stage==='warn')return ['Release cannon',s.attack+' incoming']
 if(m.stage==='pulse')return [m.age-m.hitTime<=discharge?'Pack hit':'Stay clear','Keep the cannon off.']
 return [s.name,'Hold the cannon on target.']
}
