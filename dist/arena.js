import {clamp} from './hunt.js'
export function intersection(A,B){
 if(!A.fire||!B.fire)return null
 const ax=A.x-.12,ay=A.y-.92,bx=B.x-.88,by=B.y-.92
 const det=ax*by-ay*bx
 if(Math.abs(det)<1e-7)return null
 const ta=.76*by/det,tb=.76*ay/det
 // A common endpoint is a cooperative hit. Only intersecting beam interiors explode.
 if(ta<=0||tb<=0||ta>=.9999||tb>=.9999)return null
 return {x:.12+ax*ta,y:.92+ay*ta}
}
export function aim(x){return {x,y:.45,fire:false,hit:false}}
export function clean(a){
 if(!a||!Number.isFinite(a.x)||!Number.isFinite(a.y))return aim(.5)
 const b={x:clamp(a.x,.02,.98),y:clamp(a.y,.12,.79),fire:a.fire===true,hit:false}
 if('visible' in a){
  b.visible=a.visible===true&&Number.isFinite(a.dx)&&Number.isFinite(a.dy)
  b.dx=b.visible?clamp(a.dx,-5,5):0;b.dy=b.visible?clamp(a.dy,-5,5):0
  b.fire&&=b.visible
 }
 return b
}
export function aligned(a,s,trap=false){
 if('visible' in a)return a.visible&&Math.hypot(a.dx/(trap?.246:.218),a.dy/(trap?.35:.31))<1
 return Math.hypot((a.x-s.x)/(trap?.135:.125),(a.y-s.y)/(trap?.16:.135))<1
}
export class Arena{
 constructor(){
  this.time=0;this.age=0;this.life=[100,100];this.lasers=[aim(.46),aim(.54)]
  this.boost=false;this.blast=null;this.charge=0;this.state='hunt';this.left=0
  this.x=.5;this.y=.45;this.shot=null;this.lock=false;this.variant=1
  this.travel=0;this.inhibit=false;this.nextAttack=14;this.hitAt=-5;this.event='';this.seq=0
 }
 emit(event){this.event=event;this.seq++}
 setState(s){this.state=s;this.age=0;this.emit(s)}
 step(dt,inputs,launch,paired=false,kingReady=false){
  if(['lost','won'].includes(this.state))return
  this.time+=dt;this.age+=dt
  if(!inputs[0].fire&&!inputs[1].fire)this.inhibit=false
  this.lasers=inputs.map(clean)
  if(this.state!=='hunt'||this.blast||this.inhibit)for(const a of this.lasers)a.fire=false
  this.boost=false
  if(this.blast){
   this.blast.age+=dt
   if(this.blast.age>=2){
    this.blast=null
    if(Math.min(...this.life)<=0)this.setState('lost')
   }
   return
  }
  if(this.state==='trap'){
   if(this.age>=2.25){
    if(!this.run){this.setState('won');return}
    this.lastCapture=this.run.index
    if(!this.run.advance(kingReady)){this.setState('won');return}
    if([2,5].includes(this.lastCapture))this.life=this.life.map(n=>Math.min(100,n+18))
    this.charge=this.left=this.travel=0;this.lock=false;this.shot=null
    this.x=.5;this.y=.45;this.variant=this.run.skin.variant
    this.setState('hunt');this.emit(this.run.foe.boss?'boss':'peek')
   }
   return
  }
  // In a shared view test the actual screen beams. On two phones first
  // move the endpoints into a common plane relative to the apparition.
  const point=intersection(...this.lasers.map(a=>paired&&a.visible?
    {...a,x:this.x+a.dx*.54,y:this.y+a.dy*.48}:a))
  if(point){
   this.blast={...point,age:0};this.inhibit=true
   this.life=this.life.map(n=>Math.floor(n/2))
   this.charge=0;this.shot=null;this.nextAttack=this.time+14
   this.lasers.forEach(a=>a.fire=false);this.emit('blast');return
  }
  if(this.state==='hunt'){
   // Movement time freezes while stunned, in a blast or in the trap.
   const t=this.travel+=dt*(this.run?.foe.pace||1)
   this.x=.5+.125*Math.sin(t*.31)*Math.sin(t*.17)
   this.y=.45+.024*Math.sin(t*.6)
   let hits=0
   for(const a of this.lasers){
    a.hit=a.fire&&aligned(a,this)
    if(a.hit)hits++
   }
   this.boost=hits===2
   if(this.run){
    const damage=this.run.combat(dt,hits>0,e=>this.emit(e))
    if(damage){
     this.life=this.life.map(n=>Math.max(0,n-damage))
     if(Math.min(...this.life)<=0){this.setState('lost');return}
    }
   }
   const rate=(this.boost?.86:.255)*(this.run?1.8/this.run.hold:1)
   this.charge=clamp(this.charge+dt*(hits?rate:-.085))
   if(this.charge>=1){
    this.left=8;this.setState('stun');this.lasers.forEach(a=>a.fire=false)
    this.lock=true;this.boost=false
   }else if(!this.run&&t>=this.nextAttack){
    this.life=this.life.map(n=>Math.max(0,n-10));this.nextAttack=t+14;this.hitAt=t
    this.emit('rush');if(Math.min(...this.life)<=0)this.setState('lost')
   }
  }else if(this.state==='stun'){
   this.left=8-this.age
   if(this.left<=0){this.lock=false;this.charge=.24;this.setState('hunt');this.nextAttack=this.time+14}
  }
  if(launch!==null&&!this.shot){
   const a=this.lasers[launch]
   if(a){
    const lined=aligned(a,this,true)
    this.shot={age:0,ok:this.state==='stun'&&this.left>.55&&lined,lined}
    this.emit('throw')
   }
  }
  if(this.shot){
   this.shot.age+=dt
   if(this.shot.ok&&this.shot.age>=.55){this.shot=null;this.setState('trap')}
   else if(this.shot.age>=1.4)this.shot=null
   else if(!this.shot.ok&&this.shot.age>=.55&&!this.shot.rejected){
    this.shot.rejected=true;this.emit('miss')
   }
  }
 }
}
export function duoPose(s,w,h){
 const sinking=s.state==='trap'
 const q=sinking?clamp((s.age-.31)/1.44):0
 const kick=s.blast?.age??3
 const recoil=kick<2?.42*Math.sin(kick*Math.PI/2):0

 const size=Math.min(h*.54,w*.93)*(1-q)*(1-recoil)
 return {x:w*(s.x*(1-q)+.5*q),y:h*(s.y*(1-q)+.8*q),size,spin:Math.sin(s.time*.86)*.21+q*11,sink:q,
  rush:0,clip:0,side:1,variant:s.variant,time:s.time,stun:s.state==='stun'||sinking}
}
