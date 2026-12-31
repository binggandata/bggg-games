import {characters as chars} from './sbf/generated/openFighterRegistry'
import {arenas} from './sbf/generated/openStageRegistry'
import {sfx} from './sound.js'

const $=id=>document.getElementById(id)
const order=[0,14,15,13,16,17,1,12,2,3,6,7,8,9,11,10]
const parties=[[0,14,15,13],[14,6,15,7],[16,17,0,14],[12,8,13,11]]
let party=0
function preview(a){
 const bar=(x,y,w,stroke,color)=>`<path d="M${x-w/2} ${-y}h${w}" stroke="${color}" stroke-width="${stroke}"/>`
 return `<svg aria-hidden="true" viewBox="-1050 -405 2100 674" class="diagram">${bar(0,0,a.length,55,'#ffda82')}${a.tiles.map(([x,y,w])=>bar(x,y,w,43,y<0?'#67faff':'#fff8e6')).join('')}</svg>`
}
export const colors=['#85ffff','#ff9c83','#ffe481','#cfb0ff']
let config,slot=0,rows=[],battleSetup
const hero=i=>chars[config.chosen[i]]
const tag=i=>i===0?'1P':i===1&&config.duo?'2P':'电脑 '+(i+1)
const seat=i=>config.beginner&&i===1?'电脑陪练':tag(i)

function changeMode(mode){
 const beginner=mode===2
 if(beginner&&!config.beginner){
  battleSetup={count:config.count,level:config.level,slot}
  slot=0
  config.count=2
  config.level=1
 }else if(!beginner&&config.beginner&&battleSetup){
  config.count=battleSetup.count
  config.level=battleSetup.level
  slot=battleSetup.slot
  battleSetup=null
 }
 config.beginner=beginner
 config.duo=mode===1
}

export function face(c){
 const n=c.pic,cell=n<3?n:n<7?n-3:n<11?n-7:n-12
 const atlas=n<3?'cast':n<7?'cast2':n<11?'cast3':'cast5'
 if(n===11)return 'background-image:var(--cast4);background-size:cover;'
 return `background-image:var(--${atlas});background-position:${cell%2*100}% ${Math.floor(cell/2)*100}%`
}
function mark(button,on){
 button.classList.toggle('on',on)
 button.setAttribute('aria-pressed',String(on))
}
function section(id,key,value){
 for(const btn of $(id).querySelectorAll('button'))mark(btn,+btn.dataset[key]===value)
}
function fillSeat(i){
 const c=hero(i),el=$('hero'+i),key=config.chosen[i]+'-'+seat(i)
 if(el.dataset.key===key)return
 el.dataset.key=key
 el.style.setProperty('--p',colors[i])
 el.setAttribute('aria-label',`更换${seat(i)}的角色，当前为${c.name}，${c.realm}`)
 el.innerHTML=`<span class="portrait" style="${face(c)}"></span><span class="ink"></span>
  <span class="tag">${seat(i)}</span>
  <span class="summary"><span class="name">${c.name}</span><span>${c.school}　·　${c.realm}</span></span>`
}
function detail(){
 const c=hero(slot)
 const cpu=slot>=1+Number(config.duo)
 const labels=cpu?['法宝','突进','回场','绝技']:slot===1?['.','↔ .','N','↓ .']:['K','↔ K','I','S K']
 const rank=c.pic<2?[c.pic+4,c.pic].map(n=>`<button class="${config.chosen[slot]===n?'on':''}" data-pick="${n}" aria-pressed="${config.chosen[slot]===n}">${chars[n].realm}</button>`).join(''):''
 $('detail').innerHTML=`<div class="bio">
  <strong>${seat(slot)}　${c.name}</strong>
  <span class="attr">${c.attr}</span>
  <span class="rank">${rank}</span>
  <span class="skill-note">${c.style}</span>
 </div>
 <div class="arts">${c.arts.map((a,j)=>`<div><kbd>${labels[j]}</kbd>${a.label}</div>`).join('')}</div>`
}
function renderSeats(){
 const players=$('players')
 slot=Math.min(slot,config.count-1)
 $('team').style.setProperty('--p',colors[slot])
 if(players.children.length!==config.count){
  players.dataset.count=config.count
  players.innerHTML=Array.from({length:config.count},(_,i)=>
   `<button class="hero ${i>=config.count/2?'reverse':''}" id="hero${i}" data-slot="${i}"></button>`).join('')
 }
 for(let i=0;i<config.count;i++)fillSeat(i)
 section('players','slot',slot)
 detail()
 const roster=document.querySelector('.roster')
 roster.setAttribute('aria-label','为'+seat(slot)+'选角')
 for(const btn of roster.children){
  mark(btn,chars[+btn.dataset.pick].pic===hero(slot).pic)
 }
}
export function renderLobby(){
 const {duo,level,count,stage,beginner=false}=config
 const humans=duo?2:1
 $('lobby').classList.toggle('beginner',beginner)
 for(const id of ['counts','next-party','level'])$(id).hidden=beginner
 $('lesson-info').hidden=!beginner
 $('matchups').querySelector('h2').textContent=beginner?'先练招，再实战':'混战人数'
 $('summary').textContent=beginner?'陪练不还手，放心试招':humans+' 名玩家'+(count>humans?'　+　'+(count-humans)+' 名电脑':'　·　同一键盘')
 $('fight').textContent=beginner?'开始修炼':'开 始 斗 法'
 $('center').querySelector('.rules').textContent=(beginner?'实战':'')+'每人两命　·　限时 90 秒'
 section('modes','mode',beginner?2:Number(duo))
 section('counts','count',count)
 section('arenas','stage',stage)
 $('level').innerHTML=beginner?'':count===humans?'<b>双人对战　·　共用键盘</b>':'电脑难度<div class="group">'+
  ['入门','切磋','问鼎'].map((s,i)=>`<button data-level="${i+1}">${s}</button>`).join('')+'</div>'
 section('level','level',level)
 $('scenery').style.backgroundImage='var(--'+arenas[stage].id+')'
 renderSeats()
}
export function initLobby(options){
 config=options.config
 $('fight').onclick=options.play
 $('level').insertAdjacentHTML('afterend','<div id="lesson-info" hidden>练习不限时<span aria-hidden="true"></span>可随时跳过</div>')
 for(const k of ['cast','cast2','cast3','cast4','cast5',...arenas.map(a=>a.id)])document.body.style.setProperty('--'+k,'url('+MEDIA[k]+')')
 if(MEDIA.cookie)$('cookie').src=MEDIA.cookie
 else $('cookie').hidden=true
 $('arenas').innerHTML=arenas.map((a,i)=>`<button class="stage" title="${a.description}" data-stage="${i}" style="background-image:var(--${a.id})"><b>${a.name}</b>${preview(a)}</button>`).join('')
 document.querySelector('.roster').innerHTML=order.map(n=>`<button class="icon" data-pick="${n}" aria-label="选择${chars[n].name}" data-wide="${chars[n].name.length===4}"><span class="face" style="${face(chars[n])}"></span><span class="caption-name">${chars[n].name}</span></button>`).join('')
 $('lobby').addEventListener('click',e=>{
  const el=e.target.closest('button')
  if(!el)return
  const d=el.dataset
  if(config.beginner&&(el.id==='next-party'||d.count!==undefined||d.level!==undefined))return
  if(el.id==='next-party'){
   party=(party+1)%parties.length
   config.chosen=[...parties[party]];slot=0
  }else if(d.slot!==undefined)slot=+d.slot
  else if(d.pick!==undefined)config.chosen[slot]=+d.pick
  else if(d.mode!==undefined)changeMode(+d.mode)
  else if(d.count!==undefined)config.count=+d.count
  else if(d.stage!==undefined)config.stage=+d.stage
  else if(d.level!==undefined)config.level=+d.level
  else return
  const focused=document.activeElement===el
  renderLobby()
  // Preserve keyboard navigation when a level or realm control is rebuilt.
  if(focused&&!el.isConnected){
   const target=d.pick!==undefined?'.rank [data-pick="'+d.pick+'"]':'[data-level="'+d.level+'"]'
   document.querySelector(target)?.focus({preventScroll:true})
  }
  sfx('pick')
 })
 renderLobby()
}

