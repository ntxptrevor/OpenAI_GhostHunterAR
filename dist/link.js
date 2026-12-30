// Two-device play via a manually exchanged, one-time WebRTC offer and answer.
// No signaling service, external ICE servers, audio tracks or video tracks.
const MAX_SDP=15000, MAX_TOKEN=21000, MAX_MESSAGE=8192
const label='ghost-scanner-ar-v3'
const invalid=()=>new Error('Use the complete Ghost Scanner code from the other phone.')
const noRoute=()=>new Error('No local route found. Connect both phones to the same Wi-Fi and avoid guest networks.')
const cancelled=()=>new Error('Pairing cancelled.')

// Host ICE only. Keep mDNS aliases and local/private IPs, never a relay,
// server-reflexive candidate, arbitrary DNS name or internet destination.
function localAddress(a){
 if(/^[a-z0-9][a-z0-9-]{0,62}\.local\.?$/i.test(a))return true
 if(/^(?:f[cd][a-f0-9]{2}|fe[89ab][a-f0-9]):[a-f0-9:]{1,34}$/i.test(a)){
  try{new URL('http://['+a+']/');return true}catch{return false}
 }
 if(!/^\d{1,3}(\.\d{1,3}){3}$/.test(a))return false
 const parts=a.split('.').map(Number),[x,y]=parts
 return parts.every(n=>n<=255)&&parts.join('.')===a&&
  (x===10||x===172&&y>=16&&y<=31||x===192&&y===168||x===169&&y===254||x===100&&y>=64&&y<=127)
}
function hostCandidate(line){
 const c=line.split(/ +/)
 return /^a=candidate:[\w+/.-]{1,64}$/i.test(c[0])&&c[1]==='1'&&
  /^(udp|tcp)$/i.test(c[2])&&/^\d{1,10}$/.test(c[3])&&localAddress(c[4])&&
  /^\d{1,5}$/.test(c[5])&&Number(c[5])>0&&Number(c[5])<=65535&&
  c[6]==='typ'&&c[7]==='host'&&!c.some(v=>/^raddr$|^rport$/i.test(v))
}
function validate(sdp,outgoing=false){
 if(!sdp||sdp.length>MAX_SDP||/[^\r\n\x20-\x7e]/.test(sdp))throw invalid()
 const lines=sdp.trim().split(/\r?\n/)
 const out=[]
 let media=0,candidates=0
 for(const line of lines){
  if(!/^[a-z]=[ -~]*$/.test(line)||line.length>1024)throw invalid()
  if(line.startsWith('m=')){
   if(!/^m=application [1-9]\d{0,4} UDP\/DTLS\/SCTP webrtc-datachannel$/i.test(line)||++media!==1)throw invalid()
  }else if(/^a=candidate:/i.test(line)){
   if(!hostCandidate(line)){
    if(outgoing)continue
    throw invalid()
   }
   candidates++
  }else if(line.startsWith('c=')){
   // ICE selects the actual route. Omit any default address beyond this LAN.
   if(outgoing){out.push('c=IN IP4 0.0.0.0');continue}
   if(line!=='c=IN IP4 0.0.0.0')throw invalid()
  }else if(/^a=(?:remote-candidates|ice-lite|rtpmap|ssrc|sendrecv|recvonly|sendonly|msid:)/i.test(line))throw invalid()
  out.push(line)
 }
 if(lines[0]!=='v=0'||media!==1||!lines.some(s=>/^a=sctp-port:\d+$/.test(s))||
    !lines.some(s=>s.startsWith('a=ice-ufrag:'))||!lines.some(s=>s.startsWith('a=ice-pwd:'))||
    !lines.some(s=>s.startsWith('a=fingerprint:')))throw invalid()
 if(!candidates)throw noRoute()
 return out.join('\r\n')+'\r\n'
}

async function transform(bytes,codec){
 const reader=new Blob([bytes]).stream().pipeThrough(codec).getReader()
 const chunks=[]
 let length=0
 while(true){
  const {done,value}=await reader.read()
  if(done)break
  if((length+=value.length)>MAX_SDP){await reader.cancel();throw invalid()}
  chunks.push(value)
 }
 const result=new Uint8Array(length)
 let offset=0
 for(const chunk of chunks){result.set(chunk,offset);offset+=chunk.length}
 return result
}
async function pack(type,sdp){
 let bytes=new TextEncoder().encode(validate(sdp,true)),mode='N'
 if(globalThis.CompressionStream&&globalThis.DecompressionStream){
  try{bytes=await transform(bytes,new CompressionStream('deflate'));mode='Z'}catch{}
 }
 const body=btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
 return 'GS2'+(type==='offer'?'O':'A')+mode+'.'+body
}
async function unpack(type,text){
 if(typeof text!=='string'||text.length>MAX_TOKEN)throw invalid()
 if(/^GS1/.test(text.trim()))throw Error('Reload the game on both phones and create a new code.')
 const match=/^GS2([OA])([ZN])\.([a-zA-Z0-9_-]+)$/.exec(text.replace(/\s/g,''))
 if(!match||match[1]!== (type==='offer'?'O':'A'))throw invalid()
 if(match[2]==='Z'&&!globalThis.DecompressionStream)throw new Error('Open this game in a newer Safari version to read this pairing code.')
 try{
  const base=match[3].replace(/-/g,'+').replace(/_/g,'/')
  let bytes=Uint8Array.from(atob(base),c=>c.charCodeAt(0))
  if(match[2]==='Z')bytes=await transform(bytes,new DecompressionStream('deflate'))
  return {type,sdp:validate(new TextDecoder().decode(bytes))}
 }catch{throw invalid()}
}

