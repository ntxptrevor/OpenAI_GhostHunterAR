import {Duel,scenarios,pairingCode,parsePairing,mountGhost,duelHUD} from './versus.js'
import {Arena,aim,clean,aligned} from './arena.js'
import {Room,aimAt,screenAim} from './room.js'
import {ScanUI} from './scan.js'
import {drawDuo} from './duofx.js'
import {drawFX} from './effects.js'
import {clamp} from './hunt.js'
const $=id=>document.getElementById(id)
const line=s=>'<p>'+s+'</p>'
export function lobby(panel,home,begin,auto=false,scenario='coop'){
 const competitive=scenario!=='coop',tag='03 / 03 · '+scenarios[scenario]
 const shared=competitive?[]:[['Share one screen',()=>{role='both';session=null;choose()}]]
 let session,role='both',scan,abort,retired=false
 function dispose(){
  retired=true;abort?.abort();scan?.();session?.close()
 }
 function cancel(){dispose();home()}
 function error(why){
  if(retired)return
  dispose()
  panel('Pairing','Link unavailable',line(why||'Join the same Wi-Fi network and try pairing again. Guest networks may isolate devices.'),[['Try again',()=>lobby(panel,home,begin,false,scenario)],...shared,['Back',home]],home)
 }
 function choose(){
  abort?.abort();scan?.()
  const launch=()=>{retired=true;begin('ar',new Duo(role,session,scenario))}
  panel(scenarios[scenario]+' · '+(competitive?(role===0?'Hunter':'Ghost'):role==='both'?'Shared screen':role===0?'P1 · Blue':'P2 · Orange'),'Scan your room',
    line('Allow the rear camera and motion. Slowly sweep your phone across the room and take a small step in a clear area. The blue pin shows your position.')+
    line(role==='both'?'Aim at a clear spot and tap Place ghost. Hold both cannon buttons and slide to aim.':'Stand side by side. Both players should aim at the same open spot, then tap Place ghost. Each phone estimates its own map.')+
    line(competitive?(role===0?(scenario==='hide'?'Sweep for hot spots and keep your aim steady to reveal the ghost. ':'')+'Hold the cannon to stun, then aim and swipe the trap up.':scenario==='hide'?'Drag to hide. Tap Vanish after discovery. Stay free until time runs out.':'Drag to dodge. Tap Scare four times or survive until the timer runs out.'):'Keep the beams apart. Swipe the trap up when the ghost is stunned.'),
    [['Start room scan',launch],['Cancel',cancel]],cancel)
 }
 function wait(msg){
  panel(tag,msg,line('Keep both phones on this page and connected to the same Wi-Fi.'),[['Cancel',cancel]],cancel)
 }
 async function connect(host){
  role=host?0:1
  wait('Opening link')
  try{
   const [{Link},{drawQR,scanQR}]=await Promise.all([import('./link.js'),import('./pair.js')])
   if(retired)return
   let linked=false
   session=new Link(data=>{if('ready' in (data||{}))session.early=!!data.ready},state=>{
    if(retired)return
    if(state==='connected'){linked=true;choose()}
    if(['disconnected','failed','closed'].includes(state))setTimeout(()=>{if(!retired)error()},120)
   })
   // The link callbacks stay stable across transfer from lobby to game.
   const handle=session
   const display=(code,isOffer)=>{
    if(retired||linked)return
    code=pairingCode(scenario,code)
    panel(scenarios[scenario]+' · '+(isOffer?'1 / 2':'2 / 2'),isOffer?'Host code':'Reply code',
     line(isOffer?'P2 selects '+scenarios[scenario]+' and taps Join. Let them scan this code, then scan their reply.':'Have P1 scan this reply. Keep this page open.')+
     '<canvas id="pairQR"></canvas><details><summary>Copy pairing code</summary><textarea readonly id="pairCode"></textarea></details>',
     [...(isOffer?[['Scan reply',()=>read(true)]]:[]),['Cancel',cancel]],cancel)
    $('pairCode').value=code;$('pairCode').onclick=e=>e.target.select()
    try{drawQR($('pairQR'),code)}catch{$('pairQR').hidden=true;$('pairCode').parentNode.open=true}
   }
   async function receive(str,reply){
    if(retired||linked)return
    abort?.abort();scan?.()
    wait(reply?'Linking phones':'Creating reply')
    try{
     str=parsePairing(str,scenario)
     if(reply)await handle.accept(str)
     else display(await handle.join(str.trim()),false)
    }catch(e){error(e.message==='Wrong mode'?'Choose the same scenario on both phones. This phone is set to '+scenarios[scenario]+'.':'Check the pairing code and reopen QR Connect on both phones.')}
   }
   async function read(reply){
    if(retired||linked)return
    abort=new AbortController()
    panel(tag,reply?'Scan reply':'Scan host code',
     '<video id="scanner" muted playsinline autoplay></video><p id="scanHint" class="fine">Point at the other phone’s QR code, or paste its code below.</p><textarea placeholder="Paste pairing code" id="manual" aria-label="Pairing code"></textarea>',
     [['Use pasted code',()=>{if($('manual').value.trim())receive($('manual').value,reply)}],['Cancel',cancel]],cancel)
    const failed=()=>{if($('scanHint'))$('scanHint').textContent='Camera unavailable. Paste the code instead.'}
    try{
     scan=await scanQR($('scanner'),str=>{if(str.length<30||str.length>5000)return false;receive(str,reply);return true},failed,abort.signal)
     if(retired||linked)scan?.()
    }catch{failed()}
   }
   if(host){
    try{display(await handle.host(),true)}
    catch(e){
     if(!retired&&e.message.includes('local route')){
      dispose()
      const retry=async()=>{
       let access
       try{
        access=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'environment'}})
        lobby(panel,home,begin,true,scenario)
       }catch{home()}finally{access?.getTracks().forEach(t=>t.stop())}
      }
      panel(tag,'No local route',line('Join the same Wi-Fi. Safari may need camera access to find nearby devices.'),[['Enable camera and retry',retry],...shared,['Back',home]],home)
     }else throw e
    }
   }
   else read(false)
  }catch{error('Pairing requires a browser with WebRTC. Open the game in Safari.')}
 }
 if(auto){connect(true);return}
 const rules=scenario==='hide'?'The ghost has 6 seconds to hide. Follow the hot and cold readings to reveal it. The ghost can vanish and wins by escaping for a minute.':
  scenario==='versus'?'The hunter has 60 seconds to stun and trap the ghost. Dodge the beam and land four scares to defeat the hunter.':
  'Link beams for 3.4× stun power. Crossing streams halves both players’ remaining life.'
 panel(tag,'QR Connect',line(rules)+line('Choose the same scenario on both phones and join the same Wi-Fi. Only game controls and match state are exchanged.'),
  [[competitive?'Host as Hunter':'Host on two phones',()=>connect(true)],[competitive?'Join as Ghost':'Join a host',()=>connect(false)],...shared,['Back',cancel]],cancel)
}
export class Duo{
 get didWin(){return this.s.state===(this.competitive&&this.role===1?'lost':'won')}
 constructor(role,session,scenario='coop'){
  this.scenario=scenario;this.competitive=scenario!=='coop'
  this.ghost=this.competitive&&role===1
  this.role=role;this.link=session;this.both=role==='both'
  this.room=new Room();this.s=this.competitive?new Duel(scenario):new Arena();this.aims=this.competitive?[aim(.5),aim(.5)]:[aim(.46),aim(.54)];this.launch=null;this.event=0;this.packet=0
  this.touch=[null,null];this.wait=!this.both;this.remoteReady=!!session?.early
  this.remotePause=false;this.localPause=true;this.lastReceived=performance.now()
  this.listeners=new AbortController()
  if(session){
   session.onData=d=>this.receive(d)
   session.onState=state=>{if(state!=='connected')this.disconnected=true}
  }
 }
 receive(d){
  if(!d||typeof d!=='object')return
  this.lastReceived=performance.now()
  if(d.quit){this.disconnected=true;return}
  if('ready' in d)this.remoteReady=d.ready===true
  if('paused' in d)this.remotePause=!!d.paused
  if(this.role===0&&d.input){
   this.peerBossReady=d.bossReady===true&&d.activeSeed===this.s.seed
   this.remoteAt=this.lastReceived;this.remote=clean(d.input);if(d.toss&&!this.wait&&this.remoteReady)this.launch=1}
  if(this.role===1&&d.game){
   const s=d.game
   if(!['hunt','stun','trap','won','lost'].includes(s.state)||s.lasers?.length!==2||s.life?.length!==2||![s.x,s.y,s.age,s.time,s.charge,...s.life].every(Number.isFinite))return
   this.s=s
  }
 }
 mount(){
  this.ui=new ScanUI();this.scan(true)
  if(this.ghost)this.restoreGhost=mountGhost(this)
  $('duoHud').hidden=false;$('arenaPads').hidden=false
  for(let i=0;i<2;i++){
   const b=$('pad'+i)
   b.hidden=!this.both&&i!==this.role
   const on=(type,fn)=>b.addEventListener(type,fn,{signal:this.listeners.signal})
   on('pointerdown',e=>{
    e.preventDefault()
    if(this.localPause||this.wait||this.touch[i])return
    b.setPointerCapture(e.pointerId)
    const a=this.aims[i];this.touch[i]={id:e.pointerId,x:e.clientX,y:e.clientY,ax:a.x,ay:a.y}
    a.fire=true;b.classList.add('pressed')
   })
   on('pointermove',e=>{
    const q=this.touch[i];if(q?.id!==e.pointerId)return
    const a=this.aims[i],scale=Math.min(innerWidth*.52,innerHeight*.55,350)
    a.x=clamp(q.ax+(e.clientX-q.x)/scale,.02,.98)
    a.y=clamp(q.ay+(e.clientY-q.y)/scale,.12,.79)
   })
   for(const event of ['pointerup','pointercancel','lostpointercapture'])on(event,e=>{
    if(e.pointerId===this.touch[i]?.id){this.touch[i]=null;this.aims[i].fire=false;b.classList.remove('pressed')}
   })
  }
 }
 release(){
  this.touch=[null,null];this.aims.forEach(a=>a.fire=false)
  for(let i=0;i<2;i++)$('pad'+i).classList.remove('pressed')
 }
 pause(flag){
  this.localPause=flag;this.release()
  this.link?.send({ready:!!this.room.anchor,paused:flag})
 }
 close(){
  this.restoreGhost?.();this.ui?.close();this.release();this.listeners.abort()
  this.link?.send({quit:true});this.link?.close()
  $('duoHud').hidden=true;$('arenaPads').hidden=true
 }
 scan(flag){
  if(flag===this.scanning)return
  this.scanning=flag
  this.release()
  this.launch=null
  $('field').classList.toggle('scanning',flag)
  $('mapButton').classList.remove('large');$('mapButton').setAttribute('aria-expanded','false')
  $('mapButton').setAttribute('aria-label','Expand minimap')
  if(flag){this.ui.show();this.world=null}
  else this.ui.hide()
 }
 rescan(){
  this.room.reset();this.wait=true;this.remote=null;this.scan(true)
  this.link?.send({ready:false,paused:this.localPause})
 }
 toss(){
  if(this.wait||this.s.shot||this.scanning)return
  this.launch=this.both?(this.s.lasers.findIndex(a=>aligned(a,this.s,true))===1?1:0):this.role
 }
 frame(now,dt,w,h,c,model,dpr,audio,view){
  const room=this.room,s=this.s
  const scan=room.observe(dt,view)
  const ready=!!room.anchor&&view.tracking
  if(this.link&&this.remoteReady&&!this.remotePause&&now-this.lastReceived>35000)this.disconnected=true
  const waiting=!this.both&&(!this.remoteReady||this.remotePause||now-this.lastReceived>2300)
  this.wait=!ready||waiting
  if(this.remote&&(now-this.remoteAt>250||waiting)){
   this.remote=null
   if(this.launch===1)this.launch=null
  }
  let proj=room.project(s,w,h)
  const inputs=this.aims.map((a,i)=>this.both||this.role===i?aimAt(a,proj.p,w,h):this.remote||aim(.54))
  if(this.competitive)inputs[1]=this.ghost?this.aims[1]:this.remote
  if(this.role!==1&&!this.wait){
   if(!this.competitive)this.onTick?.(s,dt,inputs)
   this.s.step(dt,inputs,this.launch,!this.both)
   this.launch=null
  }
  if(this.link&&(now-this.packet>48||this.launch!==null||['lost','won'].includes(s.state))){
   this.link.send({ready,paused:false,...(this.role===1?{input:inputs[1],bossReady:this.bossReady===true,activeSeed:this.s.seed,toss:!this.wait&&this.launch!==null}:{game:s})})
   this.packet=now;this.launch=null
  }
  c.clearRect(0,0,w,h)
  if(['won','lost'].includes(s.state))return s.state
  if(this.wait){
   if(!this.scanning){this.scan(true);audio.clear?.();model.render(null,w,h,dpr,false)}
   this.ui.update({...scan,waiting:ready,steps:view.xr?Math.round(room.walked/.64):view.steps-room.baseSteps,
    points:view.map.points.length,walls:view.map.walls.length,xr:view.xr,
    onPlace:()=>{if(!this.localPause&&room.place())this.packet=-Infinity}})
   return 'scan'
  }
  if(this.scanning){this.scan(false);audio.init?.();if(!this.started)audio.play('rush');this.started=true}
  if(this.event!==s.seq){audio.play(s.event);this.event=s.seq}
  audio.tick(s,s.lasers.some(a=>a.fire))
  proj=room.project(s,w,h)
  const {world,direction,foot}=proj
  const concealed=this.competitive&&s.hidden&&!this.ghost
  const p=concealed?null:proj.p
  this.world=concealed?null:world
  const lasers=s.lasers.map((a,i)=>this.both||this.role===i?{...a,x:this.aims[i].x,y:this.aims[i].y}:screenAim(a,p,w,h))
  if(p&&!this.competitive)this.decorate?.(p,s,model,w,h)
  model.render(p,w,h,dpr,s.lasers.some(a=>a.hit))
  drawFX(c,s,p,w,h,{duo:true,foot:concealed?null:foot})
  if(this.competitive){
   duelHUD(c,s,lasers[0],this.ghost,w,h,direction)
   return s.state
  }
  this.combatFX?.(c,p,s,w,h)
  if(s.state!=='trap')drawDuo(c,{...s,lasers,role:this.role},w,h)
  for(let i=0;i<2;i++){
   $('hp'+i).textContent='P'+(i+1)+'   '+s.life[i]+' HP'
   $('hp'+i).style.setProperty('--hp',s.life[i]+'%')
  }
  const stunned=s.state==='stun',blocked=!!s.blast||s.inhibit
  const lock=inputs.some((a,i)=>(this.both||this.role===i)&&aligned(a,s,true))
  $('launcher').classList.toggle('lock',stunned&&lock)
  $('charge').style.width=(stunned?s.left/8:s.charge)*100+'%'
  $('charge').style.background=s.boost||stunned?'#80e9fd':'#ff642c'
  $('status').textContent=s.blast?'Nuclear blast':s.inhibit?'Release cannons':s.state==='trap'?'Trap deployed':direction?direction:stunned?'Stunned · '+Math.ceil(s.left)+'s':s.boost?'Linked hit ×3.4':s.time-s.hitAt<1.6?'Wailer strike':'Two players'
  $('hint').textContent=blocked?'Half life lost. Release to reset.':s.state==='trap'?'Sealing the chamber…':s.shot&&!s.shot.ok?'Trap missed':direction?'Face the orange marker on your map.':stunned?(lock?'Swipe up on Trap!':'Slide to aim at the ghost.'):'Hold and slide to aim. Keep beams apart.'
  return s.state
 }
}
