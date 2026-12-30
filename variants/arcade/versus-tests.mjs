import assert from 'node:assert/strict'
import {Duo,lobby} from './dist/duo.js'
import {Duel,pairingCode,parsePairing} from './dist/versus.js'

const noop=()=>{}
for(const mode of ['coop','hide','versus']){
 let screen,back=false
 lobby((...args)=>screen=args,()=>back=true,noop,false,mode)
 assert.match(screen[0],/^03 \/ 03 · /)
 assert.equal(screen[1],'QR Connect')
 assert.equal(screen[3].some(([name])=>name==='Share one screen'),mode==='coop')
 screen[3].find(([name])=>name==='Back')[1]();assert(back)
 for(const code of ['GS1OZ.abcd-012_','GS1AN.reply_']){
  const framed=pairingCode(mode,code)
  assert.equal(parsePairing(framed,mode),code)
  assert.throws(()=>parsePairing(framed,mode==='coop'?'hide':'coop'),/Wrong mode/)
 }
}
assert.throws(()=>parsePairing('arbitrary QR','hide'))

// Run the actual host and guest frame loops with different placements, no browser.
const gradient={addColorStop:noop}
const ctx=new Proxy({globalAlpha:1,createRadialGradient:()=>gradient,createLinearGradient:()=>gradient},{get:(o,k)=>o[k]??noop})
const node={classList:{toggle:noop,remove:noop},setAttribute:noop,style:{setProperty:noop}}
globalThis.document={getElementById:()=>node}
const audio={tick:noop,play:noop,quiet:noop},w=390,h=844
let now=0
Object.defineProperty(globalThis,'performance',{value:{now:()=>now},configurable:true})
function pair(mode){
 const links=[0,1].map(i=>({close:noop,send:m=>links[1-i].onData?.(structuredClone(m))}))
 const players=links.map((link,i)=>new Duo(i,link,mode))
 const [host,guest]=players
 for(const d of players){
  d.ui={show:noop,hide:noop,close:noop,update:info=>{d.info=info}}
  d.scan(true);d.pause(false)
  d.view={heading:0,pitch:0,focal:640,tracking:true,xr:false,steps:0,
   map:{x:d.role*.2,y:0,points:[],walls:[],eyeHeight:1.5,target:()=>null}}
 }
 function tick(n=1){
  for(let i=0;i<n;i++){
   now+=50
   for(const d of [guest,host])d.frame(now,.05,w,h,ctx,{render:p=>d.pose=p},1,audio,d.view)
  }
 }
 for(let i=0;i<46;i++){
  players.forEach(d=>{d.view.heading=i-45;d.view.steps=i>18?1:0})
  tick()
 }
 host.info.onPlace();tick(2);assert.equal(host.s.time,0)
 guest.info.onPlace();tick(3)
 assert(!host.wait&&!guest.wait)
 return {host,guest,tick}
}
{
 const {host,guest,tick}=pair('hide')
 assert(!host.pose&&!host.world&&guest.pose&&guest.world)
 guest.aims[1]={x:.7,y:.45,fire:true};tick(20)
 assert.equal(host.s.x,.7)
 assert(!host.s.lasers[1].fire)
 host.aims[0]={x:.5,y:.5,fire:true}
 tick(47);assert(host.s.hidden&&!host.s.charge)
 guest.aims[1].x=.5
 host.view.heading=180;tick(90);assert(host.s.hidden&&!host.s.charge)
 host.view.heading=0;tick(12)
 assert(!host.s.hidden&&host.pose&&host.world)
 guest.toss();tick(2);assert(host.s.hidden&&host.s.cooldown&&!host.pose)
 tick(108);assert.equal(host.s.state,'stun')
 guest.toss();tick(1);assert(!host.s.hidden)
 host.toss();tick(60)
 assert.equal(host.s.outcome,'trapped');assert(host.didWin&&!guest.didWin)
 assert.equal(guest.s.outcome,'trapped')
}
{
 const {host,guest,tick}=pair('versus')
 tick(64);guest.toss();tick();assert.equal(host.s.life[0],75)
 guest.toss();tick();assert.equal(host.s.life[0],75)
 for(let i=0;i<3;i++){tick(161);guest.toss();tick()}
 assert.equal(host.s.outcome,'scared');assert(!host.didWin&&guest.didWin)
}
for(const mode of ['hide','versus']){
 const s=new Duel(mode)
 for(let i=0;i<1400;i++)s.step(.05,[{x:.5,y:.5,visible:false,fire:true},null],null)
 assert.equal(s.outcome,'timeout')
}
{
 const {host,guest,tick}=pair('coop')
 host.s.seed=91;guest.bossReady=true
 tick();assert(!host.peerBossReady)
 tick();assert(host.peerBossReady)
 guest.bossReady=false;tick();assert(!host.peerBossReady)
 const hooks=[]
 host.onTick=()=>hooks.push('step')
 host.decorate=()=>hooks.push('render')
 host.combatFX=()=>hooks.push('effects')
 tick();assert.deepEqual(hooks,['step','render','effects'])
}
console.log('PASS: mode-specific QR, pairing, stealth, reveal, vanish, traps, scares, timeout, local winners and boss readiness')
