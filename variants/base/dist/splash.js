import {apparition} from './float.js'

// The window and doorframe are a stationary background. The foreground is a
// textured relief with distinct depths for the veil, face, shoulders and hand.
const home=document.getElementById('home'),cover=home.querySelector('.cover')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const art=new Image()
art.src='cover.webp'
function silhouette(){
 const matte=document.createElement('canvas')
 matte.width=720;matte.height=405
 const c=matte.getContext('2d')
 c.shadowOffsetX=850;c.shadowBlur=17;c.shadowColor='#fff'
 c.translate(-850,0)
 c.fill(new Path2D('M451 -28 L526 -28 Q551 15 563 43 L589 56 L564 77 L581 96 Q628 85 662 101 L750 140 L750 441 L146 441 L257 303 L321 278 L363 203 L312 188 L362 159 L399 117 L416 86 L358 72 L424 58 Z'))
 return matte
}
function relief(canvas,matte){
 const g=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,powerPreference:'low-power'})
 if(!g)throw Error('flat')
 const program=g.createProgram()
 function shader(type,src){
  const s=g.createShader(type);g.shaderSource(s,src);g.compileShader(s)
  if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(s))
  g.attachShader(program,s)
 }
 shader(g.VERTEX_SHADER,`
 attribute vec2 pt;
 uniform vec4 view,pose;
 uniform float time;
 varying vec2 uv;
 float volume(vec2 p,vec2 radius){
  vec2 q=p/radius;
  return exp(-dot(q,q));
 }
 void main(){
  vec2 p=pt-vec2(494.,128.);
  uv=pt/vec2(720.,405.);
  float face=volume(p,vec2(67.,91.));
  float claw=volume(p-vec2(125.,113.),vec2(102.,96.));
  float robe=volume(p-vec2(-66.,200.),vec2(155.,102.));
  float z=38.*face+99.*claw-34.*robe;
  // Deproject the still texture onto the surface, then pivot about the neck.
  float angle=pose.w+0.012*sin(time*.79);
  float turn=.032*sin(time*.62)+pose.x*.003;
  vec3 q=vec3(p*(1.-z/760.),z);
  q.xz=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*q.xz;
  q.xy=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*q.xy;
  q.z+=pose.z+6.*claw*sin(time*1.08);
  q.y+=2.8*robe*sin(time*.95+p.x*.018)-1.8*claw*cos(time*.87);
  vec2 projected=vec2(494.,128.)+((q.xy+pose.xy)*1.055)/(1.-q.z/760.);
  vec2 clip=projected*view.xy+view.zw;
  gl_Position=vec4(clip,0.,1.);
 }`)
 shader(g.FRAGMENT_SHADER,`
 precision mediump float;
 uniform sampler2D colorTex,matteTex;
 uniform float glow;
 varying vec2 uv;
 void main(){
  vec3 c=texture2D(colorTex,uv).rgb;
  float a=smoothstep(.04,.94,texture2D(matteTex,uv).a);
  vec2 d=uv*vec2(720.,405.)-vec2(495.,117.);
  d.x=abs(d.x)-23.25;
  float ember=exp(-dot(d,d)*.017)+.32*exp(-dot(d,d)*.0031);
  c+=vec3(.48,.135,.018)*ember*glow;
  gl_FragColor=vec4(c*a,a);
 }`)
 g.linkProgram(program)
 if(!g.getProgramParameter(program,g.LINK_STATUS))throw Error('link')
 g.useProgram(program)
 const loc=name=>g.getUniformLocation(program,name)
 const view=loc('view'),pose=loc('pose'),time=loc('time'),glow=loc('glow')
 const points=[],indices=[],w=95,h=76
 for(let y=0;y<=h;y++)for(let x=0;x<=w;x++){
  points.push(137+x*6,-25+y*6.25)
  const i=y*(w+1)+x
  if(x<w&&y<h)indices.push(i,i+1,i+w+1,i+w+1,i+1,i+w+2)
 }
 function buffer(kind,data){g.bindBuffer(kind,g.createBuffer());g.bufferData(kind,data,g.STATIC_DRAW)}
 buffer(g.ARRAY_BUFFER,new Float32Array(points));buffer(g.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices))
 const i=g.getAttribLocation(program,'pt')
 g.enableVertexAttribArray(i);g.vertexAttribPointer(i,2,g.FLOAT,false,0,0)
 for(const [unit,name,image] of [[0,'colorTex',art],[1,'matteTex',matte]]){
  g.activeTexture(g.TEXTURE0+unit);g.bindTexture(g.TEXTURE_2D,g.createTexture())
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR)
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR)
  for(const dim of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,dim,g.CLAMP_TO_EDGE)
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,image)
  g.uniform1i(loc(name),unit)
 }
 return (frame,t,p)=>{
  g.viewport(0,0,canvas.width,canvas.height)
  g.clear(g.COLOR_BUFFER_BIT)
  g.uniform4fv(view,frame);g.uniform4fv(pose,p)
  g.uniform1f(time,t);g.uniform1f(glow,.43+.33*Math.sin(1.67*t)+.15*Math.sin(2.28*t))
  g.drawElements(g.TRIANGLES,indices.length,g.UNSIGNED_SHORT,0)
 }
}
function mount(){
 const canvas=document.createElement('canvas'),matte=silhouette()
 let draw
 try{draw=relief(canvas,matte)}catch{
  // A separate, feathered foreground still floats on devices without WebGL.
  const cut=document.createElement('canvas')
  cut.width=art.width;cut.height=art.height
  const c=cut.getContext('2d')
  c.drawImage(art,0,0);c.globalCompositeOperation='destination-in'
  c.drawImage(matte,0,0,cut.width,cut.height)
  cut.style.position='absolute';cut.style.transformOrigin='68.61% 31.6%'
  cover.append(cut)
  draw=([sx,sy,x,y],t,[dx,dy,z,r])=>{
   cut.style.width=sx*36000+'%';cut.style.height=-sy*20250+'%'
   cut.style.left=(x+1)*50+'%';cut.style.top=(1-y)*50+'%'
   cut.style.transform='translate('+dx/7.2+'%,'+dy/4.05+'%) rotate('+r+'rad) scale('+(1.06+z/760)+')'
  }
  return animate(cut,draw)
 }
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();canvas.hidden=true})
 canvas.addEventListener('webglcontextrestored',()=>{draw=relief(canvas,matte);canvas.hidden=reduced.matches})
 cover.append(canvas)
 animate(canvas,(...args)=>draw(...args))
}
function animate(layer,draw){
 const drift=apparition()
 let id,last=0,t=0,frame
 function size(){
  const w=cover.clientWidth,h=cover.clientHeight
  if(!w||!h)return
  const s=Math.max(w/720,h/405),portrait=matchMedia('(max-aspect-ratio:1/1)').matches
  const x=(w-720*s)*(portrait?.8:.68),y=portrait?0:(h-405*s)/2
  frame=[2*s/w,-2*s/h,2*x/w-1,1-2*y/h]
  if(layer.tagName==='CANVAS'){
   const ratio=Math.min(1.8,devicePixelRatio,1840/Math.max(w,h))
   layer.width=Math.round(w*ratio);layer.height=Math.round(h*ratio)
  }
 }
 function tick(now){
  id=requestAnimationFrame(tick)
  if(!frame||now-last<32)return
  const dt=last?Math.min(.1,(now-last)*.001):0
  last=now;t+=dt;draw(frame,t,drift(dt))
 }
 function sync(){
  cancelAnimationFrame(id);last=0
  layer.hidden=reduced.matches||home.hasAttribute('data-still')
  if(home.hidden||home.inert||document.hidden||layer.hidden)return
  size();id=requestAnimationFrame(tick)
 }
 layer.setAttribute('aria-hidden','true');layer.style.pointerEvents='none'
 new ResizeObserver(size).observe(cover)
 new MutationObserver(sync).observe(home,{attributes:true,attributeFilter:['hidden','inert','data-still']})
 document.addEventListener('visibilitychange',sync);reduced.addEventListener('change',sync)
 sync()
}
art.decode().then(mount).catch(()=>{})
