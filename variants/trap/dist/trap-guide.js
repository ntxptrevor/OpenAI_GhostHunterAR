import {LAND,SEAL,CAPTURE,deploy} from './trap.js'

// The guide uses the same camera-free paint and sound paths as a live trap.
export function drawTest(c,seconds,reduce=false){
 const w=360,h=215
 const hold=seconds<0,age=hold?.93:seconds-LAND
 const label=hold?'READY':age<0?'THROW':age<.21?'OPEN':age<SEAL?'PULL':'SEALED'
 const state=age<0?{state:'stun',shot:{age:seconds}}:{state:'trap',age}
 c.clearRect(0,0,w,h)
 const gradient=c.createRadialGradient(180,149,5,180,150,210)
 gradient.addColorStop(0,'#19374b');gradient.addColorStop(1,'#040c14')
 c.fillStyle=gradient;c.fillRect(0,0,w,h)
 c.lineWidth=.7;c.strokeStyle='#64839540';c.beginPath()
 for(let i=-9;i<=9;i++){
  c.moveTo(180+i*14,103);c.lineTo(180+i*42,h)
 }
 for(let i=0;i<9;i++){
  const y=103+i*i*1.86
  c.moveTo(0,y);c.lineTo(w,y)
 }
 c.stroke()
 const snapshot=reduce&&age<SEAL?{state:'trap',age:.93}:state
 deploy(c,snapshot,w,h,{x:180,y:151},2.08)
 return label
}
export function trapGuide(canvas,readout,audio){
 const c=canvas.getContext('2d'),reduce=matchMedia('(prefers-reduced-motion: reduce)')
 c.setTransform(2,0,0,2,0,0)
 let id=0
 function paint(t){
  const label=drawTest(c,t,reduce.matches)
  if(readout.textContent!==label)readout.textContent=label
 }
 function stop(){
  cancelAnimationFrame(id);audio.trapFX?.stop()
 }
 function start(){
  stop();audio.init();audio.play('throw')
  const start=performance.now()
  let landed=false
  function run(now){
   if(!canvas.isConnected||document.hidden){stop();return}
   const t=(now-start)/1000
   if(t>=LAND&&!landed){landed=true;audio.play('trap',t-LAND)}
   paint(Math.min(t,LAND+CAPTURE))
   if(t<LAND+CAPTURE)id=requestAnimationFrame(run)
  }
  run(start)
 }
 paint(-1)
 return {start,stop}
}
