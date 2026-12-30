import {estimateFlow} from './optical.js'
import {clamp,wrap} from './hunt.js'
const RAD=Math.PI/180
// Yaw of the *rear camera*, not the top edge of the phone.
export function rearHeading({alpha,beta,gamma}){
 if(![alpha,beta,gamma].every(Number.isFinite))return null
 const a=alpha*RAD,b=beta*RAD,c=gamma*RAD
 const x=-Math.cos(a)*Math.sin(c)-Math.sin(a)*Math.sin(b)*Math.cos(c)
 const y=-Math.sin(a)*Math.sin(c)+Math.cos(a)*Math.sin(b)*Math.cos(c)
 return Math.hypot(x,y)<.35?null:Math.atan2(x,y)/RAD
}
export class Steps {
 constructor(){this.last=-1;this.floor=9.81;this.high=false;this.valid=0;this.blockUntil=-1}
 push(e,now){
  let a=e.accelerationIncludingGravity
  const gravity=Number.isFinite(a?.x)
  if(!gravity)a=e.acceleration
  if(![a?.x,a?.y,a?.z].every(Number.isFinite))return false
  let v=Math.hypot(a.x,a.y,a.z)
  if(gravity){
   if(!this.valid&&v>8&&v<11)this.floor=v
   this.floor+=.055*clamp(v-this.floor,-1.3,1.3)
   v-=this.floor // use one upward impact, not both halves of the gait cycle
  }
  this.valid++
  const rate=e.rotationRate
  if(rate&&Math.hypot(rate.alpha||0,rate.beta||0,rate.gamma||0)>52)this.blockUntil=now+.19
  if(v<.5)this.high=false
  if(now<this.blockUntil||this.valid<3||v>6.2)return false
  if(v>(gravity?1.24:1.5)&&!this.high){
   this.high=true
   if(now-this.last>.39){this.last=now;return true}
  }
  return false
 }
}
// Score column contrasts over several rows, ignoring bright points and top/bottom trim.
export function verticalEdge(data,w,h){
 let best=17,loc=null
 for(let x=3;x<w-3;x++){
  if(x>w*.37&&x<w*.63)continue
  let strength=0,continuity=0
  for(let y=3;y<h-3;y++){
   const i=y*w+x
   const d=Math.abs(data[i+1]-data[i-1])
   strength+=Math.min(80,d)
   if(d>15)continuity++
  }
  const score=strength/(h-6)*(continuity/(h-6))
  if(score>best){best=score;loc=(x+.5)/w}
 }
 return loc
}
export class Sensors{
 constructor(video){
  this.video=video
  const c=document.createElement('canvas');c.width=64;c.height=48
  this.ctx=c.getContext('2d',{willReadFrequently:true})
  this.cancel=0;this.pitch=0;this.oriented=false;this.visual=false;this.lost=false;this.flowCount=0
  this.orientation=e=>{
   if(!this.active)return
   const now=performance.now()*.001
   const v=rearHeading(e)
   const gap=now-this.lastOrientation
   if(v===null){
    // Horizontal phones have an ill-defined camera azimuth. Do not turn that
    // singularity into a half-turn or let optical flow take over while flat.
    if(Number.isFinite(e.alpha)&&Number.isFinite(e.beta)&&Number.isFinite(e.gamma)&&Math.abs(Math.cos(e.beta*RAD)*Math.cos(e.gamma*RAD))>.92){
     this.flat=true;this.bearing=null;this.oriented=false;this.previousPitch=null;this.baseFrame=null;this.prev=null
     return
    }
   }
   this.flat=false
   if(v!==null){
    if(this.bearing===null||gap>1.55){
     this.origin=v;this.relative=0;this.bearing=v;this.jump=null
    }else{
     const instant=wrap(v-this.bearing)
     if(Math.abs(instant)>clamp(gap*480+6,12,55)){
      // Suppress single bad samples. For a persistent compass reference change
      // retain the current game bearing and rebase instead of snapping.
      if(this.jump!=null&&Math.abs(wrap(this.jump-v))<7){
       this.origin=wrap(v-this.relative);this.bearing=v;this.jump=null
      }else this.jump=v
      return
     }
     this.jump=null
     if(Math.abs(instant)>Math.max(1.8,gap*52))this.rotatingUntil=now+.21
     // Absolute displacement from a single origin, wrapped in [-180,180).
     // Apply only its change so intentional drag/keyboard aim remains intact.
     const target=wrap(v-this.origin),delta=wrap(target-this.relative)
     if(Math.abs(delta)>.55){
      if(this.stillUntil>now&&Math.abs(delta)<1.4&&Math.abs(instant)<.16){
       this.origin=wrap(v-this.relative)
      }else{
       this.g.turn(delta);this.relative=target
      }
     }
     this.oriented=true;this.bearing=v
    }
    this.lastOrientation=now
    this.baseFrame=null
   }
   if(!Number.isFinite(e.beta)||!Number.isFinite(e.gamma))return
   const angle=-Math.asin(clamp(Math.cos(e.beta*RAD)*Math.cos(e.gamma*RAD),-1,1))/RAD
   const dt=now-this.lastTilt
   if(dt>.8||this.previousPitch==null){
    this.pitch=angle;this.previousPitch=angle
   }else{
    const delta=angle-this.previousPitch
    if(Math.abs(delta)>clamp(dt*450+6,12,48)){
     if(this.pitchJump==null||Math.abs(this.pitchJump-angle)>6){this.pitchJump=angle;return}
     this.previousPitch=angle;this.pitch=angle
    }else if(Math.abs(delta)>.48){
     if(Math.abs(delta)>Math.max(1.8,dt*52))this.rotatingUntil=now+.21
     if(this.g.state==='hunt'||this.g.state==='stun')this.g.tilt(delta)
     this.pitch=this.previousPitch=angle
    }
   }
   this.pitchJump=null;this.lastTilt=now
  }
  this.motion=e=>{
   if(!this.active)return
   const now=performance.now()*.001
   const prev=this.pace.valid
   const step=this.pace.push(e,now)
   if(this.pace.valid>=3&&this.pace.valid!==prev)this.lastMotion=now
   if(now<this.rotatingUntil||now<this.pace.blockUntil||this.flat||now<this.stillUntil){
    this.impact=null;return
   }
   if(step)this.impact={since:now,count:1}
   // Verify a sustained pulse and subsequent release. Isolated spikes,
   // rotations, long shakes and high-frequency hand tremors do not qualify.
   const hit=this.impact
   if(!hit)return
   const age=now-hit.since
   if(age>.27){this.impact=null;return}
   if(this.pace.high){if(!step&&prev!==this.pace.valid)hit.count++;return}
   this.impact=null
   if(hit.count>=2&&age>=.025&&now-this.lastStep>.39){
    this.g.step();this.lastStep=now
   }
  }
 }
 async open(g,{requireRear=false}={}){
  this.stop();this.g=g;this.pace=new Steps();this.oriented=false;this.bearing=null;this.edge=null;this.last=0;this.prev=null;this.lastStep=0
  this.pitch=0;this.lost=false;this.lastTilt=-Infinity;this.lastOrientation=-Infinity;this.lastMotion=-Infinity
  this.lastVisual=-Infinity;this.flowCount=0;this.travel=0;this.lastVideo=-1;this.drySince=null
  this.opened=performance.now()*.001
  const id=this.cancel
  if(!navigator.mediaDevices?.getUserMedia)throw new Error('noCamera')
  // Start permission requests inside the same Start Hunt gesture on iOS.
  const perm=window.DeviceMotionEvent?.requestPermission?window.DeviceMotionEvent:window.DeviceOrientationEvent
  try{if(perm?.requestPermission)perm.requestPermission().catch(()=>{})}catch{}
  const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:requireRear?{exact:'environment'}:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}})
  if(id!==this.cancel){stream.getTracks().forEach(t=>t.stop());return false}
  const track=stream.getVideoTracks()[0]
  const face=track?.getSettings?.().facingMode
  if(!track||requireRear&&face&&face!=='environment'){
   stream.getTracks().forEach(t=>t.stop());throw new Error('rearCameraRequired')
  }
  this.stream=stream;this.video.srcObject=stream;this.video.muted=true
  track.onended=()=>{if(id===this.cancel)this.lost=true}
  try{await this.video.play()}catch(err){if(id===this.cancel)this.stop();throw err}
  if(id!==this.cancel)return false
  window.addEventListener('devicemotion',this.motion)
  window.addEventListener('deviceorientation',this.orientation)
  this.active=true
  return true
 }
 // Map relocalization is an offset in game space. Sensor deltas are measured
 // against a separate reference, so the next orientation event preserves it.
 correctYaw(deltaDegrees){
  if(!this.active||this.lost||!Number.isFinite(deltaDegrees))return 0
  const delta=clamp(deltaDegrees,-.42,.42)
  this.g.turn(delta)
  return delta
 }
 get tracking(){return this.active&&!this.lost&&!this.flat&&(this.oriented||this.visual)}
 get fallback(){const now=performance.now()*.001;return now-this.opened>.85&&now-this.lastMotion>1.15}
 get live(){return !this.lost&&this.stream?.getVideoTracks().some(t=>t.readyState==='live')||false}
 pause(){
  this.baseFrame=null;this.impact=null;this.jump=null;this.pitchJump=null;this.stillUntil=-1
  this.rotatingUntil=-1;this.flat=false;this.travelSign=0;this.stillFrames=0
  this.oriented=false;this.visual=false;this.lastVisual=-Infinity;this.lastTilt=-Infinity;this.lastOrientation=-Infinity;this.flowCount=0;this.drySince=null;this.travel=0;this.previousPitch=null;this.active=false;this.bearing=null;this.prev=null}
 stop(){
  this.cancel++;this.pause()
  window.removeEventListener('deviceorientation',this.orientation)
  window.removeEventListener('devicemotion',this.motion)
  this.stream?.getTracks().forEach(t=>t.stop())
  this.stream=null;this.video.srcObject=null
  this.ctx.clearRect(0,0,this.ctx.canvas.width,this.ctx.canvas.height)
 }
 sample(now,w,h){
  if(!this.active)return
  // RAF timestamps mark the beginning of the frame, often a few milliseconds
  // before a motion event or video frame callback. Never rewind sensor time.
  now=Math.max(now,this.last)
  const v=this.video
  if(!this.live){this.lost=true;return}
  if(now-this.lastOrientation>1.55){this.oriented=false;this.bearing=null}
  if(now-this.lastTilt>.8)this.previousPitch=null
  if(now-this.lastVisual>.72)this.visual=false
  if(now-this.last<.079)return
  const track=this.stream.getVideoTracks()[0]
  // Some Safari streams keep currentTime at zero even while decoding video.
  const decoded=v.getVideoPlaybackQuality?.().totalVideoFrames||v.webkitDecodedFrameCount
  const frame=decoded>0?decoded:v.currentTime
  const stalled=v.readyState<2||!v.videoWidth||!v.videoHeight||track?.muted||
    (Number.isFinite(frame)&&frame===this.lastVideo)
  if(stalled){
   this.drySince??=now
   if(now-this.drySince>2.6)this.lost=true
   return
  }
  this.drySince=null;this.lastVideo=frame
  const dt=now-this.last;this.last=now
  const width=Math.max(50,Math.round(112*w/Math.max(w,h))),height=Math.max(50,Math.round(112*h/Math.max(w,h)))
  const scale=Math.max(width/v.videoWidth,height/v.videoHeight)
  const f=.74*Math.max(v.videoWidth,v.videoHeight)*scale
  const ctx=this.ctx
  if(ctx.canvas.width!==width||ctx.canvas.height!==height){
   ctx.canvas.width=width;ctx.canvas.height=height;this.prev=null;this.baseFrame=null
  }
  try{
   ctx.drawImage(v,(v.videoWidth-width/scale)/2,(v.videoHeight-height/scale)/2,width/scale,height/scale,0,0,width,height)
   const d=ctx.getImageData(0,0,width,height).data,buf=new Uint8Array(width*height)
   for(let i=0;i<buf.length;i++)buf[i]=(d[i*4]+d[i*4+1]*2+d[i*4+2])>>2
   const flow=dt<.38?estimateFlow(this.prev,buf,width,height,f):null
   this.flowCount=flow?.count??0
   if(flow&&!this.flat){
    this.visual=true;this.lastVisual=now
    this.stillFrames=flow.still?this.stillFrames+1:0
    if(this.stillFrames>=2)this.stillUntil=now+.14
    else if(!flow.still)this.stillUntil=-1
    // Keep one fixed reference during small motions. This prevents a stream
    // of subpixel estimates from random-walking the heading while stationary.
    if(!this.oriented&&now-this.lastOrientation>1.55){
     const ref=this.baseFrame
     const absolute=ref?estimateFlow(ref,buf,width,height,f):null
     if(!absolute){this.baseFrame=this.prev;this.baseYaw=this.basePitch=0}
     const measured=absolute||flow
     const dx=measured.yaw-this.baseYaw,dy=measured.pitch-this.basePitch
     if(Math.abs(dx)>.42){this.g.turn(dx);this.baseYaw=measured.yaw}
     if(now-this.lastTilt>.8&&Math.abs(dy)>.4){
      this.pitch=clamp(this.pitch+dy,-73,73);this.basePitch=measured.pitch
      if(this.g.state==='hunt'||this.g.state==='stun')this.g.tilt(dy)
     }
     if(Math.max(Math.abs(measured.yaw),Math.abs(measured.pitch))>3.4)this.baseFrame=null
    }
    if(this.fallback&&flow.travel&&now>this.rotatingUntil&&Math.abs(flow.yaw)<2&&Math.abs(flow.pitch)<2){
     if(this.travelSign!==flow.sign)this.travel=0
     this.travelSign=flow.sign
     this.travel=Math.min(.19,this.travel+flow.travel)
     if(this.travel>.127&&now-this.lastStep>.45){
      this.g.step();this.lastStep=now;this.travel=0
     }
    }else this.travel=0
   }else{this.travel=0;this.baseFrame=null;this.stillFrames=0}
   this.prev=buf;this.edge=verticalEdge(buf,width,height)
  }catch{this.edge=null;this.prev=null;this.baseFrame=null}
  finally{ctx.clearRect(0,0,width,height)}
 }
}
