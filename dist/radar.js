import {levelOverlay} from './level.js'
// A fixed-up 12 m diameter scope. All plotted observations use the player's world origin.
const TAU = Math.PI * 2
const scale = 24, range = 6, R = range * scale
const valid = p => Number.isFinite(p?.x) && Number.isFinite(p?.y)
function circle(c,x,y,r,fill,edge,width=1){
 c.beginPath();c.arc(x,y,r,0,TAU)
 if(fill){c.fillStyle=fill;c.fill()}
 if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke()}
}
function polygon(c,points,fill,edge,width=2){
 c.beginPath();c.moveTo(points[0],points[1])
 for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
 c.closePath();c.fillStyle=fill;c.fill()
 if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke()}
}
function background(c){
 const fill=c.createRadialGradient(0,0,0,0,0,158)
 fill.addColorStop(0,'#133546cf');fill.addColorStop(.83,'#071c29df');fill.addColorStop(1,'#031015f2')
 circle(c,0,0,157,fill,'#06151ce8',5)
 circle(c,0,0,155,null,'#b9e5e9b3',2)
 circle(c,0,0,R,null,'#7fc4ce62',2)
 for(let r=scale*2;r<R;r+=scale*2)circle(c,0,0,r,null,'#89cfe933',1.7)
 c.save()
 for(let i=0;i<48;i++){
  const major=i%12===0,medium=i%4===0
  c.fillStyle=major?'#d0f9ff':medium?'#b5e8f2a0':'#83b9cb78'
  const w=major?5:medium?3:2
  c.fillRect(-w/2,-153,w,major?17:medium?10:6)
  c.rotate(TAU/48)
 }
 c.restore()
}
function observations(c,map){
 const ox=valid(map)?map.x:0,oy=valid(map)?map.y:0
 const X=x=>(x-ox)*scale,Y=y=>(oy-y)*scale
 c.save()
 c.beginPath();c.arc(0,0,R,0,TAU);c.clip()
 c.fillStyle='#82d6dd8f'
 for(const p of map.points||[]){
  if(!valid(p))continue
  const x=X(p.x),y=Y(p.y)
  if(x*x+y*y<=R*R)c.fillRect(x-1.6,y-1.6,3.2,3.2)
 }
 // Broken cyan trail, with no interpolation across missing observations.
 c.beginPath()
 let joined=false
 for(const p of map.path||[]){
  if(!valid(p)){joined=false;continue}
  if(joined)c.lineTo(X(p.x),Y(p.y));else c.moveTo(X(p.x),Y(p.y))
  joined=true
 }
 c.setLineDash([6,8]);c.lineWidth=4;c.strokeStyle='#60c6ffce';c.stroke();c.setLineDash([])
 c.beginPath()
 for(const a of map.walls||[]){
  if(!a||![a.x1,a.x2,a.y1,a.y2].every(Number.isFinite))continue
  c.moveTo(X(a.x1),Y(a.y1));c.lineTo(X(a.x2),Y(a.y2))
 }
 c.strokeStyle='#020b15e8';c.lineWidth=10;c.stroke()
 c.strokeStyle='#b4d9df';c.lineWidth=5.5;c.stroke()
 for(const p of map.spots||[]){
  if(!valid(p))continue
  const x=X(p.x),y=Y(p.y)
  if(x*x+y*y>R*R)continue
  const type=String(p.type).toLowerCase()
  if(type.includes('door')||type.includes('open')){
   // A cyan threshold marks an observed opening, regardless of wall orientation.
   circle(c,x,y,10,'#041d28')
   polygon(c,[x,y-8,x+8,y,x,y+8,x-8,y],'#0a4051','#6affee',3.5)
  }else if(type.includes('nook')){
   circle(c,x,y,6,'#0a1d2b','#bfa7ff',3)
  }else if(type.includes('corner')){
   c.fillStyle='#e4fbff';c.fillRect(x-4,y-4,8,8)
  }
 }
 c.restore()
}
function player(c,heading,t){
 c.save();c.rotate(heading)
 const cone=c.createRadialGradient(0,0,10,0,0,R)
 cone.addColorStop(0,'#339affad');cone.addColorStop(.68,'#298eff4a');cone.addColorStop(1,'#2e9dff04')
 c.beginPath();c.moveTo(0,0);c.arc(0,0,R,-Math.PI/2-.5,-Math.PI/2+.5);c.closePath()
 c.fillStyle=cone;c.fill()
 polygon(c,[0,-43,10,-21,0,-25,-10,-21],'#54b8ff','#c7f2ff',2)
 c.restore()
 for(let i=0;i<2;i++){
  const q=(t*.49+i*.5)%1
  c.globalAlpha=(1-q)*(1-q)
  circle(c,0,0,14+q*108,null,'#399fff',3)
 }
 c.globalAlpha=1
 circle(c,0,0,16,'#061522bf')
 circle(c,0,0,10.7+Math.sin(t*3.2), '#168aff','#ddf8ff',3.8)
}
function bogey(c,x,y,t){
 const d=Math.hypot(x,y),far=d>R
 if(d<16){
  circle(c,0,0,19+1.8*Math.sin(t*4),null,"#ff542b",4)
  return
 }
 c.save();c.rotate(Math.atan2(y,x));c.translate(Math.min(d,R-13),0)
 const q=(t*.89)%1
 c.globalAlpha=(1-q)*.88
 circle(c,0,0,8+q*13,null,'#ff6c3b',3)
 c.globalAlpha=1
 if(far)polygon(c,[20,0,5,-11,8,0,5,11],'#ff8042','#410d0b',2.5)
 circle(c,0,0,10,'#420c0bdb')
 circle(c,0,0,7,'#ff3a20','#ffb264',2.5)
 c.restore()
}
export function radar(c,map={},headingDeg=0,enemies=[],t=0){
 map=map||{}
 c.canvas?.parentElement?.classList?.toggle('level',!!map.levelScan)
 t=Number.isFinite(t)?Math.max(0,t):0
 const heading=Number.isFinite(headingDeg)?headingDeg*TAU/360:0
 const ox=valid(map)?map.x:0,oy=valid(map)?map.y:0
 c.save();c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,320,320)
 c.translate(160,160);c.lineJoin='round';c.lineCap='round'
 c.globalAlpha=1;c.globalCompositeOperation='source-over';c.setLineDash([])
 background(c)
 if(map.levelScan&&valid(map))levelOverlay(c,map,scale,R)
 observations(c,map);player(c,heading,t)
 for(const p of enemies||[])if(valid(p))bogey(c,(p.x-ox)*scale,(oy-p.y)*scale,t)
 c.restore()
}
