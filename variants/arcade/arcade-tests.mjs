// Run with node arcade-tests.mjs. The attack clock runs on the host only.
import assert from 'node:assert/strict'
import {danger,arcadeFX} from './dist/arcade.js'
const regular={number:1,count:5,name:'Wailer'}
const maw={...regular,number:2,name:'Blue Maw'}
const end={...regular,number:5,final:true,name:'Iron Regent'}
function run(look,duo=false,rate=60){
 const s={time:0,age:0,state:'hunt',tracked:true,offTarget:false,...(duo?{life:[100,100]}:{health:100})}
 const hits=[]
 const tick=(n=1,desc=look)=>{
  for(let i=0;i<n;i++){
   s.time+=1/rate;s.age+=1/rate
   danger(s,1/rate,desc,dmg=>hits.push({at:s.time,dmg}))
   assert(s.bite>=0&&s.bite<=1)
  }
 }
 const until=phase=>{
  for(let i=0;i<rate*15;i++){
   tick()
   if(s.danger?.phase===phase)return
  }
  assert.fail('No phase '+phase+' for '+look.name)
 }
 return {s,hits,tick,until}
}
for(const rate of [20,30,60,120]){
 for(const duo of [true,false]){
  const a=run(maw,duo,rate)
  a.tick(rate*3,{...maw,intro:1})
  assert.equal(a.s.danger,null)
  a.until('warn')
  assert.equal(a.s.bite,0)
  a.until('fire')
  assert(a.s.bite>.3&&a.s.bite<.5)
  a.until('hit')
  assert.equal(a.s.bite,1)
  assert.equal(a.hits.length,1)
  assert(Math.abs(a.hits[0].at-3-2.35)<.12)
  assert.equal(a.hits[0].dmg,20)
  a.tick(Math.ceil(.68*rate))
  assert.equal(a.s.bite,0)
  assert.equal(a.hits.length,1)
  const b=run(end,duo,rate)
  b.until('fire')
  b.s.offTarget=true
  b.until('miss')
  assert.equal(b.hits.length,0)
  b.s.offTarget=false
  b.until('hit')
  assert.equal(b.hits[0].dmg,25)
 }
}
for(const look of [regular,maw,end]){
 const a=run(look)
 a.s.tracked=false
 a.tick(1800)
 assert.equal(a.hits.length,0)
 a.s.tracked=true
 a.until('warn')
 a.s.offTarget=true;a.tick(14);a.s.offTarget=false
 a.until('miss')
 assert.equal(a.hits.length,0)
 a.until('warn')
 a.s.state='stun';a.tick(120)
 assert.equal(a.s.danger,null)
 assert.equal(a.s.bite,0)
 a.s.state='hunt';a.until('fire')
 a.s.tracked=false;a.tick(120)
 assert.equal(a.hits.length,0)
 a.s.tracked=true;a.until('hit')
 assert.equal(a.hits.length,1)
 a.tick(15)
 assert.equal(a.hits.length,1)
}
const standardTeam=run(regular,true)
standardTeam.tick(1800)
assert.equal(standardTeam.hits.length,0)
const late=run({...regular,number:4}),early=run(regular)
late.until('hit');early.until('hit')
assert(late.hits[0].at<early.hits[0].at)
assert(late.hits[0].dmg>early.hits[0].dmg)
const change=run(maw)
change.until('warn');change.tick(1,end)
assert.equal(change.s.danger.phase,'watch')
assert.equal(change.s.danger.boss,true)
const interrupted=run(end,true)
interrupted.until('warn')
interrupted.s.blast={age:.02};interrupted.tick()
assert.equal(interrupted.s.danger,null)
assert.equal(interrupted.hits.length,0)

// Simulate the peer receiving JSON. Drawing must not advance the game clock,
// mutate any packet or leave its canvas stack unbalanced.
let depth=0,teeth=0
const words=new Set()
const call=(...args)=>{for(const x of args)if(typeof x==='number')assert(Number.isFinite(x))}
const ramp=(...args)=>{call(...args);return {addColorStop:call}}
const c=new Proxy({
 save(){depth++},restore(){depth--;assert(depth>=0)},
 fillText(t,...args){words.add(t);call(...args)},
 quadraticCurveTo(...args){teeth++;call(...args)},
 createLinearGradient:ramp,createRadialGradient:ramp
},{get:(obj,key)=>key in obj?obj[key]:call})
for(const look of [regular,maw,end]){
 const a=run(look,look!==regular)
 for(const phase of ['warn','fire','hit','watch']){
  a.until(phase);a.tick(5)
  const encoded=JSON.stringify(a.s)
  assert(encoded.length<1024)
  const packet=JSON.parse(encoded)
  for(const [w,h] of [[320,569],[390,844],[844,390],[1366,1024]]){
   for(const intro of [0,.9]){
    const p={x:w*.63,y:h*.49,size:h*.52}
    arcadeFX(c,p,packet,w,h,{...look,intro})
    arcadeFX(c,null,packet,w,h,look)
    assert.equal(depth,0)
   }
  }
  assert.equal(JSON.stringify(packet),encoded)
 }
}
assert(words.has('DODGE THE BITE')&&words.has('RELEASE TO EVADE')&&words.has('FINAL BOSS'))
assert(teeth>0)
console.log('PASS attack timing, bite lunge, laser, evasion, stun, progression, co-op, synced portraits and landscape FX')
