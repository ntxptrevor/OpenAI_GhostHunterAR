// Node 20+ smoke test of the game mixer. No microphone or external requests.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Sound} from './dist/sound.js'

const starts=[]
function param(){
 return {events:[],setValueAtTime(...a){this.events.push(a)},linearRampToValueAtTime(...a){this.events.push(a)},
  setTargetAtTime(...a){this.events.push(a)},exponentialRampToValueAtTime(...a){this.events.push(a)}}
}
function node(){
 return {targets:new Set(),connect(out){this.targets.add(out)},disconnect(out){this.targets.delete(out)},
  start(){if(this.buffer?.file)starts.push(this)},stop(when){this.stopped=when??true},
  frequency:param(),gain:param(),offset:param(),Q:param()}
}
class Context {
 constructor(){this.currentTime=0;this.sampleRate=48000;this.state='suspended';this.destination=node()}
 async resume(){this.state='running'}
 async suspend(){this.state='suspended'}
 createBuffer(){return {getChannelData:()=>new Float32Array(128)}}
 async decodeAudioData(file){return {file,duration:2.92}}
 createBufferSource=node
 createGain=node
 createOscillator=node
 createBiquadFilter=node
 createConstantSource=node
 createMediaStreamDestination(){
  const track={stop(){this.stopped=true}}
  return {stream:{getAudioTracks:()=>[track],getTracks:()=>[track]}}
 }
}
globalThis.window={AudioContext:Context}
globalThis.fetch=async file=>{
 assert(readFileSync(new URL('./dist/'+file,import.meta.url)).length>10000)
 return {arrayBuffer:async()=>file}
}
const s=new Sound(),hunt={state:'hunt'}
const count=()=>starts.filter(v=>v.buffer.file==='audio/charge.mp3').length
s.init();await Promise.all(Object.values(s.samples))
const track=s.audioTrack()
assert(track&&s.bus.targets.has(s.tape))
s.next=8 // A scanner beep must not delay the first trigger.
s.tick(hunt,true);await Promise.resolve()
assert.equal(count(),1)
const first=s.chargeVoice
assert.equal(first.src.loop,false)
assert(first.amp.targets.has(s.bus))
s.ctx.currentTime=.04;s.tick(hunt,false)
assert(first.src.stopped>.46&&first.src.stopped<.85)
assert.equal(first.amp.gain.events.at(-1)[0],0)
for(let i=0;i<5;i++){s.tick(hunt,true);s.tick(hunt,false)}
await s.play('charge')
assert.equal(count(),1,'Taps and simultaneous beams may not stack the charge')
first.src.onended();s.ctx.currentTime=1
s.tick(hunt,true);await Promise.resolve()
assert.equal(count(),2)
s.ctx.currentTime=4;s.chargeVoice.src.onended()
s.tick(hunt,true);await Promise.resolve()
assert.equal(count(),2,'No repeat on long holds')
s.tick(hunt,false)
await s.play('charge');assert.equal(count(),3)
assert.equal(s.chargeVoice.src.stopped,undefined)
s.play('rush');await Promise.resolve()
assert(starts.some(v=>v.buffer.file==='audio/warrior.mp3'))
s.quiet();assert.equal(s.chargeVoice,null)
s.endTape();assert(track.stopped&&!s.tape)
s.init();s.tick(hunt,true);s.clear();await Promise.resolve()
assert.equal(count(),3,'Clearing cancels a pending cue')
s.toggle();await s.play('charge');assert.equal(count(),3)
assert.equal(s.audioTrack(),null)
console.log('PASS: charge onset, tail, anti-stack, no loop, inspection, roar, recording bus, pause, clear and mute')