export function initHUD(){
 const hud=$('hud')
 hud.dataset.count=config.count
 hud.innerHTML=Array.from({length:config.count},(_,i)=>{
  const c=hero(i)
  return `<div class="hp" id="hp${i}" style="--p:${colors[i]}">
   <div class="face disc" style="${face(c)}"></div>
   <div class="life${c.name.length>3?' wide-name':''}"><b>${c.name}</b><div><span class="id">${tag(i)}</span><span class="stock"></span></div><div class="guard"></div></div>
   <div class="num"></div></div>`
 }).join('')+`<div id="timer">${arenas[config.stage].name}<b></b></div>`
 rows=[...hud.querySelectorAll('.hp')].map(node=>({
  node,num:node.querySelector('.num'),stock:node.querySelector('.stock'),guard:node.querySelector('.guard')
 }))
}
export function paintHUD(snap,practicing=false){
 for(const f of snap.fighters){
  const {node,num,stock,guard}=rows[f.slot]
  const out=f.stocks<=0
  const v=out?'出局':Math.floor(f.percent)+'%'
  const l='◆'.repeat(Math.max(0,f.stocks))+'◇'.repeat(Math.max(0,2-f.stocks))
  if(num.textContent!==v){
   num.textContent=v
   num.style.color=out?'#c5c6c9':f.percent<45?'white':f.percent<95?'#ffca63':'#ff836e'
   num.classList.toggle('triple',!out&&f.percent>=100)
   node.classList.toggle('out',out)
  }
  if(stock.textContent!==l)stock.textContent=l
  const shield=out?0:Math.round(100*f.shield/f.maxShield)
  if(shield!==rows[f.slot].shield){
   rows[f.slot].shield=shield
   guard.style.setProperty('--remaining',shield+'%')
  }
 }
 const sec=Math.max(0,Math.ceil(snap.remainingTimeMs/1000))
 const val=practicing?'修炼中':snap.suddenDeath?'决胜':Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')
 const timer=$('timer').lastElementChild
 if(timer.textContent!==val){
  timer.textContent=val
  timer.classList.toggle('practicing',practicing)
  timer.classList.toggle('final',!practicing&&(sec<=10||snap.suddenDeath))
 }
}
