import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
const html=fs.readFileSync('dist/index.html','utf8')
const {imports}=JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1])
for(const file of fs.readdirSync('dist').filter(name=>name.endsWith('.js'))){
 const source=fs.readFileSync('dist/'+file,'utf8')
 const hash=createHash('sha256').update(source).digest('hex').slice(0,12)
 assert.equal(imports['./'+file],'./'+file+'?v='+hash,'Run node refresh-assets.mjs after editing '+file)
 for(const match of source.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]\.\/([\w-]+\.js)['"]/g)){
  const exports=await import('./dist/'+match[2])
  for(const key of match[1].split(','))assert(key.trim().split(' ')[0] in exports,file+' needs '+key)
 }
}
console.log('PASS game module exports and asset cache versions')
