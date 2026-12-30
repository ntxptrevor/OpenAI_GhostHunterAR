// Run with Node 20+ from the project root. All scenes and sensors are synthetic.
import assert from 'node:assert/strict'
import {estimateFlow} from './dist/optical.js'
import {Sensors,rearHeading} from './dist/sensors.js'
import {Survey} from './dist/survey.js'
const close=(actual,expected,tolerance=.001)=>assert(Math.abs(actual-expected)<tolerance,actual+' vs '+expected)
let photo
function texture(w,h,dx=0,dy=0,zoom=1){
 const frame=new Uint8Array(w*h)
 photo=new Uint8Array(w*h*4)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=Math.round((x-w/2)/zoom+w/2-dx),v=Math.round((y-h/2)/zoom+h/2-dy)
  const z=Math.sin(u*352.34+v*8.243)*63763,i=y*w+x
  frame[i]=(z-Math.floor(z))*255
  photo[i*4]=photo[i*4+1]=photo[i*4+2]=frame[i]
 }
 return frame
}
const first=texture(52,112)
const flow=(x,y,z=1)=>estimateFlow(first,texture(52,112,x,y,z),52,112,83)
const flat=new Uint8Array(first.length)
assert.equal(estimateFlow(flat,flat,52,112,83),null)
close(flow(0,0).yaw,0);close(flow(0,0).travel,0)
assert(flow(-4,0).yaw>0&&flow(4,0).yaw<0)
assert(flow(0,3).pitch>0&&flow(0,-3).pitch<0)
assert(flow(0,0,1.05).travel>0)
const portrait=(alpha,beta=90,gamma=0)=>({alpha,beta,gamma})
close(rearHeading(portrait(90)),-90)
close(rearHeading(portrait(270,80)),90)
assert.equal(rearHeading(portrait(null)),null)
assert.equal(rearHeading(portrait(35,0)),null)

globalThis.document={createElement:()=>({getContext:()=>({
 canvas:{},drawImage(){},clearRect(){},getImageData:()=>({data:photo})
})})}
globalThis.window={addEventListener(){},removeEventListener(){}}
const track={readyState:'live',stop(){},getSettings:()=>({facingMode:'environment'})}
const stream={getVideoTracks:()=>[track],getTracks:()=>[track]}
let constraints
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{mediaDevices:{
 getUserMedia:async options=>{constraints=options;return stream}
}}})
const video={videoWidth:52,videoHeight:112,readyState:4,currentTime:0,async play(){}}
const g={turn(y){this.yaw+=y},yaw:0,tilt(p){this.pitch+=p},pitch:0,step(){this.steps++},steps:0,state:'hunt'}
// Drive motion events and animation frames from one deterministic clock.
let ms=0
Object.defineProperty(globalThis,'performance',{value:{now:()=>ms},configurable:true})
const s=new Sensors(video)
await s.open(g,{requireRear:true})
assert.equal(constraints.audio,false);assert.equal(constraints.video.facingMode.exact,'environment')
for(let i=0;i<5;i++){
 texture(52,112,-i*3,i);ms+=100;video.currentTime+=.1;s.sample(video.currentTime,390,840)
}
assert(g.yaw>0&&g.pitch>0&&s.tracking)
const old=g.yaw
s.orientation(portrait(1));s.orientation(portrait(359))
assert(s.oriented);close(g.yaw-old,2)
texture(52,112,-15,5);video.currentTime=.6;s.sample(.6,390,840)
close(g.yaw-old,2) // No simultaneous camera-flow and gyroscope turns.
s.sample(.7,390,840);s.sample(3.6,390,840);assert(s.lost)
s.stop();assert(!s.tracking)
// Bounded drift and heading discontinuities. Optical frames are held still
// while yaw drifts 6 degrees over five seconds, with 120 Hz animation frames
// and 60 Hz inertial samples. The camera does not physically move.
ms=5000
await s.open(g)
texture(52,112)
let start=g.yaw
for(let i=0;i<600;i++){
 ms+=1000/120
 if(i%2===0)s.orientation(portrait(50-.01*i,90+.18*Math.sin(.13*i)))
 if(i%4===0)video.currentTime+=1/30
 s.sample(ms/1000-.003,390,840)
}
close(g.yaw,start,.56);assert.equal(g.steps,0)
assert(s.oriented&&s.tracking&&!s.lost)
close(s.correctYaw(.38),.38);start+=.38
for(let i=0;i<90;i++){
 ms+=16
 s.orientation(portrait(44+.14*Math.sin(i),90+.2*Math.cos(i)))
}
close(g.yaw,start,.56)
const previous=g.yaw,lastPitch=g.pitch
s.orientation(portrait(126));s.orientation(portrait(126))
s.orientation(portrait(126,145));s.orientation(portrait(126,90))
close(g.yaw,previous);close(g.pitch,lastPitch)
s.orientation(portrait(320,0));s.orientation(portrait(320,90));s.orientation(portrait(320,90))
close(g.yaw,previous)
s.correctYaw(-.4)
for(let i=1;i<=28;i++){ms+=17;s.orientation(portrait(320-i))}
close(g.yaw,previous-.4+28,.56)
const accel=(v,spin=0)=>{
 ms+=20
 s.motion({accelerationIncludingGravity:{x:0,y:9.81+v,z:0},rotationRate:{alpha:spin}})
}
for(let i=0;i<100;i++)accel(i%20<5?2.1:0,95)
for(let i=0;i<100;i++)accel(i%25===0?2:.4*Math.sin(i))
assert.equal(g.steps,0,'Rotation and isolated spikes should not advance the map')
for(let i=0;i<50;i++)accel(i%25<4?1.9:0)
assert.equal(g.steps,2,'Sustained, distinct stride impulses must register')
s.stop()

