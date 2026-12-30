import assert from 'node:assert/strict'
import fs from 'node:fs'
import {Hunt,beamHit,instructions} from './dist/hunt.js'
import {startMid,midPose,skins} from './dist/midboss.js'
import {buildRig,poseRig} from './dist/shell.js'

const rig=buildRig()
assert.equal(rig.ranges.length,11)
assert.equal(Math.max(...rig.i)+1,rig.v.length/6)
for(const skin of skins){
 const data=fs.readFileSync('dist/'+skin.id+'.webp')
 assert.equal(data.subarray(8,12).toString(),'WEBP')
 assert.equal(data.subarray(12,16).toString(),'VP8X')
 assert(data[20]&16,'Alpha is required')
 assert.equal(data.readUIntLE(24,3)+1,1086)
 assert.equal(data.readUIntLE(27,3)+1,1448)
}
function fight(quick,practice=null){
 const g=new Hunt(quick,()=>.13)
 g.heading=175
 if(!quick){
  g.viewer={x:3.83,y:-7.1};g.viewPitch=0;g.viewFocal=785
 }
 g.state='won';g.charge=1;g.shot={age:1}
 assert(startMid(g,practice));assert(!startMid(g,practice))
 assert.equal(g.state,'hunt');assert.equal(g.shot,null);assert.equal(g.charge,0)
 return g
}
function frame(g,dt,w,h,held){
 const p=midPose(g,g.pose(w,h,false),w,h,false)
 assert([p.x,p.y,p.size,p.spin,p.fade,p.mix].every(Number.isFinite))
 const firing=held==='always'||(held==='aim'&&g.mid.stage==='open')
 g.tick(dt,{pose:p,w,h,firing,hit:firing&&beamHit(p,{x:w*.5,y:h*.46})})
 return p
}
let count=0
for(const [w,h] of [[320,568],[390,844],[432,932],[844,390],[1280,800]]){
 for(const dt of [1/120,1/60,.05,.15,.32])for(const quick of [true,false])for(const practice of [null,0,1]){
  const g=fight(quick,practice)
  const seen=new Set(),home={...g.anchor},stages=new Set()
  for(let i=0;i<26/dt&&g.state==='hunt';i++){
   const p=frame(g,dt,w,h,'aim')
   seen.add(p.skin);stages.add(g.mid.stage)
   assert.equal(p.rush,0)
   assert.deepEqual(g.anchor,home)
   if(g.mid.stage==='warn')assert.match(instructions(g,!quick,false)[0],/Release/)
   if(i%19===0){
    const bones=poseRig(rig.ranges,p)
    assert(bones.every(b=>b.every(Number.isFinite)))
    assert.equal(bones.length,11)
   }
  }
  assert.equal(g.state,'stun')
  assert.deepEqual([...seen],practice===null?[0,1]:[practice])
  assert(stages.has('pulse'));assert.equal(g.mid.pack,3)
  const p=midPose(g,g.pose(w,h,false),w,h,false)
  assert(g.aim(p,w,h))
  assert(g.throwTrap(p,w,h))
  for(let i=0;i<4/dt&&g.state!=='won';i++)frame(g,dt,w,h,false)
  assert.equal(g.state,'won');count++
 }
}
const failed=fight(true)
for(let i=0;i<700&&failed.state==='hunt';i++)frame(failed,.04,390,844,'always')
assert.equal(failed.state,'lost');assert.equal(failed.mid.pack,0)
assert.equal(failed.events.filter(e=>e==='short').length,3)
const escaped=fight(false)
while(escaped.state!=='stun'&&escaped.time<30)frame(escaped,.05,390,844,'aim')
assert.equal(escaped.state,'stun')
escaped.turn(173)
const hidden=frame(escaped,.05,390,844,false)
assert.equal(hidden.size,0)
assert(!escaped.aim(hidden,390,844));escaped.throwTrap(hidden,390,844)
for(let i=0;i<166;i++)frame(escaped,.05,390,844,false)
assert.equal(escaped.state,'hunt');assert.equal(escaped.mid.skin,1)
assert(escaped.charge>=.5&&escaped.charge<.6)
const friend=new Hunt(false);friend.boss=true;assert(!startMid(friend))
console.log('PASS',count,'mid-boss captures, live/quick projection, two skins, 11-joint rig, practice, pulses, loss, offscreen escape, friend isolation')

// Play the complete campaign, including the handoff both ways. Preserve the
// independent material seed, pending Queen, campaign health and King gate.
import {Run} from './dist/roster.js'
for(const [quick,w,h] of [[true,390,844],[false,844,390]]){
 const g=new Hunt(quick,()=>.4),run=g.run=new Run(206)
 const encounters=[],dt=.05
 let savedHP=null,last=''
 for(let i=0;i<18000&&!['lost','won'].includes(g.state);i++){
  if(g.state==='sweep'){g.heading=g.target;if(i%20===0)g.step()}
  if(g.anchor)g.heading=Math.atan2(g.anchor.x,g.anchor.y)*180/Math.PI
  let p=g.state==='sweep'?null:g.pose(w,h,false)
  if(g.mid){
   p=midPose(g,p,w,h,false)
   assert.equal(g.mid.campaign,run)
   assert.equal(run.foe.id,'queen')
   assert.equal(g.run,null)
   savedHP??=run.hp
   assert.equal(run.hp,savedHP)
  }
  const id=g.mid?skins[g.mid.skin].id:run.foe.id
  if(g.state==='hunt'&&last!==id){encounters.push(id);last=id}
  if(g.state==='stun'&&!g.shot)assert(g.throwTrap(p,w,h))
  const fire=g.state==='hunt'&&(!g.mid||g.mid.stage==='open')
  g.tick(dt,{w,h,scare:false,pose:p,hit:beamHit(p,{x:w*.5,y:h*.46}),firing:fire,kingReady:true,shellReady:true})
 }
 assert.equal(g.state,'won')
 assert.equal(g.run,run)
 assert.equal(run.caught,10)
 assert.equal(run.hp,100)
 assert.deepEqual(encounters,['wailer','gazer','warden','widow','maw','mandonlax','ratchet-maw','queen','stag','oracle','king'])
}
console.log('PASS both full campaigns, round-two interlude, preserved HP, ten captures, Ash King last')

import {lockLevel} from './dist/solo-level.js'
{
 const g=new Hunt(false),campaign=g.run=new Run(48)
 for(let i=0;i<5;i++)campaign.advance(true)
 campaign.hp=64
 g.viewer={x:3,y:5};g.heading=0
 for(const dx of [0,.15]){
  if(g.mid){g.run=g.mid.campaign;g.mid=null}
  lockLevel(g,{x:3+dx,y:7,altitude:1.45})
  startMid(g)
  assert.deepEqual(g.anchor,{x:3+dx,y:7,z:1.45})
  assert.equal(g.mid.campaign.hp,64)
  assert.equal(g.mid.campaign.caught,5)
  assert.equal(g.mid.campaign.foe.id,'queen')
 }
 console.log('PASS mapped solo mid-boss and room rescan retain the Queen, capture count and HP')
}
