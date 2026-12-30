export function bind({state,app,play,pause,escape}){
 const el=id=>document.getElementById(id)
 const beam=el('beam'),trap=el('trap'),knob=el('knob'),fx=el('fx'),map=el('mapButton')
 const keys=new Set()
 let fireId=null,slide=null,drag=null
 const firing=()=>fireId!==null||keys.has('Space')
 function resetSlide(){
  slide=null
  knob.style.transition=''
  knob.style.transform=''
 }
 function release(){
  fireId=null;drag=null;keys.clear();resetSlide()
  beam.classList.remove('firing')
 }
 function throwTrap(){
  const {active,g,duo,p,w,h}=state()
  if(!active||!g||trap.disabled)return
  if(duo)duo.toss()
  else g.throwTrap(p,w,h)
 }
 function capture(node,e){
  e.preventDefault()
  try{node.setPointerCapture(e.pointerId)}catch{}
  play()
 }
 function pointers(node,down,move,up){
  node.addEventListener('contextmenu',e=>e.preventDefault())
  node.addEventListener('pointerdown',e=>{
   if(e.button!==0||node.disabled||!state().active)return
   if(down(e)!==false)capture(node,e)
  })
  if(move)node.addEventListener('pointermove',move)
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
   node.addEventListener(type,e=>up(e,type==='pointerup'))
  }
 }
 pointers(beam,e=>{
  if(fireId!==null||state().duo)return false
  fireId=e.pointerId;beam.classList.add('firing')
 },null,e=>{
  if(e.pointerId!==fireId)return
  fireId=null;beam.classList.toggle('firing',firing())
 })
 function slideTo(e){
  if(e.pointerId!==slide?.id)return
  const dy=Math.max(0,Math.min(slide.travel,slide.y-e.clientY))
  slide.progress=dy/slide.travel
  knob.style.transform='translateY(-'+dy+'px)'
 }
 pointers(trap,e=>{
  if(slide)return false
  slide={id:e.pointerId,y:e.clientY,progress:0,travel:Math.max(1,trap.clientHeight-knob.offsetHeight-8)}
  knob.style.transition='none'
 },slideTo,(e,up)=>{
  if(e.pointerId!==slide?.id)return
  if(up)slideTo(e)
  const progress=slide.progress
  resetSlide()
  if(!up||!state().active)return
  if(progress>=.65)throwTrap()
  else{
   const {g}=state()
   if(g){g.miss='Swipe up';g.missUntil=g.time+1.5}
  }
 })
 trap.addEventListener('click',e=>{if(e.detail===0)throwTrap()})
 pointers(fx,e=>{
  const {g,duo}=state()
  if(drag||!g||g.boss||duo)return false
  drag={id:e.pointerId,x:e.clientX,y:e.clientY}
 },e=>{
  if(drag?.id!==e.pointerId)return
  const {active,g,duo,w}=state()
  if(!active||!g||duo||g.boss||!w)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  drag.x=e.clientX;drag.y=e.clientY
  if(g.state==='sweep'||g.state==='peek')g.turn(98*dx/w)
  else if(g.state==='hunt'||g.state==='stun'){g.turn(-60*dx/w);g.tilt(56*dy/w)}
 },e=>{if(drag?.id===e.pointerId)drag=null})
 function toggleMap(){
  if(!state().active)return
  const large=map.classList.toggle('large')
  map.setAttribute('aria-expanded',String(large))
  map.setAttribute('aria-label',large?'Collapse minimap':'Expand minimap')
 }
 map.addEventListener('click',toggleMap)
 el('stop').addEventListener('click',()=>{if(state().active)pause()})
 window.addEventListener('keydown',e=>{
  if(e.code==='Escape'){
   if(!e.repeat){e.preventDefault();state().active?pause():escape()}
   return
  }
  if(!state().active||e.ctrlKey||e.metaKey||e.altKey)return
  if(!['KeyT','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))return
  e.preventDefault()
  if(e.repeat)return
  keys.add(e.code)
  if(e.code==='KeyT'){play();throwTrap()}
  if(e.code==='Space')play()
 })
 window.addEventListener('keyup',e=>keys.delete(e.code))
 window.addEventListener('blur',release)
 return {release,keys,firing}
}
