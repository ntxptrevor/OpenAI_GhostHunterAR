import assert from 'node:assert/strict'
import {levelGeometry,levelOverlay} from './dist/level.js'
import {Survey} from './dist/survey.js'
import {Room} from './dist/room.js'
const map=new Survey()
assert.deepEqual(levelGeometry(map),{cells:[],target:null,locked:false})
map.points=[{x:.01,y:2.5},{x:.12,y:2.51},{x:-.02,y:2.61},{x:7,y:0},{x:NaN,y:0}]
map.spots=[{type:'floor',x:.05,y:2.52},{type:'door',x:1,y:1}]
const data=levelGeometry(map)
assert.equal(data.cells.length,2)
assert.equal(data.cells[0].hits,3)
assert.equal(data.cells[0].floor,true)
assert.equal(data.cells[1].floor,false)
assert.equal(map.walls.length,0)
map.points=map.points.slice(0,3)
const r=new Room()
map.levelTracking=true
for(let i=0;i<45;i++)r.observe(.05,{map,heading:i-44,pitch:0,steps:0,tracking:true})
map.levelCandidate=r.candidate
assert.equal(levelGeometry(map).target,r.candidate)
assert(r.place())
map.levelAnchor=r.anchor
map.levelTracking=false
assert.equal(levelGeometry(map).target,r.anchor)
assert.equal(levelGeometry(map).locked,true)
const lines=[]
const ctx=new Proxy({},{get:(o,k)=>(...args)=>{lines.push(k);if(k!=='setLineDash')assert(args.every(Number.isFinite))}})
levelOverlay(ctx,map,24,144)
assert(lines.includes('strokeRect'))
assert(lines.includes('fillRect'))
assert.equal(lines.at(-1),'restore')
r.reset()
map.levelAnchor=map.levelCandidate=null
assert.equal(levelGeometry(map).target,null)
console.log('PASS observed cells, floor classification, invalid points, landmark lock, level display and rescan')
import {ScanUI} from './dist/scan.js'
const stub=()=>({textContent:'',hidden:false,style:{},setAttribute(){}})
const ui=Object.create(ScanUI.prototype)
Object.assign(ui,{root:{classList:{toggle(){}}},Place:{lastElementChild:stub()},Track:{...stub(),firstElementChild:stub()},Title:stub(),Tip:stub(),Source:stub(),Sweep:stub(),Percent:stub(),parts:[stub(),stub(),stub()]})
const info={ready:true,tracking:true,canPlace:true,onPlace(){},paired:true}
ui.update(info)
assert.equal(ui.Place.lastElementChild.textContent,'Lock landmark')
assert.equal(ui.Title.textContent,'Center the same landmark')
assert(!ui.Place.hidden)
ui.update({...info,waiting:true,locked:true,tip:'Hold steady.'})
assert(ui.Place.hidden)
assert.equal(ui.Title.textContent,'Landmark locked')
assert.equal(ui.Tip.textContent,'Hold steady.')
ui.update({...info,paired:false})
assert.equal(ui.Place.lastElementChild.textContent,'Place ghost')
console.log('PASS shared and paired landmark prompts and lock state')
