// Node 20+. Synthetic views and in-memory links only; no camera, browser or network.
import assert from 'node:assert/strict'
import {Room,aimAt,screenAim} from './dist/room.js'
import {Arena,aligned} from './dist/arena.js'
import {Duo} from './dist/duo.js'

const w=390,h=844
const near=(a,b,tol=1e-6)=>assert(Math.abs(a-b)<tol,a+' differs from '+b)
function view(){
 return {heading:0,pitch:0,focal:640,tracking:true,xr:false,steps:0,
  map:{x:0,y:0,points:[],walls:[],eyeHeight:1.5,target:()=>null}}
}
function sweep(r,v,n=24){
 let info
 for(let i=0;i<n;i++){
  v.heading=-36+36*i/(n-1)
  info=r.observe(.1,v)
 }
 return info
}
const empty=view(),room=new Room(),arena=new Arena()
assert(!room.place())
assert(!sweep(room,empty).canPlace)
for(let i=0;i<24;i++)room.observe(.1,empty)
assert(room.place(),'A sufficient sweep can finish without depth or a detected step')
assert(!room.place(),'Do not move a placed ghost without rescanning')
assert(!empty.map.walls.length&&!empty.map.points.length)
const origin=room.project(arena,w,h)
near(origin.p.x,w/2);near(origin.p.y,h/2)
assert(origin.foot.y>origin.p.y)
empty.heading=12;room.observe(.1,empty)
assert(room.project(arena,w,h).p.x<w/2,'Right turn moves the anchored ghost left')
empty.heading=180;room.observe(.1,empty)
const behind=room.project(arena,w,h)
assert(!behind.p&&behind.direction)
const hidden=aimAt({x:.5,y:.5,fire:true},behind.p,w,h)
assert(!hidden.visible&&!hidden.fire&&!aligned(hidden,arena,true))
for(let i=0;i<20;i++)arena.step(.05,[hidden,hidden],null,true)
assert.equal(arena.charge,0)
empty.heading=0;empty.map.y=.65
for(let i=0;i<12;i++)room.observe(.1,empty)
const closer=room.project(arena,w,h)
assert(closer.p.size>origin.p.size*1.2,'Approaching increases apparent size')
const source=aimAt({x:.54,y:.52,fire:true},origin.p,w,h)
const dest=screenAim(source,closer.p,w,h)
const back=aimAt(dest,closer.p,w,h)
near(back.dx,source.dx);near(back.dy,source.dy)
empty.tracking=false;room.observe(.1,empty)
assert(!room.project(arena,w,h).p)
room.reset();assert(!room.anchor&&!room.place())
const mapped=view()
mapped.map.walls.push({x1:-1,y1:3,x2:1,y2:3})
assert(sweep(room,mapped).canPlace)
mapped.pitch=50
assert(!room.observe(.1,mapped).canPlace&&!room.place())
mapped.pitch=0;room.observe(.1,mapped)
assert(room.place());near(room.anchor.y,2.58)
const xr=view(),r2=new Room()
xr.xr=true;xr.map.target=()=>({x:.2,y:2.1})
assert(sweep(r2,xr).canPlace&&r2.place())
near(r2.anchor.x,.2);near(r2.anchor.y,2.1)
const wrap=new Room(),edge=view()
for(let i=0;i<60;i++){
 edge.heading=i%2?-179:179;wrap.observe(.1,edge)
}
assert(wrap.sweep<3&&!wrap.place(),'Crossing north alone is not a full sweep')

// Exercise the real Duo.frame simulation, with rendering and DOM side effects stubbed.
const noop=()=>{},gradient={addColorStop:noop}
const ctx=new Proxy({globalAlpha:1,createRadialGradient:()=>gradient,createLinearGradient:()=>gradient},
 {get:(o,k)=>o[k]??noop})
const node={classList:{toggle:noop,remove:noop},setAttribute:noop,style:{setProperty:noop}}
globalThis.document={getElementById:()=>node}
const audio={tick:noop,play:noop,quiet:noop},model={render:noop}
let now=100
Object.defineProperty(globalThis,'performance',{value:{now:()=>now},configurable:true})
function setup(role,link){
 const d=new Duo(role,link)
 d.ui={show:noop,hide:noop,close:noop,update:info=>{d.info=info}}
 d.scan(true);d.pause(false)
 return d
}
// One screen still requires a placement and stops simulating on tracking loss.
const shared=setup('both'),local=view()
local.map.points=[{x:.1,y:2.2},{x:0,y:2.4},{x:-.2,y:2.3}]
for(let i=0;i<45;i++){
 local.heading=i-44;now+=50;frame(shared,local)
}
assert(shared.wait&&shared.info.canPlace)
shared.info.onPlace()
near(shared.room.anchor.y,2.3-.38)
frame(shared,local)
assert(!shared.wait)
shared.aims.forEach(a=>{a.fire=true;a.y=.5})
frame(shared,local)
assert(shared.s.boost)
local.tracking=false
const saved=shared.s.time
assert.equal(frame(shared,local),'scan')
near(shared.s.time,saved)
shared.rescan()
assert(!shared.room.anchor&&shared.wait)
shared.close()

