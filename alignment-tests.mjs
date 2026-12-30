// Two local coordinate systems and a JSON link. No real camera or signaling.
import assert from 'node:assert/strict'
import {Duo} from './dist/duo.js'
import {aimAt,screenAim,validRange} from './dist/room.js'
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' != '+b)
for(const cm of [null,135.5,'145',-20,NaN,Infinity,134,421,1900])assert(!validRange(cm))
const noop=()=>{},gradient={addColorStop:noop}
const ctx=new Proxy({globalAlpha:1,createRadialGradient:()=>gradient,createLinearGradient:()=>gradient},{get:(o,k)=>o[k]??noop})
const node={classList:{toggle:noop,remove:noop},setAttribute:noop,style:{setProperty:noop}}
globalThis.document={getElementById:()=>node}
let now=1000
Object.defineProperty(globalThis,'performance',{value:{now:()=>now},configurable:true})
const wires=[0,1].map(k=>({send(msg){
 const json=JSON.stringify(msg)
 assert(!/"(latitude|longitude|map|anchor|steps|points|walls|pitch|heading|origin|focal|camera|video|pose|landmark)":/.test(json))
 assert.deepEqual(Object.keys(msg.cal).sort(),['cm','range','rev'])
 wires[1-k].onData(JSON.parse(json))
}}))
const peers=wires.map((wire,k)=>{
 const d=new Duo(k,wire)
 d.ui={show:noop,hide:noop,update:info=>{d.info=info}}
 return d
})
const [host,guest]=peers
const dims=[[390,844],[932,430]]
const views=[
 {heading:0,pitch:-6,tracking:true,xr:false,focal:674,steps:0,map:{x:0,y:0,points:[],walls:[{x1:-1,y1:3,x2:1,y2:3}]}},
 {heading:90,pitch:8,tracking:true,xr:true,focal:501,focalY:511,steps:0,map:{x:7,y:8,target:()=>({x:10.7,y:8.09}),eyeHeight:1.2,points:[],walls:[]}}
]
const model={render:noop,prepare(seed){this.prepared=seed}},audio={play:noop,tick:noop}
function tick(n=1){
 while(n--){
  now+=50
  peers.forEach((d,i)=>d.frame(now,.05,...dims[i],ctx,model,1,audio,views[i]))
 }
}
function sweep(){
 for(let i=-42;i<=0;i++){
  views[0].heading=i;views[1].heading=i+90
  tick()
 }
}
peers.forEach(d=>{d.campaign();d.scan(true);d.pause(false)})
sweep()
assert(peers.every(d=>d.info.canPlace&&d.info.paired))
host.info.onPlace();tick(4)
assert(host.info.locked&&guest.wait&&host.wait)
assert.equal(host.s.time,0)
guest.info.onPlace();tick(4)
assert(peers.every(d=>!d.wait&&d.room.shared.range===260))
for(let i=0;i<2;i++){
 const d=peers[i],a=d.room.anchor,v=views[i]
 assert.equal(v.map.levelAnchor,a)
 const p=d.room.project({...d.s,travel:0,x:.5,y:.45},...dims[i]).p
 near(p.x,dims[i][0]/2);near(p.y,dims[i][1]/2)
 near(Math.hypot(a.x-v.map.x,a.y-v.map.y),2.6)
 near(p.size,(v.focalY??v.focal)*d.run.foe.height*Math.cos(v.pitch*Math.PI/180)/2.6)
}
const p=host.room.project(host.s,...dims[0]).p,q=guest.room.project(guest.s,...dims[1]).p
const a=aimAt({x:.56,y:.53,fire:true},p,...dims[0])
const b=aimAt(screenAim(a,q,...dims[1]),q,...dims[1])
near(a.dx,b.dx);near(a.dy,b.dy)
views[1].tracking=false;tick(3)
const frozen=host.s.time
tick(3);near(host.s.time,frozen)
views[1].tracking=true;tick(4);assert(host.s.time>frozen)
const prior=guest.calibration()
host.rescan()
assert(peers.every(d=>d.wait&&!d.room.lock&&!d.room.anchor&&d.revision===1))
host.receive({cal:prior,ready:true})
host.receive({cal:{rev:1,cm:130,range:130},ready:true})
host.receive({cal:{rev:100,cm:160,range:160},ready:true})
assert(!host.remoteReady&&host.peerCm===null)
sweep()
guest.info.onPlace();tick(3)
assert(host.wait&&guest.wait)
host.info.onPlace();tick(4)
assert(peers.every(d=>!d.wait&&d.revision===1))
console.log('PASS: two locks, synchronized depth, portrait/landscape FOV, mixed XR, remote aim, local map privacy, tracking loss, rescan and invalid packets')