export class Link {
 constructor(onData=()=>{},onState=()=>{}){
  this.onData=onData;this.onState=onState
  this.pc=null;this.channel=null;this.state='closed'
 }
 _notify(state){
  if(this.state===state)return
  this.state=state;this.onState(state)
 }
 _arm(pc,ms){
  clearTimeout(this.timer)
  this.timer=setTimeout(()=>{if(this.pc===pc)this._finish('failed')},ms)
  this.timer.unref?.()
 }
 _finish(state){
  const pc=this.pc,ch=this.channel
  this.pc=null;this.channel=null
  clearTimeout(this.timer)
  this.wake?.()
  if(ch){ch.onopen=ch.onclose=ch.onerror=ch.onmessage=null;ch.close()}
  if(pc){pc.onconnectionstatechange=pc.oniceconnectionstatechange=pc.ondatachannel=null;pc.close()}
  if(state)this._notify(state)
 }
 _check(pc){if(!pc||this.pc!==pc)throw cancelled()}
 _begin(){
  this._finish();this.state=null
  if(!globalThis.RTCPeerConnection)throw new Error('Open both game links in Safari to use local co-op.')
  const pc=this.pc=new RTCPeerConnection({iceServers:[],iceCandidatePoolSize:0})
  this._arm(pc,180000)
  pc.onconnectionstatechange=pc.oniceconnectionstatechange=()=>{
   if(pc!==this.pc)return
   const states=[pc.connectionState,pc.iceConnectionState]
   if(states.includes('failed'))this._finish('failed')
   else if(states.includes('closed'))this._finish('closed')
   else if(states.includes('disconnected')){
    if(this.state!=='disconnected'){this._arm(pc,15000);this._notify('disconnected')}
   }else if(this.channel?.readyState==='open'&&this.state==='disconnected'){
    clearTimeout(this.timer);this._notify('connected')
   }
  }
  return pc
 }
 _bind(pc,ch){
  if(pc!==this.pc||this.channel||ch.label!==label||!ch.ordered||ch.maxRetransmits!=null||ch.maxPacketLifeTime!=null){
   ch.close();return
  }
  this.channel=ch
  ch.onopen=()=>{if(this.pc===pc){clearTimeout(this.timer);this._notify('connected')}}
  ch.onclose=()=>{if(this.pc===pc)this._finish('closed')}
  ch.onerror=()=>{if(this.pc===pc)this._finish('failed')}
  ch.onmessage=e=>{
   if(this.pc!==pc||typeof e.data!=='string'||e.data.length>MAX_MESSAGE)return
   let data
   try{data=JSON.parse(e.data)}catch{return}
   if(data&&typeof data==='object'&&!Array.isArray(data))this.onData(data)
  }
  if(ch.readyState==='open')ch.onopen()
 }
 async _local(pc,description){
  this._check(pc)
  await pc.setLocalDescription(description)
  this._check(pc)
  // Non-trickle ICE: include all available routes in one shareable code.
  if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
   const finish=()=>{
    clearTimeout(timeout);pc.onicegatheringstatechange=pc.onicecandidate=null
    if(this.wake===finish)this.wake=null
    resolve()
   }
   const timeout=setTimeout(finish,5500)
   this.wake=finish
   pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')finish()}
   pc.onicecandidate=e=>{if(!e.candidate)finish()}
  })
  this._check(pc)
  const code=await pack(description.type,pc.localDescription.sdp)
  this._check(pc)
  return code
 }
 async host(){
  const pc=this._begin()
  try{
   this._bind(pc,pc.createDataChannel(label,{ordered:true}))
   return await this._local(pc,await pc.createOffer())
  }catch(e){if(this.pc===pc)this._finish('failed');throw e}
 }
 async join(offerString){
  const pc=this._begin()
  try{
   const offer=await unpack('offer',offerString)
   this._check(pc)
   pc.ondatachannel=e=>this._bind(pc,e.channel)
   await pc.setRemoteDescription(offer)
   return await this._local(pc,await pc.createAnswer())
  }catch(e){if(this.pc===pc)this._finish('failed');throw e}
 }
 async accept(answerString){
  const pc=this.pc
  if(!pc||pc.signalingState!=='have-local-offer')throw new Error('Create a new invitation first.')
  const answer=await unpack('answer',answerString)
  this._check(pc)
  await pc.setRemoteDescription(answer)
  this._check(pc)
  if(this.state!=='connected')this._arm(pc,25000)
 }
 send(data){
  const ch=this.channel
  if(!data||typeof data!=='object'||Array.isArray(data)||ch?.readyState!=='open'||ch.bufferedAmount>65536)return false
  try{
   const text=JSON.stringify(data)
   if(text.length>MAX_MESSAGE)return false
   ch.send(text);return true
  }catch{return false}
 }
 close(){this._finish('closed')}
}
