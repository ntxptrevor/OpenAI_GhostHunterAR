import assert from 'node:assert/strict'
import {LevelScan} from './dist/solo-level.js'
import {Room} from './dist/room.js'
import {Hunt} from './dist/hunt.js'
import {Run} from './dist/roster.js'
const g=new Hunt(),scan=Object.create(LevelScan.prototype)
const map={x:1,y:2,walls:[],points:[],spots:[]}
let result,placed=false
Object.assign(scan,{room:new Room(),ui:{update:info=>result=info,close(){}}})
Object.assign(g,{viewer:{x:1,y:2},state:'scan',run:new Run(3),viewPitch:0,viewFocal:580})
function frame(){scan.frame(g,map,.05,()=>placed=true)}
for(let n=0;n<100;n++){g.heading=Math.min(0,n-40);frame()}
assert(result.canPlace)
g.viewPitch=undefined;frame();assert(!result.tracking)
assert(!scan.room.place())
g.viewPitch=0;frame();result.onPlace()
assert(placed&&g.state==='peek'&&map.levelAnchor&&!map.levelCandidate)
const ctx={w:390,h:844,map,scare:false}
for(let n=0;n<51;n++)g.tick(.05,ctx)
assert.equal(g.state,'hunt')
const pose=g.pose(390,844,false)
assert(Math.abs(pose.x-195)<10&&pose.size>10)
g.run.advance(false);g.nextWave(ctx)
assert.equal(g.anchor.x,g.level.x)
assert.equal(g.anchor.y,g.level.y)
console.log('PASS solo quick scan, loss of tracking, landmark placement and next wave')
