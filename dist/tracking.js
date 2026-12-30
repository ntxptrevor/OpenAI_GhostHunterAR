// Local, single-player pose tracking. No face IDs, snapshots, or network inference.
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))
const distance=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y)
const midpoint=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2})
const visible=(p,q=.5)=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&(p.visibility??1)>=q
const lerp=(a,b,u)=>a+(b-a)*u

// Follow the same centered object-fit:cover transform as the live viewfinder.
export function projectPose(landmarks,vw,vh,w,h){
 if(!landmarks||!(vw>0&&vh>0&&w>0&&h>0))return null
 const scale=Math.max(w/vw,h/vh),cw=vw*scale,ch=vh*scale
 const point=(i,q)=>visible(landmarks[i],q)?{
  x:(landmarks[i].x-.5)*cw+w/2,
  y:(landmarks[i].y-.5)*ch+h/2
 }:null
 const left=point(11,.26),right=point(12,.26)
 const nose=point(0,.28),eyeA=point(2,.34),eyeB=point(5,.34),earA=point(7,.3),earB=point(8,.3)
 if(!left||!right||(!nose&&!(eyeA&&eyeB)&&!(earA&&earB)))return null
 const shoulders=midpoint(left,right)
 const eyes=eyeA&&eyeB?midpoint(eyeA,eyeB):null
 const head=eyes&&nose?midpoint(eyes,nose):eyes||nose||midpoint(earA,earB)
 if(head.x<0||head.x>w||head.y<0||head.y>h)return null
 // Shoulder width stays useful through head turns. When a body turns sideways,
 // neck length keeps the projected robe from collapsing into a vertical line.
 const width=distance(left,right),neck=distance(shoulders,head)
 const joints=Array.from({length:33},(_,i)=>point(i,i<23?.19:.23))
 const hips=joints[23]&&joints[24]?midpoint(joints[23],joints[24]):null
 const torso=hips?distance(hips,shoulders):0
 // Profile views have a small apparent shoulder span. The hip axis gives a
 // steadier body-scale estimate through a turn and when the player crouches.
 const span=Math.max(width,neck*1.55,Math.min(torso*.65,Math.max(width,neck*1.55)*1.42))
 if(span<Math.max(10,.023*Math.min(w,h))||neck>ch*.7)return null
 const size=clamp(3.65*span+.9*neck,40,Math.max(w,h)*2.4)
 // Use the ears for yaw when visible and the neck axis for partial profiles.
 const ears=earA&&earB?midpoint(earA,earB):null
 const yaw=(nose||head).x-(ears?lerp(shoulders.x,ears.x,.8):shoulders.x)
 const spin=clamp(yaw/(span*.31),-.96,.96)
 const roll=eyes&&distance(eyeA,eyeB)>.045*span
  ?clamp(Math.atan2((eyeA.y-eyeB.y)*Math.sign(eyeA.x-eyeB.x),Math.abs(eyeA.x-eyeB.x)),-.75,.75)
  :0
 const hands=[point(15,.57),point(16,.57)].filter(p=>p&&p.x>=0&&p.x<w&&p.y>=0&&p.y<h)
 const pitch=eyes&&nose?clamp(((nose.y-eyes.y)/span-.07)*4.3,-.56,.56):0
 const rx=Math.max(7,span*.30,ears?distance(earA,earB)*.78:0)
 return {x:head.x,y:head.y+size*.32,size,spin,roll,pitch,hands,joints,
   head:{x:head.x,y:head.y,rx,ry:rx*1.21}}
}

// Only a low-resolution binary silhouette survives the inference callback.
// Sampling matches the camera center crop; no video pixels are copied or stored.
export function silhouette(mask,w,h){
 if(!mask?.width||!mask?.height||!mask.getAsFloat32Array)return null
 const mw=mask.width,mh=mask.height,src=mask.getAsFloat32Array()
 const k=Math.min(1,400/Math.max(w,h)),width=Math.max(1,Math.round(w*k)),height=Math.max(1,Math.round(h*k))
 const cover=Math.max(w/mw,h/mh),dx=w/(width*cover),dy=h/(height*cover)
 const xOffset=(mw-width*dx)*.5,yOffset=(mh-height*dy)*.5
 const cols=new Int32Array(width),data=new Uint8Array(width*height)
 for(let x=0;x<width;x++)cols[x]=Math.min(mw-1,Math.floor(xOffset+(x+.5)*dx))
 for(let y=0,j=0;y<height;y++){
  const row=Math.min(mh-1,Math.floor(yOffset+(y+.5)*dy))*mw
  for(let x=0;x<width;x++,j++)data[j]=src[row+cols[x]]>.14?1:0
 }
 return {width,height,data}
}

