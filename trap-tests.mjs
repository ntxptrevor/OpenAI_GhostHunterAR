import assert from 'node:assert/strict'
import {trapFrame,trapSound,deploy,previewFrame} from './dist/trap.js'
import {Arena} from './dist/arena.js'
import {drawFX} from './dist/effects.js'
import {Sound} from './dist/sound.js'
import {readFileSync} from 'node:fs'
const live=age=>({state:'trap',age}),shot=age=>({state:'stun',shot:{age}})
for(let i=0;i<=330;i++){
 const f=trapFrame(live(i/145))
 assert(f.power<=1&&f.door<=1&&f.door>=0&&f.power>=0)
 assert(f.travel===1&&f.live&&!f.fail)
 const miss=trapFrame(shot(i/230));assert.equal(miss.power,0);assert(!miss.sealed)
}
assert.equal(trapFrame(shot(.55)).fail,true)
assert.equal(trapFrame(shot(1.4)).travel,0)
assert.equal(trapFrame(live(.25)).door,1)
assert.equal(trapFrame(live(.35)).power,1)
assert.equal(trapFrame(live(1.92)).power,0)
assert.equal(trapFrame(live(1.92)).door,0)
assert(trapFrame(live(1.92)).sealed)
const audio=new Sound()
for(const [cue,limit] of [['throw',.67],['miss',.92],['trap',2.25]]){
 let n=0
 audio.pulse=(type,a,b,seconds,gain,delay=0)=>{
  assert(seconds>0&&seconds<=2&&gain>0&&gain<1&&a>0&&b>0)
  assert(seconds+delay<=limit)
  n++
 }
 audio.play(cue);assert(n>=3)
}
const a=new Arena()
a.state='stun';a.left=8
let misses=0,prev=0
for(let i=0;i<160;i++){
 a.step(.01,[{x:.05,y:.14},{x:.98,y:.79}],i===0?0:null)
 if(a.seq!==prev&&a.event==='miss')misses++
 prev=a.seq
}
assert.equal(misses,1)
let depth=0,paint=0
function validate(...args){for(const k of args)if(typeof k==='number')assert(Number.isFinite(k))}
const c=new Proxy({canvas:{width:720,height:430},globalAlpha:1,save(){depth++},restore(){depth--;assert(depth>=0)},fill(){paint++},createLinearGradient(...args){validate(...args);return {addColorStop:validate}},createRadialGradient(...args){validate(...args);return {addColorStop:validate}}},{get:(o,k)=>o[k]??validate})
for(let [w,h] of [[320,568],[390,844],[852,393],[1024,768]]){
 for(let t=0;t<2.251;t+=.031){
  drawFX(c,live(t),null,w,h)
  drawFX(c,live(t),null,w,h,{duo:true,foot:{x:w*.67,y:h*.7}})
  deploy(c,shot(t),w,h)
  previewFrame(c,t)
  assert.equal(depth,0)
 }
}
previewFrame(c,null);assert(paint>500)
console.log('PASS trap timing, paired doors, capture and rejection sounds, solo and co-op draws, field guide and display sizes')
