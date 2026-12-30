// Sparse visual/step odometry for a game. Distances are approximate meters.
// The browser provides no calibrated camera intrinsics or measured baseline.
// Keep small normalized patches, never full frames, and publish only XY estimates.
const rad=Math.PI/180, dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const clamp=(a,min,max)=>Math.max(min,Math.min(max,a))
const dot=(a,b)=>a.x*b.x+a.y*b.y
const cross=(a,b)=>a.x*b.y-a.y*b.x
const sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y})
const along=(o,d,s)=>({x:o.x+d.x*s,y:o.y+d.y*s})
const direction=a=>({x:Math.sin(a),y:Math.cos(a)})
const xy=p=>({x:p.x,y:p.y})
function unit(x,y){const l=Math.hypot(x,y);return l>1e-6?{x:x/l,y:y/l}:null}

// Pinhole bearing after compensating for camera heading and tilt.
// z is vertical rise per horizontal meter, +Y points down the initial corridor.
function ray(u,v,yaw,pitch){
 const f=direction(yaw),p=Math.sin(pitch),q=Math.cos(pitch)
 const a=q-v*p, length=Math.hypot(a,u)
 return {x:(f.x*a+f.y*u)/length,y:(f.y*a-f.x*u)/length,z:(p+v*q)/length}
}

function features(g,w,h,f,yaw,pitch){
 const results=[]
 // One well-localized corner per tile. Reject isolated gradients and flat walls.
 for(let y0=6;y0<h-6;y0+=15)for(let x0=6;x0<w-6;x0+=15){
  let score=2600,xp=0,yp=0
  for(let y=y0;y<Math.min(h-6,y0+15);y++)for(let x=x0;x<Math.min(w-6,x0+15);x++){
   const i=y*w+x
   let xx=0,xy=0,yy=0
   for(let j=i-w;j<=i+w;j+=w)for(let k=j-1;k<=j+1;k++){
    const dx=g[k+1]-g[k-1],dy=g[k+w]-g[k-w]
    xx+=dx*dx;yy+=dy*dy;xy+=dx*dy
   }
   const strength=(xx*yy-xy*xy)/(xx+yy+1)
   if(strength>score){score=strength;xp=x;yp=y}
  }
  if(!xp)continue
  const patch=new Float32Array(81)
  let n=0,sum=0,sum2=0
  for(let y=yp-4;y<=yp+4;y++)for(let x=xp-4;x<=xp+4;x++){
   const c=g[y*w+x];patch[n++]=c;sum+=c;sum2+=c*c
  }
  const norm=Math.sqrt(sum2-sum*sum/n)
  if(norm<75)continue
  for(let j=0;j<n;j++)patch[j]=(patch[j]-sum/n)/norm
  const r=ray((xp+.5-w/2)/f,(h/2-yp-.5)/f,yaw,pitch)
  if(Number.isFinite(r.z)&&Math.abs(r.z)<2.2)results.push({...r,patch,score,xp,yp})
 }
 results.sort((a,b)=>b.score-a.score)
 const out=[]
 for(const k of results){
  if(!out.some(p=>(p.xp-k.xp)**2+(p.yp-k.yp)**2<49))out.push(k)
  if(out.length===78)break
 }
 return out
}

// Bidirectional, distinct NCC matches. A repetitive texture stays unassigned.
function match(a,b){
 const reverse=b.map(()=>({s:0}))
 const pairs=[]
 for(const p of a){
  let first=0,second=0,best=-1
  for(let i=0;i<b.length;i++){
   const q=b[i]
   if(dot(p,q)<.7||p.z*q.z<-.004||Math.abs(p.z-q.z)>.62)continue
   let s=0
   for(let j=0;j<81;j++)s+=p.patch[j]*q.patch[j]
   if(s>reverse[i].s)reverse[i]={p,s}
   if(s>first){second=first;first=s;best=i}else if(s>second)second=s
  }
  if(first>.83&&first-second>.055)pairs.push({p,q:b[best],best,score:first})
 }
 return pairs.filter(({p,best})=>reverse[best].p===p)
}

