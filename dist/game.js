import {LevelScan} from './solo-level.js'
import {previewFrame,previewTrap} from './trap.js'
import {skins,startMid,midPose} from './midboss.js'
import {Run,FINAL,roster,decorate,seed32} from './roster.js'
import {testStream} from './stream.js'
import './splash.js'
import {RoomXR} from './xr.js'
import {Mantle} from './mantle.js'
import {Hunt,beamHit,clamp} from './hunt.js'
import {Specter} from './specter.js'
import {Sensors} from './sensors.js'
import {Sound} from './sound.js'
import {drawFX} from './effects.js'
import {Tracker} from './tracking.js'
import {Shutter} from './capture.js'
import {lobby,Duo} from './duo.js'
import {Survey} from './survey.js'
import {dots} from './haunt.js'
import {radar} from './radar.js'
import {bind} from './controls.js'
import {hud} from './hud.js'
const $=id=>document.getElementById(id),app=$('app'),video=$('camera')
const fx=$('fx'),c=fx.getContext('2d'),spirit=$('spirit'),rc=$('radar').getContext('2d')
const audio=new Sound(),sensors=new Sensors(video),model=new Specter(spirit)
const hall=new Image(),mantle=$('mantle'),armor=new Mantle(mantle)
let xr=null,immersive=false,levelScan=null
RoomXR.supported().then(ok=>{immersive=ok})
function leaveXR(){
 const session=xr;xr=null;session?.close()
 document.body.classList.remove('xr')
}
function clearScene(){
 if(modelReady)model.render(null,w,h,dpr,false)
 armor.render(null,w,h,dpr)
 c.clearRect(0,0,w,h)
}
const pad=n=>String(Math.floor(n)).padStart(2,'0')
const clock=t=>pad(t/60)+':'+pad(t%60)
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem('gs:'+k))??d}catch{return d}}
const save=(k,v)=>{try{localStorage.setItem('gs:'+k,JSON.stringify(v))}catch{}}
let total=read('captures',0),scare=read('scares',!matchMedia('(prefers-reduced-motion: reduce)').matches)
let g=null,p=null,duo=null,survey=null,active=false,mode='',token=0,modelReady,tracking=null,closeDialog,dialogKind=''
let w,h,dpr,then=0,lastHud=0,lastRadar=0,hallX=0,hallY=0,mediaURL=null,wakeLock=null
const input=bind({state:()=>({active,g,duo,p,w,h}),app,play:()=>audio.init(),pause:pauseMenu,escape:()=>closeDialog?.()})
const keys=input.keys
$('total').textContent=pad(total)
for(let i=0;i<34;i++){
 const el=document.createElement('b')
 el.style.cssText='left:'+(25+74*Math.random())+'%;top:'+(48+58*Math.random())+'%;animation-delay:-'+(10*Math.random())+'s;animation-duration:'+(4+Math.random()*9)+'s'
 $('embers').append(el)
}
function syncSound(){
 document.querySelectorAll('.audio').forEach(b=>{
  b.querySelector('use').setAttribute('href',audio.on?'#sound':'#mute')
  b.setAttribute('aria-label',audio.on?'Mute sounds':'Enable sounds')
 })
}
audio.on=read('audio',true);syncSound()
document.querySelectorAll('.audio').forEach(b=>b.onclick=()=>{audio.toggle();save('audio',audio.on);syncSound()})
function resize(){
 w=app.clientWidth;h=app.clientHeight
 dpr=Math.min(2,window.devicePixelRatio||1,2100/Math.max(w,h))
 for(let canvas of [spirit,fx]){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
 c.setTransform(dpr,0,0,dpr,0,0)
}
window.addEventListener('resize',resize);resize()
const capture=new Shutter({
 button:$('shutter'),counter:$('recordTime'),
 source:()=>({audio,video:mode==='quick'?null:video,hall,hallX,hallY,mantle,spirit,fx,w,h}),
 ready:file=>{if(g)review(file)},
 error:msg=>{if(g){freeze();panel('Camera','Capture unavailable',paragraph(msg),[['Back to hunt',back]],back)}},
 enabled:()=>active&&!xr&&!['scan','trap','won','lost'].includes(g.state)
})
function paragraph(s){const el=document.createElement('p');el.textContent=s;return el.outerHTML}
let fromDialog=null
const motionPref=matchMedia('(prefers-reduced-motion: reduce)')
$('home').toggleAttribute('data-still',!read('float',true))
$('panel').addEventListener('keydown',event=>{
 if(event.key!=='Tab')return
 const targets=[...$('panel').querySelectorAll('button:not(:disabled),input,textarea,summary,video[controls],a[href]')].filter(el=>el.getClientRects().length)
 const first=targets[0],last=targets.at(-1)
 if(first&&document.activeElement===(event.shiftKey?first:last)){
  event.preventDefault();(event.shiftKey?last:first).focus()
 }
})
function hide(transition=false){
 $('overlay').hidden=true;dialogKind='';closeDialog=null
 $('home').inert=false;$('field').inert=false
 if(transition!==true&&fromDialog){
  if(fromDialog.isConnected&&fromDialog.getClientRects().length)fromDialog.focus({preventScroll:true})
  fromDialog=null
 }
 if(mediaURL){URL.revokeObjectURL(mediaURL);mediaURL=null}
}
function panel(tag,title,html,buttons=[],close=null,kind=''){
 if($('overlay').hidden)fromDialog=document.activeElement
 hide(true);dialogKind=kind
 $('tag').textContent=tag;$('dialogTitle').textContent=title;$('message').innerHTML=html
 $('choices').replaceChildren()
 buttons.forEach(([label,fn],i)=>{
  const b=document.createElement('button');b.className='action'+(i?'':' hot');b.textContent=label;b.onclick=fn;$('choices').append(b)
 })
 $('close').hidden=!close;closeDialog=close;$('close').onclick=close
 $('home').inert=true;$('field').inert=true;$('overlay').hidden=false
 $('choices').firstChild?.focus({preventScroll:true});$('panel').scrollTop=0
}
function review(file){
 freeze()
 const download=()=>{const a=document.createElement('a');a.href=mediaURL;a.download=file.name;document.body.append(a);a.click();a.remove()}
 const share=async()=>{try{await navigator.share({files:[file]})}catch(e){if(e.name!=='AbortError')download()}}
 const done=g.state==='won'?resultPanel:g.state==='lost'?home:back
 const choices=navigator.canShare?.({files:[file]})?[['Share or save',share],['Download',download]]:[['Download',download]]
 choices.push([g.state==='won'?'See result':'Back',done])
 const clip=file.type.startsWith('video')
 panel('Local preview',clip?'Video preview':'Photo preview','<div id="preview"></div><p class="fine">Save a copy before returning to the hunt.</p>',choices,done,'preview')
 mediaURL=URL.createObjectURL(file)
 const el=document.createElement(clip?'video':'img');el.src=mediaURL
 if(clip){
  el.controls=true;el.playsInline=true;el.muted=true;el.preload='auto'
  el.addEventListener('loadeddata',()=>{if(el.isConnected)el.play().catch(()=>{})},{once:true})
 }else el.alt='Ghost Scanner photo'
 $('preview').append(el)
}
function settings(){
 $('scares').checked=scare
 $('scares').onchange=e=>{scare=e.target.checked;save('scares',scare)}
}
const option='<label class="setting">Jump scares<input id="scares" type="checkbox"></label>'
function equipment(done){
 panel('Equipment · PC-01','Proton pack',`
 <div class="rig-view">
 <svg class="supply" viewBox="0 0 360 215" aria-hidden="true"><path d="M130 169C130 218 196 213 238 196S301 211 313 191" stroke-width="11" stroke="#05090d"/><path d="M130 169C130 218 196 213 238 196S301 211 313 191" stroke-width="4" stroke="#435661" stroke-dasharray="2 3"/></svg>
 <img class="rig-pack" src="pack.webp" width="845" height="930" alt="Backpack power unit"><img class="rig-rod" src="rod.webp" width="510" height="1030" alt="Tapered industrial beam rod">
 <canvas class="charge-test" aria-hidden="true"></canvas></div>
 <p>The backpack feeds the rod through a reinforced cable. Hold the cannon to charge the coils and stun the ghost. Release to cool down.</p>`,
 [['Test charge',()=>{
  if(!audio.on){audio.toggle();save('audio',true);syncSound()}
  audio.init();audio.play('charge')
  const stage=document.querySelector('.rig-view')
  testStream(stage)
 }],['Back',done]],done)
}
function loadArt(){
 return modelReady??=model.load().then(()=>true).catch(e=>{console.warn(e);modelReady=null;return false})
}
const records=read('bestiary',{})
function record(index){
 const key=index==='mid'?'mandonlax':roster[index].id
 records[key]=(Number(records[key])||0)+1;save('bestiary',records)
 total++;$('total').textContent=pad(total);save('captures',total)
}
const exhibits=[...roster,...skins]
function bestiary(index=0,done=hide,seed=seed32()){
 const id=++token,form=index-roster.length,special=form>=0,run=special?null:new Run(seed,index),f=exhibits[index]
 const move=offset=>bestiary((index+offset+exhibits.length)%exhibits.length,done,seed)
 panel((special?'Mid-boss':f.boss?'Boss':'Spirit')+' · '+pad(index+1)+' / '+pad(exhibits.length),f.name,
  '<div class="specimen" style="--glow:'+(special?f.tint:run.skin.color)+'37">'+
  '<canvas id="exhibit" aria-label="Rotating 3D view of '+f.name+'"></canvas><span id="specNote">Loading…</span>'+
  '<button id="prevFoe" aria-label="Previous creature">‹</button><button id="nextFoe" aria-label="Next creature">›</button></div>'+
  '<div id="slots">'+exhibits.map((item,i)=>'<button aria-label="'+item.name+'" aria-pressed="'+(index===i)+'" class="'+(i>=roster.length?'special':item.boss?'chief':'')+'">'+(i>=roster.length?item.name:i+1)+'</button>').join('')+'</div>'+
  '<p id="guideHint">'+f.tip+'</p>',
  [['Practice fight',()=>special?challenge(form,()=>bestiary(index,done,seed)):begin('quick',null,index)],['Back',done]],done,'bestiary')
 $('prevFoe').onclick=()=>move(-1);$('nextFoe').onclick=()=>move(1)
 Array.from($('slots').children).forEach((el,i)=>{el.onclick=()=>bestiary(i,done,seed)})
 const exhibit=$('exhibit'),ctx=exhibit.getContext('2d')
 let yaw=0,last=0
 exhibit.onpointerdown=e=>{exhibit.setPointerCapture(e.pointerId);last=e.clientX}
 exhibit.onpointermove=e=>{
  if(!exhibit.hasPointerCapture(e.pointerId))return
  yaw+=(e.clientX-last)*.015;last=e.clientX
 }
 loadArt().then(ok=>ok&&special?model.loadShell():ok).then(ok=>{
  if(id!==token||!exhibit.isConnected||dialogKind!=='bestiary')return
  if(!ok){$('specNote').textContent='Model not available';return}
  $('specNote').textContent=pad(records[special?'mandonlax':f.id]||0)+' CAPTURED'
  let previous=-Infinity
  function show(now){
   if(id!==token||dialogKind!=='bestiary'||!exhibit.isConnected)return
   requestAnimationFrame(show)
   if(now-previous<(model.gl?33:115))return
   previous=now
   const W=exhibit.clientWidth,H=exhibit.clientHeight,d=Math.min(2,dpr)
   if(!W||!H)return
   if(spirit.width!==Math.round(W*d)||spirit.height!==Math.round(H*d)){
    exhibit.width=spirit.width=Math.round(W*d);exhibit.height=spirit.height=Math.round(H*d)
   }else if(exhibit.width!==spirit.width||exhibit.height!==spirit.height){
    exhibit.width=spirit.width;exhibit.height=spirit.height
   }
   const t=motionPref.matches?0:now*.001
   const pose=special?{x:W*.5,y:H*.5,size:Math.min(H*.93,W*.95),time:t,spin:0,skin:form,mid:true,
    move:motionPref.matches?0:1,motionTime:t,examine:Math.sin(yaw)*.26,fade:1,mix:1,sink:0,stun:false,warn:0,pulse:0,hitFlash:0}
    :decorate({x:W*.5,y:H*.5,size:Math.min(H*.9,W*.86),time:t,spin:yaw+.32*Math.sin(t*.69),
    clip:0,side:1,sink:0,stun:false,variant:run.skin.variant},run,'peek',false)
   model.render(pose,W,H,d,false)
   ctx.clearRect(0,0,exhibit.width,exhibit.height);ctx.drawImage(spirit,0,0)
  }
  requestAnimationFrame(show)
 })
}
$('collection').onclick=()=>bestiary()
function trapGuide(){
 panel('Equipment · TC-02','Capture trap',
  '<div class="rig-view"><canvas id="trapView" width="720" height="430" aria-label="Capture trap with paired hinged doors and a charge meter" style="display:block;width:100%;height:100%"></canvas></div>'+
  '<p>Stun the ghost, center it, then swipe the trap switch up. Blue arcs pull it in. Green means sealed. If the lamp turns red, line up another throw.</p>',
  [['Test trap',e=>previewTrap($('trapView'),audio,e.currentTarget)],['Back',guide]],guide)
 previewFrame($('trapView').getContext('2d'),null)
}
function challenge(i,done=guide){
 const form=skins[i]
 panel('Mid-boss · Practice',form.name,
  '<img class="briefArt" src="'+form.id+'.webp" alt=""><p>Hold the cannon until the warning. Release it during each surge to protect your shields. Fill the bar through both phases, then swipe up on Trap.</p><p class="fine">Practice keeps one form for both phases. Camera off. No captures added.</p>',
  [['Start fight',()=>begin('quick',null,null,i)],['Back',done]],done)
}
function guide(){
 panel('Ghost Scanner','Field guide',`
 <div class="forms">${skins.map((s,i)=>'<button id="practice'+i+'"><img src="'+s.id+'.webp" alt="">'+s.name+'<small>Practice fight</small></button>').join('')}</div>
 <p><b>Mid-boss.</b> Trap Blue Maw in a solo hunt to draw out Mandonlax. At half charge he becomes Ratchet Maw. Release the cannon during surges or lose a pack shield.</p>
 <button class="loadout" id="viewBook"><svg class="best-icon"><use href="#ghost"/></svg><span>Bestiary<small>Inspect all 11 forms and practice fights</small></span></button>
 <button class="loadout" id="viewRig"><img width="46" height="58" src="pack.webp" alt=""><span>Proton pack<small>Inspect gear & test beam</small></span><svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></button>
 <button class="loadout" id="viewTrap"><svg width="46" height="42" viewBox="0 0 24 24" style="margin:0" aria-hidden="true"><use href="#case"/></svg><span>Capture trap<small>Test the doors and containment field</small></span><svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg></button>
 <label class="setting">Animate menu ghost<input type="checkbox" id="floatGhost"></label>
 <p>Each round has two spirits and a boss. Outside the mid-boss encounter, hold the beam on target during a red warning to block damage. Cyan means you’re protected. Trapping a boss restores up to 18 HP.</p>
 <p><b>Start hunt</b> uses the rear camera. Choose Quick room scan to map a level and place a spirit, or Full sweep to investigate two traces. Walk slowly in a clear area. Log 36 movement counts and follow the orange marker twice. Hold still to record an EMF spike and a cold spot.</p>
 <p><b>Tap the minimap</b> to expand. Blue marks you and the direction you face. Orange marks a signal or ghost. Look at a doorway from different positions. With motion enabled, matched camera features and estimated strides sketch the layout. Blank areas are unknown. Never navigate by this map.</p>
 <p><b>Watch the edges.</b> After 5–10 active minutes and both traces, stop walking. Turn your phone or drag to aim. Quick Hunt skips walking and uses a 20-second hallway scan.</p>
 <p><b>Hold Proton Cannon</b> with the ghost centered. Once stunned, slide the bottom-left switch up when it glows blue. You have eight seconds.</p>
 <p><b>AR Overlay</b> puts the boss on one willing friend. <b>Two players</b> opens a room scan. Pan 32° or more and step slowly in a clear space. Stand side by side, center the same chest-height feature on both phones and tap Lock landmark. On a shared screen, tap Place ghost. Pause to scan again if it drifts. Don’t cross the beams!</p>
 <p>Tap the white shutter for a photo. Hold to record up to 45 seconds with game audio. Ask before recording anyone.</p>
 <p class="fine">Readings are simulated. Keep clear of stairs and traffic. Keyboard controls use arrows, Space, T and Escape.</p>`+option,[['Try quick hunt',()=>begin('quick')],['Back',hide]],hide)
 skins.forEach((_,i)=>$('practice'+i).onclick=()=>challenge(i))
 const toggle=$('floatGhost')
 toggle.checked=!motionPref.matches&&read('float',true)
 toggle.disabled=motionPref.matches
 if(toggle.disabled)toggle.parentElement.firstChild.textContent='Menu motion off in device settings'
 toggle.onchange=()=>{$('home').toggleAttribute('data-still',!toggle.checked);save('float',toggle.checked)}
 $('viewTrap').onclick=trapGuide
 $('viewRig').onclick=()=>equipment(guide)
 $('viewBook').onclick=()=>bestiary(0,guide)
 settings()
}
function bossDialog(){
 const was=!!g,done=was?back:hide
 if(was)freeze()
 if(g?.boss){
  panel('AR overlay','Leave boss mode?',paragraph('Starting a new scan ends this round.'),[['Keep playing',done],['Start camera hunt',()=>begin('live')],['Return to menu',home]],done);return
 }
 panel('AR overlay','Friend as boss','<p>Ask a friend to play the Gravewarden. Frame them from head to toe in good light. The mask and armor follow their head, hands, and body as they move closer or farther away.</p><p>Hold the cannon on their armor. Your friend must stay still while you swipe the trap up. If they dodge, try again.</p><p class="fine">Leave room to move. Walk, don’t run. Processing stays on this device. Ask before recording.'+(was?' Switching modes ends this hunt.':'')+'</p>',[['Start AR overlay',()=>begin('boss')],['Back',done]],done)
}
async function wake(){
 try{if(!wakeLock&&active&&navigator.wakeLock){wakeLock=await navigator.wakeLock.request('screen');if(!active){wakeLock.release();wakeLock=null}}}catch{}
}
function freeze(){
 const prev=active;active=false;duo?.pause(true);input.release();if(!duo||document.hidden)sensors.pause();tracking?.reset();audio.quiet()
 wakeLock?.release().catch(()=>{});wakeLock=null
 if(prev)capture.stop()
}
function back(){
 if(!g){home();return}
 if(document.hidden){pauseMenu();return}
 if(mode!=='quick'&&!xr&&!sensors.live){
  if(duo){duo.rescan();survey=new Survey();g.steps=g.heading=0;clearScene()}
  if(mode==='level'&&g.state!=='trap')scanLevel()
  const id=++token;loading('Restarting camera')
  sensors.open(g,{requireRear:!!duo||mode==='level'}).then(ok=>{if(ok&&token===id)back()}).catch(()=>{if(token===id)cameraError(mode)})
  return
 }
 hide();audio.init();active=true;duo?.pause(false);then=performance.now();sensors.active=!xr&&mode!=='quick'
 if(sensors.active&&video.paused)video.play().catch(()=>{if(active)pauseMenu()})
 wake()
}
function pauseMenu(){
 if(!g)return
 freeze()
 panel('Scanner paused','Hunt paused',paragraph('The clock and the ghost will wait for you.')+option,[['Resume hunt',back],['Proton pack',()=>equipment(pauseMenu)],...(mode==='level'&&g.state!=='trap'?[['Rescan room',()=>{scanLevel();back()}],['Play in hallway',()=>begin('quick')]]:duo?[['Rescan room',()=>{duo.rescan();if(!xr)survey=new Survey();clearScene();back()}]]:[[g.mid?'Restart fight':'Restart hunt',()=>g.mid?restartMid():begin(mode,null,g.run?.practice??null)]]),['End hunt',home]],back,'pause')
 settings()
}
function scanLevel(){
 if(g.mid){
  g.run=g.mid.campaign;g.mid=null;g.rescanMid=true;g.events.length=0
  $("midReadout").hidden=true;$("field").classList.remove("mid")
 }
 levelScan?.close()
 levelScan=new LevelScan()
 g.state='scan';g.interrupted=false;g.viewer=null;g.anchor=null;g.level=null;g.steps=0
 p=null;survey=new Survey()
 $('field').classList.add('scanning')
 $('field').classList.remove('inRun','combat')
 $('encounter').hidden=true
 $('mapButton').classList.remove('large')
 $('mapButton').setAttribute('aria-expanded','false')
 $('clock').textContent=clock(g.time)
 clearScene()
}
function cleanup(){
 levelScan?.close();levelScan=null
 token++;freeze();leaveXR();duo?.close();duo=null;survey=null;audio.clear();sensors.stop();tracking?.close();tracking=null
 g=null;p=null;mode='';$('midReadout').hidden=true;$('encounter').hidden=true;$('field').classList.remove('mid','inRun','duo','split','combat','scanning')
 armor.render(null,w,h,dpr)
 $('sweep').hidden=false;$('fight').hidden=true;$('heading').hidden=false
 $('trap').disabled=false;$('beam').disabled=false;$('hall').style.transform=''
 $('mapButton').classList.remove('large');$('mapButton').setAttribute('aria-expanded','false')
}
function home(){cleanup();hide();$('field').hidden=true;$('home').hidden=false}
function loading(title){
 panel('Ghost Scanner',title,paragraph(duo?'Allow your rear camera and motion. Keep the phone upright and move it slowly to scan your room.':'Allow camera access to play in your space.'),[['Cancel',home]],home,'loading')
}
function cameraError(kind){
 if(duo){
  freeze();sensors.stop();leaveXR()
  const retry=()=>{const party=duo;duo=null;begin('live',party)}
  const resume=()=>{mode='live';video.hidden=false;duo.rescan();back()}
  const mounted=!!duo.ui
  panel('Two players',kind==='xr'?'AR session ended':'Rear camera needed',
   paragraph('Allow camera and motion access in your browser, then scan again. Your match stays paused.'),
   [['Use rear camera',mounted?resume:retry],['End hunt',home]],home)
  return
 }
 home()
 panel('Camera','No camera feed',paragraph('Open this page in Safari. Allow Camera in Website Settings, then try again.'),[['Try again',()=>begin(kind)],['Play quick hunt',()=>begin('quick')]],home)
}
function buildKing(id,seed){
 if(id!==token||!g||!seed&&seed!==0)return
 try{
  if(model.prepare(seed))return
 }catch(err){console.error('Crown assembly failed',err)}
 // The active frame loop retries after a failed render.
}
async function begin(kind,party=null,practice=null,drill=null){
 cleanup();audio.init();duo=party;mode=party?(kind==='ar'&&immersive?'xr':'live'):kind
 const id=token,live=mode!=='quick'
 if(mode==='xr'){
  document.body.classList.add('xr')
  xr=new RoomXR();xr.onFrame=frame;xr.onReset=()=>{duo?.rescan();clearScene()}
 }
 survey=xr||new Survey()
 g=new Hunt(!live);g.boss=mode==='boss'
 if(!g.boss&&!duo&&drill===null){g.run=new Run(seed32(),practice);g.variant=g.run.skin.variant}
 if(duo)duo.campaign()
 if(g.boss){g.state='hunt';g.variant=0;g.rush=false;g.moveStart=0;tracking=new Tracker()}
 if(live){
  $('hall').hidden=true;video.hidden=!!xr;$('home').hidden=true;$('field').hidden=false
  clearScene()
  loading(g.boss?'Loading armor':xr?'Starting AR':'Starting camera')
 }
 else{hall.src='hall.webp';panel('Ghost Scanner','Opening the hall',paragraph('Tuning the scanner…'),[['Cancel',home]],home,'loading')}
 const cam=xr?xr.open(app,()=>{if(id===token&&xr)cameraError('xr')}).then(()=>true).catch(()=>false)
  :live?sensors.open(g,{requireRear:!!duo||mode==='level'}).catch(()=>false):Promise.resolve(true)
 loadArt()
 const vision=tracking?tracking.load().then(()=>true).catch(()=>false):Promise.resolve(true)
 const [ok,art,body]=await Promise.all([cam,modelReady,vision])
 if(id!==token)return
 if(!ok){cameraError(mode);return}
 if(!art||!body){
  home()
  panel('Game assets',art?'Tracking unavailable':'Model unavailable',paragraph(art?'Open directly in Safari and retry with an internet connection for the tracking module.':'The game could not open its 3D assets. Check the connection and reload.'),[['Try again',()=>location.reload()],...(art?[['Play quick hunt',()=>begin('quick')]]:[])],home);return
 }
 if(drill!==null){
  const ready=await model.loadShell()
  if(id!==token)return
  if(!ready){
   home();panel('Mid-boss','Skin unavailable',paragraph('Check your connection and try this fight again.'),[['Retry',()=>begin('quick',null,null,drill)],['Back',home]],home);return
  }
  startMid(g,drill)
 }else if(g.run&&practice!==null){
  if(practice===FINAL&&!model.prepare(g.run.seed)){
   home();panel('Game assets','Render unavailable',paragraph('The Ash King is still forming. Reopen the bestiary to retry.'),[['Back',home]],home);return
  }
  g.time=0;g.duration=1;g.traces=2;g.nextWave({w,h})
 }else if(g.run){
  model.loadShell()
  // Start after the first playable frame, before any boss is needed.
  const seed=g.run.seed
  requestAnimationFrame(()=>requestAnimationFrame(()=>buildKing(id,seed)))
 }
 $('home').hidden=true;$('field').hidden=false;$('hall').hidden=live;video.hidden=!live||!!xr
 $('mode').textContent=g.mid?'Drill':g.boss?'Boss':live?'Live':'Quick'
 $('ar').classList.toggle('on',g.boss);$('ar').setAttribute('aria-pressed',String(g.boss))
 if(duo){
  duo.mount();g.state='scan';$('field').classList.add('duo','combat')
  $('field').classList.toggle('split',duo.both)
  $('fight').hidden=false;$('sweep').hidden=true;$('heading').hidden=true
  $('mode').textContent=duo.both?'Co-op':duo.role===0?'P1':'P2'
 }
 if(mode==='level'){scanLevel();$('mode').textContent='Level'}
 lastHud=lastRadar=-100;hallX=hallY=0;resize();model.render(null,w,h,dpr,false);back()
}
function restartMid(){
 const {practice,campaign}=g.mid
 if(practice!==null)g.time=0
 input.release();p=null;clearScene()
 g.events.length=0;g.mid=null;g.run=campaign;startMid(g,practice)
 lastHud=lastRadar=-100;hud(g,performance.now(),mode,sensors);back()
}
function lostMid(){
 freeze()
 panel('Mid-boss · '+skins[g.mid.skin].name,'Pack offline',paragraph('All three shields broke. Release the cannon when the warning starts. Fire again once the ring clears.'),[['Retry fight',restartMid],['Main menu',home]],home)
}
function won(){
 if(!g.mid&&!duo&&g.run?.practice==null)record(g.boss?2:g.run?.index??0)
 if(duo&&!duo.run)record(0)
 freeze();sensors.stop();leaveXR();tracking?.close();tracking=null;resultPanel()
}
function resultPanel(){
 const kind=mode
 if(g.mid){
  const {practice,skin,pack}=g.mid
  panel('Practice · '+clock(g.time),'Ghost trapped',paragraph(skins[skin].name+' is sealed. '+pack+' of 3 shields left.'),
   [['Fight '+skins[1-practice].name,()=>begin('quick',null,null,1-practice)],['Retry fight',()=>begin('quick',null,null,practice)],['Main menu',home]],home,'won')
  return
 }
 const run=g.run||duo?.run
 const practice=run?.practice!=null
 const message=practice?run.foe.name+' trapped in '+clock(g.time)+'.':run?
  run.caught+' captures in '+clock(g.time)+'. All three bosses sealed.':(g.boss?'Gravewarden':'Wailer')+' trapped in '+clock(g.time)+'.'
 panel(practice?'Practice complete':'Capture '+pad(total),run&&!practice?'Hall cleared':'Ghost trapped',paragraph(message),
  [[duo?'Play co-op again':practice?'Practice again':'Hunt again',()=>duo?coopMenu():begin(kind,null,run?.practice??null)],
  ...(practice?[['Bestiary',()=>{home();bestiary(run.index)}]]:[]),['Main menu',home]],home,'won')
}
function coopMenu(){home();lobby(panel,home,begin)}
$('coop').onclick=coopMenu;$('start').onclick=()=>panel('Live AR','Start hunt',
 paragraph('Scan a nearby doorway to build a level map, or take 5–10 minutes to follow two signals. Room estimates stay on this device. Keep clear of obstacles.'),
 [['Quick room scan',()=>begin('level')],['Full sweep',()=>begin('live')],['Back',hide]],hide);$('quick').onclick=()=>begin('quick');$('help').onclick=guide
$('friend').onclick=$('ar').onclick=bossDialog
function background(){if(xr)return;if(active)pauseMenu();if(dialogKind==='loading')home();sensors.stop()}
const direct=skins.findIndex(s=>s.id===new URLSearchParams(location.search).get('boss'))
if(direct>=0)challenge(direct,hide)
document.addEventListener('visibilitychange',()=>{if(document.hidden)background()})
window.addEventListener('pagehide',background)
function pose(now){
 if(['sweep','won'].includes(g.state))return null
 if(g.boss&&g.state!=='trap'){
  const tracked=tracking.sample(video,now,w,h)
  g.present=!!tracked;g.moving=!tracked||tracked.speed>=.16
  if(!tracked)return null
  if(!g.seen){g.seen=true;audio.play('boss')}
  return {...tracked,boss:true,variant:0,time:g.time,stun:g.state==='stun',clip:0,side:1,sink:0,rush:0}
 }
 const projected=g.pose(w,h,scare)
 return g.mid?midPose(g,projected,w,h,motionPref.matches):g.boss?{...projected,boss:true}:projected
}
function updateRadar(now,target){
 if(now-lastRadar<50)return
 lastRadar=now
 const enemies=levelScan?[]:duo?(duo.world?[duo.world]:[]):dots(g,survey,target,w,h)
 radar(rc,survey,g.heading,enemies,now*.001)
 $('mapNote').textContent=survey.levelScan&&!survey.levelTracking?'Tracking paused':g.quick?'Training hall':xr?'AR map':survey.walls.length?'Estimated layout':survey.points.length?'Mapping room':sensors.tracking?'Scanning room':'Motion unavailable'
}
function render(now,dt){
 if(xr)g.heading=xr.heading
 else if(mode!=='quick'&&sensors.active){
  sensors.sample(now*.001,w,h)
  if(sensors.lost){cameraError(mode);return}
  if(!g.boss){
   survey.sample(video,now,w,h,g.heading,sensors.pitch||0,g.steps,d=>sensors.correctYaw(d))
   if(!duo){
    const vw=video.videoWidth||w,vh=video.videoHeight||h
    g.viewFocal=.74*Math.max(vw,vh)*Math.max(w/vw,h/vh)
    g.viewPitch=sensors.tracking?sensors.pitch:undefined
    const k=1-Math.exp(-dt/.17)
    g.viewer??={x:survey.x,y:survey.y}
    g.viewer.x+=(survey.x-g.viewer.x)*k;g.viewer.y+=(survey.y-g.viewer.y)*k
   }
  }
 }
 if(mode==='level'){
  survey.levelTracking=sensors.tracking
  if(!levelScan&&!sensors.tracking&&g.state!=='trap'){
   if(!g.interrupted){
    g.interrupted=true;input.release();audio.clear();clearScene()
    $('status').textContent='Tracking paused'
    $('hint').textContent='Point at a well-lit feature or pause to rescan.'
    $('beam').disabled=$('trap').disabled=true
   }
   updateRadar(now,null);return
  }
  if(g.interrupted){g.interrupted=false;lastHud=-Infinity}
 }
 if(levelScan){
  levelScan.frame(g,survey,dt,()=>{
   if(g.rescanMid){g.rescanMid=false;g.events.length=0;startMid(g)}
   levelScan=null;$('field').classList.remove('scanning')
   $('mapButton').classList.remove('large');$('mapButton').setAttribute('aria-expanded','false')
   input.release();lastHud=-Infinity
  })
  updateRadar(now,null);return
 }
 if(duo){
  if(duo.disconnected){
   home();panel('Two players','Link closed',paragraph('Your partner left or the Wi-Fi link dropped.'),[['Pair again',coopMenu],['Main menu',home]],home);return
  }
  const vw=video.videoWidth||w,vh=video.videoHeight||h
  const focal=xr?xr.focal*w:.74*Math.max(vw,vh)*Math.max(w/vw,h/vh)
  const phase=duo.frame(now,dt,w,h,c,model,dpr,audio,{
   map:survey,scare,record,xr:!!xr,heading:g.heading,pitch:xr?xr.pitch:sensors.pitch,
   tracking:xr?xr.ready:sensors.tracking,steps:g.steps,focal,focalY:xr?.focalY?xr.focalY*h:focal
  })
  g.time=duo.s.time;g.state=phase;$('clock').textContent=clock(g.time)
  updateRadar(now,null)
  capture.frame()
  if(phase==='won'){won();return}
  if(phase==='lost'){freeze();sensors.stop();leaveXR();panel('Co-op','Out of life',paragraph('Keep beams apart and hold on target to block attacks.'),[['Try again',coopMenu],['Main menu',home]],home)}
  return
 }
 if(keys.has('ArrowLeft'))g.turn(-46*dt)
 if(keys.has('ArrowRight'))g.turn(46*dt)
 if(keys.has('ArrowUp'))g.tilt(20*dt)
 if(keys.has('ArrowDown'))g.tilt(-20*dt)
 if(g.quick){
  hallX=-.037*w*Math.sin(g.heading*.052);hallY=.028*h*Math.sin(g.pitch*.065)
  $('hall').style.transform='translate('+hallX+'px,'+hallY+'px)'
 }
 if(g.run?.practice===null&&g.run.foe.id==='maw'&&g.state==='trap'&&g.age+dt>=2.25&&!model.shell&&!g.skipMid){
  freeze()
  const id=token
  const retry=async()=>{
   panel('Blue Maw trapped','Signal rising',paragraph('Loading the mid-boss…'),[['End hunt',home]],home,'loading')
   const ready=await model.loadShell()
   if(id!==token)return
   if(ready)back()
   else panel('Mid-boss','Signal lost',paragraph('Check your connection and retry. You can also continue to the Cinder Queen.'),[['Retry',retry],['Continue',()=>{g.skipMid=true;back()}],['Main menu',home]],home)
  }
  retry();return
 }
 const prev=g.state,prior=g.mid?'mid':g.run?.index
 if(g.run&&g.run.practice===null&&model.prepared!==g.run.seed&&!model.lost&&g.time>1&&g.time>(g.retryAt||0)){
  g.retryAt=g.time+4;buildKing(token,g.run.seed)
 }
 p=pose(now)
 const firing=input.firing()&&g.state==='hunt'
 const hit=firing&&(!g.mid||g.mid.stage==='open')&&beamHit(p,{x:w*.5,y:h*.46})
 g.tick(dt,{pose:p,w,h,hit,firing,shellReady:!!model.shell&&!g.skipMid,kingReady:!!g.run&&model.prepared===g.run.seed&&!model.lost,map:mode==='live'||mode==='level'?survey:null,edge:g.quick?.235:sensors.edge,scare})
 if(g.state==='lost'&&g.mid){lostMid();return}
 if(g.state==='lost'){
  const run=g.run,kind=mode
  freeze();sensors.stop();audio.clear()
  panel('Hunt ended',run.foe.name,paragraph('Your pack ran out of power after '+run.caught+' captures. Hold the beam on target during the warning to block an attack.'),
   [['Try again',()=>begin(kind,null,run.practice)],['Main menu',home]],home);return
 }
 if(prev==='trap'&&(g.state==='peek'||g.state==='hunt'))record(prior)
 if(g.state!==prev){p=pose(now);input.release()}
 g.lock=g.state==='stun'&&g.left>.55&&g.aim(p,w,h)&&(!g.boss||!g.moving)
 if(g.state==='won'){won();return}
 g.events.splice(0).forEach(e=>audio.play(e));audio.tick(g,firing)
 if(prev!==g.state||now-lastHud>75){hud(g,now,mode,sensors);lastHud=now}
 $('beam').classList.toggle('firing',firing)
 if(g.boss){
  // Keep the human covered while the apparition peels away into the trap.
  if(g.state==='trap'){
   const body=tracking.sample(video,now,w,h)
   armor.render(body?{...body,boss:true,stun:true,time:g.time}:null,w,h,dpr)
  }else armor.render(p,w,h,dpr)
 }
 if(p||prev!==g.state||g.boss)model.render(p,w,h,dpr,hit)
 c.clearRect(0,0,w,h)
 updateRadar(now,p)
 c.save();drawFX(c,g,p,w,h,{firing,hit,boss:g.boss||p?.boss,reduced:motionPref.matches});c.restore()
 capture.frame()
}
function frame(now){
 if(active){
  const dt=clamp((now-then)/1000,0,g.state==='sweep'?1:.32);then=now
  try{render(now,dt)}catch(err){
   console.error(err);freeze();sensors.stop()
   panel('Scanner stopped','View interrupted',paragraph('Return to the menu or restart this mode.'),[['Restart',()=>duo?coopMenu():begin(mode)],['Main menu',home]],home)
  }
 }
}
function loop(now){if(!xr)frame(now);requestAnimationFrame(loop)}
requestAnimationFrame(loop)
