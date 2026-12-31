import {KICK,FIST,moves} from './combat.js'
import {Loadout,garageMarkup} from './garage.js'
import {dress,skins} from './outfit.js'
import {Race,tracks,bikes,weapons,timeString} from './race.js'
import {Garage,RaceView} from './render.js'
import {icon,weaponArt} from './icons.js'
import {MiniMap,routePreview} from './minimap.js'
import {powers} from './arcade.js'
import {corners} from './routes.js'
import {Powertrain} from './powertrain.js'
import {AudioEngine} from './audio.js'
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)]
const home=$('#home'),panel=$('#overlay'),play=$('#play'),utility=$('#utility')
const storeName='rider-fury-v2'
let config={sound:true,motorVolume:80,fxVolume:85,bike:0,skin:0,weapon:0,track:0,records:[]}
try{
  const saved=JSON.parse(localStorage.getItem(storeName)||'{}')
  for(const key of Object.keys(config))if(saved[key]!=null)config[key]=saved[key]
  for(const [key,options] of Object.entries({track:tracks,bike:bikes,skin:skins,weapon:weapons}))
    if(!Number.isInteger(config[key])||!options[config[key]])config[key]=0
  for(const k of ['motorVolume','fxVolume'])if(!Number.isFinite(config[k])||config[k]<0||config[k]>100)config[k]=80
  if(!Array.isArray(config.records))config.records=[]
}catch{}
const save=()=>{try{localStorage.setItem(storeName,JSON.stringify(config))}catch{}}
save()
const audio=new AudioEngine(config)
const minimap=new MiniMap($('#map'))
let power,actionQueued=false
const keys=new Set(),pressed=new Map(),mobile=()=>matchMedia('(pointer: coarse), (max-width: 760px)').matches
const driveKeys=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','KeyK','ShiftLeft','ShiftRight'])
const fireBuffer=.14
let loadout,mode='home',modal='',garage,selection,view,race,timer,previous=performance.now(),fireQueued=0,kickQueued=0,punchQueued=0,hitStop=0,messageTime=0,shownWeapon=-1,lastCount,acc=0
const bikeLabel=b=>b.name+' '+b.type
const best=i=>config.records[i]?timeString(config.records[i].time):'暂无记录'
$$('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon))
for(let i=0;i<26;i++){
  const spark=document.createElement('i')
  spark.style.cssText=`left:${Math.random()*95}%;top:${65+Math.random()*45}%;animation-delay:-${Math.random()*5}s;animation-duration:${3+Math.random()*4}s`
  $('.flecks').append(spark)
}
function refresh(){
  const b=bikes[config.bike]
  $('#vehicle').innerHTML=`<strong>${b.electric?'EV':b.no}</strong><div><small>${icon(b.electric?'bolt':'trophy')} ${config.skin?skins[config.skin].name:b.label}</small><b>${bikeLabel(b)}</b></div>`
  const sound=$('[data-do=sound]')
  sound.innerHTML=icon(config.sound?'sound':'muted')
  sound.title=config.sound?'关闭音效':'开启音效'
  sound.setAttribute('aria-pressed',config.sound)
  $('[data-do=screen]').title='切换全屏'
  if(!document.fullscreenEnabled&&!document.documentElement.webkitRequestFullscreen)$('[data-do=screen]').hidden=true
}
refresh()
const button=(action,str,symbol='',css='cta')=>`<button class="${css}" data-do="${action}">${symbol?icon(symbol):''}${str}</button>`
function panelHTML(title,english,body,narrow=false,canClose=true){
  panel.hidden=false
  home.inert=true;utility.inert=true;play.inert=true
  panel.innerHTML=`<section role="dialog" aria-modal="true" aria-label="${title}" class="panel ${narrow?'narrow':''}"><header><h2><i class="slash"></i>${title}<small>${english}</small></h2>
  ${canClose?'<button class="square" aria-label="关闭" data-do="close">'+icon('close')+'</button>':''}</header>${body}</section>`
  panel.scrollTop=0
}
function mixer(){
  const row=(id,label)=>`<label>${label}<input type="range" min="0" max="100" aria-label="${label}" data-volume="${id}" value="${config[id]}"><output>${config[id]}</output></label>`
  return `<section class="mixer"><button type="button" data-do="sound" aria-label="音效开关" aria-pressed="${config.sound}">${icon(config.sound?'sound':'muted')} ${config.sound?'音效已开':'已静音'} <kbd>M</kbd></button>
    ${row('motorVolume','引擎与路面')}${row('fxVolume','战斗与提示')}</section>`
}
function syncSound(){
  const btn=panel.querySelector('.mixer button')
  if(btn){
    btn.setAttribute('aria-pressed',config.sound)
    btn.innerHTML=icon(config.sound?'sound':'muted')+(config.sound?' 音效已开':' 已静音')+' <kbd>M</kbd>'
  }
}
panel.addEventListener('input',e=>{
  const id=e.target.dataset.volume
  if(id!=='motorVolume'&&id!=='fxVolume')return
  config[id]=Number(e.target.value)
  e.target.nextElementSibling.value=config[id]
  audio.mix();save()
})
panel.addEventListener('change',e=>{
  const id=e.target.dataset.volume
  if(id&&race)audio.preview(id==='motorVolume',race.bike.electric)
})
function open(name){
  modal=name
  if(name==='tracks'){
    selection=config.track
    panelHTML('选择赛道','2026  /  WorldSSP 冠军赛道',`<div class="trackgrid">${tracks.map((t,i)=>`<button data-choice="${i}" class="track">
      <div class="land land${i}"><span class="country"><i class="flag ${t.code}"></i>${t.country}</span><em>${t.en}</em></div>
      <main><span>${t.difficulty}</span><b>${t.name}</b><p>${t.theme}　${(t.len/1000).toFixed(3)} km · ${corners[i].length} 弯</p>
      <small>${icon('trophy')} ${t.date}　${t.wins===2?'双冠':'首回合冠军'}</small></main>
      </button>`).join('')}</div>
      <div class="trackinfo"></div>
      <div class="bottom"><p>${bikeLabel(bikes[config.bike])}　/　${weapons[config.weapon].name}</p>${button('start','出发','flag')}</div>`)
  }else if(name==='armory'||name==='swap'){
    selection=name==='swap'?race.weapon:config.weapon
    panelHTML('武器库','ARSENAL',`<div class="armory">${weapons.map((w,i)=>`<button data-choice="${i}" class="weapon"><small>0${i+1}</small>${weaponArt(i)}<b>${w.name}</b></button>`).join('')}</div>
      <div class="detail"></div><div class="bottom"><p>${name==='swap'?'切换武器后继续比赛':'比赛中按 Q / E 或 1–8 切换武器'}</p>${button('equip','确认装备','check')}</div>`)
  }else if(name==='garage'){
    loadout=new Loadout(config)
    panelHTML('我的车库','GARAGE',garageMarkup+`<div class="bottom"><p class="garage-note"></p>${button('equip','确认搭配','check')}</div>`)
    selection=loadout.showTab('bike')
    try{garage=new Garage($('.bikeview canvas'),loadout.spec)}catch(err){console.error(err);$('.bikeview').innerHTML='<p>请开启浏览器硬件加速以查看 3D 车辆</p>'}
  }else if(name==='records'){
    panelHTML('赛事记录','RECORDS',tracks.map((t,i)=>{
      const r=config.records[i]
      return `<div class="record"><b>${icon('trophy')}　${t.name}</b><span>最快　${best(i)}</span><span>最高排名　${r?'第 '+r.rank+' 名':'—'}</span><span>最多击倒　${r?r.kos:'—'}</span></div>`
    }).join('')+`<div class="bottom"><p>已完成 ${config.records.reduce((n,r)=>n+(r?.count||0),0)} 场　·　记录保存在当前浏览器</p>${button('tracks','开始比赛','flag')}</div>`)
  }else if(name==='help'){
    const rules=[['左右转向','A','D'],['加速 / 刹车','W','S'],['使用武器','J','空格'],['侧踹','L','Enter'],['直拳 / 夺械','F'],['氮气加速','K','Shift'],['切换武器','Q','E','1–8'],['道具 / 特技','X'],['切换小地图','V'],['暂停 / 继续','Esc','P']]
    panelHTML('操作指南','HOW TO PLAY',`<div class="rules">${rules.map(([hint,...keys])=>`<div>${hint}<span>${keys.map(k=>'<kbd>'+k+'</kbd>').join(' ')}</span></div>`).join('')}</div>
    <div class="info"><b>冲过终点</b>　与 7 名对手竞速，累计命中 5 次引来巡警，撑过 12 秒或甩开 60 米。方向键也能驾驶，松油门自动巡航。<br>
    <b>看图过弯</b>　黄箭头是你，红点是对手，蓝点是巡警。点小地图可切换全程。橙色弯内按住刹车和弯道方向，蓄力变黄后松刹车冲刺。<br>
    <b>飞跃穿环</b>　冲上橙色跳台，起飞时按 X 回旋，完成后落地加速。穿过金环补充氮气，也可走蓝色加速带。<br>
    <b>道具对抗</b>　按 X 向后丢香蕉皮。撞开闪电箱可换得香蕉皮、火箭冲刺或一次性护盾。触屏点左侧道具即可使用或表演特技。<br>
    <b>贴身出招</b>　黄标表示进入射程，亮出「可踹」时按 L 把车踹向护栏或车流。按住方向指定出拳、出脚的一侧，松开方向自动选敌。<br>
    <b>化解围攻</b>　红牌亮起就要躲避！对方出手前命中可造成 1.5 倍伤害。贴近后在最后 0.3 秒用 F 击中持械对手，夺走并装备他的武器。<br>
    <b>保持平衡</b>　连挨重击会摔车。橙色平衡条会恢复，绿色十字修复耐久，蓝色闪电补氮气。开氮气能拉开距离，仍会受伤。<br>
    <b>触屏操作</b>　自动加速，按住屏幕按钮操控，点武器图标或按 R 打开武器库。暂停时可调音量，按 M 静音。</div>`)
  }else if(name==='pause'){
    panelHTML('比赛暂停','PAUSED',`${mixer()}<div class="actions">${button('resume','继续比赛','arrow')}${button('retry','重新比赛','spin','outline')}${button('leave','返回主菜单','left','outline')}</div>`,true)
  }
  if(['armory','swap','tracks','garage'].includes(name))choose(selection)
}
function choose(i){
  selection=i
  $$('[data-choice]').forEach(el=>{
    const active=Number(el.dataset.choice)===i
    el.classList.toggle('selected',active);el.setAttribute('aria-pressed',active)
  })
  if(modal==='tracks'){
    const t=tracks[i]
    $('.trackinfo').innerHTML=`${routePreview(i,t.len)}<div><b>${t.circuit}</b>　${t.hint}</div><small>个人最佳　${best(i)}</small>`
  }else if(modal==='armory'||modal==='swap'){
    const w=weapons[i]
    $('.detail').innerHTML=`<strong>${w.type}</strong>威力 ${w.damage}　·　${i===6?'爆炸半径':'射程'} ${w.range} m　·　冷却 ${w.cd} s<p>${w.desc}</p>`
  }else if(modal==='garage'){
    loadout.update(i,garage)
  }
}
function hide(){
  garage?.dispose();garage=null
  modal='';panel.hidden=true;panel.innerHTML=''
  home.inert=false;utility.inert=false;play.inert=false
}
function leave(){
  hide();view?.clear();race=null;mode='home'
  home.hidden=utility.hidden=false;play.hidden=true;audio.stop()
  refresh();clearInput()
}
function clearInput(keepDrive=false){
  // Keyup still runs in the menu. A held throttle resumes only if it wasn't released.
  for(const key of keys)if(!keepDrive||!driveKeys.has(key))keys.delete(key)
  pressed.clear();actionQueued=false;fireQueued=kickQueued=punchQueued=0
  $$('#touch button').forEach(b=>b.classList.remove('pressed'))
}
function start(){
  hide();clearInput()
  power=new Powertrain()
  race=new Race(config.track,config.bike,config.weapon)
  race.bike=dress(race.bike,config.skin)
  home.hidden=utility.hidden=true;play.hidden=false
  try{
    if(!view)view=new RaceView($('#screen'),$('#effects'),$('#sky'))
    view.reset(race)
  }catch(err){
    console.error(err);leave()
    modal='error';panelHTML('无法启动 3D 比赛','',`<p>请使用支持 WebGL 2 的浏览器并开启硬件加速。</p>`,true)
    return
  }
  hitStop=0;timer=3;lastCount=4;mode='count';shownWeapon=-1;acc=0
  $('#trackTitle').textContent=race.track.name
  $('#notice').style.opacity=0;messageTime=0
  $('#keytips').style.opacity=1;$('#countdown').textContent='3'
  previous=performance.now()
  updateHUD()
}
function pause(){
  if(modal||!['race','count'].includes(mode))return
  clearInput(true);audio.stop();open('pause')
}
function finish(){
  mode='finished';audio.stop();clearInput()
  const r=race,i=r.id,last=config.records[i],pb=!last||r.time<last.time
  config.records[i]={rank:Math.min(last?.rank??9,r.rank),time:Math.min(last?.time??Infinity,r.time),kos:Math.max(last?.kos||0,r.kos),count:(last?.count||0)+1}
  save();modal='result'
  panelHTML(r.rank===1?'夺得冠军':'比赛完成','FINISH',`<div class="result"><div>${r.track.name}<br><strong>#${r.rank}</strong> / 8</div>
  <div><p>用时<b>${timeString(r.time)}</b> ${pb?'新纪录':''}</p><p>极速<b>${Math.round(r.high*3.6)} km/h</b></p><p>命中<b>${r.hits}</b>　击倒<b>${r.kos}</b></p><p>挨打<b>${r.taken}</b>　夺械<b>${r.steals}</b></p><p>飞跃<b>${r.stats.jumps}</b>　穿环<b>${r.stats.rings}</b>　特技<b>${r.stats.tricks}</b></p><p>漂移加速<b>${r.stats.drifts}</b>　香蕉命中<b>${r.stats.traps}</b></p></div></div>
  <div class="bottom">${button('leave','主菜单','left','outline')}${button('retry','再赛一场','spin')}</div>`,true,false)
}
function full(){
  if(document.fullscreenElement||document.webkitFullscreenElement)(document.exitFullscreen||document.webkitExitFullscreen).call(document)
  else (document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen)?.call(document.documentElement)
}
document.addEventListener('fullscreenchange',()=>{$('[data-do=screen]').innerHTML=icon(document.fullscreenElement?'shrink':'expand');view?.resize()})
function execute(action){
  audio.init()
  if(action!=='sound')audio.ui(['equip','start','retry'].includes(action))
  switch(action){
    case 'sound':config.sound=!config.sound;audio.toggle();save();refresh();syncSound();break
    case 'screen':full();break
    case 'resume':case 'close':hide();previous=performance.now();break
    case 'start':config.track=selection;save();start();break
    case 'retry':start();break
    case 'pause':pause();break
    case 'map':minimap.toggle();if(race)minimap.draw(race);break
    case 'power':if(mode==='race'&&!modal)actionQueued=true;break
    case 'swap':clearInput(true);audio.stop();open('swap');break
    case 'leave':leave();break
    case 'equip':
      if(modal==='swap'){race.switchTo(selection);updateHUD()}
      if(modal==='armory')config.weapon=selection
      if(modal==='garage')Object.assign(config,loadout.draft)
      save();refresh();hide();break
    default:open(action)
  }
}
document.addEventListener('click',e=>{
  if(e.target===panel&&modal!=='result')return execute('close')
  const b=e.target.closest('button')
  if(!b)return
  if(b.dataset.tab)choose(loadout.showTab(b.dataset.tab))
  if(b.dataset.do&&!(b.id==='power'&&e.detail))execute(b.dataset.do)
  if(b.dataset.choice!==undefined){choose(+b.dataset.choice);audio.ui()}
  b.blur()
})
// Secondary touches do not synthesize a click while a steering button is held.
$('#power').onpointerdown=e=>{
  if(e.button===0&&!modal&&mode==='race'){e.preventDefault();actionQueued=true}
}
for(const btn of $$('#touch button')){
  btn.onpointerdown=e=>{
    e.preventDefault();btn.setPointerCapture(e.pointerId);btn.classList.add('pressed')
    pressed.set(e.pointerId,btn.dataset.key)
    if(mode==='race'){
      if(btn.dataset.key==='fire')fireQueued=fireBuffer
      if(btn.dataset.key==='kick')kickQueued=.23
      if(btn.dataset.key==='punch')punchQueued=.2
    }
    audio.init()
  }
  btn.onlostpointercapture=e=>{pressed.delete(e.pointerId);btn.classList.remove('pressed')}
  btn.oncontextmenu=e=>e.preventDefault()
}
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return
  const k=e.code
  if(k==='Tab'||(e.target.tagName==='INPUT'&&k.startsWith('Arrow')))return
  if(k==='KeyM'&&!e.repeat){
    execute('sound')
    if(mode==='race'&&!modal)notice(config.sound?'音效已开':'已静音')
    return
  }
  if((k==='Enter'||k==='Space')&&document.activeElement.tagName==='BUTTON')return
  if(['Space','ArrowUp','ArrowDown','ArrowRight','ArrowLeft','Enter'].includes(k))e.preventDefault()
  if(e.repeat)return
  audio.init()
  if(k==='Escape'||k==='KeyP'){
    if(modal==='result')leave()
    else if(modal)execute('close')
    else pause()
    return
  }
  if(modal){
    const n=$$('[data-choice]').length
    if(n&&k.startsWith('Arrow')){
      const dx={ArrowLeft:-1,ArrowRight:1,ArrowDown:(modal==='armory'||modal==='swap')?4:1,ArrowUp:(modal==='armory'||modal==='swap')?-4:-1}[k]
      choose((selection+n+dx)%n)
    }
    if(k==='Enter')$('.panel .cta')?.click()
    return
  }
  if(mode==='home'){
    if(k==='Enter'||k==='Space')execute('tracks')
    return
  }
  if(k==='KeyV'){execute('map');return}
  if(k==='KeyX'&&mode==='race'){actionQueued=true;return}
  if(k==='KeyR'){execute('swap');return}
  if((k==='KeyJ'||k==='Space')&&mode==='race')fireQueued=fireBuffer
  if((k==='KeyL'||k==='Enter'||k==='NumpadEnter')&&mode==='race')kickQueued=.23
  if(k==='KeyF'&&mode==='race')punchQueued=.2
  keys.add(k)
  if(k==='KeyE'||k==='KeyQ'||/^Digit[1-8]$/.test(k)){
    fireQueued=0
    race.switchTo(k.startsWith('Digit')?Number(k.at(-1))-1:race.weapon+(k==='KeyE'?1:-1))
  }
})
window.addEventListener('keyup',e=>keys.delete(e.code))
function loseFocus(){clearInput();pause()}
window.addEventListener('blur',loseFocus)
document.addEventListener('visibilitychange',()=>{if(document.hidden)loseFocus()})
window.addEventListener('resize',()=>{view?.resize();shownWeapon=-1})
function input(){
  const down=(...args)=>args.some(k=>keys.has(k)||Array.from(pressed.values()).includes(k))
  return {
    gas:mobile()||down('ArrowUp','KeyW'),brake:down('ArrowDown','KeyS','brake'),
    steer:Number(down('ArrowRight','KeyD','right'))-Number(down('ArrowLeft','KeyA','left')),
    kick:down('KeyL','Enter','NumpadEnter','kick'),punch:down('KeyF','punch'),
    fire:down('KeyJ','Space','fire'),nitro:down('KeyK','ShiftLeft','ShiftRight','nitro')
  }
}
function notice(str,color='#ffcf19'){
  const el=$('#notice')
  messageTime=1.05;el.style.color=color;el.textContent=str
}
function event(e){
  view.event(e);audio.effect(e,race)
  switch(e.type){
    case 'takeoff':notice(mobile()?'点「空中回旋」做特技':'起飞！按 X 空中回旋','#8effff');break
    case 'trick':notice('空中回旋！','#8effff');break
    case 'ring':notice('穿过金环　氮气 +22');break
    case 'land':notice('飞跃 '+e.meters+' 米'+(e.trick?' · 特技加速！':''));break
    case 'slip':notice('踩中香蕉皮！','#ff8b43');break
    case 'trap':notice('滑倒 '+e.b.name+'　氮气 +12');break
    case 'crate':notice('获得 '+powers[e.kind]+(mobile()?'':'　按 X 使用'),'#8effff');break
    case 'power':notice({banana:'抛出香蕉皮',dash:'火箭冲刺！',shield:'护盾开启 · 6 秒'}[e.kind]);break
    case 'blocked':notice('护盾抵挡！','#83fff2');break
    case 'pad':notice('踩中加速带！','#83fff2');break
    case 'driftBoost':notice('漂移加速！');break
  }
  if(e.type==='hit'){
    if((e.ko||e.w<4||e.w>=KICK||e.chain)&&Math.abs(e.b.s-race.p.s)<10)hitStop=Math.max(hitStop,e.ko?.093:e.w===KICK?.075:.042)
    if(e.steal)notice('夺械成功 · '+weapons[race.weapon].name,'#7affdc')
    else if(e.ko)notice((e.chain?'连环击倒 ':'击倒 ')+e.b.name+'　氮气 +20')
    else if(e.chain)notice(e.reason+'　追加伤害 '+e.damage)
    else if(e.counter)notice('反制成功　伤害 ×1.5')
    else if(race.combo>1)notice(race.combo+' 连击')
  }
  if(e.type==='damage'){
    hitStop=Math.max(hitStop,e.ko?.11:.056)
    notice(e.reason+'　耐久 −'+e.dmg,'#ff7261')
  }
  if(e.type==='chase')notice('巡警加入追缉！','#8edaff')
  if(e.type==='escape'&&!e.ko)notice('摆脱追缉','#89f8df')
  if(e.type==='item')notice(e.kind==='hp'?'修复耐久 +32':'氮气 +34',e.kind==='hp'?'#7affa5':'#39eaff')
}
const hud={}
for(const el of $$('#hud [id]'))hud[el.id]=el
function updateHUD(){
  const r=race,p=r.p
  minimap.draw(r)
  const trick=p.air||p.ramp,ready=p.trick||p.preTrick
  const kind=trick?'trick':r.power||(p.shield?'shield':'empty')
  if(hud.power.dataset.kind!==kind)hud.power.dataset.kind=kind
  hud.powerName.textContent=trick?'空中回旋':powers[kind]||'道具槽'
  hud.powerHint.textContent=trick?(ready?'落地加速':p.air&&p.vy<=-3?'准备落地':mobile()?'点击做特技':'按 X 做特技'):
    p.shield&&!r.power?'剩余 '+p.shield.toFixed(1)+' s':({banana:'向后抛出',shield:'抵挡一次',dash:'立即加速',empty:'拾取闪电箱'})[kind]
  hud.drift.hidden=!p.drift
  if(p.drift){
    const ready=p.drift>=.45
    hud.driftHint.textContent=ready?'松刹车加速':'漂移蓄力'
    hud.drift.classList.toggle('ready',ready)
    hud.driftFill.style.width=p.drift*100+'%'
  }
  hud.place.textContent=r.rank
  hud.time.textContent=timeString(r.time)
  hud.gear.textContent=r.bike.electric?'EV':power.gear+'挡'
  hud.rpm.style.width=(r.bike.electric?p.v/84:power.rpm/12400)*100+'%'
  hud.speed.textContent=Math.round(p.v*3.6)
  hud.distance.textContent=(p.s/1000).toFixed(2)+' / '+(r.track.len/1000).toFixed(3)+' KM'
  hud.remaining.style.width=p.s/r.track.len*100+'%'
  hud.balance.style.width=p.grip+'%'
  hud.gripText.textContent=Math.ceil(p.grip)
  hud.kickGauge.style.width=(1-r.kickCD/moves[KICK].cd)*100+'%'
  hud.chaseBar.hidden=!!r.patrol&&!r.patrol.retire||r.p.s>r.track.len-380||r.heat===0
  hud.chaseFill.style.width=Math.min(r.heat*20,100)+'%'
  hud.health.style.width=p.hp/r.bike.hp*100+'%'
  hud.hpText.textContent=p.hp
  hud.energy.style.width=p.boost+'%'
  hud.boostText.textContent=Math.round(p.boost)
  hud.notice.style.opacity=Math.min(1,messageTime*5)
  hud.keytips.style.opacity=r.time<5?1:0
  hud.countdown.classList.toggle('smalltext',!!p.out||timer===0)
  hud.countdown.textContent=p.out?(p.hp?'失衡摔车 · ':'车辆损毁 · ')+Math.ceil(p.out):timer>0?Math.ceil(timer):r.time<.4?'GO!':''
  if(shownWeapon!==r.weapon){
    shownWeapon=r.weapon
    hud.weapon.innerHTML=`${weaponArt(r.weapon)}<div><b>${weapons[r.weapon].name}</b><small>${mobile()?'点击切换':'Q / E　切换'}</small></div><i></i>`
  }
  hud.weapon.lastElementChild.style.width=(1-r.cd/(r.lastCD||1))*100+'%'
}
function frame(now){
  const dt=Math.min(.09,Math.max(0,(now-previous)*.001));previous=now
  if(garage)garage.render(dt)
  if(!modal&&race&&mode!=='finished'){
    const control=input()
    if(mode==='count'){
      timer=Math.max(0,timer-dt)
      if(Math.ceil(timer)!==lastCount){
        lastCount=Math.ceil(timer)
        audio.light(!timer)
      }
      if(!timer)mode='race'
    }else{
      const hold=Math.min(hitStop,dt)
      hitStop-=hold
      acc+=dt-hold*.9
      while(acc>=1/120){
        const kick=control.kick||kickQueued>0,punch=control.punch||punchQueued>0
        race.tick(1/120,{...control,kick,punch,fire:control.fire||fireQueued>0,action:actionQueued})
        actionQueued=false
        kickQueued=race.kickCD>moves[KICK].cd-.02?0:Math.max(0,kickQueued-1/120)
        punchQueued=race.fistCD>moves[FIST].cd-.02?0:Math.max(0,punchQueued-1/120)
        if(fireQueued){
          const used=race.events.some(e=>e.type==='steal'||e.type==='swing'&&e.w<KICK)
          fireQueued=used||race.p.out?0:Math.max(0,fireQueued-1/120)
        }
        acc-=1/120
        race.events.forEach(event);race.events.length=0
        if(hitStop>0){acc=0;break}
      }
    }
    power.advance(race,control,timer,dt)
    audio.engine(race,power,control,timer)
    messageTime=Math.max(0,messageTime-dt)
    view.render(dt);updateHUD()
    if(race.done)finish()
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