// With approximately level translation, two bearings to the same off-horizon
// point imply travel direction independently of height. Require broad agreement.
function motion(pairs){
 const votes=[]
 for(const {p,q} of pairs){
  const u=Math.abs(p.z),v=Math.abs(q.z)
  if(Math.min(u,v)<.085||p.z*q.z<=0)continue
  const x=p.x*v-q.x*u,y=p.y*v-q.y*u
  if(Math.hypot(x,y)<.045*Math.max(u,v))continue
  votes.push(unit(x,y))
 }
 if(votes.length<6)return null
 let best=[]
 for(const d of votes){
  const agree=votes.filter(v=>dot(v,d)>.85)
  if(agree.length>best.length)best=agree
 }
 if(best.length<Math.max(5,votes.length*.67))return null
 return unit(best.reduce((s,d)=>s+d.x,0),best.reduce((s,d)=>s+d.y,0))
}

function locate(a,b,p,q){
 const base=sub(b,a),den=cross(p,q)
 if(Math.abs(den)<.052)return null // <3 degrees parallax is unstable
 const da=cross(base,q)/den,db=cross(base,p)/den
 if(Math.min(da,db)<.35||Math.max(da,db)>10)return null
 const za=p.z*da,zb=q.z*db
 if(Math.abs(za-zb)>.09+.016*Math.min(da,db)||Math.abs(za)>3.5)return null
 return along(a,p,da)
}

// Deterministic short RANSAC followed by a least-squares line refit. Require
// coverage along each segment. Never fill a missing side of a room.
function geometry(points){
 let rest=points.slice()
 const lines=[],spots=[]
 const mark=(p,type)=>{
  if(!spots.some(q=>dist(p,q)<.5))spots.push({...xy(p),type})
 }
 let seed=439
 const pick=()=>rest[(seed=Math.imul(seed,1664525)+1013904223>>>0)%rest.length]
 while(rest.length>=5&&lines.length<8){
  let best=[]
  for(let i=0;i<88;i++){
   const a=pick(),b=pick()
   if(dist(a,b)<.95)continue
   const d=unit(b.x-a.x,b.y-a.y)
   const row=rest.filter(p=>Math.abs(cross(d,sub(p,a)))<.135)
   if(row.length>best.length)best=row
  }
  if(best.length<5)break
  const c={x:0,y:0}
  for(const p of best){c.x+=p.x/best.length;c.y+=p.y/best.length}
  let xx=0,xy=0,yy=0
  for(const p of best){const a=sub(p,c);xx+=a.x*a.x;xy+=a.x*a.y;yy+=a.y*a.y}
  const angle=.5*Math.atan2(2*xy,xx-yy)
  const d={x:Math.cos(angle),y:Math.sin(angle)}
  const row=best.map(p=>dot(sub(p,c),d)).sort((a,b)=>a-b)
  const keep=new Set(best)
  rest=rest.filter(p=>!keep.has(p))
  let start=0
  for(let i=1;i<=row.length;i++){
   if(i<row.length&&row[i]-row[i-1]<.72)continue
   const len=row[i-1]-row[start]
   if(i-start>=5&&len>1.05&&lines.length<8){
    const a=along(c,d,row[start])
    lines.push({a,b:along(a,d,len),d,len})
   }
   start=i
  }
 }
 const corners=[]
 for(let i=0;i<lines.length;i++)for(let j=0;j<i;j++){
  const a=lines[i],b=lines[j],den=cross(a.d,b.d),delta=sub(b.a,a.a)
  if(Math.abs(den)>.84){
   const s=cross(delta,b.d)/den,t=cross(delta,a.d)/den
   if(Math.min(Math.abs(s),Math.abs(a.len-s))>.48||Math.min(Math.abs(t),Math.abs(b.len-t))>.48)continue
   const p=along(a.a,a.d,s)
   mark(p,'corner')
   corners.push({p,i,j})
  }else if(Math.abs(den)<.15&&Math.abs(cross(delta,a.d))<.2){
   // A person-width break between two supported, aligned runs is a possible door.
   const edge=[[a.a,b.a],[a.a,b.b],[a.b,b.a],[a.b,b.b]].sort((u,v)=>dist(...u)-dist(...v))[0]
   const gap=dist(...edge)
   if(gap>=.72&&gap<=1.42)mark({x:(edge[0].x+edge[1].x)/2,y:(edge[0].y+edge[1].y)/2},'door')
  }
 }
 for(let i=0;i<lines.length;i++){
  const line=lines[i]
  if(line.len>2.5)continue
  const ends=corners.filter(c=>c.i===i||c.j===i)
  if(ends.length!==2||dist(ends[0].p,ends[1].p)<1.05)continue
  const outward=ends.map(c=>{
   const l=lines[c.i===i?c.j:c.i]
   return cross(line.d,sub(dist(l.a,c.p)>dist(l.b,c.p)?l.a:l.b,c.p))
  })
  if(outward[0]*outward[1]>0)mark(along(line.a,line.d,line.len/2),'nook')
 }
 return {walls:lines.map(({a,b})=>({x1:a.x,y1:a.y,x2:b.x,y2:b.y})),spots}
}

