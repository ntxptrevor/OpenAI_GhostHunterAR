import assert from 'node:assert/strict'
import {stream} from './dist/stream.js'

function render(time,opts,dx=178,dy=-234,fn=stream){
 const paint=[],origin={x:210,y:372}
 let depth=0,path=[]
 const context={
  save(){depth++},restore(){depth--},
  translate(x,y){assert(Number.isFinite(x+y))},rotate(a){assert(Number.isFinite(a))},
  beginPath(){path=[]},lineTo(x,y){assert(Number.isFinite(x+y));path.push([x,y])},
  moveTo(){},closePath(){},fillRect(){},stroke(){},
  arc(x,y,r){assert(r>0&&Number.isFinite(r))},
  fill(){paint.push({path,color:this.fillStyle})},
  createRadialGradient(){return {addColorStop(){}}}
 }
 fn(context,time,origin,origin.x+dx,origin.y+dy,opts)
 assert.equal(depth,0)
 const len=Math.hypot(dx,dy)
 for(const {path} of paint.filter(p=>p.path.length>30)){
  const half=path.length/2
  assert.equal(path[0][0],0)
  assert.equal(path[half-1][0],len)
  assert(Math.abs(path[0][1]+path.at(-1)[1])<.001)
  assert(Math.abs(path[half-1][1]+path[half][1])<.001)
  assert(Math.abs(path[half-1][1])<Math.abs(path[0][1]))
 }
 return paint
}
assert.equal(render(1,{},0,0).length,0)
const orange=render(.1,{hit:true})
assert(orange.length>20)
assert.notDeepEqual(orange,render(.65,{hit:true}))
assert.deepEqual(orange,render(.1,{hit:true}))
const blue=render(1,{duo:true,player:0},-278,0)
assert.notEqual(blue[1].color,orange[1].color)
assert.notDeepEqual(blue,render(1,{duo:true,player:0,boost:true},-278,0))
globalThis.matchMedia=()=>({matches:true})
const calm=(await import('./dist/stream.js?calm')).stream
assert.deepEqual(render(0,{},0,150,calm),render(7,{},0,150,calm))
console.log('PASS: converging streams, taper, geometry, player color, boost, deterministic animation and reduced motion')
