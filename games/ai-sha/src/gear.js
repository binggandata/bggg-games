import {world,cards,hardware} from './catalog.js'
import {terms} from './lore.js'
import {slotIcons} from './slot-icons.js'

const parts=[
 {name:'算力',key:'compute',symbol:'bolt',ids:hardware.filter(id=>cards[id].slot==='compute'),empty:'处理器四选一'},
 {name:'存储',key:'storage',symbol:'deck',ids:hardware.filter(id=>cards[id].slot==='storage'),empty:'扩充手牌或回收'},
 {name:'互联',key:'link',symbol:'people',ids:hardware.filter(id=>cards[id].slot==='link'),empty:'技能或响应补牌'},
 {name:'武器',symbol:'sword',ids:[10,21],empty:'长弓或短刃'},
 {name:'防具',symbol:'guard',ids:[22],empty:'安全沙箱'},
 {name:'宝物',symbol:'gem',ids:[23],empty:'激活函数'}
]
const taglines={
 25:'谋略返还算力',26:'风暴、群攻减费',27:'缺牌时多摸',28:'侦察、强化补牌',
 29:'手牌上限加二',30:'回收「幻觉」',31:'技能联动补牌',32:'响应后补牌'
}
const descriptions={
 25:'每回合打出第一张谋略牌，返还 1 点算力。',
 26:'每回合先出的「算力风暴」或「分布式训练」少花 1 点算力。',
 27:'自己回合开始时若手牌不超过 1 张，多摸 1 张。',
 28:'每回合首张侦察或强化牌让你多摸 1 张。',
 29:'手牌上限 +2。局内装上时摸 1 张，开局预装不摸牌。',
 30:'回合结束时手牌不超过 2 张，取回弃牌堆中最近的「幻觉」。',
 31:'发动技能时，自己和手牌最少的一名已知友军各摸 1 张。每轮一次。',
 32:'每轮第一次打出「事实核查」「拒答」或「反向传播」后，摸 1 张。'
}
const chip='<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2v4m6-4v4m6-4v4M10 26v4m6-4v4m6-4v4M2 10h4m-4 6h4m-4 6h4m20-12h4m-4 6h4m-4 6h4"/><rect x="6" y="6" width="20" height="20" rx="3"/><path d="m16 9 7 7-7 7-7-7z"/><path d="m16 13 3 3-3 3-3-3z" fill="currentColor" stroke="none"/></svg>'
const setupName=id=>id===-1?'不带装备':id===-2?'全员随机':id===25?'华为昇腾 910B':world.cards[id]
const encode=value=>value==='random'?-2:hardware.includes(value)?value:-1
const decode=id=>id===-2?'random':hardware.includes(id)?id:null
const indexAttr=id=>'data-id="'+id+'"'
const art=(id,spell)=>'<div class="g-art">'+spell(id)+'</div>'

const slotTips=[
 '处理器可以返还算力、降低出牌费用或增加摸牌。每回合至多触发一次。',
 '扩大手牌上限，或在回合结束时从弃牌堆回收「幻觉」。',
 '发动技能或打出响应牌时补牌，每轮至多触发一次。',
 '长弓将射程增至 2，短刃让「幻觉」无视 1 点护甲。',
 '自动抵挡一次谋略、侦察或过拟合，随后消耗。',
 '每次发动角色技能，额外摸 1 张牌并获得 1 点算力。'
]
const gearName=id=>id===10?'长程注意 · 长弓':id===21?'稀疏注意 · 短刃':setupName(id)
function used(p,part,id){
 return id!==29&&part.key&&p[part.key+'Used']
}
function status(p,part,id){
 if(used(p,part,id))return part.key==='link'?'本轮已用':'本回合已用'
 if(id===29)return '上限常驻'
 if(id===22)return '抵挡后消耗'
 if(id===27)return '回合开始时'
 return part.key?'未触发':'常驻'
}
// Fixed slot order for all seats, including an entirely empty loadout.
export function gearBadge(g,p,spell){
 const worn=g.equipment(p)
 const slots=parts.map((part,k)=>{
  const id=worn.find(item=>part.ids.includes(item))
  const filled=id!==undefined,spent=filled&&used(p,part,id)
  const name=part.name+'槽'
  const summary=filled?gearName(id)+'，'+status(p,part,id)+'，'+(descriptions[id]||g.describe(id)):'空槽，'+slotTips[k]
  return `<button class="g-slot g-type-${k} ${filled?'g-equipped':'g-vacant'}${spent?' g-spent':''}"
   data-act="gearSlot" data-id="${p.i*10+k}" data-slot="${k}" ${filled?'data-item="'+id+'"':''}
   aria-haspopup="dialog" aria-label="${p.name}的${name}，${summary}">
   ${filled?'<span class="g-mini">'+spell(id)+'</span>':slotIcons[k]}
   ${spent?'<i class="g-mark" aria-hidden="true"></i>':''}
  </button>`
 }).join('')
 return `<div class="g-badge" role="group" data-id="${p.i}" data-count="${worn.length}" aria-label="${p.name}的装备，已装 ${worn.length} 件">${slots}</div>`
}