// Re-recognize previously seen views using landmarks distributed across the frame.
// A visual match at the same pixels can cancel small, slow gyro bias. It cannot
// distinguish a translated viewpoint against a flat wall, so corrections are bounded.
function relocalize(views,frame){
 let best=null
 for(const key of views){
  const gap=dist(key,frame)
  if(gap>1.35||Math.cos(frame.yaw-key.yaw)<.992||Math.abs(frame.pitch-key.pitch)>2)continue
  const pairs=match(key.feats,frame.feats).filter(({p,q})=>Math.hypot(p.xp-q.xp,p.yp-q.yp)<1.9)
  if(pairs.length<Math.max(12,Math.min(key.feats.length,frame.feats.length)*.44))continue
  const xs=pairs.map(({p})=>p.xp),ys=pairs.map(({p})=>p.yp)
  if(Math.max(...xs)-Math.min(...xs)<32||Math.max(...ys)-Math.min(...ys)<44)continue
  // Compass angles increase clockwise from +Y. The current ray crossed
  // with the saved ray gives the signed heading error, including across 0°.
  const moves=pairs.map(({p,q})=>Math.atan2(cross(q,p),dot(p,q))/rad).sort((a,b)=>a-b)
  const drift=moves[moves.length>>1]
  if(Math.abs(drift)>6||moves[Math.floor(.8*moves.length)]-moves[Math.floor(.2*moves.length)]>.72)continue
  if(!best||pairs.length>best.count)best={drift,key,gap,count:pairs.length}
 }
 return best
}

