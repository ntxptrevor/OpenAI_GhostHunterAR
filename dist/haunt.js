import {clamp,wrap,mix} from './hunt.js'
const D=Math.PI/180
const angle=(m,b)=>Math.atan2(b.x-m.x,b.y-m.y)/D
const range=(m,b)=>Math.hypot(b.x-m.x,b.y-m.y)
const polar=(m,a,r)=>({x:m.x+r*Math.sin(a*D),y:m.y+r*Math.cos(a*D)})
const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)
const zero={x:0,y:0}
const camera=g=>!g.quick&&valid(g.viewer)?g.viewer:g.lastViewer||zero
const lens=(g,w,h)=>!g.quick&&g.viewFocal>0?g.viewFocal:w*.5/Math.tan((w>h?36:26)*D)
const ease=x=>{x=clamp(x);return x*x*(3-2*x)}
const eye=1.5
const speed=.104,escapeSpeed=.205
function wallAhead(map,viewer,pos){
 const dx=pos.x-viewer.x,dy=pos.y-viewer.y
 for(const w of map?.walls||[]){
  const u=w.x2-w.x1,v=w.y2-w.y1,ax=w.x1-viewer.x,ay=w.y1-viewer.y
  const det=dx*v-dy*u
  if(Math.abs(det)<.0001)continue
  const t=(ax*v-ay*u)/det,k=(ax*dy-ay*dx)/det
  if(t>.06&&t<.94&&k>.03&&k<.97)return true
 }
 return false
}
function nearby(g,map,rear,first){
 const v=camera(g),az=z=>angle(v,z),dist=z=>range(v,z)
 const delta=z=>Math.abs(wrap(az(z)-g.heading))
 const viable=z=>{
  if(!valid(z)||dist(z)<1.25||dist(z)>6.15)return false
  if(first)return rear?delta(z)>105:delta(z)<64
  // Only retreat to a more distant observation. Do not walk to a point
  // behind the user or cross the camera merely to reach a hiding place.
  const a=g.anchor
  return a&&dist(z)>dist(a)+.08&&range(a,z)<2.55&&Math.abs(wrap(az(z)-az(a)))<39
 }
 let spots=(map?.spots||[]).filter(viable)
 if(!spots.length&&rear)spots=(map?.path||[]).filter(viable)
 if(!spots.length)return null
 const pick=spots[Math.floor(g.rng()*spots.length)%spots.length]
 return {...pick,type:pick.type||'rear'}
}
export function hideout(g,map,edge,stage,w=390,h=844){
 if(!g.quick&&valid(map))g.lastViewer={x:map.x,y:map.y}
 const first=stage==='first',v=camera(g)
 let spot=(!g.quick&&map)?nearby(g,map,first&&g.rng()<.4,first)||nearby(g,map,false,first):null
 if(!spot&&!first)return null
 if(!spot){
  const offset=(edge??.25)-.5
  const bearing=Math.atan(offset*w/lens(g,w,h)*(g.quick?.43:1))/D
  spot={...polar(v,g.heading+bearing,g.quick?2.9:3.25),type:'edge'}
 }
 const rel=wrap(angle(v,spot)-g.heading)
 return {spot,kind:spot.type,entry:stage,rel,side:rel<0?1:-1,visible:0,elapsed:0}
}
export function enterPeek(g,hide){
 g.hide=hide
 g.side=hide.side
 g.anchor={x:hide.spot.x,y:hide.spot.y,z:g.anchor?.z??eye}
 g.origin=angle(camera(g),g.anchor)
 g.destination=null
 g.change('peek')
}
// All autonomous movement is in metres. Radial speed cannot be negative.
// Integrating the bearing on an arc also avoids cutting across the observer
// when gliding around a corner. The camera can of course walk toward the ghost.
function drift(g,dt,ctx){
 const v=camera(g),a=g.anchor
 if(!a)return
 const r=range(v,a),az=r>1e-5?angle(v,a):g.origin
 let radial=0,sideways=0
 const dest=g.destination?.spot
 if(dest){
  const gap=range(v,dest)-r
  const turn=wrap(angle(v,dest)-az)*D
  if(gap<-.00001||Math.abs(turn)>1.25||g.age-g.moveStart>22){
   // The player crossed the planned route. Continue from here, never snap.
   g.destination=null;g.nextMove=g.age+5
  }else if(range(a,dest)<.0001){
   enterPeek(g,g.destination);return
  }else{
   const arc=Math.abs(turn)*(r+Math.max(0,gap))
   const budget=escapeSpeed*dt/(Math.hypot(Math.max(0,gap),arc)||1)
   const u=Math.min(1,budget)
   radial=Math.max(0,gap)*u
   sideways=turn*u
  }
 }
 if(!g.destination){
  const fleeing=g.age-g.moveStart<3.2&&!g.rush
  const pace=(fleeing?.163:speed)*(ctx.firing&&ctx.hit?.32:1)
  // A soft stopping distance preserves a playable target in a small room.
  const falloff=clamp((5.7-r)/1.9)
  radial=pace*dt*falloff
  const tempo=g.run?.foe.pace||1
  const lateral=(.043*Math.sin(g.age*.55*tempo+g.variant*1.8)+(fleeing?.023*g.side:0))*tempo
  sideways=lateral*dt/Math.max(.75,r+radial)
 }
 const next=polar(v,az+sideways/D,r+radial)
 // Slow vertical hover independent of frame rate and of camera orientation.
 const flying=g.run?.index===1
 const goal=(g.level?.z??eye)+(flying?.18:.044)*Math.sin(g.time*(flying?1.7:.81)+g.variant)
 next.z=(a.z??eye)+clamp(goal-(a.z??eye),-(flying?.24:.034)*dt,(flying?.24:.034)*dt)
 g.anchor=next
 g.origin=angle(v,next)
 g.depth=3/Math.max(1,r+radial)
}
export function hauntTick(g,dt,ctx){
 if(g.boss)return
 const map=ctx.map
 if(!g.quick&&valid(map))g.lastViewer={x:map.x,y:map.y}
 const v=camera(g)
 if(g.state==='peek'){
  const z=g.hide
  if(!z)return
  z.elapsed+=dt
  const rel=wrap(angle(v,z.spot)-g.heading)
  z.rel=rel;z.distance=range(v,z.spot)
  const f=lens(g,ctx.w,ctx.h),halfFov=Math.atan(ctx.w*.5/f)/D
  const behind=wallAhead(map,v,z.spot)
  if(Math.abs(rel)<halfFov*.99&&(!behind||z.elapsed>2)){
   z.visible+=dt
   g.edge=clamp(.5+Math.tan(rel*D)*f/ctx.w,.015,.985)
  }else{
   z.visible=0;g.edge=rel<0?-1:2
  }
  g.side=z.side
  g.behind=Math.abs(rel)>85
  if(z.visible>(g.run&&g.run.caught?1.35:2.35)||z.elapsed>17){
   const inSight=z.visible>0
   // A timeout ends the peek, not the anchor. Even behind the player a
   // specter must still be at the same room location when they turn around.
   g.startFight(ctx.scare&&inSight&&g.rng()<.68)
   g.hide=null;g.behind=false
  }
 }else if(g.state==='hunt'){
  if(!g.anchor)g.anchor={...polar(v,g.origin??g.heading,3.25),z:eye}
  if(!g.destination&&!ctx.firing&&g.age>g.nextMove){
   const hide=map&&!g.quick&&g.rng()<.68?hideout(g,map,ctx.edge,'hide'):null
   g.moveStart=g.age
   g.destination=hide
   const rel=wrap(angle(v,g.anchor)-g.heading)
   const visible=Math.abs(rel)<Math.atan(.48*ctx.w/lens(g,ctx.w,ctx.h))/D
   g.rush=!hide&&ctx.scare&&visible&&g.rng()<.3
   g.nextMove=g.age+8+g.rng()*5
   g.emit(g.rush?'rush':'flee')
  }
  drift(g,dt,ctx)
 }
}
export function projectGhost(g,w,h,scare){
 const v=camera(g),anchor=g.anchor||polar(v,g.origin??g.heading,3.25)
 const distance=range(v,anchor),bearing=wrap(angle(v,anchor)-g.heading)
 const f=lens(g,w,h),absolute=!g.quick&&Number.isFinite(g.viewPitch)
 const pitch=clamp(absolute?g.viewPitch:g.pitch,-85,85)*D
 const forward=distance*Math.cos(bearing*D),right=distance*Math.sin(bearing*D)
 const elevation=(anchor.z??eye)-eye
 const depth=forward*Math.cos(pitch)+elevation*Math.sin(pitch)
 const up=elevation*Math.cos(pitch)-forward*Math.sin(pitch)
 const base=Math.min(h*.57,w*.95)
 const scale=g.run?.foe.height||1.78
 const height=g.quick?base*2.9/f*Math.min(1.39,scale/1.78):scale
 // Project the center against the real camera intrinsics. The body faces the
 // observer, so its apparent height varies with range, not pan angle.
 let size=Math.min(f*height/Math.max(.55,distance),Math.min(h*1.26,w*1.87))
 if(g.run?.foe.boss)size=Math.min(size,h*.86,w*1.35)
 let x=w*.5+f*right/Math.max(.1,depth)
 let y=absolute?h*.5-f*up/Math.max(.1,depth):h*.46+clamp(-f*up/Math.max(.1,depth),-.09*h,.09*h)
 let spin=.093*Math.sin(g.time*.58+g.variant),clip=0,rush=0
 const seen=depth>.15&&forward>.12&&Math.abs(x-w*.5)<w*.5+size*.32&&Math.abs(y-h*.5)<h*.5+size*.5
 // Base guidance on the physical sight line even when the model is culled.
 // In particular, do not project a target behind the player onto the reticle.
 g.behind=Math.abs(bearing)>=90
 g.direction=distance<.19?'near':forward<=.12||x<0||x>w?(bearing<0?'left':'right'):
  y<0?'up':y>h?'down':''
 if(!seen){
  if(depth<=.15||forward<=.12){x=bearing<0?-w:w*2;y=h*.46}
  size=0
 }
 if(g.state==='peek'){
  const t=g.hide?.visible??g.age
  if(!t||!seen)size=0
  else{
   // Uncover the anchored body without sliding its center or changing range.
   const u=ease(t/(g.run&&g.run.caught?1.24:2.15))
   clip=Math.max(.01,x+g.side*size*(.22-.57*u))
   if(u===1)clip=0
   spin+=g.side*.22*(1-u)
  }
 }else if(g.state==='hunt'){
  const since=g.age-g.moveStart
  if(scare&&g.rush&&seen&&since<.98){
   rush=ease(since/.2)*(1-ease((since-.31)/.67))
   x=mix(x,w*.5,rush);y=mix(y,h*.46+base*(g.run&&g.run.index!==0?.94:1.44),rush)
   size=mix(size,base*(g.run&&g.run.index!==0?3.35:5.35),rush);spin*=1-rush
  }
 }else if(g.state==='stun'){
  // Freeze at the actual room anchor; camera movement still changes the aim.
  spin=.04*Math.sin(g.age*37)
  const pull=g.shot?.ok?ease(g.shot.age/.55):0
  x=mix(x,w*.5,pull);y=mix(y,h*.46,pull)
 }
 return {x,y,size,spin,sink:0,rush,clip,side:g.side,time:g.time,variant:g.variant,stun:g.state==='stun',distance,bearing}
}
export function dots(g,map,p,w,h){
 if(g.state==='sweep'){
  if(g.traces<2&&!g.canSample)return []
  return [polar(map,g.target,4.6-g.signal*2.1)]
 }
 if(g.state==='trap'||g.state==='won')return []
 if(!g.boss&&g.anchor)return [g.anchor]
 if(!p)return []
 const base=Math.min(h*.57,w*.95)
 const bearing=g.heading+Math.atan((p.x/w-.5)*2*Math.tan((w>h?36:26)*D))/D
 return [polar(map,bearing,clamp(2.8*base/Math.max(1,p.size),.55,5.9))]
}
