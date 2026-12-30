// Shared articulated model. Bind coordinates are in the 1086 x 1448 paint atlas,
// Y down, +Z toward the lens. The two registered front skins only change material.
// Joint parent, pivot, then all volumes rigidly attached to this joint.
const joints=[
 [-1,463,742,0,[[454,770,0,395,355,306,-.36],[493,562,0,302,223,229,-.14]]],
 [0,544,442,54,[[547,276,88,226,224,207,-.23],[524,353,199,158,117,103,-.23],
   [347,175,46,103,108,72,-.52],[698,116,53,123,125,75,.46]]],
 [0,377,473,7,[[296,453,15,142,102,99,-.39]]],
 [2,213,467,60,[[287,396,123,150,109,127,-.66]]],
 [0,683,484,28,[[770,550,61,188,127,127,.68]]],
 [4,855,626,107,[[850,709,150,109,166,109,.31],[809,787,183,103,89,86,-.2]]],
 [5,805,823,204,[[823,844,219,48,133,48,-.57],[926,1038,216,58,208,13,-.57]]],
 [0,258,990,-41,[[231,1071,-47,110,159,97,.48]]],
 [7,190,1148,-26,[[202,1174,-2,113,92,102,-.71]]],
 [0,555,966,0,[[533,1103,2,115,195,117,.43]]],
 [9,478,1229,6,[[457,1288,50,121,103,128,-.68]]]
]
export function buildRig(){
 const vertices=[],indices=[],ranges=[],cols=28,rows=18
 for(const [parent,x,y,z,volumes] of joints){
  const start=indices.length
  for(const [cx,cy,cz,rx,ry,rz,angle] of volumes){
   const base=vertices.length/6,c=Math.cos(angle),s=Math.sin(angle)
   for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
    const a=i*Math.PI/rows,b=2*Math.PI*j/cols
    const u=Math.sin(a)*Math.cos(b),v=Math.cos(a),w=Math.sin(a)*Math.sin(b)
    vertices.push(cx+c*u*rx-s*v*ry,cy+s*u*rx+c*v*ry,cz+w*rz,
      (c*u/rx-s*v/ry)*100,(s*u/rx+c*v/ry)*100,w/rz*100)
    if(i&&j){
     const k=base+i*(cols+1)+j
     indices.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1)
    }
   }
  }
  ranges.push({parent,x,y,z,start,count:indices.length-start})
 }
 return {v:new Float32Array(vertices),i:new Uint16Array(indices),ranges}
}
// Child pivots inherit the complete parent transform. A held blade never slips
// independently of the paw, and toe follow-through trails the shin.
function pivot(parent,x,y,z,rx,ry,rz){
 const c=Math.cos(rx),s=Math.sin(rx),C=Math.cos(ry),S=Math.sin(ry),a=Math.cos(rz),b=Math.sin(rz)
 const m=new Float32Array([a*C,b*C,-S,0, a*S*s-b*c,b*S*s+a*c,C*s,0, a*S*c+b*s,b*S*c-a*s,C*c,0,0,0,0,1])
 for(let j=0;j<3;j++)m[12+j]=[x,y,z][j]-m[j]*x-m[4+j]*y-m[8+j]*z
 if(!parent)return m
 const r=new Float32Array(16)
 for(let j=0;j<16;j+=4)for(let k=0;k<4;k++)
  r[j+k]=parent[k]*m[j]+parent[k+4]*m[j+1]+parent[k+8]*m[j+2]+parent[k+12]*m[j+3]
 return r
}
export function poseRig(ranges,p){
 const t=p.motionTime,d=p.move,s=f=>Math.sin(f)*d,w=p.warn*d,lash=s(p.pulse*Math.PI)
 const swing=s(t*2.12-.7),recoil=p.hitFlash*d
 const angles=[
  [.028*swing-.036*recoil,.092*s(1.14*t)+(p.examine||0),.034*s(1.32*t)+.075*w-.025*lash],
  [.065*s(2.12*t+.24)-.12*w,.087*s(1.53*t),.055*s(1.68*t)+.09*w],
  [.03*swing,0,.044*s(t*1.6)+.06*w],
  [.12*s(2.12*t),-.06*w,.074*s(2.12*t-.3)],
  [-.035*swing,.025*swing,.048*s(1.45*t)+.105*w],
  [.082*swing,-.03*swing,.11*w-.095*lash+.055*s(1.45*t-.8)],
  [0,0,.04*s(1.45*t-1.1)+.035*w],
  [.13*swing,0,.058*s(t*1.76)],
  [.10*s(2.12*t-1.16),0,.061*swing],
  [-.13*swing,0,-.057*s(t*1.76)],
  [-.11*s(2.12*t-1.16),0,-.072*swing]
 ]
 const matrices=[]
 ranges.forEach(({parent,x,y,z},i)=>matrices.push(pivot(matrices[parent],x,y,z,...angles[i])))
 return matrices
}
const vertex=`
attribute vec3 pos,norm;
uniform mat4 bone;
uniform vec4 framing;
uniform vec2 scale;
varying vec2 uv;
varying vec3 normal;
void main(){
 uv=pos.xy/vec2(1086.,1448.);
 vec3 q=(bone*vec4(pos,1.)).xyz;
 normal=mat3(bone)*norm;
 vec2 offset=(q.xy-vec2(504.,702.))/1448.;
 vec2 delta=mat2(framing.z,framing.w,-framing.w,framing.z)*offset;
 gl_Position=vec4(framing.xy+delta*scale,-q.z/800.,1.);
}`
const fragment=`
precision mediump float;
uniform sampler2D fur,metal;
uniform float shell,fade,hit,stun,heat,alpha;
varying vec2 uv;
varying vec3 normal;
void main(){
 if(uv.x<.0||uv.x>1.||uv.y<.0||uv.y>1.)discard;
 vec4 a=texture2D(fur,uv),b=texture2D(metal,uv);
 float cut=smoothstep(-.05,.05,shell*1.3-.1-uv.y+.015*sin(uv.x*61.));
 vec4 c=mix(a,b,cut);
 if(c.a<.035)discard;
 vec3 n=normalize(normal);
 float rim=pow(1.-abs(n.z),2.);
 float shine=pow(max(0.,dot(n,normalize(vec3(-.54,-.51,1.)))),14.);
 vec3 color=c.rgb*(.95+.12*max(0.,n.z))+.16*cut*shine;
 color+=vec3(.08,.85,1.)*(.28*rim+.18*hit+.26*stun);
 color+=vec3(1.,.24,.03)*heat*(.15+.48*rim);
 color+=vec3(.6,1.,1.)*max(0.,1.-abs(shell*1.3-.1-uv.y)*25.);
 float visibility=.76+cut*.09+.18*(1.-smoothstep(.23,.43,uv.y))-.18*smoothstep(.61,1.,uv.y);
 gl_FragColor=vec4(color,c.a*visibility*fade*alpha);
}`
export class Shell{
 constructor(gl,images){
  this.gl=gl;this.images=images
  if(!gl)return
  this.rig=buildRig()
  const prog=this.prog=gl.createProgram()
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
   const shader=gl.createShader(type)
   gl.shaderSource(shader,src);gl.compileShader(shader)
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
   gl.attachShader(prog,shader);gl.deleteShader(shader)
  }
  gl.linkProgram(prog)
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
  this.u={}
  for(const key of 'bone framing scale fur metal shell fade hit stun heat alpha'.split(' '))this.u[key]=gl.getUniformLocation(prog,key)
  const buffer=(target,data)=>{
   const b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);return b
  }
  this.v=buffer(gl.ARRAY_BUFFER,this.rig.v)
  this.i=buffer(gl.ELEMENT_ARRAY_BUFFER,this.rig.i)
  this.attrs=['pos','norm'].map(key=>gl.getAttribLocation(prog,key))
  // WebGL 1 mipmaps require power-of-two backing. UVs keep the painted aspect.
  const atlas=document.createElement('canvas')
  atlas.width=atlas.height=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),1024)
  const ctx=atlas.getContext('2d')
  ctx.imageSmoothingQuality='high'
  this.textures=images.map(img=>{
   ctx.clearRect(0,0,atlas.width,atlas.height)
   ctx.drawImage(img,0,0,atlas.width,atlas.height)
   const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas)
   gl.generateMipmap(gl.TEXTURE_2D)
   return tex
  })
 }
 render(p,w,h,hit){
  const gl=this.gl,u=this.u
  gl.useProgram(this.prog)
  gl.bindBuffer(gl.ARRAY_BUFFER,this.v);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.i)
  this.attrs.forEach((id,i)=>{gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,3,gl.FLOAT,false,24,i*12)})
  this.textures.forEach((tex,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex)})
  gl.uniform1i(u.fur,0);gl.uniform1i(u.metal,1);gl.activeTexture(gl.TEXTURE0)
  gl.uniform4f(u.framing,p.x*2/w-1,1-p.y*2/h,Math.cos(p.spin),Math.sin(p.spin))
  gl.uniform2f(u.scale,2*p.size/w,-2*p.size/h)
  gl.uniform1f(u.shell,p.skin?p.mix:0);gl.uniform1f(u.fade,p.fade)
  gl.uniform1f(u.hit,+hit);gl.uniform1f(u.stun,+p.stun)
  gl.uniform1f(u.heat,p.warn+p.pulse);gl.uniform1f(u.alpha,1-p.sink*.5)
  const poses=poseRig(this.rig.ranges,p)
  this.rig.ranges.forEach(({count,start},i)=>{
   gl.uniformMatrix4fv(u.bone,false,poses[i]);gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,start*2)
  })
  this.attrs.forEach(id=>gl.disableVertexAttribArray(id))
 }
 // Preserve the registered artwork and capture effects on non-WebGL devices.
 fallback(c,p,w,h,dpr){
  c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h)
  if(p.size<2)return
  c.save();c.translate(p.x,p.y);c.rotate(p.spin)
  const draw=(i,amount)=>{
   c.globalAlpha=amount*p.fade*(i?.88:.8)*(1-p.sink*.5)
   c.drawImage(this.images[i],-p.size*504/1448,-p.size*702/1448,p.size*.75,p.size)
  }
  if(p.mix<1)draw(0,1-p.mix)
  draw(p.skin,p.mix)
  c.restore()
 }
}
