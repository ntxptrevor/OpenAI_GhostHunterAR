import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Run,roster,FINAL,decorate} from './dist/roster.js'
import {Hunt,beamHit} from './dist/hunt.js'
import {sculpt} from './dist/sculpt.js'

assert.equal(roster.filter(f=>!f.boss).length,6)
assert.equal(roster.filter(f=>f.boss).length,3)
assert.equal(new Set(roster.map(f=>f.id)).size,9)
assert.equal(roster.find(f=>f.id==='maw').height,2.4384)
for(const f of roster){
 if(['wailer','warden'].includes(f.id))continue
 const {v,i}=sculpt(f.id,123)
 assert(v.length%7===0 && v.length/7<65536 && v.every(Number.isFinite),f.name)
 assert(i.length%3===0 && i.length>1000 && i.every(n=>n<v.length/7),f.name)
}
for(const file of ['wailer','warden','diadem']){
 const b=readFileSync(new URL('./dist/'+file+'.bin',import.meta.url))
 assert.equal(b.length,8+b.readUInt32LE(0)*28+b.readUInt32LE(4)*2)
}
assert.deepEqual(sculpt('king',1),sculpt('king',1))
assert.notDeepEqual(sculpt('king',1).v,sculpt('king',54321).v)

function play(quick,w,h,delay){
 const g=new Hunt(quick,()=>.4)
 const run=g.run=new Run(7),captures=[]
 const dt=.05
 let last=''
 for(let frame=0;frame<18000 && !['won','lost'].includes(g.state);frame++){
  if(g.state==='sweep'){
   g.heading=g.target
   if(frame%20===0)g.step()
  }
  if(g.anchor)g.heading=Math.atan2(g.anchor.x,g.anchor.y)*180/Math.PI
  const p=g.state==='sweep'?null:g.pose(w,h,false)
  if(p)assert.equal(p.species,run.index)
  if(g.state==='hunt'&&last!=='hunt')captures.push(run.index)
  if(g.state==='stun'&&!g.shot){
   assert(g.aim(p,w,h),run.foe.name)
   assert(g.throwTrap(p,w,h))
  }
  last=g.state
  g.tick(dt,{w,h,scare:false,pose:p,hit:beamHit(p,{x:w*.5,y:h*.46}),firing:g.state==='hunt',kingReady:run.extra>=delay})
 }
 assert.equal(g.state,'won')
 assert.equal(run.hp,100)
 assert.deepEqual(captures,[0,1,2,3,4,5,6,7,...(delay?[5,2]:[]),8])
 assert.equal(run.caught,captures.length)
 assert(g.events.includes('parry'))
}
play(true,390,844,0)
play(false,844,390,2)

for(let i=0;i<roster.length;i++){
 const run=new Run(54,i),events=[]
 for(let j=0;j<300 && !run.strike;j++)run.combat(.05,false,e=>events.push(e))
 assert.equal(run.hp,100-run.foe.damage)
 assert.deepEqual(events,['warning',i===FINAL?'laser':'wound'])
 assert.equal(run.advance(true),false)
}
const g=new Hunt(true,()=>.4)
g.run=new Run(0,FINAL)
g.nextWave({w:390,h:844})
for(let k=0;k<500;k++)g.tick(.05,{w:390,h:844,scare:false,firing:false,hit:false})
assert.equal(g.state,'lost')
assert.equal(g.run.hp,0)
const maw=new Run(1,4)
maw.strike=.245
const p={size:300,y:300}
assert(decorate({...p},maw,'hunt',true).size>p.size)
assert.equal(decorate({...p},maw,'hunt',false).size,p.size)
console.log('PASS solo campaign, late render and reinforcements, all meshes, practice, warnings, deflections, defeat and scare setting')
