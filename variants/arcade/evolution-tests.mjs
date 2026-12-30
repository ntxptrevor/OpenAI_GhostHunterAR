import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {Evolution,sculpt} from './dist/evolution.js'
import {Specter} from './dist/specter.js'

const read=name=>{
 const buffer=readFileSync(new URL('./dist/'+name+'.bin',import.meta.url))
 const n=buffer.readUInt32LE(),offset=buffer.byteOffset+8
 return {v:new Float32Array(buffer.buffer,offset,n*7),i:new Uint16Array(buffer.buffer,offset+n*28,buffer.readUInt32LE(4))}
}
const model=Object.assign(new Specter(),read('wailer'),{warden:read('warden'),head:read('diadem')})
const forms=new Map(),bosses=new Map(),lengths=new Set()
for(let seed=0;seed<240;seed++){
 const a=new Evolution(seed),b=new Evolution(seed)
 assert(a.count>=3&&a.count<=5)
 assert.equal(a.count,b.count)
 lengths.add(a.count)
 assert.equal(a.order[1],2)
 assert.equal(a.look.kind,1)
 assert.equal(new Set(a.order).size,a.count)
 assert.equal(a.ready,false)
 for(let stage=1;stage<=a.count+2;stage++){
  assert.equal(a.number,stage)
  assert.equal(a.look.sub,stage>a.count)
  assert.equal(a.final,false)
  if(stage===2)assert.equal(a.name,'Blue Maw')
  assert.deepEqual(JSON.parse(JSON.stringify(a.look)),b.look)
  forms.set(a.look.kind,a.look)
  a.next()
  b.next(false)
 }
 bosses.set(a.regent.seed%4,a.regent)
}
assert.equal(lengths.size,3)
assert.equal(forms.size,7)
assert.equal(bosses.size,4)
for(const look of [...forms.values(),...bosses.values()]){
 const a=sculpt(look,model),b=sculpt(structuredClone(look),model)
 assert.deepEqual(a,b)
 assert(a.v.every(Number.isFinite))
 assert(a.i.every(i=>i<a.v.length/7))
 assert.equal(a.i.length%3,0)
 assert(a.v.length/7<65536)
 assert(a.i.length>model.i.length)
 if(look.final){
  assert(a.bodyCount>model.warden.i.length)
  assert(a.i.length-a.bodyCount>model.head.i.length)
  assert(a.i.subarray(0,a.bodyCount).every(i=>i<a.headStart))
  assert(a.i.subarray(a.bodyCount).every(i=>i>=a.headStart))
 }
}
const e=new Evolution('test'),f=new Evolution('test')
let ack
const wait={warmup:()=>new Promise(resolve=>{ack=resolve})}
const pending=e.start(wait)
assert.equal(pending,e.start(wait))
await new Promise(resolve=>setTimeout(resolve,8))
assert(!e.ready)
ack(true)
assert.equal(await pending,true)
assert.equal(await f.start({warmup:()=>true}),true)
for(const stage of [e,f]){
 for(let n=0;n<stage.count;n++)stage.next(false)
 assert(stage.look.sub)
 const form=stage.next(true)
 assert.equal(stage.final,true)
 assert.equal(form,stage.next())
 assert.equal(stage.number,stage.count+2)
}
assert.deepEqual(e.look,f.look)
const failure=new Evolution(100)
let tries=0
assert.equal(await failure.start({warmup:()=>{if(++tries===1)throw Error('context lost');return false}}),false)
assert.equal(tries,3)
assert.equal(failure.ready,false)
for(let n=0;n<12;n++)assert.equal(failure.next().final,false)
const recovery=new Evolution(48)
assert.equal(await recovery.start({warmup:()=>++tries===5}),true)
assert.equal(recovery.attempts,2)
assert.equal(model.warmup(recovery.regent),false)
model.lost=true
assert.equal(model.warmup(recovery.regent),false)
model.lost=false
console.log('Seeded waves, Blue Maw, seven regular/interim forms, four boss archetypes, geometry bounds, retries and two-player readiness passed')

// When a native canvas is installed, run the real software renderer as well.
// The project and the deterministic tests above need no npm dependencies.
let canvas
try{canvas=createRequire(import.meta.url)('@napi-rs/canvas')}catch(error){
 if(error.code!=='MODULE_NOT_FOUND')throw error
}
if(canvas){
 const {createCanvas}=canvas
 globalThis.document={createElement:()=>createCanvas(224,224)}
 try{
  model.software=createCanvas(96,96).getContext('2d')
  for(const look of bosses.values()){
   assert(model.warmup(look),look.name+' failed pixel validation')
   const cache=model.mesh(look)
   model.render({look,x:48,y:48,size:82,time:.2,spin:.1},96,96,1,false)
   assert.equal(cache,model.mesh(look))
   assert(model.software.getImageData(0,0,96,96).data.some(v=>v))
  }
  const blank=Object.assign(new Specter(),{software:model.software,cpu(){}})
  assert.equal(blank.warmup(recovery.regent),false)
  blank.cpu=(p,w,h,d,c)=>{c.fillStyle='white';c.fillRect(0,0,w,h)}
  assert.equal(blank.warmup(recovery.regent),false)
  console.log('Software offscreen rendering, readback, cache reuse and empty/solid rejection passed')
 }finally{delete globalThis.document}
}else console.log('Optional native canvas unavailable. Software pixel checks skipped.')
