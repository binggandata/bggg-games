import {readFileSync,existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {world} from '../src/catalog.js'
import {frame,icon,logo,seal,wing} from '../src/icons.js'

const root=fileURLToPath(new URL('../',import.meta.url))
const read=(name,encoding)=>readFileSync(resolve(root,name),encoding)
const json=name=>JSON.parse(read(name,'utf8'))
const data=(name,mime)=>'data:'+mime+';base64,'+read(name).toString('base64')
const cues=[['enter','出场'],['skill','技能'],['death','阵亡']]
const play='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 3.8a1 1 0 0 1 1.5-.9l14 8.2a1 1 0 0 1 0 1.8l-14 8.2a1 1 0 0 1-1.5-.9Z"/></svg>'
const pause='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5 4h5v16H5zm9 0h5v16h-5z"/></svg>'
const glyph=(name,label)=>'<button id="'+name+'" aria-label="'+label+'">'+icon(name)+'<span>'+label+'</span></button>'

function readCast(){
 const hasCast=existsSync(resolve(root,'voices/cast.json'))
 const lines=json('voices/lines.json')
 const entries=hasCast?json('voices/cast.json'):world.heroes.map(({id,name,kind,bio})=>({id,name,role:kind,voice:bio}))
 const cast=new Map(entries.map(c=>[c.id,c]))
 if(cast.size!==world.heroes.length||entries.length!==cast.size)throw Error('声线表人数或编号有误')
 return world.heroes.map(({id,name,skill})=>{
  const actor=cast.get(id)
  if(!actor?.name||!actor.role||!actor.voice)throw Error('缺少声线资料 '+id+' '+name)
  const clips=cues.map(([key,label])=>{
   const file=id+'-'+key
   const text=lines[file]
   if(typeof text!=='string'||!text.trim())throw Error('缺少台词 '+file)
   const src=data('voices/'+file+'.mp3','audio/mpeg')
   if(src.length<=100)throw Error('录音为空 '+file)
   return {key,label,text,src}
  })
  // The alternative portrait on sheet F replaces the original Qwen portrait.
  const tile=id===5?20:id>=20?id+4:id
  const art='--sheet:var(--han-'+'abcdefgh'[tile>>2]+');--x:'+(tile%2*100)+'%;--y:'+(tile%4>1?100:0)+'%'
  return {id,name:actor.name,role:actor.role,voice:actor.voice,art,skill,clips}
 })
}

// This function runs as-is in the self-contained document, without a module loader.
function audition(heroes){
 const $=selector=>document.querySelector(selector)
 const all=selector=>[...document.querySelectorAll(selector)]
 const deck=$('#roster'),sound=$('audio'),hold=$('#hold'),notice=$('#status')
 const rows=all('[data-cue]'),comparisons=all('[data-compare]'),cards=all('[data-actor]')
 let current=0,scene=0,queue=[],position=0,mode='single',state='idle',request=0
 const number=n=>String(n).padStart(2,'0')
 // Preview the actual level envelope of the selected recordings. Decoding is
 // optional and independent from playback, including in local file previews.
 const waves=new WeakMap()
 let decoder
 async function preview(clip,element){
  element.replaceChildren()
  if(!window.OfflineAudioContext||matchMedia('(max-width:800px)').matches)return
  const width=46
  try{
   if(!waves.has(clip)){
    decoder??=new OfflineAudioContext(1,1,24000)
    const data=Uint8Array.from(atob(clip.src.split(',')[1]),ch=>ch.charCodeAt(0))
    const buffer=await decoder.decodeAudioData(data.buffer)
    const samples=buffer.getChannelData(0)
    const rms=Array.from({length:width},(_,i)=>{
     const begin=Math.floor(i*samples.length/width),end=Math.floor((i+1)*samples.length/width)
     let power=0
     for(let n=begin;n<end;n++)power+=samples[n]**2
     return Math.sqrt(power/(end-begin))
    })
    const top=Math.max(.001,...rms)
    const bars=rms.map(n=>'<i style="height:'+Math.round(9+91*n/top)+'%"></i>').join('')
    waves.set(clip,'<span>'+bars+'</span>'+buffer.duration.toFixed(1)+' 秒')
   }
   if(heroes[current].clips.includes(clip))element.innerHTML=waves.get(clip)
  }catch{ /* Unsupported codecs still have the regular player. */ }
 }
 // One shared audio element prevents overlap and keeps the original tap's media permission.
 function choose(id){
  current=id
  const actor=heroes[id]
  $('#portrait').style.cssText=actor.art
  $('#portrait').setAttribute('aria-label',actor.name+' 立绘')
  $('#ordinal').textContent=number(id+1)+' / '+number(heroes.length)
  $('#name').textContent=actor.name
  $('#role').textContent=actor.role
  $('#voice').textContent=actor.voice
  $('#ability').textContent=actor.skill
  $('#mark').innerHTML=cards[id].querySelector('template').innerHTML
  rows.forEach((row,i)=>{
   row.querySelector('.words').textContent=actor.clips[i].text
   preview(actor.clips[i],row.querySelector('.wave'))
   row.setAttribute('aria-label',actor.clips[i].label+'，'+actor.clips[i].text)
  })
  cards.forEach((card,i)=>card.setAttribute('aria-pressed',String(id===i)))
  const card=cards[id].getBoundingClientRect(),band=deck.getBoundingClientRect()
  if(card.left<band.left||card.right>band.right)deck.scrollLeft+=card.left-band.left-(band.width-card.width)/2
 }
 function show(next,message){
  state=next
  const live=state==='playing',active=live||state==='paused'
  document.body.dataset.state=state
  hold.disabled=!active
  hold.querySelector('span').textContent=state==='paused'?'继续':'暂停'
  $('#trio').setAttribute('aria-pressed',String(active&&mode==='trio'))
  rows.forEach((b,i)=>b.setAttribute('aria-pressed',String(active&&scene===i)))
  comparisons.forEach((b,i)=>b.setAttribute('aria-pressed',String(active&&mode==='compare'&&scene===i)))
  const track=heroes[current].clips[scene]
  const label=mode==='compare'?track.label+'对比':mode==='trio'?'三句连听':'单句试听'
  notice.textContent=message||[state==='paused'?'已暂停':'',label,heroes[current].name,mode==='compare'?'':track.label,
    queue.length>1?(position+1)+' / '+queue.length:''].filter(Boolean).join(' · ')
 }
 function progress(){
  const ratio=sound.duration>0?sound.currentTime/sound.duration:0
  $('#lines').style.setProperty('--progress',String(ratio))
 }
 function resume(){
  const token=++request
  show('playing')
  sound.play().catch(e=>{
   if(token!==request)return
   if(e.name==='NotAllowedError')show('paused','播放受限，点「继续」恢复')
   else show('idle','这句未能播放，请重新点选')
  })
 }
 function toggle(){
  if(state==='playing'){
   request++
   sound.pause()
   show('paused')
  }else if(state==='paused')resume()
  else start('trio',current)
 }
 function load(){
  const [actor,cue]=queue[position]
  if(actor!==current)choose(actor)
  scene=cue
  sound.src=heroes[current].clips[scene].src
  $('#lines').style.setProperty('--progress','0')
  resume()
 }
 function start(kind,id,cue=scene){
  mode=kind
  position=0
  if(kind==='trio')queue=heroes[id].clips.map((_,i)=>[id,i])
  else if(kind==='compare')queue=heroes.map((_,i)=>[(id+i)%heroes.length,cue])
  else queue=[[id,cue]]
  load()
 }
 function jump(id){
  // A manual jump preserves the comparison scene and its original stopping point.
  if(mode==='compare'&&state!=='idle'){
   position=queue.findIndex(([actor])=>actor===id)
   load()
  }else start(mode==='trio'?'trio':'single',id)
 }
 function step(d){jump((current+d+heroes.length)%heroes.length)}
 sound.onended=()=>{
  if(!sound.ended||state!=='playing')return
  if(position+1<queue.length){position++;load()}
  else show('idle',mode==='compare'?'已听完 '+heroes.length+' 位武将的'+heroes[current].clips[scene].label:
   heroes[current].name+' · '+(mode==='trio'?'三句':'单句')+'已播完')
 }
 sound.ontimeupdate=progress
 sound.onpause=()=>{
  if(state==='playing'&&sound.paused&&!sound.ended&&!sound.error){request++;show('paused')}
 }
 sound.onerror=()=>{
  if(!sound.error)return
  request++
  show('idle','录音载入失败，请重新点选')
 }
 rows.forEach((row,i)=>row.onclick=()=>{
  if(state!=='idle'&&scene===i)toggle()
  else start('single',current,i)
 })
 comparisons.forEach((b,i)=>b.onclick=()=>start('compare',current,i))
 cards.forEach((card,i)=>{
  card.querySelector('span').textContent=heroes[i].name
  card.onclick=()=>{
   jump(i)
   if($('#lines').getBoundingClientRect().bottom<0)window.scrollTo(0,0)
  }
 })
 $('#prev').onclick=()=>step(-1)
 $('#next').onclick=()=>step(1)
 $('#trio').onclick=()=>start('trio',current)
 hold.onclick=toggle
 window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return
  if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
   e.preventDefault()
   step(e.code==='ArrowLeft'?-1:1)
  }
  if(e.code==='Space'&&e.target===document.body){e.preventDefault();if(!e.repeat)toggle()}
 })
 choose(0)
 show('idle','点选台词单听，选将可切换声线')
}

