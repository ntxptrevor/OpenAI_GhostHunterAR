import {sculpt} from './evolution.js'
// Packed Meshy vertices: position, smooth normal, baked sky visibility. Y up. Eye mask in model space.
const vert=`
attribute vec3 position,normal;
attribute float ao;
uniform vec2 res,center;
uniform float size,t,spin,stun,sink,boss,roll,nod,headScale,form,bite;
uniform vec2 head,shoulder,hip;
varying vec3 n,local;
varying float oc;
void main(){
 vec3 p=position;
 local=p;
 if(ao<0.||ao>12.){
  oc=ao;
  float howl=smoothstep(.0,.94,.5+.5*sin(t*3.8))*(1.-stun);
  float jaw=(1.-smoothstep(-.40,-.26,p.y))*smoothstep(.10,.35,p.z);
  p.y-=jaw*(.029+.09*howl);
  if(form>7.5){
   p.y-=jaw*(.068+.25*bite);
   if(ao==20.)p.x+=.057*sin(t*4.+p.y*7.+p.z*13.)*max(0.,.55-p.y);
   p.x*=1.-sink*.5;
  }
  float s=sin(spin),c=cos(spin);
  mat2 ry=mat2(c,-s,s,c);
  mat2 rx=mat2(cos(nod),sin(nod),-sin(nod),cos(nod));
  mat2 rz=mat2(cos(roll),-sin(roll),sin(roll),cos(roll));
  p.yz=rx*p.yz;p.xz=ry*p.xz;p.xy=rz*p.xy;
  n=normal;n.yz=rx*n.yz;n.xz=ry*n.xz;n.xy=rz*n.xy;
  float d=5.6-p.z;
  vec2 f=head+vec2(p.x,-p.y)*headScale*5.6/d;
  gl_Position=vec4((f/res*2.-1.)*vec2(1.,-1.)*d,-p.z,d);
  return;
 }
 if(boss>.5){
  // Plate and mantle track the spine. The twin horns follow the head about
  // its own pivot rather than orbiting the center of the screen.
  oc=ao;n=normal;
  float crown=smoothstep(1.305,1.49,p.y)*smoothstep(.045,.21,p.z);
  float cape=(1.-smoothstep(.05,1.02,p.y))*(1.-smoothstep(-.06,.18,p.z));
  p.x+=cape*.033*sin(2.8*t+4.2*p.y+3.*p.z);
  p.z+=cape*.056*cos(1.85*t+4.*p.y+5.*p.x);
  float yaw=spin*mix(.16,.96,crown)+sink*4.;
  float tilt=nod*crown,lean=roll*crown;
  mat2 ry=mat2(cos(yaw),-sin(yaw),sin(yaw),cos(yaw));
  mat2 rx=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt));
  mat2 rz=mat2(cos(lean),-sin(lean),sin(lean),cos(lean));
  p-=vec3(0.,1.451,.25*crown);
  p.yz=rx*p.yz;p.xz=ry*p.xz;p.xy=rz*p.xy;
  n.yz=rx*n.yz;n.xz=ry*n.xz;n.xy=rz*n.xy;
  float d=5.6-p.z;
  float k=smoothstep(.77,1.34,local.y);
  vec2 spine=mix(hip,shoulder,k);
  float bodyY=head.y-p.y*size*.55+size*.061*(1.-smoothstep(1.06,1.45,local.y));
  vec2 body=vec2(spine.x+p.x*size*.61*5.6/d, bodyY);
  vec2 mask=head+vec2(p.x,-p.y)*size*.53*5.6/d;
  vec2 v=mix(body,mask,crown);
  gl_Position=vec4((v/res*2.-1.)*vec2(1.,-1.)*d,-p.z,d);
  return;
 }
 if(form>7.5){
  oc=ao;
  float outboard=smoothstep(.34,.96,abs(p.x));
  float cloth=1.-smoothstep(.04,1.06,p.y);
  float wind=sin(t*2.3+p.y*3.1+p.x*2.);
  p.x+=.064*cloth*wind+.028*outboard*cos(t*2.1+p.y*3.9);
  p.y+=outboard*(.036*wind+.056*bite);
  p.z+=outboard*(.08*sin(t*2.21+abs(p.x)*4.)+.119*bite);
  if(ao==8.)p.x+=.042*sin(t*3.2+p.y*7.+p.z*13.);
  float yaw=spin+sink*3.*(1.-p.y);
  mat2 turn=mat2(cos(yaw),-sin(yaw),sin(yaw),cos(yaw));
  p.xz=turn*p.xz;n=normal;n.xz=turn*n.xz;
  p.x*=1.-sink*.56;
  float d=5.6-p.z;
  vec2 v=center+vec2(p.x,1.-p.y)*size*.5*5.6/d;
  gl_Position=vec4((v/res*2.-1.)*vec2(1.,-1.)*d,-p.z,d);
  return;
 }
 if(form==2.&&ao>1.){
  float jaws=step(1.16,p.y)*(1.-smoothstep(1.44,1.68,p.y))*(1.-smoothstep(.28,.33,abs(p.x)));
  p.y+=(p.y-1.567)*(.16+.71*bite)*jaws;
  float fingers=smoothstep(.41,.54,abs(p.x))*(1.-smoothstep(.52,1.16,p.y));
  p.z+=fingers*.431*bite;
  p.y+=fingers*.367*bite;
 }
 float skirt=1.-smoothstep(0.,1.29,p.y);
 float arm=smoothstep(.20,.45,abs(p.x))*smoothstep(.56,1.23,p.y);
 float wave=sin(3.6*t+5.*p.y+4.*p.z);
 p.x+=skirt*(.15*wave+.05*cos(8.*p.y+1.8*t))+arm*.025*sin(4.*t);
 p.z+=.09*skirt*cos(3.*t+4.*p.y)+arm*.09*sin(t*3.+p.x*6.);
 p.y+=.085*arm*sin(2.7*t+p.x*7.)+.014*wave*skirt;
 p.y-=1.;
 if(form<.5)p.x-=.035;
 p.x*=1.09+.07*cos(t*2.3)*skirt;
 float mask=smoothstep(.37,.58,p.y);
 float bend=boss*roll*mask;
 mat2 tilt=mat2(cos(bend),-sin(bend),sin(bend),cos(bend));
 p.x*=1.+boss*.21*mask;
 p.xy=tilt*(p.xy-vec2(0.,.62))+vec2(0.,.62);
 float turn=spin*mix(1.,.25+.75*mask,boss)+sink*4.*(1.-p.y);
 mat2 rot=mat2(cos(turn),-sin(turn),sin(turn),cos(turn));
 p.xz=rot*p.xz;
 n=normal;n.xy=tilt*n.xy;n.xz=rot*n.xz;oc=ao;
 p.x*=1.-sink*.65;
 float dist=4.0-p.z;
 vec2 view=center+vec2(p.x,-p.y)*size*.5*4./dist;
 gl_Position=vec4((view/res*2.-1.)*vec2(1.,-1.)*dist,-p.z,dist);
}`
const frag=`
precision highp float;
varying vec3 n,local;
varying float oc;
uniform vec3 hue,accent;uniform float boss,form,pattern;uniform sampler2D armor;
uniform float stun,t,clip,side,density,hit;
void main(){
 if(clip>0. && (gl_FragCoord.x/density-clip)*side<0.) discard;
 vec3 N=normalize(n);
 float rim=pow(max(0.,1.-abs(N.z)),2.3);
 float lam=max(0.,dot(N,normalize(vec3(-.55,.72,.24))));
 float fill=max(0.,dot(N,normalize(vec3(.7,.2,.45))));
 if(form>.5&&oc>=0.){
  float m=oc>12.?oc-12.:oc;
  float a=clamp(m,.04,1.);
  vec3 tint=mix(hue,vec3(.15,.81,1.),stun);
  vec3 glow=mix(accent,vec3(.25,.95,1.),stun);
  float edge=pow(max(0.,dot(N,normalize(vec3(-.52,.47,.69)))),22.);
  float light=(.136+.89*lam+.35*fill)*a;
  float fiber=.91+.051*sin(local.x*421.+local.y*116.)+.039*sin(local.z*277.);
  float wave=local.y+local.z*.21+.027*sin(local.x*38.+pattern);
  float pulse=.79+.21*sin(3.1*t+wave*4.);
  vec3 c=tint*(.04+light*.86+rim*.73)*fiber+edge*.39;
  if(m<1.5){
   vec3 q=local;
   float face=(1.-smoothstep(.075,.157,length((q.xy-vec2(0.,1.606))*vec2(1.21,.75))))*step(-.03,q.z);
   if(form==1.){
    float frost=pow(abs(sin(wave*31.+7.*abs(q.x))),17.);
    c+=glow*(.17*frost+.18*rim)*a;
    c+=vec3(.79,.82,.81)*face*(.17+.93*lam+.62*fill)*sqrt(a);
    vec2 e=vec2(abs(q.x)-.041,q.y-1.635);
    c+=step(-.01,q.z)*vec3(1.,.34,.04)*2.4*exp(-length(e)*76.);
   }else if(form==2.){
    c*=.49+.22*sin(q.x*131.+sin(q.y*23.))+.24*cos(wave*54.);
   }else if(form==3.){
    float seam=smoothstep(.85,.94,abs(cos(19.*q.x+2.*sin(q.y*5.))));
    c=mix(c,vec3(.99,.86,.78)*light,seam*.63);
   }else if(form==4.||form==6.){
    float scale=pow(abs(sin(57.*wave)*sin(q.x*49.)),3.);
    c=c*.32+glow*(.39*scale+rim*.69)*a+vec3(.73,.79,.84)*edge;
   }else if(form<7.5){
    float stripes=pow(abs(cos(32.*wave+abs(q.x)*14.)),19.);
    c+=glow*stripes*.38*pulse;
   }else{
    vec3 armour=texture2D(armor,vec2(.5+q.x,1.-q.y*.49+q.z*.08)).rgb;
    float cracks=pow(abs(sin(23.*wave+sin(q.x*43.)+pattern)),31.);
    c=armour*light*1.63+c*.36+glow*(rim*.36+cracks*pulse*.81);
   }
  }else if(m<2.5)c=vec3(.97,.85,.66)*fiber*light+rim*tint*.39+edge*.37;
  else if(m<3.5)c=(vec3(.082,.072,.104)+tint*.12)*light+.71*edge+glow*rim*.45;
  else if(m<4.5)c=glow*(1.25+.58*pulse)+.16;
  else if(m<5.5)c=vec3(.91,.52,.15)*fiber*light+vec3(1.,.82,.41)*edge+glow*.18*rim;
  else if(m<6.5){
   float ridges=.65+.23*sin(94.*wave+sin(local.z*83.))+.12*cos(92.*local.x);
   c=c*ridges+glow*(edge*.43+rim*.31);
  }else if(m<7.5)c=vec3(.016,.005,.019)*light;
  else if(m<8.5)c=vec3(.82,.017,.024)*(light*.81+.36*rim)*fiber+vec3(1.,.27,.03)*edge;
  else if(m<9.5)c=mix(glow,vec3(1.),.94-.63*rim)*1.34;
  else if(m<10.5){
   float veins=pow(abs(sin(88.*wave+sin(local.x*39.))),23.);
   c=tint*(.13+.36*light)+glow*(.3*veins+.51*rim);
  }else c=tint*(.34+light)+glow*(rim*.7+edge)+.19;
  c+=vec3(.15,.72,.99)*(hit*.28+stun*.17);
  gl_FragColor=vec4(c,(m<1.5&&form<7.5)?.7+.3*smoothstep(.05,.8,local.y):1.);
  return;
 }
 if(oc<0.){
  float mat=floor(-oc);
  float ao=fract(-oc);
  vec3 fire=mix(vec3(1.,.115,.008),vec3(.09,.75,1.),stun);
  float spec=pow(max(0.,dot(N,normalize(vec3(-.46,.60,.68)))),24.);
  float pores=.91+.054*sin(133.*local.x+44.*local.z)*cos(91.*local.y)+.03*sin(290.*local.z);
  vec3 pigment=mat<1.5?vec3(.89,.815,.665):mat<2.5?vec3(.16,.145,.15):mat<3.5?vec3(.85,.49,.18):mat<4.5?vec3(.031,.01,.017):vec3(.94,.88,.77);
  vec3 lit=pigment*pores*(.10+1.02*lam+.34*fill)*pow(ao,1.35);
  lit+=spec*vec3(.95,.93,.83)*ao*(mat<1.5?.32:.87);
  lit+=rim*vec3(.43,.59,.83)*ao+fire*pow(max(0.,dot(N,normalize(vec3(.5,-.76,-.42)))),3.)*ao;
  float r=length(vec2(abs(local.x)-.19,(local.y-.12)*1.55));
  lit+=fire*.95*exp(-r*12.)*step(.23,local.z);
  if(mat>4.5&&mat<5.5)lit=fire*(2.5+.68*sin(t*4.))+.34;
  if(form>7.5){
   lit*=mix(vec3(.89),hue,.27);
   lit+=accent*rim*.4*ao;
   if(mat>4.5&&mat<5.5)lit=mix(accent,vec3(.2,.8,1.),stun)*1.62+.37;
  }
  gl_FragColor=vec4(lit+vec3(.11,.74,.98)*(stun*.25+hit*.18),1.);
  return;
 }
 // The captured player's own articulated gauntlets replace the floating claws.
 if(boss>.5 && local.z>-.06 && local.y<1.21 && abs(local.x)>.219)discard;
 if(boss>.5 && local.y<.54 && local.z>.02)discard;
 float a=pow(clamp(oc,0.,1.),1.45);
 float face=(1.-smoothstep(.08,.14,length((local.xy-vec2(.035,1.605))*vec2(1.4,.74))))*step(-.03,local.z);
 float fabric=.92+.05*sin(local.x*610.+local.y*45.)+.03*sin(local.y*900.);
 vec3 tint=mix(hue,vec3(.21,.86,1.),stun);
 vec3 c=tint*(.045+(.5*lam+.22*fill)*a*1.3+rim*(.3+.68*a));
 c+=vec3(.48,.63,.62)*pow(lam,4.)*a*.73;
 c+=vec3(.79,.82,.71)*face*(.13+.8*lam+.76*fill)*sqrt(a);
 c+=tint*.19*(1.-smoothstep(.15,.95,local.y));
 c*=fabric;
 if(boss>.5){
   vec2 uv=vec2(local.x*1.15+.5,1.-local.y*.49+local.z*.08);
   vec3 metal=texture2D(armor,uv).rgb;
   float molten=max(0.,metal.r-metal.g*1.25);
   vec3 plate=metal*(.53+1.15*lam+.67*fill)*(.4+.7*a)+vec3(1.,.22,.01)*(rim*.61+molten*1.8);
   vec3 bone=vec3(.56,.39,.22)*a*(.3+lam+fill*.47);
   float ridges=.9+.1*sin(local.y*120.+local.z*42.);
   c=mix(plate+c*.12+vec3(.16,.12,.07)*lam*a,bone*ridges+rim*.2,smoothstep(1.37,1.61,local.y));
   c+=vec3(1.,.42,.1)*pow(lam,8.)*.4*a;
 }
 vec2 eyes=vec2(abs(local.x-.035)-.041,local.y-1.635);
 if(boss>.5)eyes=vec2(abs(local.x)-.073,local.y-1.482);
 eyes.y-=eyes.x*.24;
 float ed=length(eyes*vec2(1.,1.55));
 vec3 fire=mix(vec3(1.,.24,.025),vec3(.3,1.,1.),stun);
 c+=step(-.01,local.z)*fire*(2.8*exp(-ed*105.)+.57*exp(-ed*38.))*(1.+.13*sin(5.*t));
 c+=vec3(.12,.66,.95)*(stun*.38+hit*.22)*(.85+.15*cos(t*19.+local.y*36.));
 gl_FragColor=vec4(c,min(1.,boss*.31+.67+.28*smoothstep(0.,.73,local.y)+rim*.06));
}`
export const hues=[[.31,.91,.96],[.69,.54,1],[.42,1,.7]]
export class Specter {
 constructor(canvas){this.canvas=canvas;this.meshes=new Map()}
 async load(){
  const read=async name=>{
   const r=await fetch(name)
   if(!r.ok)throw Error('Mesh load failed')
   const b=await r.arrayBuffer(),[nv,ni]=new Uint32Array(b,0,2)
   return {v:new Float32Array(b,8,nv*7),i:new Uint16Array(b,8+nv*28,ni)}
  }
  const [body,head,warden]=await Promise.all([read('wailer.bin'),read('diadem.bin'),read('warden.bin')])
  this.v=body.v;this.i=body.i;this.head=head
  const off=this.v.length/7
  this.warden=warden
  this.verts=new Float32Array(this.v.length+head.v.length+warden.v.length)
  this.verts.set(this.v);this.verts.set(head.v,this.v.length);this.verts.set(warden.v,this.v.length+head.v.length)
  if(this.verts.length/7>=65536)throw Error('Too many vertices')
  this.index=new Uint16Array(this.i.length+head.i.length+warden.i.length)
  this.index.set(this.i);this.index.set(head.i.map(i=>i+off),this.i.length)
  this.index.set(warden.i.map(i=>i+off+head.v.length/7),this.i.length+head.i.length)
  const gl=this.canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false})
  this.gl=gl
  this.plate=new Image();this.plate.src="iron.webp"
  await this.plate.decode().catch(()=>{})
  if(gl){
   this.setup()
   this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true})
   this.canvas.addEventListener('webglcontextrestored',()=>{this.setup();this.lost=false})
  }else this.software=this.canvas.getContext('2d')
 }
 setup(){
  const gl=this.gl,p=gl.createProgram()
  for(const [type,src] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
   const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s)
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
   gl.attachShader(p,s)
  }
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  gl.useProgram(p)
  this.attributes=[['position',3,0],['normal',3,12],['ao',1,24]].map(([a,c,o])=>[gl.getAttribLocation(p,a),c,o])
  this.meshes.clear()
  this.defaultMesh={v:this.verts,i:this.index}
  this.active=null;this.bind(this.defaultMesh)
  this.u={}
  for(const name of 'res center size t spin stun sink hue clip side density hit boss roll armor nod head headScale shoulder hip form bite accent pattern'.split(' '))this.u[name]=gl.getUniformLocation(p,name)
  const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  if(this.plate.naturalWidth)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,this.plate)
  else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([90,68,61,255]))
  gl.uniform1i(this.u.armor,0)
  gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0)
 }
 bind(mesh){
  if(mesh===this.active)return
  const gl=this.gl,upload=!mesh.vbo
  if(upload){mesh.vbo=gl.createBuffer();mesh.ibo=gl.createBuffer()}
  gl.bindBuffer(gl.ARRAY_BUFFER,mesh.vbo)
  if(upload)gl.bufferData(gl.ARRAY_BUFFER,mesh.v,gl.STATIC_DRAW)
  for(const [i,c,o] of this.attributes){
   gl.enableVertexAttribArray(i)
   gl.vertexAttribPointer(i,c,gl.FLOAT,false,28,o)
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.ibo)
  if(upload)gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.i,gl.STATIC_DRAW)
  this.active=mesh
 }
 mesh(look){
  if(!look)return this.defaultMesh
  // Retain one prepared final form and one live opponent, even in long runs.
  const slot=look.final?'final':'field',old=this.meshes.get(slot)
  if(old?.seed===look.seed&&old.kind===look.kind)return old
  const mesh=sculpt(look,this)
  this.release(slot)
  mesh.seed=look.seed;mesh.kind=look.kind
  this.meshes.set(slot,mesh)
  return mesh
 }
 release(slot){
  const mesh=this.meshes.get(slot)
  if(mesh?.vbo){this.gl.deleteBuffer(mesh.vbo);this.gl.deleteBuffer(mesh.ibo)}
  if(this.active===mesh)this.active=null
  this.meshes.delete(slot)
 }
 warmup(look){
  if(!look?.final||this.lost)return false
  const n=224,pose={x:n/2,y:n/2,size:n*.785,look,spin:.04,time:1.15,bite:.5}
  const gl=this.gl
  let pixels
  if(gl){
   if(gl.isContextLost())return false
   const old=gl.getParameter(gl.FRAMEBUFFER_BINDING),viewport=gl.getParameter(gl.VIEWPORT)
   const last=gl.getParameter(gl.RENDERBUFFER_BINDING)
   const fb=gl.createFramebuffer(),color=gl.createRenderbuffer(),depth=gl.createRenderbuffer()
   try{
    if(!fb||!color||!depth)throw Error('Cannot create warmup framebuffer')
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
    for(const [buffer,format,place] of [[color,gl.RGBA4,gl.COLOR_ATTACHMENT0],[depth,gl.DEPTH_COMPONENT16,gl.DEPTH_ATTACHMENT]]){
     gl.bindRenderbuffer(gl.RENDERBUFFER,buffer)
     gl.renderbufferStorage(gl.RENDERBUFFER,format,n,n)
     gl.framebufferRenderbuffer(gl.FRAMEBUFFER,place,gl.RENDERBUFFER,buffer)
    }
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return false
    this.render(pose,n,n,1,false,n)
    pixels=new Uint8Array(n*n*4)
    // Readback forces all queued geometry, texture and draw work to complete.
    gl.readPixels(0,0,n,n,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
    if(gl.getError()!==gl.NO_ERROR||gl.isContextLost()){
     this.release('final')
     return false
    }
   }finally{
    gl.bindFramebuffer(gl.FRAMEBUFFER,old);gl.bindRenderbuffer(gl.RENDERBUFFER,last)
    gl.viewport(...viewport)
    gl.deleteRenderbuffer(depth);gl.deleteRenderbuffer(color);gl.deleteFramebuffer(fb)
   }
  }else{
   if(!this.software)return false
   const canvas=document.createElement('canvas')
   canvas.width=canvas.height=n
   const c=canvas.getContext('2d')
   this.cpu(pose,n,n,1,c)
   pixels=c.getImageData(0,0,n,n).data
  }
  let head=0,body=0,bright=0,left=0,right=0,eyes=0,filled=0
  for(let i=0;i<pixels.length;i+=4){
   if(pixels[i+3]<128)continue
   const x=(i/4)%n,row=Math.floor(i/4/n),y=gl?n-1-row:row
   filled++
   if(y<n*.34&&Math.abs(x-n/2)<n*.14){
    head++
    if(y>n*.19&&Math.min(pixels[i],pixels[i+1],pixels[i+2])>176)eyes++
   }
   if(y>n*.48&&y<n*.77)body++
   if(x<n*.303)left++
   if(x>n*.697)right++
   if(Math.max(pixels[i],pixels[i+1],pixels[i+2])>210)bright++
  }
  const valid=head>350&&body>850&&left>180&&right>180&&bright>20&&eyes>2&&filled<n*n*.7
  if(!valid)this.release('final')
  return valid
 }
 render(p,w,h,dpr,hit,offscreen=0){
  const gl=this.gl,u=this.u
  if(this.lost)return
  if(!gl){if(this.software)this.cpu(p,w,h,dpr);return}
  gl.viewport(0,0,offscreen||this.canvas.width,offscreen||this.canvas.height)
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  if(!p||p.size<2)return
  const look=p.boss?null:p.look,mesh=this.mesh(look)
  this.bind(mesh)
  gl.uniform2f(u.res,w,h);gl.uniform2f(u.center,p.x,p.y)
  gl.uniform3fv(u.hue,look?.hue||hues[p.variant]||hues[0])
  gl.uniform3fv(u.accent,look?.accent||hues[0])
  for(const [key,val] of Object.entries({size:p.size,t:p.time,spin:p.spin,stun:+p.stun,sink:p.sink,clip:p.clip,side:p.side,density:dpr,hit:+hit,boss:p.boss?1:0,roll:p.roll,form:look?.kind,bite:p.bite,pattern:(look?.seed%119)*.13}))gl.uniform1f(u[key],val||0)
  if(!p.boss)gl.drawElements(gl.TRIANGLES,mesh.bodyCount??this.i.length,gl.UNSIGNED_SHORT,0)
  if(look?.final){
   gl.uniform2f(u.head,p.x+p.size*.14*Math.sin(p.spin||0),p.y-p.size*.285)
   gl.uniform1f(u.headScale,p.size*.173)
   gl.uniform1f(u.nod,.053*Math.sin(p.time*2.43))
   gl.uniform1f(u.roll,.039*Math.sin(p.time*1.81))
   gl.clear(gl.DEPTH_BUFFER_BIT)
   gl.drawElements(gl.TRIANGLES,mesh.i.length-mesh.bodyCount,gl.UNSIGNED_SHORT,mesh.bodyCount*2)
  }
  if(p.boss){
   const axis=(i,y)=>{
    const a=p.joints?.[i],b=p.joints?.[i+1]
    return a&&b?[(a.x+b.x)*.5,(a.y+b.y)*.5]:[p.x,y]
   }
   gl.uniform2f(u.shoulder,...axis(11,p.y-p.size*.18))
   gl.uniform2f(u.hip,...axis(23,p.y+p.size*.10))
   gl.uniform2f(u.head,p.head?.x??p.x,p.head?.y??p.y-.32*p.size)
   gl.uniform1f(u.headScale,Math.max(p.size*.194,(p.head?.rx||0)*2.38))
   gl.uniform1f(u.nod,p.pitch||0)
   gl.drawElements(gl.TRIANGLES,this.warden.i.length,gl.UNSIGNED_SHORT,this.i.byteLength+this.head.i.byteLength)
   gl.clear(gl.DEPTH_BUFFER_BIT)
   gl.drawElements(gl.TRIANGLES,this.head.i.length,gl.UNSIGNED_SHORT,this.i.byteLength)
  }
 }
 // Canvas triangle rasterization for browsers without a GPU, using the same 3D mesh.
 cpu(p,w,h,dpr,c=this.software){
  c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h)
  if(!p||p.size<2)return
  c.save()
  if(p.clip){c.beginPath();c.rect(p.clip,0,p.side*w,h);c.clip()}
  const look=p.boss?null:p.look,mesh=look?this.mesh(look):p.boss?this.warden:this
  const {v,i:ind}=mesh,angle=(p.spin||0)*(p.boss?.22:1),cs=Math.cos(angle),sn=Math.sin(angle)
  const points=[],tri=[]
  for(let i=0;i<v.length;i+=7){
   const head=i/7>=mesh.headStart,oc=v[i+6]
   let x=v[i]-(p.boss||look?0:.035)+(p.boss?.026:.14)*Math.max(0,1-v[i+1])*Math.sin(3*p.time+v[i+1]*4)
   let y=p.boss?(v[i+1]-1.451)*1.08+.59:v[i+1]-1,z=v[i+2]
   if(look?.kind===2&&oc>1&&Math.abs(x)<.28&&y>.16&&y<.59)y+=(y-.567)*(.16+.71*(p.bite||0))
   if(head){
    x=v[i]*.346;z*=.346;y=v[i+1]*.346
    if(y<-.09&&z>.048)y-=.02+.06*(p.bite||0)
   }
   let d=z*cs-x*sn,k=p.size*2/(4-d)
   let l=(.15+Math.max(0,v[i+4]*.7-v[i+3]*.5+v[i+5]*.22)+.4*(1-Math.abs(v[i+5])))*Math.min(1,oc<0?-oc%1:oc)+.05
   const mat=oc<0?[0,2,3,5,7,4,2][Math.floor(-oc)]:oc>12?oc-12:oc>=2?oc:0
   points.push([p.x+k*(x*cs+z*sn),p.y-y*k-(head?p.size*.285:0),d+(head?2:0),l,mat])
  }
  for(let i=0;i<ind.length;i+=3){
   if(p.boss){
    const k=ind[i]*7,ly=v[k+1]
    if(ly<1.21&&Math.abs(v[k])>.219&&v[k+2]>-.06||ly<.54&&v[k+2]>.02)continue
   }
   let a=points[ind[i]],b=points[ind[i+1]],f=points[ind[i+2]]
   if(!a[4]&&(b[0]-a[0])*(f[1]-a[1])-(f[0]-a[0])*(b[1]-a[1])>0)continue
   tri.push([a,b,f,a[2]+b[2]+f[2]])
  }
  tri.sort((a,b)=>a[3]-b[3])
  const rgb=p.stun?hues[0]:look?.hue||(p.boss?[.85,.62,.36]:hues[p.variant]||hues[0])
  const colors=[rgb,rgb,[.97,.86,.68],[.21,.22,.24],p.stun?hues[0]:look?.accent,[.96,.56,.15],rgb,[.018,.004,.015],[.93,.045,.03],[1,.96,.87],rgb,rgb]
  c.lineWidth=.66
  for(const [a,b,f] of tri){
   let l=85*(a[3]+b[3]+f[3])
   if(a[4]===4||a[4]===9)l=305
   c.strokeStyle=c.fillStyle='rgb('+(colors[a[4]]||rgb).map(v=>Math.floor(l*v)).join(',')+')'
   c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.lineTo(f[0],f[1]);c.closePath();c.fill();c.stroke()
  }
  c.fillStyle='#ff7025'
  if(!look||look.kind===1)for(const x of [-1,1]){c.beginPath();c.arc(p.x+p.size*(.02*x*cs+.01*sn),p.y-p.size*.32,p.size*.006,0,Math.PI*2);c.fill()}
  if(p.boss)drawSkull(c,p,this.head)
  c.restore()
 }
}
// Triangle fallback for environments with WebGL disabled.
function drawSkull(c,p,{v,i}){
 const ox=p.head?.x??p.x,oy=p.head?.y??p.y-.32*p.size
 const scale=Math.max(p.size*.194,(p.head?.rx||0)*2.38)
 const co=Math.cos(p.spin),si=Math.sin(p.spin),cp=Math.cos(p.pitch||0),sp=Math.sin(p.pitch||0)
 const points=[],faces=[]
 for(let k=0;k<v.length;k+=7){
  const u=v[k],y=v[k+1]*cp-v[k+2]*sp,w=v[k+2]*cp+v[k+1]*sp
  const x=u*co+w*si,z=w*co-u*si,f=scale*5.6/(5.6-z)
  const a=-v[k+6],mat=Math.floor(a),light=(a-mat)*(.28+.91*Math.max(0,-.52*v[k+3]+.66*v[k+4]+.51*v[k+5]))
  points.push([x*f,-y*f,z,mat,light])
 }
 for(let k=0;k<i.length;k+=3){
  const a=points[i[k]],b=points[i[k+1]],d=points[i[k+2]]
  if((b[0]-a[0])*(d[1]-a[1])>(d[0]-a[0])*(b[1]-a[1]))continue
  faces.push([a,b,d,a[2]+b[2]+d[2]])
 }
 const palette=[[],[224,205,179],[61,56,60],[232,141,52],[15,8,8],[],[255,243,221]]
 c.save();c.translate(ox,oy);c.rotate(p.roll||0)
 for(const [a,b,d] of faces.sort((a,b)=>a[3]-b[3])){
  const q=(a[4]+b[4]+d[4])/3
  c.fillStyle=c.strokeStyle=a[3]===5?(p.stun?'#69eaff':'#ff5a14'):'rgb('+palette[a[3]].map(n=>Math.floor(n*q)).join(',')+')'
  c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.lineTo(d[0],d[1]);c.closePath();c.fill();c.stroke()
 }
 c.restore()
}
