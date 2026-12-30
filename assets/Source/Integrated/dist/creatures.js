import {sculpt} from './sculpt.js'
import {roster,material,FINAL} from './roster.js'

// Mesh and program caches live for a single renderer. The king is the only
// mesh whose shape changes per hunt. Reuse its buffers on the next seed.
export class Bestiary{
 constructor(){this.meshes=new Map()}
 get(index,seed){
  const old=this.meshes.get(index)
  if(old&&(index!==FINAL||old.seed===seed))return old
  const mesh=sculpt(roster[index].id,seed)
  mesh.seed=seed
  this.meshes.set(index,mesh)
  return mesh
 }
 bind(gl,mesh){
  if(!this.vbo){this.vbo=gl.createBuffer();this.ibo=gl.createBuffer()}
  gl.bindBuffer(gl.ARRAY_BUFFER,this.vbo)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.ibo)
  if(this.active===mesh)return
  gl.bufferData(gl.ARRAY_BUFFER,mesh.v,gl.STATIC_DRAW)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.i,gl.STATIC_DRAW)
  this.active=mesh
 }
}
// Make a real, isolated render and read it back before allowing a spawn.
// WebGL uses a 144px framebuffer, never the currently visible play surface.
export function proof(model,seed){
 if(model.lost)return false
 const gl=model.gl,n=144,p={species:FINAL,skin:material(FINAL,seed),design:seed,size:n*.83,
  x:n*.5,y:n*.5,stun:false,clip:0,time:.32,spin:.12,sink:0,side:1,variant:0}
 let data
 if(gl){
  const fb=gl.createFramebuffer(),tex=gl.createTexture(),depth=gl.createRenderbuffer()
  const prevTex=gl.getParameter(gl.TEXTURE_BINDING_2D)
  try{
   gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
   gl.bindTexture(gl.TEXTURE_2D,tex)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0)
   gl.bindTexture(gl.TEXTURE_2D,prevTex)
   gl.bindRenderbuffer(gl.RENDERBUFFER,depth)
   gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,n,n)
   gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth)
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return false
   model.render(p,n,n,1,false,n)
   data=new Uint8Array(n*n*4)
   gl.readPixels(0,0,n,n,gl.RGBA,gl.UNSIGNED_BYTE,data)
  }finally{
   gl.bindTexture(gl.TEXTURE_2D,prevTex);gl.bindFramebuffer(gl.FRAMEBUFFER,null)
   gl.bindRenderbuffer(gl.RENDERBUFFER,null);gl.deleteTexture(tex);gl.deleteRenderbuffer(depth);gl.deleteFramebuffer(fb)
   gl.viewport(0,0,model.canvas.width,model.canvas.height)
  }
 }else{
  const tile=document.createElement('canvas');tile.width=tile.height=n
  const c=tile.getContext('2d')
  paint(c,p,model.book.get(FINAL,seed))
  data=c.getImageData(0,0,n,n).data
 }
 let covered=0
 for(let k=3;k<data.length;k+=4)if(data[k]>80)covered++
 return covered>n*n*.065
}
// Canvas fallback for software-only devices. Same triangles and pivot groups.
export function paint(c,p,mesh){
 const {v,i}=mesh,pts=[],faces=[],co=Math.cos(p.spin),si=Math.sin(p.spin),t=p.time
 const rgb=p.skin.tint.map(x=>x*255),hot=p.stun?[92,241,255]:rgb
 const palette=[hot,[218,185,147],[17,6,13],[255,214,103],[85,96,118],hot,hot,[255,243,218],hot]
 for(let k=0;k<v.length;k+=7){
  let x=v[k],y=v[k+1],z=v[k+2],tag=-v[k+6]-10,part=Math.floor(tag/10)
  const a=p.attack||0
  if(part===1)y-=.028*(1+Math.sin(t*3))+.1*a
  if(part===2){z+=.19*a+.048*Math.cos(t*3+x);y+=.048*Math.sin(t*3+x*4)}
  if(part===3)z+=Math.abs(x)*.23*Math.sin(t*4)
  if(part===4)x+=.039*Math.sin(t*2+y*3)
  if(part===5)x+=.057*Math.cos(t*3+y*4)
  const d=z*co-x*si,f=p.size*2/(4-d)
  const light=.27+Math.max(0,-.47*v[k+3]+.63*v[k+4]+.56*v[k+5])
  pts.push([p.x+f*(x*co+z*si),p.y-y*f,d,light,tag%10])
 }
 for(let k=0;k<i.length;k+=3){
  const a=pts[i[k]],b=pts[i[k+1]],d=pts[i[k+2]]
  faces.push([a,b,d,a[2]+b[2]+d[2]])
 }
 c.lineWidth=.55
 for(const [a,b,d] of faces.sort((a,b)=>a[3]-b[3])){
  const m=a[4],l=m===3||m===5?1.35:(a[3]+b[3]+d[3])/3*(m===6||m===8?.46:1)
  c.fillStyle=c.strokeStyle='rgb('+palette[m].map(n=>Math.floor(n*l)).join(',')+')'
  c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.lineTo(d[0],d[1]);c.closePath();c.fill();c.stroke()
 }
}
