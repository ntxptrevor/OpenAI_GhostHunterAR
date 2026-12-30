// Sparse, transient grayscale flow. Each tile nominates one distinctive patch.
// This estimates camera motion; it never identifies a person or exports a frame.
const median=a=>a.length?a.sort((x,y)=>x-y)[a.length>>1]:0
const clip=x=>Math.max(-.5,Math.min(.5,x))
function track(a,b,w,h,x,y){
 const i=x+y*w
 function error(dx,dy){
  let total=0,bias=0
  for(let row=-2;row<=2;row++){
   const k=i+row*w,m=k+dy*w+dx
   for(let j=-2;j<=2;j++){
    const z=a[k+j]-b[m+j];total+=z*z;bias+=z
   }
  }
  return total-bias*bias/25
 }
 let score=Infinity,runner=Infinity,dx=0,dy=0
 for(let v=-8;v<=8;v++)for(let u=-8;u<=8;u++){
  const val=error(u,v)
  if(val<score){runner=score;score=val;dx=u;dy=v}
  else if(val<runner)runner=val
 }
 if(score>13500||score>.9*runner||runner<180)return null
 // Subpixel parabola only for nonzero changes: prevent stationary-frame drift.
 const sub=(l,r)=>score?clip(.5*(l-r)/Math.max(1,l+r-2*score)):0
 return {dx:dx+sub(error(dx-1,dy),error(dx+1,dy)),dy:dy+sub(error(dx,dy-1),error(dx,dy+1))}
}
export function estimateFlow(a,b,w,h,f){
 if(!a||a.length!==w*h||b.length!==w*h)return null
 const matches=[]
 for(let y=11;y<h-11;y+=11)for(let x=11;x<w-11;x+=11){
  let best=600,i=0,j=0
  for(let v=y;v<Math.min(y+11,h-11);v+=2)for(let u=x;u<Math.min(x+11,w-11);u+=2){
   const p=u+v*w
   const dx=Math.abs(a[p-1]-a[p+1]),dy=Math.abs(a[p-w]-a[p+w])
   if(dx*dy>best){best=dx*dy;i=u;j=v}
  }
  if(!i)continue
  const hit=track(a,b,w,h,i,j)
  if(!hit)continue
  const u=(i+.5-w/2)/f,v=(j+.5-h/2)/f
  matches.push({...hit,u,v})
 }
 if(matches.length<5)return null
 // In an unrolled pinhole view, rotation has a predictable quadratic flow
 // field. Coherent radial expansion and uniform lateral drift are translation cues.
 const mx=median(matches.map(p=>p.dx)),my=median(matches.map(p=>p.dy))
 const good=matches.filter(p=>Math.hypot(p.dx-mx,p.dy-my)<4.6)
 if(good.length<6||good.length<matches.length*.60)return null
 // A waving hand or an isolated moving object in one corner cannot drive
 // orientation. Require matches in multiple regions of the image.
 const sectors=new Set(good.map(p=>(p.u>0?1:0)+(p.v>0?2:0)))
 if(sectors.size<3)return null
 const turn=median(good.map(p=>(p.dx-my*p.u*p.v)/(1+p.u*p.u)))
 const tilt=median(good.map(p=>(p.dy-mx*p.u*p.v)/(1+p.v*p.v)))
 const deviations=[],expansion=[]
 for(const {dx,dy,u,v} of good){
  const du=dx-turn*(1+u*u)-tilt*u*v,dv=dy-tilt*(1+v*v)-turn*u*v
  deviations.push(Math.hypot(du,dv))
  if(u*u+v*v>.024)expansion.push((du*u+dv*v)/(u*u+v*v))
 }
 const radial=median(expansion),spread=median(deviations)
 const fixed=median(good.map(p=>Math.hypot(p.dx-mx,p.dy-my)))
 const still=good.length>=8&&Math.hypot(mx,my)<.24&&fixed<.32
 // Lateral shift and pure rotation are largely indistinguishable in a
 // narrow view. Count only sustained optical expansion/contraction as steps.
 const radialSupport=expansion.filter(r=>Math.sign(r)===Math.sign(radial)&&Math.abs(r)>.72).length
 const moving=good.length>=9&&sectors.size===4&&Math.abs(radial)>1.18&&
   radialSupport>=Math.max(7,expansion.length*.7)&&Math.hypot(mx,my)<3
 const steady=still||moving||fixed<.6||spread<.8
 if(!steady)return null
 return {
  count:good.length,still,yaw:still?0:-Math.atan(turn/f)*180/Math.PI,
  pitch:still?0:Math.atan(tilt/f)*180/Math.PI,
  // Fractional parallax per sample. Only estimate travel after texture agreement.
  travel:moving?Math.abs(radial)/f:0,sign:moving?Math.sign(radial):0
 }
}