// Without motion access, small alternating visual tremors or pure pans do
// not count as strides. The initial orientation survives each return trip.
await s.open(g)
start=g.yaw
for(let i=0;i<=56;i++){
 ms+=90;video.currentTime+=.09
 texture(52,112,i%2,0)
 s.sample(ms/1000,390,840)
}
close(g.yaw,start,.1);assert.equal(g.steps,2)
s.stop()
track.getSettings=()=>({facingMode:'user'})
await assert.rejects(s.open(g,{requireRear:true}),/rearCameraRequired/)

const v={videoWidth:192,videoHeight:108,readyState:4}
for(const stride of [true,false]){
 const map=new Survey()
 for(let i=0;i<6;i++){
  texture(192,108,-18*i)
  map.sample(v,i*500,192,108,0,0,stride?i:0)
 }
 assert(map.x>1.8&&Math.abs(map.y)<.1)
 assert(map.points.length>5&&map.walls.length&&map.quality.confirmed>=5)
 if(stride)close(map.walls[0].y1,192*.74*.53/18,.025)
}
const still=new Survey()
texture(192,108)
for(let i=0;i<8;i++)still.sample(v,i*500,192,108,0,0,0)
assert(!still.walls.length&&!still.x&&!still.y&&!still.points.length)
// Returning to identical pixels should reduce the simulated accumulated
// error in both directions without creating any motion on the minimap.
texture(192,108)
for(const [original,offset] of [[0,3],[0,-3],[358,4],[2,-4],[175,-5.5]]){
 const lock=new Survey()
 let yaw=(original+offset+360)%360
 lock.sample(v,0,192,108,original,0,0)
 for(let k=1;k<=21;k++)lock.sample(v,k*500,192,108,yaw,0,0,d=>{
  assert(Math.sign(d)===-Math.sign(offset)&&Math.abs(d)<=.42)
  yaw=(yaw+d+360)%360
 })
 close((yaw-original+540)%360-180,0,.45);close(lock.x,0);close(lock.y,0)
}
const blank=new Survey()
photo.fill(0)
for(let i=0;i<8;i++)blank.sample(v,i*500,192,108,25*i,0,i)
assert(!blank.points.length&&!blank.walls.length&&!blank.spots.length)
console.log('PASS: optical motion, portrait yaw, stationary drift, signed visual yaw correction across north, rebase, gait, 120 Hz timing, gyro override, rear camera, feed loss, step and visual mapping, no invented walls')
