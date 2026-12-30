// Re-run after editing the web modules to refresh the browser cache keys.
import fs from 'node:fs'
import {createHash} from 'node:crypto'
const file='dist/index.html'
const fingerprint=name=>createHash('sha256').update(fs.readFileSync('dist/'+name)).digest('hex').slice(0,12)
const version=name=>name+'?v='+fingerprint(name)
const imports=Object.fromEntries(fs.readdirSync('dist').filter(name=>name.endsWith('.js')).sort().map(name=>['./'+name,'./'+version(name)]))
const block='<script type="importmap">'+JSON.stringify({imports},null,2)+'</script>\n'
const html=fs.readFileSync(file,'utf8').replace(/<script type="importmap">[\s\S]*?<\/script>\n/,'')
 .replace(/href="([\w-]+\.css)(?:\?v=\w+)?"/g,(_,name)=>'href="'+version(name)+'"')
 .replace(/<script type="module" src="game\.js(?:\?v=\w+)?"><\/script>/,block+'<script type="module" src="'+version('game.js')+'"></script>')
fs.writeFileSync(file,html)
