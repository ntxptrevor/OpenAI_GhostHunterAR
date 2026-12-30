import {LAND,SEAL,CAPTURE} from './trap.js'

// Synthesized equipment noises. One short mono buffer per cue for the game mix.
// Every component is generated locally, with no sampled or streamed audio.
export const RATE=24000
const TAU=2*Math.PI
const clamp=x=>Math.min(1,Math.max(0,x))
const env=(t,decay)=>t<0?0:Math.exp(-decay*t)
export function trapPCM(name){
 const end={throw:LAND,trap:CAPTURE,miss:.36}[name]
 const pcm=new Float32Array(Math.round(RATE*end))
 let seed=71503,low=0,mid=0,phase=0
 for(let i=0;i<pcm.length;i++){
  const t=i/RATE
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  const noise=seed/2147483648-1
  low+=.065*(noise-low);mid+=.38*(noise-mid)
  const air=mid-low,grit=noise-mid
  let signal
  if(name==='throw'){
   // Spring catch, air passing the shell, rubber feet.
   const u=t-(LAND-.056)
   signal=.69*grit*env(t,65)+1.34*air*Math.sin(Math.PI*t/LAND)**2
     +.31*Math.sin(TAU*(348*t-255*t*t))*env(t,4)
     +(.62*Math.sin(TAU*(123*u-730*u*u))+.55*air)*env(u,38)
  }else if(name==='miss'){
   signal=(.33*Math.sign(Math.sin(TAU*(153*t-108*t*t)))+.37*air)*(env(t,13)+env(t-.095,18))
  }else{
   const u=clamp(t/SEAL),r=t-SEAL
   // Two latches, then an accelerating rotor and short discharges under tension.
   const clicks=env(t,42)+env(t-.089,62)
   const pull=clamp(t*8)*(.47+.53*u)*clamp((1.82-t)*7)
   phase+=TAU*(98+281*u*u+12*Math.sin(45*t)+6*low)/RATE
   const motor=Math.sin(phase+.81*Math.sin(phase*2.07+low*3))
   const crackle=Math.max(0,Math.sin(66*t+12*t*t+.44*Math.sin(264*t)))**12
   signal=(air+grit*.48+.46*Math.sin(1470*t))*clicks
     +pull*(.47*motor+.87*air+.47*grit*crackle+.28*Math.sin(phase*.495))
   // The field collapses before the mechanical impact. Let the casing ring out.
   const snap=t-1.67
   signal+=.62*Math.sin(TAU*(590*snap-1260*snap*snap))*env(snap,11)
     +(.96*air+.6*grit)*env(r,32)+.84*Math.sin(TAU*(64*r+.59*(1-Math.exp(-100*r))))*env(r,15)
     +.31*Math.sin(TAU*1341*r)*env(r,23)+.7*air*env(r-.044,39)
  }
  pcm[i]=.89*Math.tanh(1.16*signal)*clamp(t*1100)*clamp((end-t)*90)
 }
 return pcm
}
export class TrapAudio {
 constructor(ctx,bus){this.ctx=ctx;this.bus=bus;this.buffers={}}
 play(name,offset=0){
  const a=this.ctx
  if(!this.buffers[name]){
   const pcm=trapPCM(name),b=a.createBuffer(1,pcm.length,RATE)
   b.getChannelData(0).set(pcm);this.buffers[name]=b
  }
  this.stop()
  const buffer=this.buffers[name]
  if(offset>=buffer.duration)return
  const src=this.active=a.createBufferSource()
  src.buffer=buffer;src.connect(this.bus)
  src.onended=()=>{src.disconnect();if(this.active===src)this.active=null}
  src.start(a.currentTime,Math.max(offset,0))
 }
 stop(){
  if(!this.active)return
  this.active.stop();this.active.disconnect();this.active=null
 }
}
