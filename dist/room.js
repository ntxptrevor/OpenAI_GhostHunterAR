import {decorate} from './roster.js'
import {clamp,wrap} from './hunt.js'
import {duoPose} from './arena.js'
const rad=Math.PI/180
const dir=h=>({x:Math.sin(h*rad),y:Math.cos(h*rad)})
const delta=(p,q)=>({x:p.x-q.x,y:p.y-q.y})
const dot=(p,q)=>p.x*q.x+p.y*q.y
const len=p=>Math.hypot(p.x,p.y)
const along=(p,v,d)=>({x:p.x+v.x*d,y:p.y+v.y*d})
const right=v=>({x:v.y,y:-v.x})

// Pick a distance just in front of an observed wall or an opening. Never
// synthesize walls for an unobserved sector of the room.
function distanceToScene(m,v){
 let d=Infinity
 const r=right(v)
 for(const edge of m.walls){
  const a=delta({x:edge.x1,y:edge.y1},m),b=delta({x:edge.x2,y:edge.y2},m)
  const x=dot(a,r),y=dot(b,r)
  if(x*y>0||Math.abs(x-y)<.001)continue
  const z=dot(a,v)+(dot(b,v)-dot(a,v))*x/(x-y)
  if(z>1.25)d=Math.min(d,z)
 }
 if(isFinite(d))return clamp(d-.42,1.35,4.2)
 const depths=m.points.map(p=>delta(p,m)).filter(a=>dot(a,v)>1.45&&Math.abs(dot(a,r))<.47).map(a=>dot(a,v)).sort((a,b)=>a-b)
 return depths.length>=3?clamp(depths[Math.floor(depths.length*.34)]-.38,1.55,4.2):null
}
export const validRange=n=>Number.isInteger(n)&&(n===0||n>=135&&n<=420&&n%5===0)
export class Room{
 constructor(){this.reset()}
 reset(){
  this.lock=this.shared=this.anchor=this.candidate=this.camera=this.previous=null
  this.high=this.low=this.total=this.elapsed=this.sweep=0
  this.walked=0;this.baseSteps=null;this.last=null;this.ready=false
 }
 observe(dt,view){
  const {map,heading,pitch,tracking,xr,steps}=view
  this.view=view
  this.baseSteps??=steps
  if(!tracking){
   this.previous=null;this.candidate=null
   if(this.lock||this.anchor)return {tracking:false,progress:1,sweep:this.sweep,recovering:true,tip:'Return to a well-lit part of the room. Your fight is paused until tracking resumes.'}
   return {tracking:false,progress:Math.min(this.sweep/35,.93),sweep:this.sweep,tip:'Keep the phone upright. Aim at a well-lit doorway and move slowly. Allow motion access if prompted.'}
  }
  const gain=xr||!this.camera?1:1-Math.exp(-dt/.118)
  this.camera=along(this.camera||map,delta(map,this.camera||map),gain)
  if(this.lock||this.anchor)return {tracking:true,ready:true,progress:1,sweep:this.sweep}
  this.elapsed+=dt
  if(this.previous!==null)this.total+=wrap(heading-this.previous)
  this.high=Math.max(this.total,this.high);this.low=Math.min(this.total,this.low)
  this.sweep=this.high-this.low;this.previous=heading
  if(this.last&&xr){
   const d=len(delta(this.last,map))
   if(d>.045){this.walked+=Math.min(.3,d);this.last={x:map.x,y:map.y}}
  }else this.last={x:map.x,y:map.y}
  const moved=xr?this.walked>.21:steps>this.baseSteps
  const hit=xr?map.target():null
  const world=!!hit||map.points.length>=3||map.walls.length>0
  const progress=Math.min(1,this.sweep/32)*.68+Math.min(1,this.elapsed/1.8)*.17+((moved||world) ? .15 :Math.min(.15,this.elapsed/30))
  this.ready||=this.sweep>=32&&this.elapsed>=1.8&&(world||moved||this.elapsed>=4.5)
  const forward=dir(heading),d=distanceToScene(map,forward)
  const pos=hit||along(this.camera,forward,d??2.85)
  const distance=len(delta(pos,this.camera))
  this.candidate=this.ready&&Math.abs(pitch)<38&&distance>1.15?{
   ...pos,forward,measured:!!hit||d!=null,limit:d==null?1.9:hit?clamp(d-distance+.27,.05,1.9):.31,altitude:hit?1.13:clamp((xr?map.eyeHeight:1.5)+distance*Math.tan(pitch*rad),.94,1.72)
  }:null
  const tip=this.ready?(!this.candidate?'Raise the phone toward an open spot ahead.':hit?'Floor detected. Place the ghost above this spot.':d?'Center on an open spot in front of the mapped surface.':'Aim at chest height in open space. Distance is estimated.')
   :this.sweep<32?'Pan slowly left and right across a doorway or corner.':!world?'If it’s clear, take a slow step to help measure depth.':'Hold steady while the scanner finds edges.'
  return {tracking:true,ready:this.ready,canPlace:!!this.candidate,sweep:this.sweep,progress:this.ready?1:Math.min(.99,progress),tip}
 }
 // Lock the optical axis at tap time. Keep the local pose, yaw and map on
 // this phone. Only a rounded range estimate in centimetres leaves it.
 lockLandmark(){
  if(!this.candidate||this.anchor||this.lock||!this.view.tracking)return false
  const {heading,pitch,xr,map}=this.view
  const distance=len(delta(this.candidate,this.camera))
  if(![heading,pitch,distance,this.view.focal].every(Number.isFinite)||this.view.focal<=0)return false
  this.lock={origin:{...this.camera},forward:dir(heading),pitch:pitch*rad,eye:xr?map.eyeHeight:1.5,
   cm:this.candidate.measured?Math.round(clamp(distance,1.35,4.2)*20)*5:0}
  this.candidate=null
  return true
 }
 align(peerCm){
  if(!this.lock||!validRange(peerCm))return false
  if(this.shared)return this.shared.peerCm===peerCm
  const {origin,forward,eye,pitch,cm}=this.lock
  // Use the nearer observed obstruction on either side; zero denotes
  // unknown depth. Both phones independently derive the same stage.
  const range=cm&&peerCm?Math.min(cm,peerCm):cm||peerCm||285
  const depth=range/100,limit=(cm||peerCm) ? .31 : 1.9
  this.shared={range,peerCm}
  this.anchor={...along(origin,forward,depth),forward,limit,altitude:eye+depth*Math.tan(pitch)}
  return true
 }
 place(){
  if(!this.candidate||this.anchor||!this.view.tracking)return false
  this.anchor=this.candidate
  return true
 }
 project(s,w,h){
  if(!this.anchor||!this.view.tracking)return {p:null,world:null,direction:'Tracking paused'}
  const {heading,pitch,xr,map,focal}=this.view,a=this.anchor
  // Recompute the lens in viewport pixels on every frame, including
  // orientation changes. Focal already includes object-fit cover crop.
  const fy=this.view.focalY??focal
  if(![focal,fy,w,h].every(x=>Number.isFinite(x)&&x>0))return {p:null,world:null,direction:'Tracking paused'}
  const v=dir(heading),r=right(v),eye=xr?map.eyeHeight:1.5
  // Host drives the body in a metric plane shared by both placements.
  // A slow glide into the scene with a bounded range. A jump scare is the only
  // lunge, and starts only when the target is in front of the player.
  const glide=a.limit*(1-Math.exp(-.089*(s.travel||0)/a.limit))
  const rest=along(along(a,right(a.forward),(s.x-.5)*1.85),a.forward,glide)
  const diff=delta(rest,this.camera)
  const angle=wrap(Math.atan2(diff.x,diff.y)/rad-heading)
  const since=s.time-s.hitAt
  const strike=this.view.scare&&s.state==='hunt'&&since>=0&&since<.92&&Math.abs(angle)<26
    ?Math.sin(Math.PI*Math.pow(since/.92,.62))**2:0
  const world=along(rest,diff,-.67*strike)
  const offset=delta(world,this.camera),z=dot(offset,v),x=dot(offset,r)
  const yawHint=angle>0?'Turn right →':'← Turn left'
  const co=Math.cos(pitch*rad),si=Math.sin(pitch*rad)
  const up=(a.altitude-eye+(.45-s.y)*1.9)*(1-.67*strike)
  const depth=z*co+up*si
  if(z<.23||depth<.3)return {world,p:null,direction:len(diff)<.65?'Too close to ghost':yawHint}
  const px=w/2+focal*x/depth,py=h/2-fy*(up*co-z*si)/depth
  const scale=fy*(s.run?.foe.height||1.72)/depth
  const direction=px<0||px>w?yawHint:py<0?'Tilt up ↑':py>h?'Tilt down ↓':''
  if(px<-.36*scale||px>w+.36*scale||py<-.56*scale||py>h+.56*scale)return {world,p:null,direction}
  const p=duoPose(s,w,h),k=p.sink
  const footDepth=Math.max(.4,z*co-eye*si)
  const foot={x:w/2+focal*x/footDepth,y:h/2+fy*(eye*co+z*si)/footDepth}
  p.rush=strike
  p.size*=scale/Math.min(h*.54,w*.93)
  p.x=px+(foot.x-px)*k;p.y=py+(foot.y-py)*k
  return {world,p:decorate(p,s.run,s.state,this.view.scare),direction,foot}
 }
}
// Beam endpoints in the ghost's frame let two phones aim independently.
// Only small offsets and input state are exchanged. No pose or room data.
export function aimAt(a,p,w,h){
 const visible=!!p&&p.size>1
 return {x:a.x,y:a.y,fire:a.fire&&visible,visible,dx:visible?(a.x*w-p.x)/p.size:0,dy:visible?(a.y*h-p.y)/p.size:0}
}
export function screenAim(a,p,w,h){
 if(!p||!a.visible)return {...a,fire:false}
 return {...a,x:clamp((p.x+a.dx*p.size)/w,-.3,1.3),y:clamp((p.y+a.dy*p.size)/h,-.3,1.3)}
}
