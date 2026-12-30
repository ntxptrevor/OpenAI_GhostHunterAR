// One-shot instrument clicks, electrical arcs and noise effects. No microphone or music.
export class Sound {
 constructor(){this.on=true;this.next=0;this.samples={};this.voices=[];this.pending=0;this.firing=false;this.chargeVoice=null}
 init(){
  if(!this.on)return
  const AC=window.AudioContext||window.webkitAudioContext
  if(!AC)return
  try{
   if(!this.ctx){
    const a=this.ctx=new AC()
    this.bus=a.createGain();this.bus.gain.value=.42;this.bus.connect(a.destination)

    this.creatures=a.createGain();this.creatures.connect(this.bus)
    for(const id of ['charge','warrior','dragon','low']){
     this.samples[id]=fetch('audio/'+id+'.mp3').then(r=>r.arrayBuffer()).then(bytes=>a.decodeAudioData(bytes)).catch(()=>null)
    }
    this.noise=a.createBuffer(1,a.sampleRate*2,a.sampleRate)
    const d=this.noise.getChannelData(0)
    for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
   }
   this.resuming=this.ctx.resume().catch(()=>{})
  }catch{}
 }
 toggle(){this.on=!this.on;if(this.on)this.init();else this.clear();if(this.bus)this.bus.gain.value=this.on?.42:0;if(this.on)this.play('sample')}
 pulse(shape,from,to,seconds,gain,delay=0){
  const a=this.ctx;if(!a||!this.on)return
  const start=a.currentTime+delay,end=start+seconds
  let osc,freq,src
  if(shape==='noise'){
   osc=a.createBufferSource();osc.buffer=this.noise
   src=a.createBiquadFilter();src.type='bandpass';src.Q.value=2
   freq=src.frequency;osc.connect(src)
  }else{
   osc=src=a.createOscillator();osc.type=shape;freq=osc.frequency
  }
  freq.setValueAtTime(from,start);freq.exponentialRampToValueAtTime(to,end)
  const g=a.createGain();g.gain.setValueAtTime(.0001,start)
  g.gain.exponentialRampToValueAtTime(gain,start+Math.min(.035,seconds*.1))
  g.gain.exponentialRampToValueAtTime(.0001,end)
  src.connect(g);g.connect(this.bus);osc.start(start);osc.stop(end+.01)
 }
 audioTrack(){
  const a=this.ctx
  if(!this.on||a?.state!=='running'||!a.createMediaStreamDestination)return null
  try{
   // Give each recording its own live game mix, including during quiet parts.
   this.endTape()
   this.tape=a.createMediaStreamDestination()
   this.bus.connect(this.tape)
   const src=this.silence=a.createConstantSource()
   src.offset.value=0;src.connect(this.tape);src.start()
   return this.tape.stream.getAudioTracks()[0]
  }catch{this.endTape();return null}
 }
 endTape(){
  if(!this.tape)return
  try{this.bus.disconnect(this.tape)}catch{}
  try{this.silence?.stop();this.silence?.disconnect()}catch{}
  this.tape.stream.getTracks().forEach(t=>t.stop())
  this.silence=this.tape=null
 }
 clear(){
  this.pending++;this.stopCharge()
  this.voices.splice(0).forEach(v=>{try{v.stop()}catch{}})
 }
 async roar(id,vol,seconds){
  if(!this.on||!this.ctx)return
  const gen=this.pending,a=this.ctx,b=await this.samples[id]
  if(!this.on||!b||gen!==this.pending||a.state==='suspended')return
  const src=a.createBufferSource(),amp=a.createGain(),t=a.currentTime
  src.buffer=b;src.connect(amp);amp.connect(this.creatures)
  const end=Math.min(seconds,b.duration)
  amp.gain.setValueAtTime(.001,t);amp.gain.linearRampToValueAtTime(vol,t+.025)
  amp.gain.setValueAtTime(vol,t+end*.65);amp.gain.linearRampToValueAtTime(0,t+end)
  src.start(t,0,end);this.voices.push(src)
  src.onended=()=>{this.voices=this.voices.filter(v=>v!==src)}
 }
 // One decoded charge shot is shared across simultaneous triggers. Keep the
 // trigger edge separate from the scanner-beep and continuous-arc clocks.
 async charge(held=false){
  if(!this.on||this.chargeVoice)return
  if(!this.ctx||this.ctx.state!=='running')this.init()
  const a=this.ctx
  if(!a)return
  const v=this.chargeVoice={held,released:false}
  try{
   if(a.state!=="running")await this.resuming
   const b=await this.samples.charge
   if(this.chargeVoice!==v)return
   if(!b||!this.on||a.state!=='running'){this.chargeVoice=null;return}
   const src=v.src=a.createBufferSource(),amp=v.amp=a.createGain()
   const t=v.start=a.currentTime
   src.buffer=b;src.loop=false;src.connect(amp);amp.connect(this.bus)
   amp.gain.setValueAtTime(0,t)
   amp.gain.linearRampToValueAtTime(1.14,t+.01)
   this.creatures.gain.setTargetAtTime(.39,t,.035)
   src.onended=()=>{
    src.disconnect();amp.disconnect()
    if(this.chargeVoice===v){
     this.chargeVoice=null
     this.creatures.gain.setTargetAtTime(1,a.currentTime,.09)
    }
   }
   src.start(t)
   if(v.released)this.releaseCharge()
  }catch{if(this.chargeVoice===v)this.stopCharge()}
 }
 releaseCharge(){
  const v=this.chargeVoice
  if(!v?.held||v.fading)return
  v.released=true
  if(!v.src)return
  // Even a short tap gets the full attack. A long hold never loops the clip.
  const begin=Math.max(v.start+.46,this.ctx.currentTime+.065)
  if(begin+.31>=v.start+v.src.buffer.duration)return
  v.fading=true
  v.amp.gain.setValueAtTime(1.14,begin)
  v.amp.gain.linearRampToValueAtTime(0,begin+.31)
  v.src.stop(begin+.32)
 }
 stopCharge(){
  const v=this.chargeVoice
  this.chargeVoice=null;this.firing=false;this.next=0
  if(v?.src){
   try{v.src.stop()}catch{}
   this.creatures.gain.setTargetAtTime(1,this.ctx.currentTime,.025)
  }
 }
 play(event){
  const s=(...a)=>this.pulse(...a)
  switch(event){
   case 'warning':s('triangle',180,680,.64,.28);s('sine',220,890,.56,.21,.23);break
   case 'laser':s('sawtooth',1550,68,.42,.31);s('noise',4200,260,.45,.73);break
   case 'parry':s('noise',900,6000,.28,.51);s('sine',560,1480,.28,.25);break
   case 'wound':s('noise',2300,65,.42,.84);s('triangle',140,32,.52,.7);break
   case 'capture':s('triangle',237,907,.51,.35);break
   case 'apparition':this.roar('low',.69,1.3);s('noise',110,700,.68,.37);break
   case 'gear':s('noise',4100,430,.32,.47);s('sawtooth',81,266,.57,.15);s('noise',1540,90,.45,.62,.43);break
   case 'backfeed':s('square',256,607,.24,.085);s('square',256,607,.24,.085,.36);break
   case 'short':s('noise',1400,46,.49,.66);s('triangle',355,55,.45,.52);break
   case 'bile':s('noise',90,530,.39,.47);s('sine',171,60,.36,.28,.08);break
   case 'spark':s('sawtooth',171,55,.35,.23);s('noise',4100,820,.53,.38);break
   case 'charge':return this.charge()
   case 'sample':s('sine',640,1250,.24,.28);s('noise',1400,300,.14,.32);break
   case 'blast':s('sine',175,19,1.74,.9);s('noise',3400,70,1.9,1.12);s('triangle',86,28,1.1,.5,.1);break
   case 'boss':this.roar('dragon',1.1,5.4);break
   case 'peek':this.roar('low',.84,2.45);s('noise',2200,120,1.55,.5);s('triangle',105,48,1.25,.4);break
   case 'rush':this.roar('warrior',1.0,4.75);s('sawtooth',510,68,.85,.055);s('noise',3600,400,1,.6);s('sine',123,25,.93,.53);break
   case 'break':this.roar('low',.8,2.7);break
   case 'flee':s('noise',230,2400,.74,.5);break
   case 'stun':s('triangle',980,200,.65,.39);break
   case 'throw':s('noise',330,2500,.5,.42);s('sine',145,40,.37,.5,.46);break
   case 'miss':s('square',130,70,.26,.14);break
   case 'trap':s('noise',200,2400,1.92,.5);s('triangle',73,1230,1.84,.5);s('noise',1500,350,.43,.85,1.75);s('sine',140,34,.44,.6,1.77);break
  }
 }
 tick(g,firing){
  if(!this.on||!this.ctx)return
  if(!!firing!==this.firing){
   this.firing=!!firing;this.next=0
   if(firing)this.charge(true)
   else this.releaseCharge()
  }
  if(this.ctx.currentTime<this.next)return
  if(firing){
   const level=this.chargeVoice ? .23 : 1
   this.pulse('sawtooth',85,185,.21,.19*level)
   this.pulse('noise',1650,480,.19,.47*level)
   this.next=this.ctx.currentTime+.065
  }
  else if(g.state==='sweep'){this.pulse('sine',460+g.signal*510,300,.065,.18);this.next=this.ctx.currentTime+1.6-1.47*g.signal}
  else this.next=0
 }
 quiet(){this.stopCharge();this.ctx?.suspend().catch(()=>{})}
}
