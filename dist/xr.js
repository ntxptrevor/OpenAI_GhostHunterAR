// Android immersive AR. The UA composites passthrough. We never access its camera pixels.
// WebXR axes: +Y up, -Z forward. Game coordinates: +Y initial forward, +X right.
const deg=180/Math.PI
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const xy=p=>({x:p.x,y:p.y})

export class RoomXR {
 static async supported(){
  try{return !!(await navigator.xr?.isSessionSupported('immersive-ar'))}
  catch{return false}
 }
 constructor(){
  this.onFrame=null
  this.session=null
  this._token=0
  this._reset()
 }
 _reset(){
  this.ready=false
  this.x=this.y=this.heading=this.pitch=0
  this.eyeHeight=1.5;this.focal=1;this.focalY=null
  this.points=[];this.spots=[];this.walls=[];this.path=[]
  this._origin=null;this._floor=null;this._sampleAt=-Infinity;this._planeAt=-Infinity
 }
 async open(overlayElement,onEnd){
  if(this.session||this._opening)throw Error('AR session already active.')
  if(!navigator.xr||!overlayElement)throw Error('Immersive AR is not available here.')
  this._reset()
  this._opening=true
  const id=++this._token
  let session
  try{
   // requestSession must run in the initiating user gesture.
   session=await navigator.xr.requestSession('immersive-ar',{
    requiredFeatures:['dom-overlay'],
    optionalFeatures:['local-floor','hit-test','plane-detection'],
    domOverlay:{root:overlayElement}
   })
   if(id!==this._token){await session.end();throw Error('AR cancelled.')}
   this.session=session
   this._sources=[]
   this._end=onEnd
   session.addEventListener('end',()=>this._dispose(session,true),{once:true})
   if(!session.domOverlayState||session.environmentBlendMode==='opaque')throw Error('Camera passthrough with game controls is unavailable.')
   const field=overlayElement.querySelector('#field')||overlayElement
   const old=field.style.background
   field.style.background='transparent'
   this._restore=()=>{field.style.background=old}
   const canvas=document.createElement('canvas')
   const gl=canvas.getContext('webgl2',{xrCompatible:true,alpha:true,antialias:false,depth:false,stencil:false})
     || canvas.getContext('webgl',{xrCompatible:true,alpha:true,antialias:false,depth:false,stencil:false})
   if(!gl)throw Error('WebGL for AR could not start.')
   this._gl=gl
   canvas.addEventListener('webglcontextlost',()=>{
    if(this.session===session){this._dispose(session,true);session.end().catch(()=>{})}
   },{once:true})
   const layer=new XRWebGLLayer(session,gl,{alpha:true,depth:false,stencil:false,antialias:false})
   session.updateRenderState({baseLayer:layer})
   let space,hasFloor=false
   try{space=await session.requestReferenceSpace('local-floor');hasFloor=true}
   catch{space=await session.requestReferenceSpace('local')}
   if(this.session!==session)throw Error('AR session ended.')
   this._hasFloor=hasFloor
   space.addEventListener('reset',()=>{if(this.session===session){this._reset();this.onReset?.()}})
   if(session.requestHitTestSource){
    // The central ray samples what the hunter points at. A second ray looks
    // down about 24 degrees so the player can also hold the phone upright.
    session.requestReferenceSpace('viewer').then(viewer=>{
     if(this.session!==session)return
     const add=async options=>{
      try{
       const source=await session.requestHitTestSource({space:viewer,...options})
       if(this.session===session)this._sources.push(source)
       else source.cancel()
      }catch{} // Pose and tracked planes still work when hit testing is absent.
     }
     add({})
     if(globalThis.XRRay)add({offsetRay:new XRRay({}, {x:0,y:-.45,z:-1,w:0})})
    }).catch(()=>{})
   }
   gl.clearColor(0,0,0,0)
   const tick=(now,frame)=>{
    if(this.session!==session)return
    this._raf=session.requestAnimationFrame(tick)
    gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer)
    gl.clear(gl.COLOR_BUFFER_BIT)
    const pose=frame.getViewerPose(space)
    this.ready=!!pose&&!pose.emulatedPosition
    if(this.ready){
     this._updatePose(pose)
     if(now-this._sampleAt>=120){
      this._sampleAt=now
      for(const src of this._sources){
       try{
        const result=frame.getHitTestResults(src)[0]
        const hit=result?.getPose(space)
        if(hit)this._hit(hit.transform.matrix)
       }catch{}
      }
     }
     if(now-this._planeAt>=450){
      this._planeAt=now
      try{if(frame.detectedPlanes)this._planes(frame,space)}catch{}
     }
    }
    this.onFrame?.(now)
   }
   this._raf=session.requestAnimationFrame(tick)
   return true
  }catch(err){
   if(session&&session===this.session)this.close()
   throw err
  }finally{this._opening=false}
 }
 _xy(x,z){
  const o=this._origin,dx=x-o.x,dz=z-o.z
  return {x:-dx*o.fz+dz*o.fx,y:dx*o.fx+dz*o.fz}
 }
 _updatePose(pose){
  const m=pose.transform.matrix
  const h=Math.hypot(m[8],m[10])
  const fx=h>.02?-m[8]/h:m[2],fz=h>.02?-m[10]/h:-m[0]
  if(!this._origin)this._origin={x:m[12],z:m[14],fx,fz}
  const o=this._origin
  const pos=this._xy(m[12],m[14])
  this.x=pos.x;this.y=pos.y;this._altitude=m[13]
  if(h>.02)this.heading=Math.atan2(-fx*o.fz+fz*o.fx,fx*o.fx+fz*o.fz)*deg
  this.pitch=Math.atan2(-m[9],h)*deg
  const f=pose.views[0]?.projectionMatrix[0]*.5
  if(Number.isFinite(f)&&f>0)this.focal=f
  const fy=pose.views[0]?.projectionMatrix[5]*.5
  this.focalY=Number.isFinite(fy)&&fy>0?fy:null
  const eye=m[13]-(this._floor??0)
  if((this._floor!==null||this._hasFloor)&&eye>.3&&eye<2.8)this.eyeHeight=eye
  if(!this.path.length||dist(this.path.at(-1),pos)>.13){
   this.path.push(pos)
   if(this.path.length>220)this.path.shift()
  }
 }
 _hit(m){
  const p=this._xy(m[12],m[14])
  const d=dist(this,p)
  if(d<.35||d>9)return
  const up=Math.abs(m[5]),drop=this._altitude-m[13]
  if(up>.91&&drop>.60&&drop<2.45){
   // Local-floor may be an estimate. Prefer low, nearly horizontal hit planes
   // over furniture, using camera height and vertical agreement.
   if(this._hasFloor&&this._altitude>.65&&Math.abs(m[13])>.38)return
   if(this._floor===null||m[13]<this._floor-.15){
    this._floor=m[13]
    this.spots.length=0
   }
   if(Math.abs(m[13]-this._floor)>.15)return
   this.eyeHeight=this._altitude-this._floor
   if(!this.spots.some(q=>dist(p,q)<.26)){
    this.spots.push({...p,type:'floor'})
    if(this.spots.length>110)this.spots.shift()
   }
  }
  if(!this.points.some(q=>dist(q,p)<.12)){
   this.points.push(p)
   if(this.points.length>260)this.points.shift()
  }
 }
 _planes(frame,space){
  const walls=[]
  for(const plane of frame.detectedPlanes){
   if(plane.orientation!=='vertical'||plane.polygon.length<2)continue
   const pose=frame.getPose(plane.planeSpace,space)
   if(!pose)continue
   const m=pose.transform.matrix
   const pts=Array.from(plane.polygon,p=>this._xy(
    m[0]*p.x+m[4]*p.y+m[8]*p.z+m[12],
    m[2]*p.x+m[6]*p.y+m[10]*p.z+m[14]))
   const far=p=>pts.reduce((a,b)=>dist(p,a)>dist(p,b)?a:b)
   const a=far(pts[0]),b=far(a)
   if(dist(a,b)>.5)walls.push({x1:a.x,y1:a.y,x2:b.x,y2:b.y})
   if(walls.length===35)break
  }
  this.walls=walls
 }
 target(){
  if(!this.ready)return null
  const yaw=this.heading/deg,fx=Math.sin(yaw),fy=Math.cos(yaw)
  let best=null,score=Infinity
  for(const p of this.spots){
   const x=p.x-this.x,y=p.y-this.y,d=Math.hypot(x,y)
   if(d<1.2||d>5)continue
   const facing=(fx*x+fy*y)/d
   if(facing<.987)continue
   const s=8*(1-facing)+Math.abs(d-2.85)*.18
   if(s<score){best=p;score=s}
  }
  return best?xy(best):null
 }
 _dispose(session,notify){
  if(this.session!==session)return
  this.session=null;this.ready=false
  if(this._raf!=null)try{session.cancelAnimationFrame(this._raf)}catch{}
  this._raf=null
  for(const src of this._sources)try{src.cancel()}catch{}
  this._sources=[]
  this._restore?.();this._restore=null
  this._gl?.getExtension('WEBGL_lose_context')?.loseContext();this._gl=null
  const end=this._end;this._end=null
  if(notify)end?.()
 }
 close(){
  this._token++
  const s=this.session
  if(s){this._dispose(s,false);return s.end().catch(()=>{})}
  return Promise.resolve()
 }
}
