import assert from 'node:assert/strict'
import {Hunt,instructions,beamHit,wrap} from './dist/hunt.js'
import {dots,enterPeek,hideout} from './dist/haunt.js'
const w=390,h=844,eye=1.5,ctx={w,h,scare:false,edge:.23}
const origin={x:0,y:0}
const dist=(p,q=origin)=>Math.hypot(p.x-q.x,p.y-q.y)
const at=(angle,r)=>({x:r*Math.sin(angle*Math.PI/180),y:r*Math.cos(angle*Math.PI/180),z:eye})
const close=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b)
function live(yaw=0,r=3.1){
 const g=new Hunt(false,()=>.13)
 g.viewer={...origin};g.heading=yaw;g.viewFocal=600;g.viewPitch=0
 g.anchor=at(yaw,r);g.origin=yaw;g.startFight(false)
 return g
}
function driftTest(g,frames,dt,extra={}){
 const opts={...ctx,...extra}
 let last=g.pose(w,h,false),p=last
 for(let i=0;i<frames;i++){
  const a=g.anchor
  g.tick(dt,opts)
  p=g.pose(w,h,false)
  assert.ok(p.distance>=last.distance-1e-8,'No inward motion')
  assert.ok(dist(a,g.anchor)<=.206*dt+1e-7,'Bounded room speed')
  assert.ok(Math.abs(a.z-g.anchor.z)<=.034*dt+1e-7,'Bounded hover speed')
  if(last.size&&p.size)assert.ok(p.size<=last.size+1e-6,'No pulse toward player')
  assert.equal(p.rush,0)
  assert.ok([p.x,p.y,p.size,p.spin,p.distance,p.bearing].every(Number.isFinite))
  last=p
 }
 return p
}
for(const dt of [1/90,1/60,1/30,.15,.32]){
 const g=live()
 const p=driftTest(g,Math.ceil(90/dt),dt)
 assert.ok(p.distance>5.2&&p.distance<5.71)
 assert.deepEqual(dots(g,origin,p,w,h),[g.anchor])
}
const quick=new Hunt(true,()=>.42)
quick.time=20;quick.traces=2;quick.tick(.04,ctx)
assert.equal(quick.state,'peek')
driftTest(quick,720,.04)
assert.equal(quick.state,'hunt')
assert.ok(dist(quick.anchor)>4.2)
// Heading is world-relative across the 180-degree wrap. Pan and tilt never move the anchor.
const g=live(179),saved={...g.anchor}
g.turn(4)
close(g.pose(w,h,false).bearing,-4)
assert.ok(g.pose(w,h,false).x<w*.5)
g.turn(-4);g.viewPitch=12
assert.ok(g.pose(w,h,false).y>h*.5)
g.viewPitch=-12;assert.ok(g.pose(w,h,false).y<h*.5)
g.viewPitch=-55;g.pose(w,h,false);assert.match(instructions(g,true,true)[1],/Tilt up/)
g.viewPitch=0;g.turn(178)
let p=g.pose(w,h,false)
assert.equal(p.size,0);assert.equal(beamHit(p,{x:w*.5,y:h*.46}),false)
assert.equal(g.aim(p,w,h),false);assert.equal(instructions(g,true,true)[0],'Behind you')
assert.match(instructions(g,true,true)[1],/Turn left/);assert.match(instructions(g,true,false)[1],/Drag right/)
assert.deepEqual(g.anchor,saved)
g.turn(-178);assert.equal(wrap(g.heading),179)
g.viewer.x=.43
assert.ok(g.pose(w,h,false).x>w*.5)
g.viewer.x=0
// An escape to a real corner moves on an outward arc, then stays at that corner through a peek.
const m=live(0,2.55),corner={x:1.44,y:2.48,type:'corner'}
const map={...origin,spots:[{x:0,y:1.9,type:'door'},corner],path:[],walls:[]}
m.nextMove=0
m.tick(.04,{...ctx,map});assert.equal(m.destination.kind,'corner')
for(let i=0;i<350&&m.state==='hunt';i++)driftTest(m,1,.04,{map})
assert.equal(m.state,'peek');close(m.anchor.x,corner.x);close(m.anchor.y,corner.y)
m.turn(180)
for(let i=0;i<344;i++)m.tick(.05,{...ctx,map})
assert.equal(m.state,'hunt')
assert.equal(m.pose(w,h,false).size,0)
assert.ok(dist(m.anchor,corner)<.05,'Peek timeout must not move a ghost to the new camera bearing')
assert.deepEqual(dots(m,map,m.pose(w,h,false),w,h),[m.anchor])
// When the user crosses a route, abandon it without snapping to the planned destination.
const route=live()
route.destination=hideout(route,{...origin,spots:[{x:1,y:3.5,type:'nook'}]},.4,'hide')
assert.ok(route.destination)
const old={...route.anchor};route.viewer={x:1.2,y:3.8}
route.tick(.05,ctx)
assert.equal(route.destination,null)
assert.ok(dist(route.anchor,old)<.011)
// A scare is purely visual and brief. Turning scares off suppresses even that effect.
const scare=live();scare.startFight(true)
for(let i=0;i<5;i++)scare.tick(.05,{...ctx,scare:true})
assert.ok(scare.pose(w,h,true).rush>.9)
assert.equal(scare.pose(w,h,false).rush,0)
assert.ok(dist(scare.anchor)>=3.1)
for(let i=0;i<20;i++)scare.tick(.05,{...ctx,scare:true})
assert.equal(scare.pose(w,h,true).rush,0)
// Stun locks geometry in the room. A bad aim cannot catch it, even with a matching timer.
const held=live()
for(let i=0;i<39;i++){
 const p=held.pose(w,h,false)
 held.tick(.05,{...ctx,firing:true,hit:beamHit(p,{x:w*.5,y:h*.46}),pose:p})
}
assert.equal(held.state,'stun')
const frozen={...held.anchor}
held.turn(75);held.throwTrap(held.pose(w,h,false),w,h)
for(let i=0;i<32;i++)held.tick(.05,ctx)
assert.equal(held.state,'stun');assert.deepEqual(held.anchor,frozen)
held.turn(-75);const target=held.pose(w,h,false)
assert.ok(held.aim(target,w,h))
held.throwTrap(target,w,h)
for(let i=0;i<12;i++)held.tick(.05,{...ctx,pose:target})
assert.equal(held.state,'trap')
const broken=live()
broken.state='stun';broken.age=7.99;broken.turn(104)
const preBreak={...broken.anchor}
broken.tick(.05,ctx);assert.equal(broken.state,'hunt')
assert.deepEqual(broken.anchor,preBreak)
assert.equal(broken.pose(w,h,false).size,0)
console.log('Solo drift, bounded velocity, mapped hide, perspective, directional hints, wrap, stun, trap, escape and scare checks passed.')