const links=[0,1].map(i=>({
 close:noop,
 send(msg){
  assert(!('map' in msg||'anchor' in msg||'video' in msg))
  links[1-i].onData?.(JSON.parse(JSON.stringify(msg)))
  return true
 }
}))
const host=setup(0,links[0]),guest=setup(1,links[1])
const views=[view(),view()]
function frame(d,v){return d.frame(now,.05,w,h,ctx,model,1,audio,v)}
function tick(n=1){
 for(let i=0;i<n;i++){
  now+=50;frame(guest,views[1]);frame(host,views[0])
 }
}
function align(d,fire,offset=0){
 const p=d.room.project(d.s,w,h).p
 d.aims[d.role]={x:p?(p.x+p.size*offset)/w:.5,y:p?p.y/h:.5,fire}
}
for(let i=0;i<46;i++){
 for(const v of views){v.heading=i-45;v.steps=i>18?1:0}
 tick()
}
assert(host.info.canPlace&&guest.info.canPlace)
host.info.onPlace();tick(2)
align(host,true);host.toss();tick(4)
assert(host.wait&&guest.wait&&host.s.time===0&&host.s.charge===0&&!host.s.shot)
guest.info.onPlace();tick(3)
assert(!host.wait&&!guest.wait)
assert.notEqual(host.s,guest.s,'State must cross the link by value')
views.forEach(v=>v.heading=180)
for(let i=0;i<12;i++){align(host,true);align(guest,true);tick()}
assert.equal(host.s.charge,0)
views.forEach(v=>v.heading=0)
for(let i=0;i<6;i++){align(host,true);align(guest,false);tick()}
const single=host.s.charge
near(single,.3*.255)
for(let i=0;i<6;i++){align(host,true,-.05);align(guest,true,.05);tick()}
near(host.s.charge-single,.3*.86)
assert(host.s.boost&&guest.s.boost)
// Stop P2 input packets during a linked hit. General link messages must not
// refresh the beam. P1 still earns solo charge while the link is connected.
const startCharge=host.s.charge
for(let i=1;i<=21;i++){
 now+=50
 if(i%4===0)host.receive({ready:true,paused:false})
 align(host,true,-.05);frame(host,views[0])
 if(i>5)assert(!host.s.boost&&!host.s.lasers[1].fire,'Stale P2 beam')
}
assert.equal(host.s.state,'hunt')
near(host.s.charge-startCharge,.25*.86+.8*.255)
align(guest,true,.05);tick()
assert(host.s.boost,'A new P2 input restores the linked beam')
guest.pause(true)
const frozen=host.s.time
now+=80;frame(host,views[0])
assert(host.wait);near(host.s.time,frozen)
guest.pause(false);tick(2)
align(host,true,.22);align(guest,true,-.22);tick()
assert(host.s.blast&&guest.s.blast)
assert.deepEqual(host.s.life,[50,50]);assert.equal(host.s.charge,0)
tick(45)
assert.deepEqual(host.s.life,[50,50],'Held beams must not detonate repeatedly')
align(host,false);align(guest,false);tick(2)
for(let i=0;i<26;i++){align(host,true);align(guest,true);tick()}
assert.equal(host.s.state,'stun');assert.equal(guest.s.state,'stun')
// A queued P2 toss must expire if the host stalls before processing it.
align(guest,false);guest.toss();now+=50;frame(guest,views[1])
assert.equal(host.launch,1)
now+=251;host.receive({ready:true,paused:false});frame(host,views[0])
assert.equal(host.launch,null)
assert(!host.s.shot&&host.s.state==='stun','Stale P2 toss')
views[1].heading=180;align(guest,false);guest.toss();tick()
assert(host.s.shot&&!host.s.shot.ok,'A player facing away cannot trap the ghost')
tick(30);views[1].heading=0
align(guest,false);guest.toss();tick(14)
assert.equal(host.s.state,'trap')
tick(48)
assert.equal(host.s.state,'won');assert.equal(guest.s.state,'won')
guest.close();assert(host.disconnected)
console.log('PASS: room placement, scan fallback, projection, readiness, hidden targets, co-op charge, stale beam and toss expiry, blast, trap and linked win')