const css=`
:root{
 --paper:#fae9bf;--gold:#f6d48a;--line:#bf995a94;--ink:#361f0b;--wine:#831e14;
 --serif:"Songti SC","STSong","Noto Serif CJK SC","SimSun",serif;
 --gutter:clamp(15px,4vw,72px);
 color-scheme:dark;
 font:clamp(14px,min(1.22vw,1.95vh),19px)/1.5 -apple-system,"PingFang SC","Microsoft YaHei",sans-serif;
}
*{box-sizing:border-box}
body{margin:0;color:var(--paper);background:#1f130f;min-height:100vh}
body:before{content:"";position:fixed;inset:0;z-index:-1;background:
 linear-gradient(#160c07cc,#24130974 42%,#120a05dc 77%,#130c08),
 radial-gradient(ellipse at 56% 40%,#1c0f0ac9 10%,#2011075e 66%),
 var(--scene) center center/cover}
button{appearance:none;display:inline-flex;align-items:center;justify-content:center;gap:.5em;font:inherit;color:inherit;background:none;cursor:pointer;padding:0;border:none;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
button:focus-visible{outline:3px solid #fff5cb;outline-offset:2px}
button:disabled{cursor:default;opacity:.58}
button:active:not(:disabled){scale:.985}
button,button:before{transition:border-color .15s,filter .15s,box-shadow .15s}
button svg{width:1.15em;height:1.15em;flex:none}
svg{display:block}
h1,h2,p{margin:0}
main{max-width:1480px;margin:auto;padding:0 var(--gutter) max(20px,env(safe-area-inset-bottom))}
header,header h1,.brand,.eyebrow,.transport,.row,.compare,.cast-bar,.bar-title,.profile-name,#status{display:flex;align-items:center}
header{height:clamp(76px,10.5vh,112px);justify-content:space-between;position:relative;text-shadow:0 2px 5px #210900}
header:after,.cast-bar:after{content:"";height:1px;background:linear-gradient(90deg,transparent,#dabc8299 18% 82%,transparent);position:absolute;bottom:0;left:0;right:0}
.brand{font:2.4rem/1 Ma,var(--serif);color:var(--gold)}
.brand svg{height:1em;margin-right:.12em}
.brand em{font:bold italic 1em/.96 Georgia,serif;letter-spacing:-.09em;margin-right:.12em}
h1{color:#ffe3a4;font:500 2.25rem/1.2 Ma,var(--serif);gap:.44em;letter-spacing:.1em;white-space:nowrap;position:absolute;left:50%;transform:translateX(-50%)}
.wing{width:2.25em}
.wing:last-child{transform:scaleX(-1)}
.count{font:1rem var(--serif);letter-spacing:.06em}
.count b{font:500 1.2em Georgia,serif;color:var(--gold);margin:0 .1em}
.stage{width:100%;max-width:64rem;margin:clamp(18px,3vh,42px) auto;display:grid;grid-template-columns: minmax(0,28%) minmax(0,1fr);column-gap:clamp(28px,4vw,80px);align-items:center;position:relative}
#portrait{position:relative;align-self:stretch;background:linear-gradient(180deg,#331e0921,transparent 39%,#21090018 76%,#1a0a03bc),var(--sheet) var(--x) var(--y)/200.15% 200.15%;width:100%;aspect-ratio:2/3;min-height:0;align-self:center;box-shadow:0 10px 30px #0f0705c9,0 0 20px #f7ad4421,inset 0 0 0 2px #341805}
#portrait:before{position:absolute;content:"";inset:0;box-shadow:inset 0 0 24px #260e07a6}
.frame{position:absolute;inset:0;width:100%;height:100%;color:#ffdd91;filter:drop-shadow(0 1px 1px #200c04)}
#portrait{grid-row:1/4;grid-column:1}
#ability{position:absolute;bottom:4%;left:50%;transform:translateX(-50%);white-space:nowrap;background:linear-gradient(180deg,#4d3015ee,#231307eb);padding:.18em 1.1em;border-block:1px solid var(--gold);font:bold 1.11em/1.6 var(--serif);color:#ffe7a7;letter-spacing:.07em;text-shadow:0 2px 3px #120604}
#mark{width:2.35em;height:2.75em;display:grid;place-items:center;padding:.45em .32em .65em;color:#ffdf9e;position:absolute;left:8%;top:0;clip-path:polygon(0 0,100% 0,100% 100%,50% 80%,0 100%);background:linear-gradient(#a7301e,#60130c);border-inline:1px solid #e6bc72}
#mark svg{height:100%;width:100%}
.profile{align-self:end;text-shadow:0 2px 5px #140800;min-width:0}
.profile-name{gap:1em;flex-wrap:wrap}
h2{font:700 2.85em/1.1 Georgia,var(--serif);color:#ffe3a6;letter-spacing:-.025em}
#role{background:#812216;border:1px solid #db9d5b;color:#ffdda1;box-shadow:inset 0 0 0 2px #5b1a0d;padding:.25em .65em;font:600 1.03em/1.3 var(--serif);letter-spacing:.13em}
#ordinal{margin-left:auto;font:1em Georgia,serif;font-variant-numeric:tabular-nums;letter-spacing:.08em;color:var(--gold)}
#voice{color:#fff0cf;line-height:1.65;margin:.5em 0 .8em;text-wrap:pretty;max-width:50em}
#lines{display:grid;gap:.5em;align-self:center}
.row{
 text-align:left;justify-content:flex-start;position:relative;overflow:hidden;
 min-height:3.2em;padding:.55em 1.05em;gap:.93em;
 background:linear-gradient(105deg,#e6c890,#fff0c9 44%,#efd6a6 89%,#d9b77e);
 color:var(--ink);border:1px solid #ffdba0;border-radius:3px;
 box-shadow:0 3px 5px #1d0d0788,inset 0 0 0 2px #edcd91,inset 0 0 0 3px #a2672e75
}
.row .cue{color:#802314;font:700 1em/1 var(--serif);letter-spacing:.09em;padding-right:.8em;white-space:nowrap;border-right:1px solid #a27143}
.words{font:600 1.13em/1.45 var(--serif)}
.wave{display:flex;gap:.72em;align-items:center;color:#6e3f24;font-size:.86em;font-variant-numeric:tabular-nums;margin-left:auto;white-space:nowrap}
.wave span{display:flex;align-items:center;justify-content:space-between;width:clamp(82px,10vw,155px);height:1.8em;opacity:.65}
.wave i{width:1.5%;min-height:2px;background:currentColor}
.row[aria-pressed=true] .wave{color:#a4260c}
.row[aria-pressed=true] .wave span{opacity:1}
.row .icon{border-radius:100%;border:1px solid #82411a;padding:.32em;color:#7f2a15}
.row .icon svg{width:1.02em;height:1.02em}
.row:after{content:"";position:absolute;bottom:0;left:0;right:0;height:4px;background:#b13316;transform-origin:left;transform:scaleX(0)}
.row[aria-pressed=true]:after{transform:scaleX(var(--progress));transition:transform .23s linear}
.row[aria-pressed=true]{background:linear-gradient(112deg,#ffe4ae,#fff6da 65%,#fad69c);box-shadow:inset 0 0 0 2px #be6a2a,0 0 16px #ffc3545e}
.row[aria-pressed=true] .icon{background:#9d2416;color:#ffe9b0}
.transport{display:grid;grid-template-columns:1fr 1.55fr 1fr 1fr;gap:.65em;margin-top:1.1em}
.transport button,.compare button{
 background:linear-gradient(#593718,#301c0f);color:#ffe5b4;border:1px solid #c69c5f;
 border-radius:3px;min-height:2.9em;font:600 1.04em/1.1 var(--serif);
 box-shadow:inset 0 0 0 2px #301806,0 3px 7px #1f0c0533;white-space:nowrap
}
#next{flex-direction:row-reverse}
#trio,.compare button[aria-pressed=true]{background:linear-gradient(165deg,#bf4930,#8e2114 46%,#5d110e);border-color:#fedc92;box-shadow:inset 0 0 0 2px #61140c,inset 0 0 0 3px #fbbe6880,0 3px 8px #1c0c09}
#trio[aria-pressed=true]{box-shadow:0 0 12px #ffb62598,inset 0 0 0 2px #61140c,inset 0 0 0 3px #fbbe6880}
#status{min-height:1.7rem;margin-top:.5em;color:#efdaae;justify-content:center;text-align:center;font-size:.94rem;line-height:1.45}
body[data-state=playing] #status{color:#ffdf8c}
.pauseIcon,body[data-state=paused] #hold .pauseIcon,body[data-state=playing] .row[aria-pressed=true] .playIcon{display:none}
body[data-state=playing] .row[aria-pressed=true] .pauseIcon,body:not([data-state=paused]) #hold .pauseIcon{display:block}
body:not([data-state=paused]) #hold .playIcon{display:none}
.playIcon,.pauseIcon{line-height:0}
.cast-bar{position:relative;justify-content:space-between;padding:0 0 .76em;gap:.7em}
.bar-title{font:600 1.3em/1.2 var(--serif);color:var(--gold);letter-spacing:.08em;gap:.42em;white-space:nowrap}
.bar-title svg{width:1.1em}
.compare{gap:.62em;font-size:.94em;white-space:nowrap}
.compare button{padding:.35em 1.1em;min-height:2.42em}
.compare button svg{width:.8em}
.compare span{color:#f5d8aa}
#roster{margin:.85em auto 0;display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:clamp(8px,1.2vh,14px)}
#roster button{position:relative;min-width:0;height:clamp(85px,12.55vh,134px);background:#211006;border:1px solid #a07a4f;border-radius:3px;overflow:hidden;isolation:isolate}
#roster button:after{content:"";position:absolute;top:-5%;left:0;width:100%;aspect-ratio:2/3;background:var(--sheet) var(--x) var(--y)/200.2% 200.2%;z-index:-2}
#roster button:before{content:"";position:absolute;inset:0;background:linear-gradient(transparent 40%,#13080355 57%,#160905ea 89%);z-index:-1}
#roster button span{position:absolute;bottom:4%;left:0;right:0;color:#fff4d5;font:bold 1em Georgia,var(--serif);text-shadow:0 1px 3px #130700;letter-spacing:.015em}
#roster [aria-pressed=true]{box-shadow:0 0 0 1px #ffc55a,0 0 13px #ffbd4569,inset 0 0 0 2px #ffda80;border-color:#fff0b5}
#roster [aria-pressed=true]:before{background:linear-gradient(transparent 44%,#150a039c 63%,#842815ef 99%)}
#roster [aria-pressed=true] span{color:#ffe8a3}
@media(hover:hover){button:not(:disabled):hover{filter:brightness(1.13);border-color:#ffe3ab}}
@media(min-width:901px) and (max-height:875px){
 header{height:65px}.stage{max-width:61rem;margin:15px auto}#roster button{height:clamp(78px,12vh,104px)}
 .row{min-height:3.1em;padding:.4em .92em}
}
@media(max-width:1120px){
 #roster button span{font-size:clamp(11px,1.25vw,14px)}
 .wave span{width:85px}
}
@media(max-width:800px){.wave{display:none}.row .icon{margin-left:auto}}
@media(max-width:900px){
 :root{--gutter:3vw}
 header{height:70px}h1{font-size:1.95rem}.wing{width:1.45em}
 .stage{column-gap:1.4em;margin:1.5em auto}
 #roster{grid-template-columns:repeat(5,minmax(0,1fr))}
 #roster button{height:clamp(85px,14vw,126px)}
 #roster button span{font-size:1.02em}
}
@media(max-width:670px){
 :root{--gutter:4vw}
 header{height:64px}.count{display:none}
 .brand{font-size:1.85em}
 h1{font-size:clamp(1.28rem,5.4vw,1.86rem);position:relative;left:auto;transform:none;gap:.32em}
 .stage{margin:16px auto 12px;grid-template-columns:31% minmax(0,1fr);gap:13px 16px}
 #portrait{grid-row:1}
 #ability{font-size:.9em;padding:.15em .7em}
 #mark{font-size:.7em}
 .profile{align-self:center}
 .profile-name{gap:.55em}
 h2{font-size:clamp(1.64rem,7vw,2.5rem);width:100%}
 #role{font-size:.94em;letter-spacing:.07em}
 #ordinal{font-size:.95em}
 #voice{margin:.64em 0 0;font-size:.97em;line-height:1.55}
 #lines,.controls{grid-column:1/-1}
 .row{min-height:48px;padding:.55em .78em;gap:.72em}
 .words{font-size:1.08em}
 .transport{margin:0;gap:6px;grid-template-columns:1fr 1.5fr 1fr 1fr}
 .transport button{min-height:44px;font-size:.98em;gap:.25em}
 .transport button svg{width:.96em;height:.96em}
 #trio svg{display:none}
 #status{font-size:.88em;margin-top:.5em}
 .cast-bar{justify-content:space-between;gap:.25em;padding-bottom:.55em}
 .bar-title{font-size:1.08em;letter-spacing:0}
 .bar-title svg,.compare span{display:none}
 .compare{gap:.38em;font-size:.94em}
 .compare:before{content:"对比";color:#f2d6a8;margin-right:.1em}
 .compare button{min-height:38px;padding:.32em .65em;gap:.25em}
 #roster{grid-template-columns:none;grid-template-rows:repeat(2,auto);grid-auto-flow:column;grid-auto-columns:21%;overflow-x:auto;scroll-snap-type:x proximity;overscroll-behavior-x:contain;gap:8px;margin:.3em -4vw 0;padding:5px 4vw 12px;scroll-padding-inline:4vw;scrollbar-width:thin;scrollbar-color:#9a6a36 transparent}
 #roster button{height:clamp(78px,20vw,110px);scroll-snap-align:start}
 #roster button span{font-size:clamp(10px,3.1vw,15px)}
}
@media(max-width:365px){
 .stage{column-gap:12px}#role{font-size:.82em}#ordinal{font-size:.8em}
 .transport button{font-size:.92em}.transport button svg{display:none}
 .compare button{padding:.3em .6em}.compare svg{display:none}
 .words{font-size:1em}#roster{grid-auto-columns:23%}
}
@media(prefers-reduced-motion:reduce){*,*:before,*:after{transition:none!important}}
`

