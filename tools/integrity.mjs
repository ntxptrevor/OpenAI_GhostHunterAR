import {createHash} from 'node:crypto'
import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {root} from './assets.mjs'

function walk(name){
 const entries=readdirSync(join(root,name),{withFileTypes:true})
 return entries.flatMap(e=>{
  const file=name+'/'+e.name
  if(file==='authoring/build'||e.name==='.DS_Store'||e.name==='Thumbs.db'||e.name==='__pycache__')return []
  if(e.isDirectory())return walk(file)
  if(!e.isFile())throw Error('Unexpected file type in '+file)
  return [file]
 })
}
const manifest=join(root,'SHA256SUMS')
const paths=[...walk('dist'),...walk('authoring'),...walk('variants'),...walk('assets')].sort()
const lines=paths.map(p=>createHash('sha256').update(readFileSync(join(root,p))).digest('hex')+'  '+p)
if(process.argv[2]==='--write'){
 writeFileSync(manifest,lines.join('\n')+'\n')
 console.log('Wrote SHA256SUMS for '+lines.length+' files.')
}else{
 const expected=new Set(readFileSync(manifest,'utf8').trimEnd().split(/\r?\n/))
 const changed=lines.filter(line=>!expected.delete(line))
 if(changed.length||expected.size){
  const files=new Set([...changed,...expected].map(l=>l.slice(66)))
  console.error('Review changes before refreshing the manifest.',[...files])
  process.exitCode=1
 }else console.log('PASS: SHA-256 matches for '+lines.length+' runtime and authoring files.')
}
