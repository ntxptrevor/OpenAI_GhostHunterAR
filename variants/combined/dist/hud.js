import {skins} from './midboss.js'
import {instructions,clamp} from './hunt.js'
const el=id=>document.getElementById(id)
const pct=v=>Math.round(100*clamp(v))+'%'
const pad=n=>String(Math.floor(n)).padStart(2,'0')
const clock=t=>pad(t/60)+':'+pad(t%60)
function label(id,value){
 const node=el(id)
 if(node.textContent!==value)node.textContent=value
}
export function hud(g,now,mode,sensors){
 const [status,hint]=instructions(g,mode==='live',sensors.oriented)
 label('status',status);label('hint',hint)
 label('clock',clock(g.time))
 label('emf',g.emf.toFixed(1));label('degrees',g.temp.toFixed(1))
 el('emfbar').style.setProperty('--level',pct(g.emf/12))
 el('tempbar').style.setProperty('--level',pct((74-g.temp)/39))
 el('progress').style.width=pct(g.progress)
 label('steps',g.quick?clock(Math.max(0,Math.ceil(g.duration-g.time)))+' left':g.steps+'/'+g.required+(sensors.fallback?' moves':' steps'))
 label('traces',g.traces+'/2 traces')
 const dx=Math.round(-g.heading*5)+'px'
 el('bearing').style.backgroundPosition=dx+' 0, '+dx+' bottom'
 const run=g.run,round=!!run&&g.state!=='sweep'
 el('field').classList.toggle('inRun',round)
 el('encounter').hidden=!round
 if(round){
  label('roundNumber',run.practice!==null?'Practice':run.sub?'Reinforcement':(run.foe.boss?'Boss ':'Wave ')+(run.wave+1)+'/9')
  label('enemy',run.foe.name)
  label('health',run.hp+' HP')
  el('healthBar').style.setProperty('--hp',run.hp+'%')
  el('encounter').classList.toggle('risk',run.hp<=30)
  el('encounter').classList.toggle('threat',!!run.warning)
 }
 const m=g.mid
 el('field').classList.toggle('mid',!!m)
 el('midReadout').hidden=!m
 if(m){
  label('midName',skins[m.skin].name);label('midPhase','Phase '+(m.phase+1)+'/2')
  const r=el('midReadout'),pack=el('midPack')
  r.classList.toggle('danger',m.stage==='warn'||m.stage==='pulse')
  pack.setAttribute('aria-label',m.pack+' of 3 pack shields')
  for(let i=0;i<3;i++)pack.children[i].classList.toggle('empty',i>=m.pack)
 }
 const combat=!['sweep','peek'].includes(g.state)
 el('field').classList.toggle('combat',combat)
 el('fight').hidden=!combat;el('sweep').hidden=el('heading').hidden=combat
 el('beam').disabled=g.state!=='hunt'
 el('trap').disabled=g.state==='trap'
 el('launcher').classList.toggle('lock',!!g.lock)
 const stun=g.state==='stun',bar=el('charge').style
 bar.width=pct(stun?g.left/8:g.charge)
 bar.background=stun?'var(--cyan)':'var(--orange)'
}
