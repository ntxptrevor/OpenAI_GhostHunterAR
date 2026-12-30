// A camera-space suit behind the 3D face. It contains material and pose data only.
const {max,min,hypot,sin,PI,atan2}=Math
const midpoint=(a,b)=>a&&b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2}:a||b
const length=(a,b)=>hypot(b.x-a.x,b.y-a.y)
function stroke(c,color,width){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
function line(c,x,y,X,Y,color,d){
 c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);stroke(c,color,d)
}
function disk(c,p,r,fill){
 if(!p)return
 c.beginPath();c.arc(p.x,p.y,r,0,2*PI);c.fillStyle=fill;c.fill()
}
// A two-pass distance transform expands the silhouette beyond fine hair,
// fingertips and loose clothing. The distance ramp also lights the outer rim.
export function expand(cover,pad,pixels){
 const {width:w,height:h,data}=cover,n=w*h,far=255
 const d=new Uint8Array(n)
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
  d[i]=data[i]?0:min(far,x?d[i-1]+1:far,y?d[i-w]+1:far,x&&y?d[i-w-1]+1:far)
 }
 for(let y=h-1,i=n-1;y>=0;y--)for(let x=w-1;x>=0;x--,i--){
  const dx=x<w-1,dy=y<h-1
  const q=d[i]=min(d[i],dx?d[i+1]+1:far,dy?d[i+w]+1:far,dx&&dy?d[i+w+1]+1:far)
  if(q>pad+4)continue
  const edge=q>=pad,glow=max(0,q-pad)
  const j=i*4
  pixels[j]=edge?244:16+q*3;pixels[j+1]=edge?90:14;pixels[j+2]=edge?19:21
  pixels[j+3]=edge?[243,163,91,48,20][glow]:255
 }
}
function surface(c,img,x,y,w,h,opacity=.76){
 c.fillStyle='#14151c';c.fill()
 c.save();c.clip()
 if(img.naturalWidth){
  c.globalAlpha=opacity
  c.drawImage(img,x,y,w,h);c.globalAlpha=1
 }
 const g=c.createLinearGradient(x,y,x+w,y)
 g.addColorStop(0,'#f5602799');g.addColorStop(.09,'#100a0e33')
 g.addColorStop(.24,'#b4deef35');g.addColorStop(.53,'#10112720')
 g.addColorStop(.87,'#060a10a6');g.addColorStop(1,'#ff512773')
 c.fillStyle=g;c.fillRect(x,y,w,h);c.restore()
 stroke(c,'#ffa8608a',max(.8,min(w,h)*.018))
}
// Tapered overlapping plates are oriented separately along each tracked bone.
function armor(c,img,a,b,r,tip,plates,ember){
 if(!a||!b)return
 const d=length(a,b)
 c.save();c.translate(a.x,a.y);c.rotate(atan2(b.y-a.y,b.x-a.x)-PI/2)
 c.beginPath();c.moveTo(-r,0);c.quadraticCurveTo(-r*1.04,-r*1.65,r*.74,-r*.78)
 c.lineTo(r,0);c.lineTo(tip,d)
 c.bezierCurveTo(tip,d+tip*1.28,-tip,d+tip*1.28,-tip,d)
 c.lineTo(-r,0);c.closePath()
 surface(c,img,-r*1.1,-r*1.35,2.2*r,d+2.6*r)
 for(let i=0;i<plates;i++){
  const u=.12+.69*i/max(1,plates-1),y=u*d,t=(r+(tip-r)*u)*.92
  c.beginPath();c.moveTo(-t,y);c.lineTo(-t*.26,y+t*.26);c.lineTo(t,y-t*.13)
  stroke(c,'#08090ede',max(1.4,t*.24));stroke(c,i===0?ember:'#8d8683b5',max(.8,t*.06))
 }
 c.restore()
}
function gauntlet(c,img,j,k,r,ember){
 const wrist=j[15+k],elbow=j[13+k]
 if(!wrist)return
 const fingers=midpoint(j[17+k],j[19+k])||j[21+k]
 const dir=fingers&&length(wrist,fingers)>r*.17?atan2(fingers.y-wrist.y,fingers.x-wrist.x):elbow?atan2(wrist.y-elbow.y,wrist.x-elbow.x):PI/2
 const reach=fingers?min(2.7*r,max(1.24*r,length(wrist,fingers))):1.3*r
 const palm={x:wrist.x+Math.cos(dir)*reach,y:wrist.y+sin(dir)*reach}
 armor(c,img,wrist,palm,r*.92,r*1.08,2,ember)
 c.save();c.translate(palm.x,palm.y);c.rotate(dir-PI/2);c.scale(k?-r:r,r)
 for(let i=-1;i<=2;i++){
  const x=(i-.5)*.45,tip=1.77-.31*Math.abs(i-.44)
  c.beginPath();c.moveTo(x-.21,.31);c.lineTo(x*1.26-.23,tip*.61)
  c.quadraticCurveTo(x*1.45,tip,x*1.2+.18,tip+.42)
  c.lineTo(x*1.27+.14,tip*.59);c.lineTo(x+.19,.31);c.closePath()
  c.fillStyle='#45383a';c.fill();stroke(c,'#100d13',.085)
  line(c,x-.16,.55,x*1.2-.11,tip*.83,'#eed8bc',.068)
  line(c,x*1.2-.11,tip*.83,x*1.2+.18,tip+.42,ember,.05)
 }
 c.restore()
}
function cloak(c,img,j,s,t,ember){
 const shoulder=midpoint(j[11],j[12]),hip=midpoint(j[23],j[24]),knee=midpoint(j[25],j[26])
 if(!shoulder||!hip)return
 const sw=max(.156*s,length(j[11],j[12])*.66)
 const hw=max(.134*s,j[23]&&j[24]?length(j[23],j[24])*.8:0)
 const base=knee?midpoint(hip,knee):hip
 const hem=base.y+.076*s
 c.beginPath()
 c.moveTo(shoulder.x-sw,shoulder.y-.045*s)
 c.lineTo(shoulder.x+sw,shoulder.y-.045*s)
 c.lineTo(hip.x+hw,hip.y);c.lineTo(base.x+hw*1.18,hem)
 for(let i=8;i>=0;i--){
  const v=i/8
  c.lineTo(base.x+(v*2-1)*hw*1.16,hem+s*(i%2?.053:.002)+s*.012*sin(t*3+i))
 }
 c.lineTo(hip.x-hw,hip.y);c.closePath()
 const x=min(shoulder.x-sw,hip.x-hw,base.x-hw*1.2),y=min(shoulder.y,base.y,hip.y)-s*.06
 const w=max(shoulder.x+sw,hip.x+hw,base.x+hw*1.2)-x
 surface(c,img,x,y,w,max(hem,shoulder.y,hip.y)-y+s*.09,.58)
 for(let i=-3;i<=3;i++){
  c.beginPath();c.moveTo(shoulder.x+sw*i*.21,shoulder.y)
  c.quadraticCurveTo(hip.x+hw*i*.19,hip.y,base.x+hw*i*.3,hem)
  stroke(c,'#05060b7f',s*.021);stroke(c,i===0?ember:'#838a9638',s*.003)
 }
}
export class Mantle{
 constructor(canvas){
  this.canvas=canvas;this.c=canvas.getContext('2d')
  this.mask=document.createElement('canvas');this.mc=this.mask.getContext('2d')
  this.iron=new Image();this.iron.src='iron.webp'
 }
 render(p,w,h,dpr=1){
  const {canvas,c,iron,mask,mc}=this
  if(!p?.boss||!p.joints||!p.head||!p.size){
   if(this.last){
    c.clearRect(0,0,canvas.width,canvas.height);this.last=null
    mc.clearRect(0,0,mask.width,mask.height)
   }
   return
  }
  const W=Math.round(w*dpr),H=Math.round(h*dpr)
  const resized=canvas.width!==W||canvas.height!==H
  if(resized){canvas.width=W;canvas.height=H}
  if(!resized&&this.last===p.joints&&this.plate===iron.naturalWidth&&this.stun===p.stun)return
  this.last=p.joints;this.plate=iron.naturalWidth;this.stun=p.stun
  c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h)
  c.lineCap=c.lineJoin='round'
  const j=p.joints,s=p.size,t=p.time||0,ember=p.stun?'#6ceeff':'#ff823d'
  if(p.cover){
   const {width,height}=p.cover
   if(width!==mask.width||height!==mask.height){mask.width=width;mask.height=height}
   const m=mc.createImageData(width,height)
   expand(p.cover,max(2,min(10,Math.ceil(.018*s*width/w))),m.data)
   mc.putImageData(m,0,0)
   c.drawImage(mask,0,0,w,h)
   if(iron.naturalWidth){
    c.save();c.globalCompositeOperation='source-atop';c.globalAlpha=.57
    c.drawImage(iron,p.x-s*.64,p.y-s*.7,s*1.28,s*1.55)
    c.restore()
   }
  }
  const shoulders=midpoint(j[11],j[12]),dark='#16131b'
  // Fill the extremities even if the segmentation missed a finger or toe.
  for(let k=0;k<=1;k++){
   for(const i of [17,19,21,29,31])disk(c,j[i+k],s*(i>=29?.038:.027),dark)
   armor(c,iron,j[23+k],j[25+k],s*.095,s*.068,2,ember)
   armor(c,iron,j[25+k],j[27+k],s*.07,s*.055,3,ember)
   armor(c,iron,j[29+k]||j[27+k],j[31+k]||j[27+k],s*.057,s*.053,2,ember)
  }
  cloak(c,iron,j,s,t,ember)
  if(shoulders)armor(c,iron,shoulders,p.head,s*.12,s*.079,0,ember)
  for(let k=0;k<=1;k++){
   armor(c,iron,j[11+k],j[13+k],s*.075,s*.051,2,ember)
   armor(c,iron,j[13+k],j[15+k],s*.061,s*.043,3,ember)
   gauntlet(c,iron,j,k,s*.043,ember)
  }
  // A continuous opaque cowl sits under the skeletal mask, including in profile.
  const {x,y,rx,ry}=p.head
  c.save();c.translate(x,y);c.rotate(p.roll||0)
  c.beginPath();c.ellipse(0,-ry*.1,rx*1.19,ry*1.22,0,0,PI*2)
  surface(c,iron,-rx*1.25,-ry*1.4,rx*2.5,ry*2.65,.46)
  c.restore()
 }
}
