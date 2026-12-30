// Convert the game's rigid volumes into glTF nodes, preserving all 11 pivots.
// Run with Node and ffmpeg. No network or image generation is involved.
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {buildRig,poseRig} from '../dist/shell.js'
import assert from 'node:assert/strict'
const {v,i,ranges}=buildRig()
const names=['Body','Head','Arm L','Paw L','Arm R','Paw R','Blade','Leg L','Foot L','Leg R','Foot R']
const axes=[1,-1,1], units=1/1000
const dir=new URL('../assets/Characters/',import.meta.url)
const pivot=r=>[r.x,r.y,r.z]
function quat(m,p){
 // Remove the inherited rotation, then change from atlas coordinates to Y-up.
 const dot=(a,b)=>[0,1,2].reduce((sum,k)=>sum+p[a*4+k]*m[b*4+k],0)
 const R=[0,1,2].map(a=>[0,1,2].map(b=>(p?dot(a,b):m[b*4+a])*axes[a]*axes[b]))
 const w=.5*Math.sqrt(1+R[0][0]+R[1][1]+R[2][2])
 assert(w>.75)
 const q=[(R[2][1]-R[1][2])/(4*w),(R[0][2]-R[2][0])/(4*w),(R[1][0]-R[0][1])/(4*w),w]
 assert(Math.abs(1-Math.hypot(...q))<1e-5)
 return q
}
function pack(id){
 const doc={asset:{version:'2.0',generator:'Ghost Scanner shell exporter'},scene:0,scenes:[{nodes:[0]}],nodes:[],meshes:[],accessors:[],bufferViews:[],buffers:[],extensionsUsed:['KHR_materials_unlit'],
 materials:[{name:id,extensions:{KHR_materials_unlit:{}},alphaMode:'MASK',alphaCutoff:.035,doubleSided:true,pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:1}}],
 textures:[{source:0,sampler:0}],samplers:[{wrapS:33071,wrapT:33071}],images:[],animations:[]}
 let size=0
 const parts=[]
 function view(bytes,target){
  const length=bytes.byteLength, pad=(4-length%4)%4
  const j=doc.bufferViews.push({buffer:0,byteOffset:size,byteLength:length,target})-1
  parts.push(Buffer.from(bytes.buffer,bytes.byteOffset,length),Buffer.alloc(pad))
  size+=length+pad
  return j
 }
 function add(data,n,target,limits=false){
  const u16=data instanceof Uint16Array
  const a={bufferView:view(u16?data:new Float32Array(data),target),componentType:u16?5123:5126,count:data.length/n,type:['','SCALAR','VEC2','VEC3','VEC4'][n]}
  if(limits){
   const rows=Array.from({length:n},(_,k)=>Array.from(data).filter((_,j)=>j%n===k).map(Math.fround))
   a.min=rows.map(col=>Math.min(...col))
   a.max=rows.map(col=>Math.max(...col))
  }
  return doc.accessors.push(a)-1
 }
 const png=execFileSync('ffmpeg',['-v','error','-i','pipe:0','-f','image2pipe','-c:v','png','pipe:1'],{input:readFileSync(new URL('Portraits/'+id+'.webp',dir)),maxBuffer:16*1024*1024})
 doc.images.push({mimeType:'image/png',bufferView:view(png)})
 for(const [j,r] of ranges.entries()){
  const inds=i.slice(r.start,r.start+r.count),lo=Math.min(...inds),hi=Math.max(...inds)
  const pos=[],norm=[],uv=[],origin=pivot(r)
  for(let k=lo;k<=hi;k++){
   const pt=v.slice(k*6,k*6+3),n=v.slice(k*6+3,k*6+6)
   uv.push(pt[0]/1086,pt[1]/1448)
   for(let d=0;d<3;d++){
    pos.push((pt[d]-origin[d])*axes[d]*units)
    norm.push(axes[d]*n[d]/Math.hypot(...n))
   }
  }
  for(let k=0;k<inds.length;k+=3){
   const a=inds[k],b=inds[k+1],c=inds[k+2]
   inds.set([a-lo,c-lo,b-lo],k)
  }
  const attrs={POSITION:add(pos,3,34962,true),NORMAL:add(norm,3,34962),TEXCOORD_0:add(uv,2,34962)}
  doc.meshes.push({name:names[j],primitives:[{attributes:attrs,indices:add(inds,1,34963),material:0}]})
  const parent=r.parent<0?[504,1420,0]:pivot(ranges[r.parent])
  doc.nodes.push({name:names[j],mesh:j,translation:origin.map((x,d)=>(x-parent[d])*axes[d]*units)})
  if(r.parent>=0)(doc.nodes[r.parent].children??=[]).push(j)
 }
 const times=Array.from({length:97},(_,i)=>i/24)
 const input=add(times,1,undefined,true)
 const poses=times.map(motionTime=>poseRig(ranges,{motionTime,move:1,warn:0,pulse:0,hitFlash:0}))
 const anim={name:'Idle sample',channels:[],samplers:[]}
 ranges.forEach((r,j)=>{
  const output=add(poses.flatMap(p=>quat(p[j],p[r.parent])),4)
  anim.samplers.push({input,output,interpolation:'LINEAR'})
  anim.channels.push({sampler:j,target:{node:j,path:'rotation'}})
 })
 doc.animations.push(anim)
 doc.buffers.push({byteLength:size})
 const json=Buffer.from(JSON.stringify(doc)), padded=Buffer.alloc(Math.ceil(json.length/4)*4,32)
 json.copy(padded)
 const head=Buffer.alloc(20),chunk=Buffer.alloc(8)
 head.write('glTF');head.writeUInt32LE(2,4);head.writeUInt32LE(28+padded.length+size,8);head.writeUInt32LE(padded.length,12);head.write('JSON',16)
 chunk.writeUInt32LE(size);chunk.write('BIN',4)
 writeFileSync(new URL('Midboss/'+id+'.glb',dir),Buffer.concat([head,padded,chunk,...parts]))
}
for(const id of ['mandonlax','ratchet-maw'])pack(id)
