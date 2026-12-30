import {Shutter} from './dist/capture.js'
import assert from 'node:assert/strict'
let time=0,id=0,alarms=new Map()
globalThis.setTimeout=(fn,dt=0)=>{alarms.set(++id,{fn,t:time+dt});return id}
globalThis.clearTimeout=id=>alarms.delete(id)
globalThis.performance={now:()=>time}
function tick(dt=0) {
 const end=time+dt
 while(true) {
  const [id,alarm]=[...alarms].sort((a,b)=>a[1].t-b[1].t)[0]||[]
  if(!alarm||alarm.t>end)break
  alarms.delete(id);time=alarm.t;alarm.fn()
 }
 time=end
}
class Dispatcher extends EventTarget{
 emit(type,args={}){
  const e=new Event(type)
  Object.assign(e,args)
  this.dispatchEvent(e)
 }
}
globalThis.window=new Dispatcher()
globalThis.document=new Dispatcher()
let tracks=0,captures=[],results=[],errors=[],clips=[],latest=null
const s={video:null,hall:{naturalWidth:1600,naturalHeight:900},hallX:3,hallY:7,spirit:{name:'model'},fx:{name:'effects'},w:390,h:844}
class Stream {
 constructor(){this.track={stop(){tracks--}};tracks++}
 getTracks(){return [this.track]}
}
class Canvas {
 constructor(){latest=this; this.frames=[]}
 getContext(){return {canvas:this,setTransform:(...t)=>this.matrix=t,drawImage:(...args)=>this.frames.push(args)}}
 toBlob(fn,type,quality){captures.push([this.width,this.height,this.frames,this.matrix,type,quality]);setTimeout(()=>fn(new Blob(['jpg'],{type})))}
 captureStream(fps){assert.equal(fps,24);return new Stream()}
}
class Recorder {
 static available='video/mp4'
 static isTypeSupported(t){return this.available===t}
 constructor(stream,opts){this.stream=stream;this.mimeType=opts.mimeType;this.state='inactive';clips.push(this)}
 start(){this.state='recording'}
 stop(){this.state='inactive'; setTimeout(()=>{this.ondataavailable({data:new Blob(['abc'],{type:this.mimeType})});this.onstop()})}
}
globalThis.MediaRecorder=window.MediaRecorder=Recorder
document.createElement=tag=>{assert.equal(tag,'canvas');return new Canvas()}
const b=new Dispatcher()
b.classList={add(k){b[k]=true},remove(k){b[k]=false}}
b.setPointerCapture=id=>b.captured=id
let enabled=true
const counter={}
const sh=new Shutter({button:b,counter,source:()=>s,ready:file=>results.push(file),error:e=>errors.push(e),enabled:()=>enabled})
const down=(id=1)=>b.emit('pointerdown',{button:0,pointerId:id})
const up=(id=1)=>b.emit('pointerup',{button:0,pointerId:id})
const release=()=>{up();b.emit('lostpointercapture',{pointerId:1});b.emit('click',{detail:1})}
const frame=ms=>{tick(ms);sh.frame();tick()}
const hold=()=>{down();frame(400)}
enabled=false;down();release();frame(1000);assert(!sh.busy);assert.equal(results.length,0);enabled=true
down();up(2);b.emit('pointercancel',{pointerId:1});frame(400);assert.equal(results.length,0)
down();tick(90);release();frame(20);assert.equal(results.length,1);assert.equal(results[0].type,'image/jpeg');assert.match(results[0].name,/\.jpg$/)
const [w,h,layers]=captures[0];assert(w%2===0&&h===1920)
assert.equal(layers.length,3)
assert(layers[0][0]===s.hall&&layers[1][0]===s.spirit&&layers[2][0]===s.fx)
assert.equal(layers[0][4],s.h*1.08);assert(Math.abs(layers[0][2]-(7-s.h*.04))<1e-6)
s.video={readyState:2,videoWidth:1920,videoHeight:1080}
b.emit('click',{detail:0});frame(20);assert.equal(results.length,2);assert.equal(captures[1][2][0][2],0);assert(captures[1][2][0][0]===s.video)
hold();assert.equal(counter.hidden,false);assert.equal(latest.height,1280);assert.equal(tracks,1);assert(b.rec)
for(let i=0;i<40;i++)frame(50)
assert.equal(counter.textContent,'00:02');release();tick();assert(!b.rec&&counter.hidden);assert.equal(tracks,0);assert.equal(results[2].type,'video/mp4');assert.match(results[2].name,/\.mp4$/);assert.equal(results[2].size,3)
Recorder.available='video/webm;codecs=vp8'
hold();frame(1000);sh.stop();tick();assert.equal(results[3].type,'video/webm');assert.equal(tracks,0);assert.equal(sh.busy,false)
hold();frame(44999);assert(!b.rec);assert.equal(results.length,5);assert.equal(tracks,0);release();frame(1);assert.equal(results.length,5)
hold();frame(100);s.w=844;s.h=390;frame(100);assert.equal(results.length,6);assert.equal(tracks,0)
hold();document.hidden=true;document.emit('visibilitychange');tick();assert.equal(results.length,7);assert.equal(tracks,0)
document.hidden=false;window.MediaRecorder=null;hold();release();frame(50);assert.equal(errors.length,1);assert.equal(results.length,7);assert.equal(tracks,0)
down();release();frame(100);assert.equal(results.length,8)
s.video.readyState=0
down();release();frame(20);assert.equal(errors.length,2);assert.equal(tracks,0);assert.equal(alarms.size,0)
console.log('PASS taps, pointer capture and cancellation, hall/camera cover cropping, layers, VoiceOver click, MP4 and WebM, rotation and background, 45s limit, feature fallback and stream cleanup')
