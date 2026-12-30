import {readFileSync,existsSync,readdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {root,inside} from './assets.mjs'
const a=join(root,'assets')
const bytes=p=>readFileSync(join(a,p))
const page=bytes('index.html').toString()
for(const [,ref] of page.matchAll(/(?:href="|src="|url\(')([^"']+)["']/g)){
 if(ref.startsWith('#'))assert(page.includes('id="'+ref.slice(1)+'"'),ref)
 else{
  const path=resolve(a,decodeURIComponent(ref))
  assert(inside(root,path)&&existsSync(path),ref)
 }
}
const list=readdirSync(a,{recursive:true,withFileTypes:true}).filter(d=>d.isFile()).map(d=>join(d.parentPath,d.name).slice(a.length+1).replaceAll('\\','/')).filter(p=>p!=='inventory.csv').sort()
const inventory=bytes('inventory.csv').toString().trimEnd().split(/\r?\n/).slice(1).sort()
assert.deepEqual(inventory,list.map(p=>p+','+bytes(p).length).sort())
const cues=JSON.parse(bytes('Sound/cue-map.json'))
const wav=id=>bytes('Sound/Rendered/'+id+'.wav')
const unique=new Set()
for(const id of [...Object.keys(cues.cues),...Object.keys(cues.mechanical)]){
 const data=wav(id)
 assert.equal(data.readUInt32LE(24),48000)
 assert(page.includes('Sound/Rendered/'+id+'.wav'),id)
 unique.add(createHash('sha256').update(data).digest('hex'))
}
assert.equal(unique.size,38)
for(const [alias,id] of Object.entries(cues.aliases))assert(wav(alias).equals(wav(id)))
for(const events of Object.values(cues.byBuild))for(const id of Object.values(events))assert(wav(id).length>44)
for(const id of ['mandonlax','ratchet-maw']){
 const profile=JSON.parse(bytes('Characters/Profiles/'+id+'.json'))
 const data=bytes(profile.glb)
 const gltf=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)))
 assert.equal(gltf.nodes.length,11)
 assert.equal(gltf.animations[0].channels.length,11)
 assert.equal(new Set(gltf.animations[0].channels.map(c=>c.target.node)).size,11)
 assert(page.includes(profile.glb))
}
console.log('PASS catalog links, inventory, audio aliases, cue map and animated mid-boss models')
const trap=bytes('Weapons/Models/Capture-Trap.glb')
const model=JSON.parse(trap.subarray(20,20+trap.readUInt32LE(12)))
assert.equal(model.animations.length,1)
const action=model.animations[0]
const tracks=action.channels.filter(c=>c.target.path==='rotation')
assert.deepEqual(tracks.map(c=>model.nodes[c.target.node].name).sort(),['Door port','Door starboard'])
const samples=tracks.map(c=>action.samplers[c.sampler])
assert.deepEqual(samples.map(s=>model.accessors[s.output].count),samples.map(()=>model.accessors[samples[0].input].count))
console.log('PASS both door rotations in the default trap clip')
