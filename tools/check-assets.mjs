import {readFileSync,readdirSync,statSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {root,inside} from './assets.mjs'
import assert from 'node:assert/strict'
const dir=join(root,'assets')
const count={}
function verify(parent){
 for(const file of readdirSync(parent,{withFileTypes:true})){
   const path=join(parent,file.name)
   if(file.isDirectory()){verify(path);continue}
   const data=readFileSync(path)
   const ext=file.name.split('.').pop()
   count[ext]=(count[ext]||0)+1
   assert(data.length>0,path)
   if(ext==='json' && parent.endsWith('Profiles')){
     const profile=JSON.parse(data)
     for(const ref of [profile.mesh,profile.portrait,...(profile.rig?[profile.rig]:[])]){
       const target=resolve(dir,ref)
       assert(inside(dir,target)&&statSync(target).isFile(),path)
     }
   }
   if(ext==='glb'){
     assert.equal(data.toString('ascii',0,4),'glTF',path)
     assert.equal(data.readUInt32LE(4),2,path)
     assert.equal(data.readUInt32LE(8),data.length,path)
   }
   if(ext==='wav'){
     assert.equal(data.toString('ascii',0,4),'RIFF',path)
     assert.equal(data.toString('ascii',8,12),'WAVE',path)
   }
   if(ext==='png')assert.equal(data.toString('hex',0,8),'89504e470d0a1a0a',path)
 }
}
verify(dir)
console.log('Verified game assets',count)
