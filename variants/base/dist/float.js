// Units are in the title artwork's 720 x 405 framing. Interpolate through
// unpredictable waypoints with continuous velocity, even at a direction change.
export function apparition(random=Math.random){
 let sign=random()<.5?-1:1
 const point=()=>[random()*19-9.5,(sign*=-1)*(6+random()*4.5),random()*13-6.5,(random()-.5)*.043]
 const duration=()=>4.1+random()*2.7
 let a=point(),b=[0,0,0,0],c=point(),d=point(),elapsed=0,span=duration(),prev=span,next=duration()
 return dt=>{
  elapsed+=dt
  while(elapsed>=span){
   elapsed-=span
   a=b;b=c;c=d;d=point()
   prev=span;span=next;next=duration()
  }
  const u=elapsed/span,m=u*u*(3-2*u)
  return b.map((x,i)=>x+(c[i]-x)*m+u*(1-u)*span*((1-u)*(c[i]-a[i])/(prev+span)-u*(d[i]-x)/(span+next)))
 }
}