export function renderAudition(){
 const cast=readCast()
 const sheets=[...'abcdefgh'].map(k=>'--han-'+k+':url("'+data('assets/han-'+k+'.webp','image/webp')+'")').join(';')
 const scene=data('assets/han-bg.webp','image/webp')
 const font=data('assets/ma.woff2','font/woff2')
 const icons='<i class="playIcon">'+play+'</i><i class="pauseIcon">'+pause+'</i>'
 const lines=cues.map(([key,label])=>'<button class="row" data-cue="'+key+'"><span class="cue">'+label+'</span><span class="words"></span><span class="wave" aria-hidden="true"></span><i class="icon">'+icons+'</i></button>').join('')
 const compare=cues.map(([key,label])=>'<button data-compare="'+key+'" aria-label="逐将对比'+label+'">'+play+label+'</button>').join('')
 const roster=cast.map(h=>'<button data-actor="'+h.id+'" style="'+h.art+'"><span></span><template>'+seal(h.id)+'</template></button>').join('')
 const safe=JSON.stringify(cast).replaceAll('<','\\u003c')
 return `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#24140e">
<title>AI杀 · 二十八将试音台</title>
<style>
@font-face{font-family:Ma;src:url("${font}") format("woff2");font-display:swap}
:root{--scene:url("${scene}");${sheets}}
${css}
</style>
</head><body>
<main>
<header>
 <div class="brand">${logo}<em>AI</em>杀</div>
 <h1>${wing}二十八将试音台${wing}</h1>
 <div class="count"><b>${cast.length}</b> 将 · <b>${cast.length*cues.length}</b> 句台词</div>
</header>
<section class="stage" aria-label="当前武将">
 <div id="portrait" role="img">${frame}<span id="mark"></span><span id="ability"></span></div>
 <div class="profile"><div class="profile-name"><h2 id="name"></h2><span id="role"></span><span id="ordinal"></span></div><p id="voice"></p></div>
 <div id="lines">${lines}</div>
 <div class="controls"><div class="transport">
  ${glyph('prev','上一位')}
  <button id="trio">${play}连听三句</button>
  <button id="hold">${icons}<span>暂停</span></button>
  ${glyph('next','下一位')}
 </div><p id="status" role="status"></p></div>
</section>
<section aria-label="武将列表">
 <div class="cast-bar"><div class="bar-title">${icon('people')}全将一览</div>
 <div class="compare"><span>逐将对比</span>${compare}</div></div>
 <div id="roster">${roster}</div>
</section>
</main>
<audio preload="none" playsinline></audio>
<script>(${audition.toString()})(${safe})</script>
<!--
${read('LICENSE-MaShanZheng.txt','utf8').replaceAll('--','==')}
-->
</body></html>`
}

if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url)){
 const out=process.argv[2]?resolve(process.argv[2]):resolve(root,'二十八将试音台.html')
 const html=renderAudition()
 mkdirSync(dirname(out),{recursive:true})
 writeFileSync(out,html)
 console.log(out,(Buffer.byteLength(html)/1048576).toFixed(2)+' MiB')
}