export class Tracker {
 constructor(){
  this.model=null;this.pending=null;this.generation=0;this.timestamp=-1
  this.reset()
 }
 async load(){
  if(this.model)return
  if(this.pending)return this.pending
  const generation=this.generation
  this.pending=(async()=>{
   const {FilesetResolver,PoseLandmarker}=await import('./vision/vision_bundle.mjs')
   const local=new URL('./vision',import.meta.url).href
   const files=await FilesetResolver.forVisionTasks(local)
   if(this.generation!==generation)return
   const model=await PoseLandmarker.createFromOptions(files,{
    baseOptions:{modelAssetPath:local+'/pose.task',delegate:'CPU'},
    runningMode:'VIDEO',numPoses:1,outputSegmentationMasks:true,
    minPoseDetectionConfidence:.55,minPosePresenceConfidence:.52,minTrackingConfidence:.5
   })
   if(this.generation!==generation){model.close();return}
   this.model=model
  })()
  try{await this.pending}finally{if(this.generation===generation)this.pending=null}
 }
 reset(){
  this.last=-Infinity;this.lastSeen=-Infinity;this.current=null
  this.frameTime=-1;this.dimensions='';this.interval=55
 }
 sample(video,now,w,h){
  if(!this.model||video?.readyState<2||!video?.videoWidth||!video.videoHeight||!(w>0&&h>0)||!Number.isFinite(now)){
   this.reset();return null
  }
  const dims=video.videoWidth+'x'+video.videoHeight+'/'+w+'x'+h
  if(this.dimensions!==dims){this.reset();this.dimensions=dims}
  // Adaptive 8–18 Hz inference leaves time for rendering and recording.
  if(now-this.last<this.interval||Number.isFinite(video.currentTime)&&this.frameTime===video.currentTime){
   if(now-this.lastSeen>260)this.current=null
   return this.current
  }
  this.last=now;this.frameTime=video.currentTime
  this.timestamp=Math.max(Math.round(now),this.timestamp+1)
  const start=performance.now()
  let p=null
  const read=result=>{
   p=projectPose(result.landmarks?.[0],video.videoWidth,video.videoHeight,w,h)
   if(p) p.cover=silhouette(result.segmentationMasks?.[0],w,h)
  }
  // Consume GPU-owned masks synchronously so MediaPipe can release them immediately.
  const result=this.model.detectForVideo(video,this.timestamp,read)
  if(result){try{read(result)}finally{result.close?.()}}
  this.interval=lerp(this.interval,clamp((performance.now()-start)*1.85,55,125),.3)
  if(!p){
   if(now-this.lastSeen>150)this.current=null
   return this.current
  }
  const prev=this.current,dt=(now-this.lastSeen)/1000
  this.lastSeen=now
  if(!prev||dt>.32){
   // A newly acquired person needs a moment to settle before a trap can lock.
   p.speed=.24
  }else{
   const u=1-Math.exp(-dt/.055),turn=1-Math.exp(-dt/.074)
   for(const k of ['x','y','size'])p[k]=lerp(prev[k],p[k],u)
   for(const k of ['spin','roll','pitch'])p[k]=lerp(prev[k],p[k],turn)
   p.head.x=p.x;p.head.y=p.y-p.size*.32
   // Count both travel across the view and approach/recession, in heights/sec.
   const travel=Math.hypot(p.x-prev.x,p.y-prev.y,.45*(p.size-prev.size))
   const speed=clamp((travel/Math.max(p.size,prev.size)-.003)/Math.max(dt,.001),0,3)
   p.speed=lerp(prev.speed,speed,1-Math.exp(-dt/(speed>prev.speed ? .075 : .18)))
  }
  this.current=p
  return p
 }
 close(){
  this.generation++;this.pending=null;this.reset()
  const model=this.model;this.model=null
  model?.close()
 }
}
