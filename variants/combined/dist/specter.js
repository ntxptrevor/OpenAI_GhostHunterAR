import {Shell} from './shell.js'
import {skins} from './midboss.js'
import {Bestiary,paint,proof} from './creatures.js'
// Packed Meshy vertices: position, smooth normal, baked sky visibility. Y up. Eye mask in model space.
const vert=`
attribute vec3 position,normal;
attribute float ao;
uniform vec2 res,center;
uniform float size,t,spin,stun,sink,boss,roll,nod,headScale,attack;
uniform vec2 head,shoulder,hip;
varying vec3 n,local;
varying float oc;
void main(){
 vec3 p=position;
 local=p;
 if(ao<=-10.){
  oc=ao;
  float part=floor((-ao-10.)*.1+.01);
  float sway=sin(t*2.85+p.x*4.6);
  float gasp=(.026+.024*sin(t*3.6)+.115*attack)*(1.-stun);
  if(part==1.){p.y-=gasp;p.z+=.2*gasp;}
  if(part==2.){p.y+=.05*sway*(1.-stun);p.z+=.065*cos(t*3.+p.y*3.)+.23*attack;p.x*=1.+.056*sway;}
  if(part==3.){p.z+=.31*abs(p.x)*sin(t*4.+p.y);p.y+=.027*sway;}
  if(part==4.){p.x+=.043*sin(t*2.+p.y*3.);p.z+=.04*sway;}
  if(part==5.){p.x+=.06*cos(3.*t+p.y*4.);p.z+=.03*sway;}
  p.y+=.017*sin(t*2.3)+stun*.008*cos(t*41.+p.x*3.);
  p.x*=1.+.018*cos(t*2.3)-sink*.61;
  float turn=spin+sink*4.*(1.-p.y);
  mat2 rot=mat2(cos(turn),-sin(turn),sin(turn),cos(turn));
  p.xz=rot*p.xz;n=normal;n.xz=rot*n.xz;
  float d=4.-p.z;
  vec2 view=center+vec2(p.x,-p.y)*size*.5*4./d;
  gl_Position=vec4((view/res*2.-1.)*vec2(1.,-1.)*d,-p.z,d);
  return;
 }
 if(ao<0.){
  oc=ao;
  float howl=smoothstep(.0,.94,.5+.5*sin(t*3.8))*(1.-stun);
  float jaw=(1.-smoothstep(-.40,-.26,p.y))*smoothstep(.10,.35,p.z);
  p.y-=jaw*(.029+.09*howl);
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
 float skirt=1.-smoothstep(0.,1.29,p.y);
 float arm=smoothstep(.20,.45,abs(p.x))*smoothstep(.56,1.23,p.y);
 float wave=sin(3.6*t+5.*p.y+4.*p.z);
 p.x+=skirt*(.15*wave+.05*cos(8.*p.y+1.8*t))+arm*.025*sin(4.*t);
 p.z+=.09*skirt*cos(3.*t+4.*p.y)+arm*.09*sin(t*3.+p.x*6.);
 p.y+=.085*arm*sin(2.7*t+p.x*7.)+.014*wave*skirt;
 p.y-=1.;
 p.x-=.035;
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
uniform vec3 hue;uniform float pattern,vein,attack;uniform float boss;uniform sampler2D armor;
uniform float stun,t,clip,side,density,hit;
void main(){
 if(clip>0. && (gl_FragCoord.x/density-clip)*side<0.) discard;
 vec3 N=normalize(n);
 float rim=pow(max(0.,1.-abs(N.z)),2.3);
 float lam=max(0.,dot(N,normalize(vec3(-.55,.72,.24))));
 float fill=max(0.,dot(N,normalize(vec3(.7,.2,.45))));
 if(oc < -9.5){
  float m=mod(floor(-oc+.5),10.);
  vec3 fire=mix(hue,vec3(.1,.8,1.),stun);
  vec3 bone=vec3(.91,.76,.57);
  vec3 metal=texture2D(armor,vec2(.5+.52*local.x,.5-.47*local.y)).rgb;
  float stripe=sin(vein*local.y+2.8*sin(8.*local.x+pattern)+7.*local.z);
  float mottling=sin(64.*local.z+sin(88.*local.x))*cos(75.*local.y+pattern);
  float spec=pow(max(0.,dot(N,normalize(vec3(-.38,.55,.81)))),19.);
  float crack=pow(max(0.,stripe),18.);
  vec3 skin=fire*(.68+.15*stripe+.081*mottling)+metal*.21;
  vec3 base=m<.5?skin:m<1.5?bone:m<2.5?vec3(.037,.006,.021):m<3.5?fire:
    m<4.5?metal*.79+vec3(.135,.143,.18):m<5.5?fire:m<6.5?skin*.58:m<7.5?vec3(.98,.9,.75):skin*.41;
  vec3 col=base*(.17+.96*lam+.49*fill)*(.95+.05*mottling);
  col+=vec3(.75,.88,1.)*spec*(m==4.?.95:.39)+rim*(fire*.64+vec3(.12,.17,.21));
  col+=fire*(.19+.09*attack)*max(0.,-N.y);
  if(m==0.||m==8.||m==4.)col+=fire*crack*(.21+attack*.32);
  if(m==2.)col*=.16;
  if(m==3.||m==5.)col=fire*(1.34+.38*sin(t*5.)+attack)+vec3(1.,.62,.18)*(m==3.?1.15:.21);
  col+=vec3(.12,.74,.98)*(.27*stun+.2*hit);
  gl_FragColor=vec4(col,.96);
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
 constructor(canvas){this.canvas=canvas;this.book=new Bestiary()}
 prepare(seed){
  this.prepared=null
  if(proof(this,seed))this.prepared=seed
  return this.prepared===seed
 }
 async loadShell(){
  if(this.shell)return true
  if(!this.loadingShell)this.loadingShell=(async()=>{
   const images=await Promise.all(skins.map(async s=>{
    const img=new Image()
    img.src=s.id+'.webp';await img.decode()
    if(!img.naturalWidth)throw Error('Missing encounter skin')
    return img
   }))
   this.skinImages=images
   this.shell=new Shell(this.gl,images);this.rebind=true
   return true
  })().catch(error=>{console.warn(error);this.loadingShell=null;return false})
  return this.loadingShell
 }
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
   this.canvas.addEventListener('webglcontextrestored',()=>{this.setup();if(this.skinImages){this.shell=new Shell(this.gl,this.skinImages);this.rebind=true}this.lost=false})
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
  this.book=new Bestiary();this.prepared=null;this.program=p;gl.bindBuffer(gl.ARRAY_BUFFER,this.vbo=gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,this.verts,gl.STATIC_DRAW)
  this.attrs=[];for(const [a,c,o] of [['position',3,0],['normal',3,12],['ao',1,24]]){
   const i=gl.getAttribLocation(p,a);this.attrs.push([i,c,o]);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,c,gl.FLOAT,false,28,o)
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.ibo=gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,this.index,gl.STATIC_DRAW)
  this.u={}
  for(const name of 'res center size t spin stun sink hue clip side density hit boss roll armor nod head headScale shoulder hip pattern vein attack'.split(' '))this.u[name]=gl.getUniformLocation(p,name)
  const tex=this.plateTexture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  if(this.plate.naturalWidth)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,this.plate)
  else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([90,68,61,255]))
  gl.uniform1i(this.u.armor,0)
  gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0)
 }
 render(p,w,h,dpr,hit,tile=0){
  let gl=this.gl,u=this.u
  if(this.lost)return
  if(!gl){
   if(p?.mid&&this.shell)this.shell.fallback(this.software,p,w,h,dpr)
   else if(this.software)this.cpu(p,w,h,dpr)
   return
  }

  gl.viewport(0,0,tile||this.canvas.width,tile||this.canvas.height)
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  if(!p||p.size<2)return
  if(p.mid&&this.shell){this.shell.render(p,w,h,hit);this.rebind=true;return}
  if(this.rebind){
   gl.useProgram(this.program);gl.bindTexture(gl.TEXTURE_2D,this.plateTexture)
   for(const [i] of this.attrs)gl.enableVertexAttribArray(i)
   this.rebind=false
  }
  const mesh=p.species>0&&p.species!==2?this.book.get(p.species,p.design):null
  if(mesh)this.book.bind(gl,mesh)
  else{gl.bindBuffer(gl.ARRAY_BUFFER,this.vbo);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.ibo)}
  for(const [i,c,o] of this.attrs)gl.vertexAttribPointer(i,c,gl.FLOAT,false,28,o)
  gl.uniform1f(u.pattern,p.skin?.pattern||0);gl.uniform1f(u.vein,p.skin?.vein||12);gl.uniform1f(u.attack,p.attack||0)
  gl.uniform2f(u.res,w,h);gl.uniform2f(u.center,p.x,p.y);gl.uniform3fv(u.hue,p.skin?.tint||hues[p.variant]||hues[0])
  for(let [key,val] of Object.entries({size:p.size,t:p.time,spin:p.spin,stun:+p.stun,sink:p.sink,clip:p.clip,side:p.side,density:dpr,hit:+hit,boss:p.boss?1:0,roll:p.roll||0}))gl.uniform1f(u[key],val)
  if(mesh){gl.drawElements(gl.TRIANGLES,mesh.i.length,gl.UNSIGNED_SHORT,0);return}
  if(!p.boss)gl.drawElements(gl.TRIANGLES,this.i.length,gl.UNSIGNED_SHORT,0)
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
 cpu(p,w,h,dpr){
  const c=this.software
  c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h)
  if(!p||p.size<2)return
  c.save()
  if(p.clip){c.beginPath();c.rect(p.clip,0,p.side*w,h);c.clip()}
  if(p.species>0&&p.species!==2){
   paint(c,p,this.book.get(p.species,p.design));c.restore();return
  }
  let points=[],tri=[],v=p.boss?this.warden.v:this.v,ind=p.boss?this.warden.i:this.i,cs=Math.cos(p.spin*(p.boss?.22:1)),sn=Math.sin(p.spin*(p.boss?.22:1))
  for(let i=0;i<v.length;i+=7){
   let x=v[i]-(p.boss?0:.035)+(p.boss?.026:.14)*Math.max(0,1-v[i+1])*Math.sin(3*p.time+v[i+1]*4)
   let y=p.boss?(v[i+1]-1.451)*1.08+.59:v[i+1]-1,z=v[i+2],d=z*cs-x*sn,k=p.size*2/(4-d)
   let l=(.15+Math.max(0,v[i+4]*.7-v[i+3]*.5+v[i+5]*.22)+.4*(1-Math.abs(v[i+5])))*v[i+6]+.05
   points.push([p.x+k*(x*cs+z*sn),p.y-y*k,d,l])
  }
  for(let i=0;i<ind.length;i+=3){
   if(p.boss){
    const k=ind[i]*7,ly=v[k+1]
    if(ly<1.21&&Math.abs(v[k])>.219&&v[k+2]>-.06||ly<.54&&v[k+2]>.02)continue
   }
   let a=points[ind[i]],b=points[ind[i+1]],f=points[ind[i+2]]
   if((b[0]-a[0])*(f[1]-a[1])-(f[0]-a[0])*(b[1]-a[1])>0)continue
   tri.push([a,b,f,a[2]+b[2]+f[2]])
  }
  tri.sort((a,b)=>a[3]-b[3])
  const rgb=p.boss&&!p.stun?[.85,.62,.36]:hues[p.stun?0:p.variant];c.lineWidth=.66
  for(const [a,b,f] of tri){
   let l=85*(a[3]+b[3]+f[3])
   c.strokeStyle=c.fillStyle='rgb('+rgb.map(v=>Math.floor(l*v)).join(',')+')'
   c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.lineTo(f[0],f[1]);c.closePath();c.fill();c.stroke()
  }
  c.fillStyle='#ff7025'
  for(const x of [-1,1]){c.beginPath();c.arc(p.x+p.size*(.02*x*cs+.01*sn),p.y-p.size*.32,p.size*.006,0,Math.PI*2);c.fill()}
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
