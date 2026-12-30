import {Run,FINAL,runMessage} from './roster.js'
import {Arena,aim,clean,aligned} from './arena.js'
import {Room,aimAt,screenAim,validRange} from './room.js'
import {ScanUI} from './scan.js'
import {drawDuo} from './duofx.js'
import {drawFX} from './effects.js'
import {clamp} from './hunt.js'
const $=id=>document.getElementById(id)
const line=s=>'<p>'+s+'</p>'
export function lobby(panel,home,begin,auto=false){
 let session,role='both',scan,abort,retired=false
 function dispose(){
  retired=true;abort?.abort();scan?.();session?.close()
 }
 function cancel(){dispose();home()}
 function error(why){
  if(retired)return
  dispose()
  panel('Pairing','Link unavailable',line(why||'Join the same Wi-Fi network and try pairing again. Guest networks may isolate devices.'),[['Try again',()=>lobby(panel,home,begin)],['Share one screen',()=>{role='both';session=null;choose()}],['Main menu',home]],home)
 }
 function choose(){
  abort?.abort();scan?.()
  const launch=()=>{retired=true;begin('ar',new Duo(role,session))}
  panel('Two players · '+(role==='both'?'Shared screen':role===0?'P1 · Blue':'P2 · Orange'),'Scan your room',
    line('Allow the rear camera and motion. Slowly sweep your phone across the room and take a small step in a clear area. The blue pin shows your position.')+
    line(role==='both'?'Aim at a clear spot and tap Place ghost. Hold both cannon buttons and slide to aim.':'Stand side by side. Pick a fixed detail at chest height about three meters away. Center it on both phones and tap Lock landmark. Pause and rescan together if it drifts.')+
    line('Keep the beams apart. Swipe the trap up when the ghost is stunned.'),
    [['Start room scan',launch],['Cancel',cancel]],cancel)
 }
 function wait(msg){
  panel('Two players',msg,line('Keep both phones on this page and connected to the same Wi-Fi.'),[['Cancel',cancel]],cancel)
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
    panel('Two players · '+(isOffer?'1 / 2':'2 / 2'),isOffer?'Host code':'Reply code',
     line(isOffer?'P2 opens Two Players and taps Join. Let them scan this code, then scan their reply.':'Have P1 scan this reply. Keep this page open.')+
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
     if(reply)await handle.accept(str.trim())
     else display(await handle.join(str.trim()),false)
    }catch{error('Check the pairing code. Both phones need to open Two Players again.')}
   }
   async function read(reply){
    if(retired||linked)return
    abort=new AbortController()
    panel('Two players',reply?'Scan reply':'Scan host code',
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
        lobby(panel,home,begin,true)
       }catch{home()}finally{access?.getTracks().forEach(t=>t.stop())}
      }
      panel('Two players','No local route',line('Join the same Wi-Fi. Safari may need camera access to find nearby devices. You can also play together on this screen.'),[['Enable camera and retry',retry],['Share one screen',()=>{role='both';session=null;choose()}],['Main menu',home]],home)
     }else throw e
    }
   }
   else read(false)
  }catch{error('Pairing requires a browser with WebRTC. Open the game in Safari or play on a shared screen.')}
 }
 if(auto){connect(true);return}
 panel('Co-op','Two players',line('Move your phone slowly to scan your real room, then place the Wailer to begin nine encounters. Keep both beams on target for 3.4× stun power. Cross them and the blast halves both players’ remaining life.')+
  line('Use one screen together, or open this game on two phones using the same Wi-Fi. The phones share the estimated stage distance, controls and match state. Maps and camera images stay on each phone.'),
  [['Share one screen',choose],['Host on two phones',()=>connect(true)],['Join a host',()=>connect(false)]],cancel)
}
export class Duo{
 constructor(role,session){
  this.role=role;this.link=session;this.both=role==='both'
  this.room=new Room();this.s=new Arena();this.aims=[aim(.46),aim(.54)];this.launch=null;this.event=0;this.packet=0
  this.touch=[null,null];this.wait=!this.both;this.remoteReady=!!session?.early
  this.revision=0;this.peerCm=null;this.peerRange=null
  this.remotePause=false;this.localPause=true;this.lastReceived=performance.now()
  this.listeners=new AbortController()
  if(session){
   session.onData=d=>this.receive(d)
   session.onState=state=>{if(state!=='connected')this.disconnected=true}
  }
 }
 campaign(){
  this.inCampaign=true
  if(this.role!==1&&!this.s.run)this.s.run=new Run()
  this.logged??=0
 }
 get run(){return this.s.run}
 calibration(){
  return {rev:this.revision,cm:this.room.lock?.cm??null,range:this.room.shared?.range??null}
 }
 resetAlignment(revision){
  this.revision=revision;this.remoteReady=false;this.peerCm=this.peerRange=this.peerProof=null
  this.room.reset();this.wait=true;this.remote=null;this.launch=null;this.packet=-Infinity
  this.aims=[aim(.46),aim(.54)]
  if(this.ui){this.scan(true);this.clearRoom=true}
 }
 receive(d){
  if(!d||typeof d!=='object')return
  if(d.quit===true){this.disconnected=true;return}
  const a=d.cal
  if(!a||!Number.isSafeInteger(a.rev)||a.rev<this.revision||a.rev>this.revision+1||
     a.cm!==null&&!validRange(a.cm)||
     a.range!==null&&(!validRange(a.range)||!a.range||a.cm===null))return
  if(a.rev>this.revision)this.resetAlignment(a.rev)
  if(this.peerCm!==null&&a.cm!==this.peerCm)return
  if(a.range!==null&&this.room.shared&&a.range!==this.room.shared.range)return
  this.peerCm=a.cm;this.peerRange=a.range
  this.lastReceived=performance.now()
  if('ready' in d)this.remoteReady=d.ready===true
  if('paused' in d)this.remotePause=!!d.paused
  if(this.role===0&&d.input){this.peerProof=d.proof;this.remoteAt=this.lastReceived;this.remote=clean(d.input);if(d.toss&&!this.wait&&this.remoteReady)this.launch=1}
  if(this.role===1&&d.game){
   const s=d.game
   if(!['hunt','stun','trap','won','lost'].includes(s.state)||s.lasers?.length!==2||s.life?.length!==2||![s.x,s.y,s.age,s.time,s.charge,...s.life].every(Number.isFinite))return
   if(this.inCampaign){
    // Rebuild the local palette and methods from the host's numeric snapshot.
    const r=s.run
    if(!r||r.seed!==(r.seed>>>0)||this.run&&r.seed!==this.run.seed||
       ![r.wave,r.index].every(n=>Number.isInteger(n)&&n>=0&&n<=FINAL)||
       ![r.caught,r.extra].every(n=>Number.isSafeInteger(n)&&n>=0)||
       ![r.warning,r.strike,r.guard].every(n=>Number.isFinite(n)&&n>=0)||
       r.caught>0&&(!Number.isInteger(s.lastCapture)||s.lastCapture<0||s.lastCapture>FINAL))return
    const run=new Run(r.seed)
    run.wave=r.wave;run.index=r.index;run.sub=r.sub===true;run.caught=r.caught;run.extra=r.extra
    run.equip()
    run.warning=r.warning;run.strike=r.strike;run.guard=r.guard;run.blocked=r.blocked===true
    s.run=run
   }else delete s.run
   this.s=s
  }
 }
 mount(){
  this.ui=new ScanUI();this.scan(true)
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
  this.link?.send({ready:!!this.room.anchor&&!!this.room.view?.tracking,paused:flag,cal:this.calibration()})
 }
 close(){
  this.ui?.close();this.release();this.listeners.abort()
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
  this.resetAlignment(this.revision+1)
  this.link?.send({ready:false,paused:this.localPause,cal:this.calibration()})
 }
 toss(){
  if(this.wait||this.s.shot||this.scanning)return
  this.launch=this.both?(this.s.lasers.findIndex(a=>aligned(a,this.s,true))===1?1:0):this.role
 }
 frame(now,dt,w,h,c,model,dpr,audio,view){
  const room=this.room,s=this.s
  if(this.clearRoom){audio.clear?.();model.render(null,w,h,dpr,false);this.clearRoom=false}
  const scan=room.observe(dt,view)
  if(!this.both){
   if(room.lock&&this.peerCm!==null)room.align(this.peerCm)
   scan.paired=true;scan.locked=!!room.lock
   if(scan.canPlace)scan.tip='Stand side by side. Center the same fixed detail at chest height on both phones.'
   if(room.lock&&view.tracking)scan.tip='Keep the landmark centered until both phones lock.'
  }
  view.map.levelAnchor=room.anchor;view.map.levelCandidate=room.candidate
  view.map.levelScan=true;view.map.levelSweep=room.sweep;view.map.levelTracking=view.tracking
  const run=this.run
  if(run&&model.prepared!==run.seed&&!model.lost&&now>=(this.retryAt||0)){
   this.retryAt=now+3000
   try{model.prepare(run.seed)}catch{ /* Continue with reinforcements until a frame succeeds. */ }
  }
  const proven=!!run&&!model.lost&&model.prepared===run.seed
  const ready=!!room.anchor&&view.tracking&&(!this.inCampaign||!!run)&&(!run?.final||proven)
  if(this.link&&this.remoteReady&&!this.remotePause&&now-this.lastReceived>35000)this.disconnected=true
  const waiting=!this.both&&(!room.shared||this.peerRange!==room.shared.range||!this.remoteReady||this.remotePause||now-this.lastReceived>2300)
  this.wait=!ready||waiting
  if(this.remote&&(now-this.remoteAt>250||waiting)){
   this.remote=null
   if(this.launch===1)this.launch=null
  }
  let proj=room.project(s,w,h)
  const inputs=this.aims.map((a,i)=>this.both||this.role===i?aimAt(a,proj.p,w,h):this.remote||aim(.54))
  if(this.role!==1&&!this.wait){
   this.s.step(dt,inputs,this.launch,!this.both,proven&&(this.both||this.peerProof===run.seed))
   this.launch=null
  }
  if(this.link&&(now-this.packet>48||this.launch!==null||['lost','won'].includes(s.state))){
   this.link.send({ready,paused:false,cal:this.calibration(),...(this.role===1?{input:inputs[1],proof:proven?run.seed:null,toss:!this.wait&&this.launch!==null}:{game:s})})
   this.packet=now;this.launch=null
  }
  if(run&&run.caught>this.logged){
   this.logged=run.caught
   view.record?.(s.lastCapture)
  }
  c.clearRect(0,0,w,h)
  if(['won','lost'].includes(s.state))return s.state
  if(this.wait){
   if(!this.scanning){this.scan(true);audio.clear?.();model.render(null,w,h,dpr,false)}
   this.ui.update({...scan,waiting:ready||!!room.lock&&view.tracking,steps:view.xr?Math.round(room.walked/.64):view.steps-room.baseSteps,
    points:view.map.points.length,walls:view.map.walls.length,xr:view.xr,
    onPlace:()=>{if(!this.localPause&&(this.both?room.place():room.lockLandmark()))this.packet=-Infinity}})
   return 'scan'
  }
  if(this.scanning){this.scan(false);audio.init?.();if(!this.started)audio.play('rush');this.started=true}
  if(this.event!==s.seq){audio.play(s.event);this.event=s.seq}
  audio.tick(s,s.lasers.some(a=>a.fire))
  proj=room.project(s,w,h)
  const {p,world,direction,foot}=proj
  this.world=world
  const lasers=s.lasers.map((a,i)=>this.both||this.role===i?{...a,x:this.aims[i].x,y:this.aims[i].y}:screenAim(a,p,w,h))
  model.render(p,w,h,dpr,s.lasers.some(a=>a.hit))
  drawFX(c,s,p,w,h,{duo:true,foot,boss:p?.boss})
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
  if(run&&!blocked&&!direction&&s.state==='hunt'){
   const [name,hint]=runMessage(run)
   $('status').textContent=(run.sub?'Extra':(run.wave+1)+'/9')+' · '+name
   $('hint').textContent=run.warning||run.strike?hint:s.boost?'Linked hit ×3.4':'Hold and slide to aim. Keep beams apart.'
  }
  return s.state
 }
}
