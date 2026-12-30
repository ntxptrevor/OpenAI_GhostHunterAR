// A temporary 25 cm grid of observed features, never inferred room boundaries.
// Hit-test floor samples and camera features have distinct symbols. Neither
// implies a walkable path. No image, feature patch or map enters the peer link.
const valid=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)
export function levelGeometry(map){
 const cells=new Map()
 function observe(p,floor){
  if(!valid(p)||Math.hypot(p.x-map.x,p.y-map.y)>6.25)return
  const x=Math.floor(p.x*4),y=Math.floor(p.y*4),key=x+','+y
  let cell=cells.get(key)
  if(!cell){cell={x:(x+.5)/4,y:(y+.5)/4,hits:0,floor:false};cells.set(key,cell)}
  cell.hits++;cell.floor||=floor
 }
 for(const p of map.points||[])observe(p,false)
 for(const p of map.spots||[])if(p?.type==='floor')observe(p,true)
 const locked=valid(map.levelAnchor)
 const target=locked?map.levelAnchor:map.levelTracking?map.levelCandidate:null
 return {cells:[...cells.values()],target:valid(target)?target:null,locked}
}
export function levelOverlay(c,map,scale,radius){
 const {cells,target,locked}=levelGeometry(map)
 const X=x=>(x-map.x)*scale,Y=y=>(map.y-y)*scale
 c.save()
 c.beginPath();c.arc(0,0,radius,0,2*Math.PI);c.clip()
 // Align the one-metre grid with the scan origin while the player moves.
 c.beginPath()
 for(let i=-7;i<=7;i++){
  const x=X(Math.floor(map.x)+i),y=Y(Math.floor(map.y)+i)
  c.moveTo(x,-radius);c.lineTo(x,radius);c.moveTo(-radius,y);c.lineTo(radius,y)
 }
 c.strokeStyle='#b0ebff17';c.lineWidth=1;c.stroke()
 for(const cell of cells){
  c.fillStyle=cell.floor?'#59eab3bd':cell.hits>1?'#80edf5a6':'#80edf54d'
  const side=scale/4
  c.fillRect(X(cell.x)-side/2,Y(cell.y)-side/2,side,side)
 }
 if(target){
  const x=X(target.x),y=Y(target.y)
  c.beginPath();c.moveTo(0,0);c.lineTo(x,y)
  c.setLineDash([3,7]);c.strokeStyle='#fff4bda3';c.lineWidth=2;c.stroke();c.setLineDash([])
  c.translate(x,y)
  c.strokeStyle=locked?'#f5dc82':'#fff';c.lineWidth=3
  c.strokeRect(-12,-12,24,24)
  if(!locked){c.fillStyle='#fff';c.fillRect(-3,-3,6,6)}
 }
 c.restore()
}
