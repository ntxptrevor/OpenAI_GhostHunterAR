import {aim,aligned,clean} from './arena.js'
import {clamp} from './hunt.js'
import {emitter} from './gear.js'
import {stream} from './stream.js'

export const scenarios={coop:'Co-op',hide:'Hide N Seek',versus:'Ghost vs Hunter'}
export function pairingCode(mode,token){
 if(!Object.hasOwn(scenarios,mode))throw Error('Unknown mode')
 return 'G2.'+mode+'.'+token
}
export function parsePairing(text,mode){
 const m=/^G2\.(hide|coop|versus)\.(GS1[OA][ZN]\.[a-zA-Z0-9_-]+)$/.exec(text.replace(/\s/g,''))
 if(!m)throw Error('Invalid code')
 if(m[1]!==mode)throw Error('Wrong mode')
 return m[2]
}

// The host advances one clock and resolves every hit. P2 steers the local
// apparition within a bounded plane around the anchor both players placed.
export class Duel{
 constructor(mode){
  this.hide=mode==='hide'
  this.time=this.age=this.travel=this.charge=this.seq=this.left=this.focus=this.cooldown=0
  this.state='hunt';this.life=[100,100];this.lasers=[aim(.5),aim(.5)]
  this.x=.5;this.y=.45;this.shot=null;this.variant=1;this.hitAt=-5
  this.hidden=this.hide;this.safe=this.hide?6:0;this.reveal=0;this.limit=this.hide?66:60
  this.event=this.outcome='';this.heat=0
  if(!this.hide)this.cooldown=3
 }
 emit(e){this.event=e;this.seq++}
 change(state,outcome=''){this.state=state;this.age=0;this.outcome=outcome;this.emit(state)}
 step(dt,inputs,launch){
  if(['won','lost'].includes(this.state))return
  this.time+=dt;this.age+=dt
  const a=clean(inputs[0]),b=clean(inputs[1])
  this.lasers=[a,aim(.5)]
  if(this.state!=='hunt')a.fire=false
  if(this.state==='trap'){
   if(this.age>=2.25)this.change('won','trapped')
   return
  }
  if(this.time>=this.limit&&!this.shot?.ok){this.change('lost','timeout');return}
  this.cooldown=Math.max(0,this.cooldown-dt)
  if(this.state==='hunt'){
   // Hidden ghosts move more slowly. Stale input leaves the last position intact.
   const dx=b.x-this.x,dy=b.y-this.y
   const rate=(this.hidden?.34:.53)*dt,dist=Math.hypot(dx,dy)
   if(inputs[1]&&dist>0){
    this.x+=dx*Math.min(1,rate/dist);this.y+=dy*Math.min(1,rate/dist)
   }
   if(launch===1&&this.cooldown===0&&!this.hidden){
    if(this.hide){
     this.cooldown=13;this.hidden=true;this.reveal=0;this.safe=2;this.focus=0
     this.charge*=.55;this.emit('rush')
    }else{
     this.cooldown=8;this.hitAt=this.time;this.life[0]=Math.max(0,this.life[0]-25)
     this.charge=Math.max(0,this.charge-.18);this.emit('rush')
     if(!this.life[0]){this.change('lost','scared');return}
    }
   }
   if(this.hide){
    this.safe=Math.max(0,this.safe-dt)
    this.reveal=Math.max(0,this.reveal-dt)
    if(!this.reveal)this.hidden=true
    if(this.hidden){
     const miss='visible' in a?(a.visible?Math.hypot(a.dx,a.dy):Infinity):Math.hypot(a.x-this.x,a.y-this.y)*2
     this.heat=this.safe?0:clamp(1-miss/1.25)
     this.focus=clamp(this.focus+dt*(!this.safe&&aligned(a,this,true)?2:-1.4))
     if(this.focus>=1){this.hidden=false;this.reveal=7;this.focus=0;this.emit('rush')}
    }
   }
   a.hit=a.fire&&!this.hidden&&aligned(a,this)
   this.charge=clamp(this.charge+dt*(a.hit?.49:-.10))
   if(this.charge>=1){
    a.fire=false;this.left=8;this.change('stun')
   }
  }else if(this.state==='stun'){
   this.left=8-this.age
   if(this.left<=0){this.charge=.25;this.change('hunt')}
  }
  if(launch===0&&!this.shot&&!this.hidden){
   const lined=aligned(a,this,true)
   this.shot={age:0,ok:this.state==='stun'&&this.left>.55&&lined,lined}
   this.emit('throw')
  }
  if(this.shot){
   this.shot.age+=dt
   if(this.shot.ok&&this.shot.age>=.55){this.shot=null;this.change('trap')}
   else if(this.shot.age>=1.4)this.shot=null
  }
 }
}

