// Run with node xr-tests.mjs. No device or camera access. Coordinates in metres.
import assert from 'node:assert/strict'
import {RoomXR} from './dist/xr.js'

const pose=(x,y,z,yaw=0,pitch=0)=>{
 const c=Math.cos(yaw),s=Math.sin(yaw),u=Math.sin(pitch),v=Math.cos(pitch)
 const matrix=[c,0,s,0,-s*u,v,c*u,0,-s*v,-u,c*v,0,x,y,z,1]
 return {transform:{matrix},views:[{projectionMatrix:[2]}]}
}
let clears=0,frames=0,ends=0,cancelled=0
class Session extends EventTarget{
 domOverlayState={type:'screen'}
 environmentBlendMode='alpha-blend'
 updateRenderState({baseLayer}){this.layer=baseLayer}
 async requestReferenceSpace(name){return this[name]=new EventTarget()}
 async requestHitTestSource(){return {cancel(){cancelled++}}}
 requestAnimationFrame(callback){this.tick=callback;return 1}
 cancelAnimationFrame(){}
 async end(){this.dispatchEvent(new Event('end'))}
}
globalThis.navigator??={}
navigator.xr={async isSessionSupported(){return true},async requestSession(){return new Session()}}
globalThis.XRRay=class{}
globalThis.XRWebGLLayer=class{}
const field={style:{background:'black'}},overlay={querySelector:()=>field}
const gl={clearColor(...rgba){assert.deepEqual(rgba,[0,0,0,0])},clear(){clears++},bindFramebuffer(){},getExtension(){}}
globalThis.document={createElement:()=>Object.assign(new EventTarget(),{getContext:()=>gl})}
const room=new RoomXR()
room.onFrame=()=>frames++
assert(await RoomXR.supported())
await room.open(overlay,()=>ends++)
await new Promise(resolve=>setImmediate(resolve))
const session=room.session
const frame={
 getViewerPose:()=>pose(1,1.5,2),
 getHitTestResults:()=>[{getPose:()=>pose(1,0,-1)}],
 detectedPlanes:new Set([{orientation:'vertical',polygon:[{x:-1,y:0,z:0},{x:1,y:0,z:0}]}]),
 getPose:()=>pose(1,0,-3)
}
assert.equal(field.style.background,'transparent')
session.tick(1,frame)
assert(room.ready)
assert.deepEqual([room.focal,room.eyeHeight,room.spots.length],[1,1.5,1])
assert.deepEqual(room.target(),{x:0,y:3})
assert.deepEqual(room.walls,[{x1:1,y1:5,x2:-1,y2:5}])
frame.getViewerPose=()=>pose(2,1.6,1,Math.PI/2,Math.PI/6)
session.tick(130,frame)
assert(Math.abs(room.heading-90)<.001 && Math.abs(room.pitch-30)<.001)
assert.deepEqual([room.x,room.y,room.path.length,room.target(),clears,frames],[1,1,2,null,2,2])
session['local-floor'].dispatchEvent(new Event('reset'))
assert.equal(room.path.length,0)
frame.getViewerPose=()=>null
session.tick(150,frame)
assert.equal(room.ready,false)
await room.close()
assert.deepEqual([ends,cancelled,field.style.background],[0,2,'black'])
await room.open(overlay,()=>ends++)
await room.session.end()
assert.equal(ends,1)
assert.equal(room.ready,false)
console.log('PASS mocked WebXR pose, floor hits, walls, path, tracking loss, frame clearing and close')
