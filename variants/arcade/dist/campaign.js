import {Evolution} from './evolution.js'
import {danger,arcadeFX} from './arcade.js'
import {clamp} from './hunt.js'
import {enterPeek,hideout} from './haunt.js'

export const newSeed=()=>Math.floor(Math.random()*2147483646)+1
// Rendering resources stay on the local device. The host sends only a seed,
// wave counter, combat state and a flag saying when both final forms are ready.
export class Campaign{
 constructor(model,seed=newSeed()){
  this.model=model;this.seed=seed
  this.pool=new Evolution(seed)
  this.started=false;this.caught=0
 }
 get final(){return this.pool.final}
 get name(){return this.pool.name}
 get number(){return this.pool.number}
 get ready(){return this.pool.ready===true}
 get maw(){return this.name==='Blue Maw'}
 describe(s){
  const intro=clamp((1.18-(s.time-(s.openAt??s.time)))/.45)
  return {number:this.number,count:Math.max(this.pool.count+1,this.number+(this.final?0:1)),
   name:this.name,final:this.final,intro}
 }
 begin(s){
  if(this.started)return
  this.started=true
  this.pool.start(this.model)
 }
 setWave(s){
  s.wave=this.number;s.waveName=this.name;s.final=this.final;s.maw=this.maw
  s.openAt=s.time;s.bite=0;s.danger=null;s.seed=this.seed
  const sub=this.number>this.pool.count&&!this.final
  // The tougher targets leave time to read and dodge each special attack.
  s.strength=this.final?3.8:this.maw?2.45:sub?2.0:1+.19*(this.number-1)
  s.sizeRatio=this.final?1.68:this.maw?2.4384/(s.life?1.72:1.78):sub?1.21:1
 }
 decorate(p,s,w,h,scares){
  if(!p)return
  p.look=this.pool.look
  p.bite=this.maw?(s.bite||0):0
  if(!p.size||s.state==='trap')return
  if(!s.life)p.size*=s.sizeRatio||1
  if(p.bite>0&&scares&&!s.danger?.safe&&p.x>0&&p.x<w&&p.y>0&&p.y<h){
   const lunge=p.bite*p.bite
   p.x+=(w*.5-p.x)*lunge
   p.y+=(h*.53-p.y)*lunge
   p.size*=1+1.65*lunge
  }
 }
 draw(c,p,s,w,h){
  if(this.started&&s.state!=='sweep')arcadeFX(c,p,s,w,h,this.describe(s))
 }
 solo(s,dt,ctx){
  if(s.state==='sweep')return
  if(!this.started){
   this.begin(s);s.health=100;this.setWave(s)
  }
  if(s.state==='won'&&!this.final){
   this.caught++
   this.pool.next(this.ready)
   this.setWave(s)
   Object.assign(s,{lock:false,charge:0,shot:null,miss:'',missUntil:0,frozen:null,trapSize:null,
     hide:null,destination:null,behind:false,rush:false,anchor:null})
   const edge=this.final?.5:(s.rng()<.5?.25:.75)
   const hide=hideout(s,this.final?null:ctx.map,edge,'first',ctx.w,ctx.h)
   enterPeek(s,hide)
   if(this.final)s.emit('boss')
   return 'advance'
  }
  if(s.state==='hunt'&&s.age<=dt+.001&&s.charge===0)s.openAt=s.time
  const p=ctx.pose
  s.tracked=!!p&&p.size>1&&p.x>0&&p.y>0&&p.x<ctx.w&&p.y<ctx.h
  s.offTarget=!s.tracked||Math.abs(p.x-ctx.w*.5)>ctx.w*.215||Math.abs(p.y-ctx.h*.46)>ctx.h*.22
  const prior=s.danger?.phase
  danger(s,dt,this.describe(s),amount=>{
   s.health=Math.max(0,s.health-amount)
   s.emit('impact')
   if(!s.health)s.change('lost')
  })
  if(s.danger?.phase==='warn'&&prior!=='warn')s.emit(this.maw?'rush':'warning')
 }
 coop(s,dt,inputs,ready){
  this.begin(s)
  if(!s.wave)this.setWave(s)
  if(s.state==='trap'&&s.age+dt>=2.25&&!this.final){
   this.caught++
   this.pool.next(this.ready&&ready)
   this.setWave(s)
   Object.assign(s,{charge:0,travel:0,shot:null,lock:false,hitAt:-5,nextAttack:14,x:.5,y:.45,inhibit:false})
   s.setState('hunt');s.emit(this.final?'boss':'peek')
  }
  s.tracked=inputs.some(a=>a.visible===true)
  s.offTarget=!inputs.some(a=>a.visible&&a.fire)
  const prior=s.danger?.phase
  danger(s,dt,this.describe(s),amount=>{
   s.life=s.life.map(hp=>Math.max(0,hp-amount))
   s.emit('impact')
   if(Math.min(...s.life)<=0)s.setState('lost')
  })
  if(s.danger?.phase==='warn'&&prior!=='warn')s.emit(this.maw?'rush':'warning')
 }
 follow(s){
  this.begin(s)
  if(!Number.isInteger(s.wave)||s.wave<1||s.wave>this.number+12)return false
  while(this.number<s.wave&&!this.final){
   const final=s.final&&s.wave===this.number+1
   if(final&&!this.ready)return false
   this.pool.next(!!final)
  }
  return this.number===s.wave&&!!this.final===!!s.final
 }
}
export function teamCampaign(party,model,scares,onCapture){
 let run=null,logged=1
 if(party.role!==1)party.s.seed=newSeed()
 function sync(s){
  if(!Number.isSafeInteger(s.seed)||s.seed<1)return null
  if(!run)run=new Campaign(model,s.seed)
  if(run.seed!==s.seed)return null
  party.bossReady=run.ready
  if(s.wave>logged){logged=s.wave;onCapture()}
  return run
 }
 party.onTick=(s,dt,inputs)=>{
  const game=sync(s)
  game?.coop(s,dt,inputs,party.both||party.peerBossReady===true)
 }
 party.decorate=(p,s,mesh,w,h)=>{
  const game=sync(s)
  if(!game||!game.follow(s)){if(p)p.size=0;return}
  game.decorate(p,s,w,h,scares())
 }
 party.combatFX=(c,p,s,w,h)=>run?.draw(c,p,s,w,h)
 return ()=>run
}