// Keep the single preview outside the filtered portraits. Its arrow follows
// the focused slot even at the edges of a narrow viewport.
export function bindGearHints(root,game,spell,skillInfo){
 const tip=document.createElement('div')
 tip.id='gear-tip'
 tip.hidden=true
 tip.setAttribute('role','tooltip')
 document.body.append(tip)
 let current,pointed=false
 function hide(){
  current=null
  tip.hidden=true
 }
 function reveal(el){
  const g=game()
  if(!g||g.over||current===el||document.querySelector('dialog[open],.floating'))return
  current=el
  const box=el.getBoundingClientRect()
  const slot=el.dataset.slot
  let title,detail,state,image,foot
  if(slot!==undefined){
   const part=parts[slot],p=g.players[+el.parentElement.dataset.id]
   const id=Number(el.dataset.item),filled=Number.isInteger(id)
   title=filled?gearName(id):part.name+'槽'
   detail=filled?(descriptions[id]||g.describe(id)):slotTips[slot]
   state=filled?part.name+'槽 · '+status(p,part,id):'空槽'
   image=filled?spell(id):slotIcons[slot]
   foot=filled?'点击查看同槽装备':'可装　'+part.ids.map(gearName).join('、')
  }else{
   const p=g.me
   title=p.skill
   detail=skillInfo(p)
   image=el.querySelector('svg').outerHTML
   state=g.round<p.ready?'冷却中 · 第 '+p.ready+' 轮就绪':'角色技能'
   foot=el.dataset.hint
  }
  tip.className=slot===undefined?'g-skill-tip':'g-type-'+slot
  tip.innerHTML='<div class="g-tip-icon">'+image+'</div><div><strong>'+title+'</strong><small>'+state+'</small></div><p>'+detail+'</p><div class="g-tip-foot">'+foot+'</div>'
  tip.hidden=false
  const center=box.left+box.width/2,w=tip.offsetWidth,h=tip.offsetHeight
  const left=Math.max(8,Math.min(innerWidth-w-8,center-w/2))
  const above=box.top>=h+16
  tip.classList.toggle('below',!above)
  tip.style.left=left+'px'
  tip.style.top=Math.max(8,Math.min(innerHeight-h-8,above?box.top-h-10:box.bottom+10))+'px'
  tip.style.setProperty('--pin',Math.min(w-12,Math.max(12,center-left))+'px')
 }
 const target=e=>e.target.closest('.g-slot,.mine .power')
 // A click can redraw the whole table under the stationary pointer. Do
 // not open a new hint until the pointer has actually moved again.
 root.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'||e.buttons)return
  pointed=true
  const el=target(e)
  if(el)reveal(el)
  else if(current)hide()
 })
 root.addEventListener('pointerover',e=>{
  if(!pointed||e.pointerType==='touch'||e.buttons)return
  const el=target(e)
  if(el)reveal(el)
 })
 root.addEventListener('pointerout',e=>{
  if(current&&(!(e.relatedTarget instanceof Node)||!current.contains(e.relatedTarget)))hide()
 })
 root.addEventListener('focusin',e=>{
  const el=target(e)
  if(el?.matches(':focus-visible'))reveal(el)
 })
 root.addEventListener('focusout',hide)
 root.addEventListener('pointerdown',()=>{pointed=false;hide()})
 window.addEventListener('blur',hide)
 window.addEventListener('resize',hide)
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&current){
   e.stopImmediatePropagation()
   pointed=false;hide()
  }
 })
 return hide
}

