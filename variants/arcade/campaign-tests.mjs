import assert from 'node:assert/strict'
import {Campaign,teamCampaign} from './dist/campaign.js'
import {Hunt} from './dist/hunt.js'
import {Arena} from './dist/arena.js'
const model={warmup:async()=>true}
const ctx={pose:{size:400,x:195,y:360},w:390,h:780,map:null,edge:.2}
const targets=new Set()
for(let seed=1;seed<=48;seed++){
 const s=new Hunt(true),game=new Campaign(model,seed)
 s.state='hunt'
 game.solo(s,.05,ctx)
 assert.equal(game.number,1);assert.equal(s.health,100)
 targets.add(game.pool.count)
 await game.pool.start(model)
 for(let n=1;n<=game.pool.count;n++){
  assert.equal(game.number,n)
  if(n===2){
   assert.equal(game.name,'Blue Maw')
   assert(Math.abs(1.78*s.sizeRatio-2.4384)<.0001)
  }
  s.state='won'
  assert.equal(game.solo(s,.05,ctx),'advance')
  assert.equal(s.state,'peek')
 }
 assert(game.final&&game.ready)
 s.state='won';game.solo(s,.05,ctx);assert.equal(s.state,'won')
}
assert.equal(targets.size,3)
let release
const slow={warmup:()=>new Promise(ok=>release=ok)}
const lead={s:new Arena(),role:0,peerBossReady:false},guest={s:new Arena(),role:1}
let n=0
const get=teamCampaign(lead,model,()=>false,()=>n++)
const guestGame=teamCampaign(guest,slow,()=>false,()=>{})
function tick(){
 lead.onTick(lead.s,.04,[{visible:true},{visible:true}])
 guest.s=structuredClone(lead.s)
 for(const p of [lead,guest])p.decorate({size:310,x:185,y:382},p.s,model,390,780)
 assert.equal(get().name,guestGame().name)
}
tick()
await get().pool.start(model)
const capture=()=>{lead.s.setState('trap');lead.s.age=2.23;tick()}
for(let i=0;i<get().pool.count+1;i++)capture()
assert(!get().final&&get().pool.look.sub&&!guestGame().ready)
await new Promise(r=>setTimeout(r,20));release(true);await guestGame().pool.start(slow)
tick();lead.peerBossReady=guest.bossReady
capture()
assert(get().final&&guestGame().final)
assert.equal(n,get().number-1)
assert.deepEqual(get().pool.look,guestGame().pool.look)
assert(lead.s.strength>3)
console.log('PASS: 48 seeded campaigns, guaranteed eight-foot Blue Maw, delayed peer, extra guardians, boss render gate and synchronized finale')
