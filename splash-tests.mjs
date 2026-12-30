import assert from 'node:assert/strict'
import {apparition} from './dist/float.js'
const rng=seed=>()=>((seed=seed*16807%2147483647)-1)/2147483646
for(let i=1;i<=32;i++){
 const step=apparition(rng(i)),other=apparition(rng(i))
 let last=step(0),lo=0,hi=0
 assert.deepEqual(last,[0,0,0,0])
 for(let j=1;j<=3600;j++){
  const current=step(1/30)
  const [x,y,z,r]=current
  lo=Math.min(lo,y);hi=Math.max(hi,y)
  assert(Math.abs(x)<14&&Math.abs(y)<13&&Math.abs(z)<10&&Math.abs(r)<.036)
  assert(Math.hypot(x-last[0],y-last[1])<.41)
  if(j%3===0){
   const pos=other(.1)
   assert(current.every((p,k)=>Math.abs(pos[k]-p)<.0001))
  }
  last=current
 }
 assert(lo<-6&&hi>6)
}
assert.notDeepEqual(apparition(rng(37))(3),apparition(rng(122))(3))
console.log('PASS: 32 independent two-minute splash paths, bounded speed, continuous motion and frame-rate independence')