export class Survey{
 constructor(){
  this.x=0;this.y=0;this.points=[];this.walls=[];this.spots=[];this.path=[{x:0,y:0}]
  this.sectors=new Set();this.quality={features:0,matches:0,triangulated:0,confirmed:0,coverage:0}
  this.visualAt=-Infinity;this.visualCredit=0
  this.views=[];this.prevHeading=null;this.lastPan=-Infinity;this.lastStep=-Infinity
  this.keys=[];this.last=-Infinity;this.steps=null;this.map=[];this.id=0
 }
 sample(video,now,w,h,heading,pitch,stepsTotal,correctYaw){
  if(![now,w,h,heading,pitch,stepsTotal].every(Number.isFinite)||w<=0||h<=0)return
  const yaw=heading*rad,steps=Math.max(0,Math.floor(stepsTotal))
  if(this.prevHeading!==null){
   const change=Math.abs(Math.atan2(Math.sin(yaw-this.prevHeading),Math.cos(yaw-this.prevHeading)))/rad
   if(change>1.6||Math.abs(pitch-this.prevPitch)>1.6)this.lastPan=now
  }
  this.prevHeading=yaw;this.prevPitch=pitch
  const delta=steps-(this.steps??steps)
  this.steps=steps
  if(now-this.visualAt>720)this.visualCredit=0
  // Turning and tilting in place do not translate the observer. Short strides
  // during a sharp turn are ignored until the camera has a stable bearing.
  if(delta>0&&now-this.lastPan>210){
   this.lastStep=now
   const amount=Math.max(0,.53*Math.min(delta,4)-this.visualCredit)
   this.visualCredit=0
   const p=along(this,direction(yaw),amount)
   this.x=p.x;this.y=p.y
   this.path.push(p)
   if(this.path.length>160)this.path.shift()
   this.path=this.path.filter(p=>dist(p,this)<14)
  }
  // Take more keyframes during the short co-op sweep. Return to normal
  // sampling once the landmark is locked. Matching thresholds stay fixed.
  const scanning=this.levelScan&&this.levelTracking&&!this.levelAnchor
  if(!video||video.readyState<2||!(video.videoWidth&&video.videoHeight)||now-this.last<(scanning?150:260)||Math.abs(pitch)>54)return
  const prior=this.keys.at(-1)
  const steady=prior&&steps===prior.steps&&Math.cos(prior.yaw-yaw)>.9995&&Math.abs(pitch-prior.pitch)<1.75
  if(steady&&now-this.last<(scanning?265:420))return
  this.last=now
  const width=Math.max(48,Math.round(192*w/Math.max(w,h))),height=Math.max(48,Math.round(192*h/Math.max(w,h)))
  const vw=video.videoWidth,vh=video.videoHeight,scale=Math.max(width/vw,height/vh)
  const cw=width/scale,ch=height/scale
  const f=.74*Math.max(vw,vh)*scale
  if(!this.ctx){
   const c=document.createElement('canvas')
   this.ctx=c.getContext('2d',{willReadFrequently:true})
   if(!this.ctx)return
  }
  const ctx=this.ctx
  if(ctx.canvas.width!==width||ctx.canvas.height!==height){ctx.canvas.width=width;ctx.canvas.height=height}
  const g=new Uint8Array(width*height)
  try{
   ctx.drawImage(video,(vw-cw)/2,(vh-ch)/2,cw,ch,0,0,width,height)
   const rgba=ctx.getImageData(0,0,width,height).data
   for(let i=0;i<g.length;i++)g[i]=(rgba[4*i]+2*rgba[4*i+1]+rgba[4*i+2])>>2
  }catch{return}finally{ctx.clearRect(0,0,width,height)}
  const feats=features(g,width,height,f,yaw,pitch*rad)
  const q=this.quality
  q.features=feats.length;q.matches=0;q.triangulated=0
  if(feats.length<4)return
  this.sectors.add(Math.floor(((heading%360+360)%360)/15))
  q.coverage=this.sectors.size*15
  const observed={...xy(this),steps,yaw,pitch,feats}
  if(feats.length>=12&&now-this.lastPan>225){
   const fix=now-this.lastStep>650&&relocalize(this.views,observed)
   if(fix){
    const {key,gap,drift}=fix
    if(Math.abs(drift)>.35&&gap<.28&&typeof correctYaw==='function')
     correctYaw(clamp(-drift*.28,-.42,.42))
    if(gap>.015&&steps!==key.steps){
     const amount=Math.min(.18,.06/gap)
     this.x+=(key.x-this.x)*amount;this.y+=(key.y-this.y)*amount
     this.path[this.path.length-1]=xy(this)
    }
    if(steady)return
   }else if(!this.views.some(a=>dist(a,this)<.75&&Math.cos(a.yaw-yaw)>.955)){
    this.views.push(observed)
    if(this.views.length>30)this.views.splice(1,1)
   }
  }
  let tracked=null
  if(steady){
   if(now-this.lastPan<350)return
   // No new step. Accept a small baseline only when independent tracks agree
   // on translation after rotation compensation. Pure panning has no depth.
   tracked=match(prior.feats,feats)
   q.matches=tracked.length
   const d=motion(tracked)
   if(!d)return
   const angles=tracked.map(m=>Math.abs(cross(m.p,m.q))).sort((a,b)=>a-b)
   const parallax=angles[angles.length>>1]
   if(parallax<.064)return
   // Without a stride or depth sensor use an explicitly approximate scale.
   const amount=clamp(3.3*parallax,.37,.55)
   const pos=along(prior,d,amount)
   const reliable=tracked.filter(m=>locate(prior,pos,m.p,m.q))
   if(reliable.length<Math.max(8,tracked.length*.65))return
   // Objects moving through a narrow patch (a hand or person) do not move the map.
   const columns=reliable.map(m=>m.p.xp),rows=reliable.map(m=>m.p.yp)
   if(Math.max(...columns)-Math.min(...columns)<width*.34||
      Math.max(...rows)-Math.min(...rows)<height*.32)return
   this.x=pos.x;this.y=pos.y
   this.visualCredit=amount;this.visualAt=now
   this.path.push(pos)
   this.path=this.path.filter(p=>dist(p,this)<14).slice(-160)
  }
  const frame={...xy(this),steps,yaw,pitch,feats,id:++this.id}
  const candidates=this.keys.filter(a=>dist(frame,a)>.35&&dist(frame,a)<2.85&&Math.cos(a.yaw-yaw)>.65&&Math.abs(a.pitch-pitch)<25)
   .sort((a,b)=>Math.abs(dist(frame,a)-.93)-Math.abs(dist(frame,b)-.93)).slice(0,3)
  if(prior&&candidates.includes(prior))candidates.unshift(...candidates.splice(candidates.indexOf(prior),1))
  let changed=false
  for(const key of candidates){
   const pairs=key===prior&&tracked?tracked:match(key.feats,feats)
   q.matches=Math.max(q.matches,pairs.length)
   if(pairs.length<4)continue
   if(key===prior&&now-this.lastPan>240&&dist(key,frame)>.32&&now-this.visualAt>720&&steps>key.steps&&steps-key.steps<=3&&Math.cos(yaw-key.yaw)>.95){
    const d=motion(pairs)
    if(d){
     const pos=along(key,d,(steps-key.steps)*.53)
     this.x=frame.x=pos.x;this.y=frame.y=pos.y
     this.path[this.path.length-1]=pos
    }
   }
   const hits=pairs.map(({p,q})=>locate(key,frame,p,q)).filter(Boolean)
   if(hits.length<4||hits.length<pairs.length*.25)continue
   q.triangulated+=hits.length
   for(const hit of hits){
    const near=this.map.find(p=>dist(hit,p)<.18)
    if(!near)this.map.push({...hit,n:1,seen:frame.id})
    else if(near.seen!==frame.id){
     const k=1/Math.min(7,++near.n)
     near.x+=(hit.x-near.x)*k;near.y+=(hit.y-near.y)*k;near.seen=frame.id
    }
   }
   changed=true
  }
  this.keys.push(frame)
  if(this.keys.length>16)this.keys.shift()
  const count=this.map.length
  this.map=this.map.filter(p=>dist(p,this)<11&&frame.id-p.seen<75)
   .sort((a,b)=>Math.min(b.n,5)-Math.min(a.n,5)||b.seen-a.seen).slice(0,170)
  if(changed||count!==this.map.length){
   this.points=this.map.map(xy)
   const supported=this.map.filter(p=>p.n>=2)
   q.confirmed=supported.length
   const map=geometry(supported)
   this.walls=map.walls;this.spots=map.spots
  }
 }
}
