// The scan overlay displays observations supplied by the active camera session only.
const count=n=>Number.isFinite(n)?Math.max(0,Math.round(n)):0
const text=(node,value)=>{if(node.textContent!==value)node.textContent=value}
export class ScanUI{
 constructor(){
  const root=this.root=document.createElement('section')
  root.className='roomScan'
  root.hidden=true
  root.setAttribute('aria-label','Room scan')
  root.innerHTML=`
   <div class="scanAim" aria-hidden="true">
    <i></i><i></i><i></i><i></i><span></span>
   </div>
   <div class="scanReadout">
    <div class="scanText">
     <div class="scanLine"><span class="scanSource"></span><span class="scanSweep"></span><span class="scanPercent"></span></div>
     <div class="scanTrack" role="progressbar" aria-label="Room scan progress" aria-valuemin="0" aria-valuemax="100"><i></i></div>
     <div role="status" aria-atomic="true"><h2 class="scanTitle"></h2><p class="scanTip"></p></div>
    </div>
    <div class="scanNumbers"><span></span><span></span><span></span></div>
    <button class="scanPlace" type="button" hidden><svg aria-hidden="true"><use href="#scan"/></svg><span>Place ghost</span></button>
   </div>`
  const find=name=>root.querySelector('.scan'+name)
  for(const key of ['Title','Tip','Source','Sweep','Percent','Track','Place'])this[key]=find(key)
  this.parts=find('Numbers').children
  this.place=()=>{
   if(!this.root.hidden&&!this.Place.hidden&&this.onPlace)this.onPlace()
  }
  this.Place.addEventListener('click',this.place)
  document.getElementById('hud').append(root)
  this.update({})
 }
 show(){this.root.hidden=false}
 update(info={}){
  const {ready,waiting,tracking,xr,canPlace,onPlace,paired,locked}=info
  text(this.Place.lastElementChild,paired?'Lock landmark':'Place ghost')
  const place=!!(ready&&canPlace&&!locked&&!waiting&&typeof onPlace==='function')
  this.onPlace=place?onPlace:null
  this.Place.hidden=!place
  this.root.classList.toggle('canPlace',place)
  this.root.classList.toggle('hasTrack',!!(tracking||ready))
  const progress=Math.min(100,count((info.progress||0)*100))
  if(this.percent!==progress){
   this.percent=progress
   this.Track.setAttribute('aria-valuenow',String(progress))
   this.Track.firstElementChild.style.width=progress+'%'
   text(this.Percent,progress+'%')
  }
  text(this.Source,xr?'AR level map':'Level map')
  text(this.Sweep,count(info.sweep)+(ready?'° swept':'° / 32°'))
  text(this.Title,info.recovering?'Finding your position':paired&&locked?'Landmark locked':waiting?'Waiting for partner':place?(paired?'Center the same landmark':'Aim at the ghost’s spot'):ready?'Scan complete':'Sweep across the room')
  const fallback=place?'Center the target on an open spot.':ready?'Keep the phone steady.':tracking?'Turn slowly to include doorways and corners.':'Point at a well-lit wall with visible detail.'
  const tip=paired&&locked&&info.tip?info.tip:paired&&place?'Stand side by side. Aim both phones at the same chest-height landmark.':
   waiting?'Keep your phone steady while your partner gets ready.':info.tip||fallback
  text(this.Tip,tip)
  const values=[info.steps,info.points,info.walls],names=['step','point','wall']
  for(let i=0;i<3;i++){
   const n=count(values[i])
   text(this.parts[i],n+' '+names[i]+(n===1?'':'s'))
  }
 }
 hide(){this.root.hidden=true;this.onPlace=null;this.Place.hidden=true}
 close(){this.hide();this.Place.removeEventListener('click',this.place);this.root.remove()}
}
