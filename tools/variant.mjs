import { readFileSync, mkdtempSync, cpSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { root } from './assets.mjs'

const [name, action='test']=process.argv.slice(2)
if(!['arcade','roster','midboss','trap','combined'].includes(name)||!['test','start'].includes(action))throw Error('Expected arcade, roster, midboss, trap or combined and test or start')
const work=mkdtempSync(join(tmpdir(),'ghost-scanner-'))
try {
  for(const path of ['tools','package.json','tests.mjs','solo-tests.mjs','room-tests.mjs','sensor-tests.mjs','xr-tests.mjs','capture-tests.mjs','sound-tests.mjs','splash-tests.mjs','stream-tests.mjs'])
    cpSync(join(root,path),join(work,path),{recursive:true})
  const shared=JSON.parse(readFileSync(join(root,'variants','base-files.json'),'utf8'))
  for(const f of shared) cpSync(join(root,'dist',f),join(work,'dist',f))
  cpSync(join(root,'variants','base'),work,{recursive:true})
  cpSync(join(root,'variants',name),work,{recursive:true})
  const extra=readdirSync(join(root,'variants',name,'dist')).filter(f=>!shared.includes(f))
  if(extra.some(f=>!/^[-\w]+\.(js|css|webp|bin|mp3|html)$/.test(f)))throw Error('Check the file allowlist')
  writeFileSync(join(work,'tools','extra.json'),JSON.stringify(extra))
  const checks=action==='start'?['tools/preview.mjs']:['tools/verify.mjs',...readdirSync(work).filter(f=>f.endsWith('tests.mjs'))]
  for(const f of checks){
    console.log(name,f)
    const result=spawnSync(process.execPath,[f],{cwd:work,stdio:'inherit'})
    if(result.status!==0)process.exitCode=1
  }
} finally {rmSync(work,{recursive:true,force:true})}