export function equipmentUI({game,mode,show,button,icon,portrait,spell,loadout,detail,close,selectGear}){
 const current=encode(loadout)
 const rule=id=>descriptions[id]||game?.describe(id)||cards[id].desc
 const openBook=id=>button('gearDetail','装备原理','book','g-book',indexAttr(id))
 const partTitle=part=>'<h3>'+icon(part.symbol)+part.name+'槽<i></i></h3>'

 function feature(id){
  const part=parts.find(r=>r.ids.includes(id))
  const label=part?part.name+'槽':id===-1?'标准开局':'随机开局'
  const image=part?art(id,spell):id===-1?chip:icon('dice')
  const intro=part?rule(id):id===-1?'所有角色从空装备槽开始，起手 5 张牌。':'每人从牌堆随机装备一件硬件，再领取 5 张手牌。'
  const extra=part?terms[id].lesson:id===-1?'牌堆仍有全部装备。你可以在出牌阶段打出装备牌，也可以先选一件硬件带入对局。':'开局先看装备的触发条件。局中打出同槽位的新装备，可以换下原来的一件。'
  return `<div class="g-seal${part?' has-art':''}">${image}</div>
  <div class="g-overline">${label}</div><h2>${setupName(id)}</h2><p>${intro}</p>
  <div class="g-lesson">${extra}</div>${part?openBook(id):''}`
 }

 function choice(id){
  const extra=indexAttr(id)+' aria-pressed="false"'
  if(id<0)return button('gearPick',setupName(id),id===-1?'close':'dice','g-alternative',extra)
  return `<button class="g-device" data-act="gearPick" ${extra}>${art(id,spell)}
    <span><b>${setupName(id)}</b><small>${taglines[id]}</small></span><i>${icon('check')}</i></button>`
 }
 function pick(id){
  const panel=document.querySelector('#popup .g-setup')
  if(!panel)return
  panel.dataset.choice=id
  panel.querySelectorAll('[data-act="gearPick"]').forEach(el=>el.setAttribute('aria-pressed',Number(el.dataset.id)===id))
  panel.querySelector('.g-feature').innerHTML=feature(id)
  panel.querySelector('[data-act="gearConfirm"]').dataset.id=id
  panel.querySelector('.g-choice').textContent=(current===id?'当前设置':'准备改为')+' · '+setupName(id)
  panel.querySelector('.g-advice').textContent=id===-1?'开局无装备，局中仍可摸到装备牌。':id===-2?'你与其他角色各随机装备一件硬件。':'你带入选中的硬件，其他角色各随机一件。'
 }
 function setup(id=current){
  const groups=parts.slice(0,3).map(part=>`<section>${partTitle(part)}
   <div class="g-devices">${part.ids.map(choice).join('')}</div></section>`).join('')
  show('loadout','开局装配',`<div class="g-setup">
   <section class="g-feature" aria-live="polite"></section>
   <div class="g-rack"><div class="g-alternatives">${choice(-1)}${choice(-2)}</div>${groups}</div>
   <div class="g-foot"><div><b class="g-choice"></b><small class="g-advice"></small></div>${button('gearConfirm','确认装配','check','gold')}</div>
  </div>`,true)
  pick(id)
 }
 const installed=(p,part)=>game.equipment(p).find(id=>part.ids.includes(id))
 const ready=(p,part)=>status(p,part,installed(p,part))

 function inventory(seat){
  const p=game.players[seat]||game.me
  const worn=game.equipment(p)
  const tabs=game.players.map(r=>`<button class="g-seat" data-act="gear" data-id="${r.i}" aria-pressed="${r===p}" title="${r.name}">
   <div class="g-head">${portrait(r.id)}</div><span class="${r.name.length>=7?'lengthy':''}">${r.i?r.name:'自己'}</span><b>${game.equipment(r).length}</b></button>`).join('')
  const slots=parts.map((part,k)=>{
   const id=installed(p,part),enabled=id!==undefined
   const state=enabled?(ready(p,part)||'已装备'):'空槽'
   return `<button class="g-cell${enabled?' occupied':''}" data-act="gearSlot" data-id="${p.i*10+k}">
    <span class="g-slotlabel">${part.name}<small>${state}</small>${icon('next')}</span>
    <div class="g-item">${enabled?art(id,spell):'<div class="g-art g-ghost">'+icon(part.symbol)+'</div>'}
    <div><b>${enabled?world.cards[id]:part.empty}</b><p>${enabled?game.describe(id):'查看可用装备'}</p></div></div></button>`
  }).join('')
  const beginning=p.loadout==null?'未携带':world.cards[p.loadout]
  const status=p.hp?worn.length+' / '+parts.length+' 件':(game.pending??game.waiting)?.kind==='save'&&(game.pending??game.waiting).target===p.i?'濒死':'已退场'
  show('gear','军备一览',`<div class="g-inventory">
   <div class="g-tabs" style="--seats:${game.players.length}">${tabs}</div>
   <div class="g-summary"><b>${p.name}<small>${status}</small></b><span>起装 · ${beginning}</span></div>
   <div class="g-slots">${slots}</div>
   <div class="g-foot"><div><b>${p.hp?'射程 '+(p.bow?2:1)+'　手牌上限 '+game.handLimit(p):'查看装备详情'}</b>
   <small>点槽位查看效果。打出新装备会替换同槽旧件。</small></div>${button('close','返回对局','back','dark')}</div>
  </div>`,true)
 }
 function compare(code){
  const p=game.players[Math.floor(code/10)], part=parts[code%10]
  if(!p||!part)return inventory(0)
  const active=installed(p,part)
  const content=part.ids.map(id=>`<button class="g-spec${active===id?' current':''}" data-act="gearDetail" data-id="${id}">
    ${art(id,spell)}<div><b>${world.cards[id]}</b>${active===id?'<em>'+(ready(p,part)||'已装备')+'</em>':''}
    <p>${rule(id)}</p></div>${icon('book')}</button>`).join('')
  const text=part.key?'同槽位只能保留一件。'+(part.key==='link'?'互联槽每轮触发一次。':part.key==='storage'?'上限加成持续生效，额外取牌每回合限一次。':'此槽每回合触发一次。')+'换装不重置次数。':'同槽位只能保留一件。装备可以被「模型剪枝」拆除。'
  show('gearSlot',part.name+'槽',`<div class="g-compare" data-code="${code}">
    <div class="g-summary"><b>${p.name}</b><span>${active===undefined?'当前空槽':'当前 · '+world.cards[active]}</span></div>
    <p class="g-use">${slotTips[code%10]}</p><div class="g-specs">${content}</div><div class="g-foot"><small>${text}</small>${button('gear','返回军备','back','dark',indexAttr(p.i))}</div>
   </div>`)
 }
 function read(id){
  const panel=document.querySelector('#popup .g-setup')
  const code=panel?100+Number(panel.dataset.choice):Number(document.querySelector('#popup .g-compare')?.dataset.code)
  detail(world.heroes.length+id)
  const back=document.querySelector('#popup .choices [data-act="tab"]')
  if(back)back.outerHTML=button('gearReturn',panel?'返回装配':'返回槽位','back','dark',indexAttr(code))
 }
 return (action,i)=>{
  switch(action){
   case 'loadout':if(!game&&mode!=='trial')setup();break
   case 'gearPick':pick(i);break
   case 'gearConfirm':selectGear(decode(i));break
   case 'gear':if(game)inventory(i);break
   case 'gearSlot':if(game)compare(i);break
   case 'gearDetail':read(i);break
   case 'gearReturn':if(i>=100)setup(i-100);else if(game)compare(i);else close();break
   default:return false
  }
  return true
 }
}
