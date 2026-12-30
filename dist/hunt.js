import {startMid,midUpdate,midEscape,midTip} from './midboss.js'
import {decorate,runMessage} from './roster.js'
import {hideout,hauntTick,enterPeek,projectGhost} from './haunt.js'
// Simulation uses active play time only. Positions are angles relative to the first camera bearing.
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
export const wrap=x=>((x+180)%360+360)%360-180
export const mix=(a,b,x)=>a+(b-a)*x
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)}
export class Hunt {
 constructor(quick=false,rng=Math.random){
  this.rng=rng
  this.duration=quick?20:300+300*rng()
  this.quick=quick
  this.required=quick?0:36
  this.steps=0;this.time=0;this.age=0;this.state='sweep';this.heading=0
  this.traces=0;this.focus=0;this.charge=0;this.target=(rng()>.5?1:-1)*(quick?11:27)
  this.signal=.02;this.emf=.7;this.temp=72;this.edge=.22;this.side=1;this.seen=false
  this.shot=null;this.miss='';this.missUntil=0;this.pitch=0;this.lastFound=-5;this.variant=Math.floor(rng()*3);this.events=[]
 }
 emit(e){this.events.push(e)}
 step(){this.steps++}
 turn(deg){if(Number.isFinite(deg))this.heading=wrap(this.heading+deg)}
 tilt(deg){this.pitch=clamp(this.pitch+deg,-7,7)}
 get progress(){return clamp(this.time/this.duration)}
 get ready(){return this.steps>=this.required&&this.traces===2}
 get offset(){return wrap(this.target-this.heading)}
 get canSample(){return this.traces<2&&this.progress>=(this.traces===0?.04:.42)}
 get traceGoal(){return this.traces===0?'EMF spike':'cold spot'}
 change(state){this.state=state;this.age=0;this.emit(state)}
 tick(dt,ctx){
  if(['lost','won'].includes(this.state))return
  this.time+=dt;this.age+=dt
  const a=this.age,t=this.time
  if(this.shot){
   const f=this.shot;f.age+=dt
   if(!f.landed&&f.age>=.55){
    f.landed=true
    if(f.ok&&this.state==='stun'&&(!this.boss||(ctx.pose&&ctx.pose.speed<.16&&this.aim(ctx.pose,ctx.w,ctx.h)))){
     this.trapSize=ctx.pose?.size;this.shot=null;this.change('trap');return
    }
    this.miss=f.reason||'It broke free';this.missUntil=t+1.9;this.emit('miss')
   }
   if(f.age>=1.4)this.shot=null
  }
  if(this.state==='sweep'){
   const proximity=clamp(1-Math.abs(this.offset)/55)
   const s=clamp(.03+.19*this.progress+(this.canSample?.63:.1)*proximity**1.6+.045*Math.sin(t*2.1)+.022*Math.sin(t*5.2)+(this.traces===2?.5*this.progress:0))
   this.signal=mix(this.signal,s,clamp(dt*6))
   if(this.canSample){
    const on=Math.abs(this.offset)<(this.quick?15:10)
    this.focus=clamp(this.focus+dt*(on?(this.quick?1.1:.56):-.42))
    if(this.focus>=1){
     this.focus=0;this.traces++;this.lastFound=t;this.emit('sample')
     this.target=wrap(this.heading+Math.sign(-this.offset||1)*(this.quick?12:40+this.rng()*24))
    }
   }
   if(t>=this.duration&&this.ready){
    this.edge=ctx.edge??(this.rng()<.5?.18:.82)
    this.side=this.edge<.5?1:-1;this.origin=this.heading
    enterPeek(this,hideout(this,ctx.map,this.edge,'first',ctx.w,ctx.h));return
   }
  }else this.signal=.96+.04*Math.sin(t*13)
  this.emf=.4+this.signal*11.8+.15*Math.sin(t*7)
  this.temp=72-this.signal*(this.traces?37:13)+.33*Math.sin(3*t)
  if(this.state==='peek'&&this.hide){hauntTick(this,dt,ctx);return}
  if(this.state==='peek'&&(a>2.4||(a>1.2&&Math.abs(wrap(this.heading-this.origin))>9))){
   this.startFight(ctx.scare)
  }else if(this.state==='hunt'){
   if(this.mid){midUpdate(this,dt,ctx);return}
   const hit=ctx.hit&&ctx.firing
   const run=this.run
   if(run){
    run.combat(dt,hit,e=>this.emit(e))
    if(!run.hp){this.change('lost');return}
   }
   this.charge=clamp(this.charge+dt*(hit?(run?1/run.hold:.56):-.085))
   if(this.charge>=1){
    this.destination=null;const p=ctx.pose
    this.frozen={x:(p.x-ctx.w*.5)/ctx.w,y:(p.y-ctx.h*.46)/ctx.h,bearing:this.heading,pitch:this.pitch}
    this.change('stun');this.left=8;return
   }
   hauntTick(this,dt,ctx)
  }else if(this.state==='stun'){
   this.left=8-a
   if(this.left<=0&&this.mid){midEscape(this);return}
   if(this.left<=0){this.charge=.28;this.startFight(false);this.emit('break')}
  }else if(this.state==='trap'&&a>=2.25){
   if(this.mid?.campaign){
    this.run=this.mid.campaign;this.mid=null;this.run.caught++
    this.emit('capture');this.nextWave(ctx);return
   }
   const interlude=this.run?.foe.id==='maw'&&this.run.practice===null&&ctx.shellReady
   if(!this.run||!this.run.advance(ctx.kingReady)){this.change('won');return}
   if(interlude){this.emit('capture');startMid(this);return}
   this.emit('capture')
   this.nextWave(ctx)
  }
 }
 nextWave(ctx){
  this.anchor=null;this.hide=null;this.destination=null;this.behind=false;this.direction=''
  this.rush=false;this.charge=0;this.shot=null;this.missUntil=0;this.lock=false;this.trapSize=null
  this.pitch=0;this.variant=this.run.skin.variant
  const edge=this.run.index%2?.71:.29
  // New waves start inside the current view. Never require another walk.
  const hide=hideout(this,null,edge,'first',ctx.w,ctx.h)
  if(this.level)hide.spot=this.level
  enterPeek(this,hide)
  if(this.level)this.anchor.z=this.level.z
  if(this.run.foe.boss)this.emit('boss')
 }
 startFight(scare){
  if(!this.anchor){this.origin=this.heading;this.pitch=0;this.depth=1}
  this.moveStart=0;this.rush=scare
  this.nextMove=7+this.rng()*3;this.change('hunt');this.emit(scare?'rush':'flee')
 }
 aim(p,w,h){
  if(!p||p.size<1)return false
  return Math.hypot((p.x-w*.5)/(.14*p.size+12),(p.y-h*.46)/(.18*p.size+14))<=1
 }
 throwTrap(p,w,h){
  if(this.shot||!['hunt','stun'].includes(this.state))return false
  const still=this.state==='stun'&&this.left>.55&&(!this.boss||(p&&p.speed<.16))
  const aligned=this.aim(p,w,h)
  this.shot={age:0,ok:still&&aligned,reason:!still?'Still moving':'Off target'}
  this.emit('throw');return true
 }
 // Only the capture animation leaves the room anchor to enter the foot trap.
 pose(w,h,scare){
  if(this.state!=='trap')return decorate(projectGhost(this,w,h,scare),this.run,this.state,scare)
  const sink=smooth((this.age-.3)/1.48)
  const base=Math.min(h*.57,w*.95)
  const size=this.boss?base*.93:(this.trapSize||base*.93)
  return decorate({x:w*.5,y:mix(h*.46,h*.8,sink),size:size*(1-sink),spin:sink*12,sink,
    rush:0,clip:0,side:this.side,time:this.time,variant:this.variant,stun:true},this.run,this.state,false)
 }
}
export function beamHit(p,aim){
 if(!p||!aim||p.size<1)return false
 return ((p.x-aim.x)/(p.size*.215+23))**2+((p.y-p.size*.09-aim.y)/(p.size*.36+19))**2<=1
}
export function instructions(g,live,sensors){
 const t=g.time
 if(g.state==='sweep'){
  if(t-g.lastFound<2.2)return [g.traces===1?'EMF spike logged':'Cold spot logged',g.traces===1?'Watch for a sudden temperature drop.':'Both traces confirmed. Stay alert.']
  if(g.canSample){
   const on=Math.abs(g.offset)<(g.quick?15:10)
   return [on?'Sampling '+g.traceGoal:'Find the '+g.traceGoal,
    on?'Hold steady until the circle fills.':(sensors?'Turn ':'Swipe ')+(g.offset>0?'right':'left')+' toward the orange marker.']
  }
  if(g.quick)return ['Scanning the hall',g.traces===2?'Something is moving nearby.':'Watch the meters for a spike.']
  if(g.progress===1&&g.steps<g.required)return ['More movement needed',live?'Walk slowly in a clear area.':'Keep moving to finish the sweep.']
  return [g.progress>.92?'Signal intensifying':'Sweep the room',g.steps<g.required?'Walk slowly in a clear, well-lit space.':'Watch for a rise in EMF and a drop in °F.']
 }
 if(g.state==='peek'&&g.hide&&g.hide.visible===0)return [g.behind?'Behind you':'Hidden nearby',(sensors?'Turn ':'Swipe ')+(g.hide.rel>0?'right':'left')+' toward the red blip.']
 if(g.run&&g.state==='peek')return [g.run.foe.name,g.run.foe.boss?'Boss approaching. Ready the cannon.':'Get ready to fire.']
 if(g.state==='peek')return ['Movement detected','Stay still and check the edges.']
 if(g.mid&&g.state==='hunt'&&['warn','pulse'].includes(g.mid.stage))return midTip(g.mid)
 if(g.miss==='Swipe up'&&g.missUntil>g.time)return ['Swipe up','Slide the switch to the top.']
 if(g.missUntil>g.time&&g.state!=='trap')return [g.miss,g.miss==='Off target'?'Center it and try again.':'Hold the cannon to stun it.']
 if(g.shot)return ['Trap away','']
 if(g.boss&&!g.present&&g.state!=='trap')return ['Find your friend','Frame them from head to toe.']
 if(g.boss&&g.state==='stun'&&g.moving)return ['Hold still','Wait for a steady lock.']
 if(g.state==='hunt'&&g.boss)return ['Final boss','Aim for the armor and hold the cannon.']
 if(!g.boss&&g.direction&&(g.state==='hunt'||g.state==='stun'||g.state==='peek')){
  const dir=g.direction,vertical=dir==='up'||dir==='down'
  if(dir==='near')return ['Very close','Hold still while it drifts away.']
  const title=g.state==='stun'?'Stunned · '+Math.ceil(g.left)+'s':g.behind?'Behind you':'Out of view'
  if(sensors)return [title,(vertical?'Tilt ':'Turn ')+dir+' to find it.']
  // Peek swipes rotate the sweep. In combat the finger drags the scene itself.
  const other={left:'right',right:'left',up:'down',down:'up'}
  return [title,'Drag '+(g.state==='peek'?dir:other[dir])+' to find it.']
 }
 if(g.mid&&g.state==='hunt')return midTip(g.mid)
 if(g.state==='hunt'&&g.run)return runMessage(g.run)
 if(g.state==='hunt')return ['Stun the Wailer','Aim and hold Proton Cannon.']
 if(g.state==='stun')return ['Stunned · '+Math.ceil(g.left)+'s',g.lock?'Swipe up on Trap!':'Center the ghost first.']
 if(g.state==='trap')return ['Trap deployed','Sealing the chamber…']
 return ['Ghost captured','']
}
