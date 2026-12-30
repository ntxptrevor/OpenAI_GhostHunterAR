import assert from 'node:assert/strict'
import {Hunt,beamHit} from './dist/hunt.js'
import {Steps,verticalEdge,rearHeading} from './dist/sensors.js'
import {Arena,intersection} from './dist/arena.js'
const w=390,h=800,ctx={w,h,scare:true,edge:.23}
for(let i=0;i<=100;i++){
 let g=new Hunt(false,()=>i/100)
 assert(g.duration>=300&&g.duration<=600)
 for(let j=0;j<35;j++)g.step()
 for(let t=0;t<g.duration+2;t+=.25){g.heading=g.target;g.tick(.25,ctx)}
 assert.equal(g.traces,2);assert.equal(g.state,'sweep')
 g.step();g.tick(.02,ctx);assert.equal(g.state,'peek');assert.equal(g.edge,.23)
}
let g=new Hunt(true,()=>.45)
const step=(n,info={})=>{for(let i=0;i<n;i++)g.tick(.05,{...ctx,...info})}
step(402);assert.equal(g.state,'peek');step(51);assert.equal(g.state,'hunt')
let p={x:w*.5,y:h*.46,size:350};assert(beamHit(p,p))
g.throwTrap(p,w,h);step(30);assert.equal(g.state,'hunt')
step(37,{hit:true,firing:true,pose:p});assert.equal(g.state,'stun')
g.throwTrap({...p,x:0},w,h);step(30);assert.equal(g.state,'stun')
g.throwTrap(p,w,h);step(13);assert.equal(g.state,'trap')
step(46);assert.equal(g.state,'won')
g=new Hunt();g.boss=true;g.startFight(false);step(37,{hit:true,firing:true,pose:p});g.throwTrap({...p,speed:.5},w,h);step(30,{pose:p});assert.equal(g.state,'stun')
g.throwTrap({...p,speed:0},w,h);step(13,{pose:{...p,speed:.4}});assert.notEqual(g.state,'trap');step(165,{pose:p});assert.equal(g.state,'hunt')
assert.equal(verticalEdge(Uint8Array.from({length:64*48},(_,i)=>i%64<14?0:220),64,48),13.5/64)
const steps=new Steps()
for(let i=0;i<200;i++)assert(!steps.push({accelerationIncludingGravity:{x:0,y:9.81,z:0}},i*.1))
assert(steps.push({accelerationIncludingGravity:{x:0,y:12,z:0}},21))
assert.equal(rearHeading({alpha:90,beta:90,gamma:0}),-90)
const sim=(n,input)=>{const s=new Arena();for(let i=0;i<n;i++)s.step(.01,input(s),null);return s}
const both=s=>[{x:s.x-.03,y:s.y,fire:true},{x:s.x+.03,y:s.y,fire:true}]
const a=sim(120,both),b=sim(120,s=>both(s).map((v,i)=>({...v,fire:!i})))
assert.equal(a.state,'stun');assert(b.charge>.3&&b.charge<.32)
const crossed=[{x:.8,y:.25,fire:true},{x:.2,y:.25,fire:true}]
assert(intersection(...crossed));assert(!intersection(...crossed.map(v=>({...v,x:.5}))))
const n=sim(310,()=>crossed);assert.deepEqual(n.life,[50,50]);assert(n.inhibit)
n.step(.01,crossed.map(v=>({...v,fire:false})),null);n.step(.01,crossed,null);assert.deepEqual(n.life,[25,25]);assert(n.blast)
for(let i=0;i<300;i++)a.step(.01,both(a),i===1?1:null)
assert.equal(a.state,'won')
console.log('101 hunt timings, movement gate, beam, trap, evasion, co-op bonus, blast and win passed')
const map={x:0,y:0,path:[],spots:[{x:.4,y:-3,type:'nook'}],walls:[],points:[]}
const hnt=new Hunt(false,()=>.1)
hnt.steps=40;hnt.time=500;hnt.traces=2
const settings={...ctx,map}
hnt.tick(.05,settings);assert.equal(hnt.state,'peek')
hnt.tick(.05,settings);assert(hnt.behind)
hnt.turn(175)
for(let i=0;i<55;i++)hnt.tick(.05,settings)
assert.equal(hnt.state,'hunt')
for(let i=0;i<300;i++){
 hnt.tilt(7);hnt.tick(.05,settings)
 const pos=hnt.pose(390,844,false)
 assert(Math.abs(pos.y-844*.46)<844*.115)
}
console.log('Nook spawn, rear heading, turn, peek and eye-level movement passed')