const $=id=>document.getElementById(id)
export function mountGhost(duo){
 const pad=$('pad1'),icon=pad.innerHTML
 pad.innerHTML='<span aria-hidden="true">✥</span>Drag to move'
 const skill=document.createElement('button')
 skill.type='button';skill.id='ghostAbility'
 $('hud').append(skill);$('field').classList.add('ghostRole')
 skill.addEventListener('click',()=>duo.toss(),{signal:duo.listeners.signal})
 return ()=>{skill.remove();pad.innerHTML=icon;$('field').classList.remove('ghostRole')}
}
export function duelHUD(c,s,laser,ghost,w,h,direction){
 const stunned=s.state==='stun',trapping=s.state==='trap'
 const lock=stunned&&aligned(laser,s,true)
 if(!trapping){
  c.save()
  const x=w*laser.x,y=h*laser.y
  const muzzle=ghost?{x:w*.12,y:h*.92}:emitter(c,w,h,s.time,0,x,y,laser.fire,true)
  if(laser.fire)stream(c,s.time,muzzle,x,y,{hit:laser.hit,player:0,duo:true,boost:false})
  if(!ghost||laser.visible){
   c.lineWidth=2;c.strokeStyle=lock?'#f8fc8b':'#78eeff'
   c.shadowColor='#012f43';c.shadowBlur=4
   c.beginPath();c.arc(x,y,laser.hit?13:18,0,Math.PI*2);c.stroke()
   c.beginPath();c.arc(x,y,2,0,Math.PI*2);c.stroke()
   if(s.hidden&&s.focus>0){
    c.strokeStyle='#ff9642';c.lineWidth=4
    c.beginPath();c.arc(x,y,24,-Math.PI/2,2*Math.PI*s.focus-Math.PI/2);c.stroke()
   }
  }
  c.restore()
 }
 const left=Math.ceil(s.limit-s.time)
 $('hp0').textContent=s.hide?'Hunter':'Hunter '+s.life[0]+' HP'
 $('hp0').style.setProperty('--hp',s.life[0]+'%')
 $('hp1').textContent='Ghost · '+Math.max(0,left)+'s'
 $('hp1').style.setProperty('--hp',clamp(left/s.limit)*100+'%')
 $('launcher').classList.toggle('lock',!ghost&&lock)
 $('charge').style.width=(stunned?clamp(s.left/8):s.charge)*100+'%'
 $('charge').style.background=stunned?'#80e9fd':'#ff642c'
 const ability=s.hide?'Vanish':'Scare'
 if(ghost){
  const skill=$('ghostAbility')
  skill.disabled=!!(s.cooldown||s.hidden||stunned||trapping||s.shot)
  const label=s.cooldown?ability+' · '+Math.ceil(s.cooldown)+'s':ability
  if(skill.textContent!==label)skill.textContent=label
 }
 const heat=s.heat>.77?'Hot':s.heat>.46?'Warm':'Cold'
 $('status').textContent=trapping?'Trap deployed':stunned?'Stunned · '+Math.ceil(s.left)+'s':
  s.hidden?(s.safe?'Hide · '+Math.ceil(s.safe)+'s':ghost?'Hidden':heat):
  direction|| (s.hide?'Revealed · '+Math.ceil(s.reveal)+'s':s.time-s.hitAt<1?'Scare · −25 HP':ghost?'Dodge the beam':'Hunter')
 $('hint').textContent=trapping?'Sealing the chamber…':stunned?(ghost?'Immobilized':lock?'Swipe up on Trap!':'Aim at the ghost'):
  ghost?(direction|| (s.hidden?'Drag to hide':s.cooldown?'Dodge until ready':'Drag to dodge · tap '+ability)):
  s.hidden?(s.safe?'Ghost is hiding':'Hold your aim on hot spots'):
  direction?'Face the marker on your map':s.shot&&!s.shot.ok?'Trap missed':'Hold cannon and slide to aim'
}
