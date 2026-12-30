// Each beam originates on the rendered emitter, along the sightline used for hits.
let rod=null
if(typeof Image!=='undefined'){
 rod=new Image();rod.src='rod.webp'
}
const TAU=2*Math.PI
function halo(c,x,y,r,color,strength){
 const g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,'#fff7e7');g.addColorStop(.18,color);g.addColorStop(1,color+'00')
 c.save();c.globalAlpha=strength;c.globalCompositeOperation='lighter'
 c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore()
}
function wire(c,scale,color){
 c.beginPath();c.moveTo(0,.73*scale)
 c.bezierCurveTo(.39*scale,.7*scale,.04*scale,1.02*scale,.44*scale,1.22*scale)
 for(const [k,tint] of [[.066,'#020407'],[.046,'#313b41'],[.027,'#0a1014'],[.009,color]]){
  c.lineWidth=scale*k;c.strokeStyle=tint;c.stroke()
 }
 c.setLineDash([1.4,3]);c.lineWidth=scale*.053;c.strokeStyle='#111518bb';c.stroke();c.setLineDash([])
}
export function emitter(c,w,h,t,player,targetX,targetY,firing,duo=false){
 const sign=player===0?-1:1,ox=duo?(sign<0?w*.12:w*.88):w*.945,oy=duo?h*.92:h*.991
 const dx=targetX-ox,dy=targetY-oy,d=Math.max(1,Math.hypot(dx,dy))
 const color=sign<0?'#59eeff':'#ff7224'
 const extent=Math.min(h*(duo?.257:(w>h?.423:.32)),w*(duo?.53:.705),363)
 const offset=Math.min(.60*d,extent)*(firing?.948+.008*Math.sin(t*22):.995+.004*Math.sin(t*2.4))
 const mx=ox+dx*offset/d,my=oy+dy*offset/d
 if(!rod?.naturalWidth)return {x:ox,y:oy}
 const length=extent*1.06,width=length*rod.naturalWidth/rod.naturalHeight
 c.save()
 c.translate(mx,my)
 c.rotate(Math.atan2(dy,dx)+Math.PI*.5)
 c.scale(sign,1)
 wire(c,length,color)
 c.drawImage(rod,-width*.5,-length*.04,width,length)
 halo(c,0,0,length*(firing?.22:.09),color,firing?.98:.5)
 if(firing){
  c.globalCompositeOperation='lighter'
  for(let i=0;i<4;i++){
   const u=(i/4+t*1.15)%1
   const r=length*(.05+.037*Math.sin(u*Math.PI))
   c.globalAlpha=.85*Math.sin(u*Math.PI)
   c.strokeStyle=color;c.lineWidth=1.4
   c.beginPath();c.ellipse(0,length*(.53-.48*u),r,r*.32,0,0,Math.PI);c.stroke()
  }
  c.globalAlpha=1
  for(let i=0;i<9;i++){
   const a=TAU*i/9+t,r=length*.14*(.65+.35*Math.sin(t*27+i))
   c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(a)*r,Math.sin(a)*r);c.strokeStyle=color+'a1';c.stroke()
  }
 }
 c.restore()
 return {x:mx,y:my}
}
