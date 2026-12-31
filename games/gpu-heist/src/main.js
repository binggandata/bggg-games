import {createLobby} from './lobby.js'
import {createCoop} from './coop.js'
import {createTutorial} from './tutorial.js'
import {createRadio} from './radio.js'
import {signatures} from './signature.js'
import {drawSignature} from './signaturefx.js'
import {baseStats,releaseLink} from './distill.js'
import {drawRoster} from './scoreboard.js'
import {drawSkill} from './skillfx.js'
import {securityPosts} from './patrol.js'
import {orders,command} from './formation.js'
import {gallery} from './gallery.js'
import {loadImages,portraits} from './portraits.js'
import {agents,factions,timeText,skillTime,clamp,defaultSquadSize} from './data.js'
import {Game} from './game.js'
import {drawTactics} from './tactical.js'
import {plan,createHud,hudLayout} from './hud.js'
import {drawTargets} from './targets.js'

const $=name=>document.getElementById(name)
const home=$('home'),world=$('world'),view=$('view'),hud=$('hud'),ctx=hud.getContext('2d'),manual=$('manual'),overlay=$('overlay')
const touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0&&innerWidth<1050
const input={keys:new Set(),stick:{x:0,y:0},touch,fire:false,aim:false,take:false}
let nextBoard=0,selected=0,g,draw,floor,mode='home',last=0,muted=false
let mouseX,mouseY,edgeTurn=0,locking=false,lockBlocked=false,shotUntil=0
let w=innerWidth,h=innerHeight,dpr=1
const roleButtons=[]
const radio=createRadio()
let lab=true,coaching=false,coop=null,crouchToggle=false
const tutorial=createTutorial(),coach=$('coach')
const lobby=createLobby({
  getRole:()=>selected,getLab:()=>lab,
  onStart:match=>{
    select(match.players.find(p=>p.id===match.id).role)
    rules(match.lab)
    enter(true,match)
  },
  onInput:(id,data)=>coop?.receive(id,data),
  onState:data=>coop?.apply(data),
  onLeft:id=>coop?.drop(id),
  onExit:message=>backHome(message)
})
$('online').onclick=()=>{g?.gear.unlock();lobby.open()}
function toggleGuide(){
  coaching=!coaching
  for(const id of ['training','coachToggle'])$(id).setAttribute('aria-pressed',String(coaching))
  $('coachToggle').textContent='新手模式 · '+(coaching?'开':'关')
}
$('training').onclick=$('coachToggle').onclick=toggleGuide
$('coachToggle').textContent='新手模式 · 关'
$('skipHint').textContent=touch?'下一条':'H 跳过'
$('skipHint').onclick=()=>tutorial.skip(g,input)
function showHint(){
  const item=coaching&&mode==='play'&&g.p.hp>0&&tutorial.update(g,input)
  coach.hidden=!item||input.keys.has('Tab')
  if(!coach.hidden){
    const signature=[item.id,item.step,item.body,item.key].join('|')
    if(coach.dataset.key!==signature){
      coach.dataset.key=signature
      coach.classList.toggle('urgent',item.urgent)
      coach.querySelector('small').textContent='0'+item.step+' / 08'
      coach.querySelector('span').textContent=item.key
      coach.querySelector('b').textContent=item.title
      coach.querySelector('p').textContent=item.body
    }
  }
  g.coachRect=coach.hidden?null:coach.getBoundingClientRect()
  $('stance').hidden=!(g.p.crouch>.5)
  $('crouch').setAttribute('aria-pressed',String(!!input.crouch))
  $('crouch').textContent=input.crouch?'起身':'蹲下'
  $('session').hidden=!coop
  $('revive').hidden=!coop||g.p.hp>0||!!g.result
  if(coop){
    const info=coop.status()
    if($('session').textContent!==info)$('session').textContent=info
    if(!g.p.hp)$('revive').textContent='信号中断　'+Math.max(1,Math.ceil((g.p.respawnAt||g.t)-g.t))+' 秒后在基地重生'
  }
}
function crouch(){
  input.crouch=crouchToggle||input.keys.has('ControlLeft')||input.keys.has('ControlRight')
}
function act(method,...args){
  if(!g.p.hp||g.result)return
  if(coop?.guest)coop.act(method,...args)
  else g[method](...args)
}
function rules(enabled){
  lab=enabled
  $('lab').setAttribute('aria-pressed',String(lab))
  $('classic').setAttribute('aria-pressed',String(!lab))
  $('labManual').hidden=$('drainKey').hidden=$('drain').hidden=!lab
  $('teams').classList.toggle('lab',lab)
  select(selected)
}
$('lab').onclick=()=>rules(true)
$('classic').onclick=()=>rules(false)
function select(i){
  selected=i
  const a=agents[i]
  const {power,speed,mind}=baseStats(a.name)
  $('ratings').title=lab?'算力决定射击伤害，带宽决定移速，推理决定蒸馏速度。':''
  $('ratings').textContent=lab?'算力 '+power+'　带宽 '+speed+'　推理 '+mind:'标准属性  ·  无蒸馏与训练'
  roleButtons.forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
  $('count').textContent=String(i+1).padStart(2,'0')+' / 10'
  $('skill').querySelector('b').textContent=a.skill
  $('skill').querySelector('span').textContent=a.desc
  const extra=signatures[a.id]
  $('specialInfo').hidden=!extra
  $('skill').classList.toggle('paired',!!extra)
  if(extra){
    $('specialInfo').querySelector('kbd').textContent=touch?'专属':'C'
    $('specialInfo').querySelector('b').textContent=extra.name
    $('specialInfo').querySelector('span').textContent=extra.desc
  }
}
const squadPicker=$('squadSize')
function setSquadSize(size){
  const n=clamp(size,1,agents.length)
  squadPicker.value=String(n)
  $('fewer').disabled=n===1
  $('more').disabled=n===agents.length
  $('matchup').textContent=n+' V '+(factions.length+securityPosts.length)
}
function menuInit(){
  for(let n=1;n<=agents.length;n++)squadPicker.add(new Option(n+' 人',String(n)))
  setSquadSize(defaultSquadSize)
  squadPicker.onchange=()=>setSquadSize(Number(squadPicker.value))
  $('fewer').onclick=()=>setSquadSize(Number(squadPicker.value)-1)
  $('more').onclick=()=>setSquadSize(Number(squadPicker.value)+1)
  for(const a of agents){
    const btn=document.createElement('button')
    btn.className='agent';btn.setAttribute('aria-label',a.name);btn.title=a.skill+' · '+a.desc
    btn.append(portraits[a.name].cloneNode(),a.name)
    const extra=signatures[a.id]
    if(extra){
      btn.classList.add('dual')
      btn.title+=' · '+extra.name+' · '+extra.desc
    }
    btn.onclick=()=>select(a.id)
    roleButtons.push(btn);$('roster').append(btn)
  }
  for(const n of factions){
    const span=document.createElement('span')
    const pic=portraits[n].cloneNode();pic.alt=''
    span.append(pic,n);$('rivals').append(span)
  }
  rules(true)
  gallery(()=>selected,select,radio)
  if(touch){
    $('stage').querySelector('small').textContent='拖动旋转角色'
    $('skill').querySelector('kbd').textContent='技能'
    $('inputHint').textContent='推荐横屏游玩。左侧摇杆移动，右手滑动屏幕转向。按住开火可同时划动瞄准。靠近终端自动授权，在显卡旁停留 2 秒取卡。点雷达查看全图。按住投弹键滑动瞄准，松手投掷。'
  }else{
    view.style.cursor='none'
    $('director').style.pointerEvents='none'
    $('inputHint').textContent='移动鼠标即可转向。鼠标未锁定时，移到左右边缘可持续转身。按住 G 预览落点，松开投掷，右键取消。按 P 暂停，方向键转向，J 键射击。'
  }
  $('start').disabled=false
  lobby.checkInvite()
  window.addEventListener('hashchange',()=>{if(mode==='home')lobby.checkInvite()})
}
function size(){
  resetMouse()
  w=innerWidth;h=innerHeight;dpr=Math.min(2,devicePixelRatio||1)
  hud.width=Math.round(w*dpr);hud.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)
  const {unit,pad,radius}=hudLayout(w,h,touch)
  $('order').style.left=(pad+radius)*unit+'px'
  $('stance').style.left=(pad+radius)*unit+'px'
  $('stance').style.top=((pad+radius*2+25)*unit+31)+'px'
  $('order').style.top=(pad+radius*2+25)*unit+'px'
  if(g){g.resize(w,h);if(g.p)render(0)}
}
function standings(){
  const show=input.keys.has('Tab')
  $('teams').hidden=!show
  if(!show){nextBoard=0;return}
  $('phase').textContent=g.staging?'开局部署':g.task
  drawTactics($('tactics'),g,floor)
  if(nextBoard>g.t)return
  nextBoard=g.t+.16
  drawRoster(g,$('lineups'),portraits)
}
function render(dt){
  g.render(dt)
  ctx.clearRect(0,0,w,h)
  drawSkill(g,ctx,w,h)
  drawSignature(g,ctx,w,h)
  showHint()
  drawTargets(g,ctx,w,h)
  draw(g,w,h,touch);standings()
  if(mode==='play')radio.update(g)
  $('director').hidden=!g.boss?.hp
  const orderBtn=$('order')
  if(orderBtn.dataset.mode!==String(g.order)){
    orderBtn.dataset.mode=g.order
    orderBtn.textContent=(touch?'小队 · ':'Q  ')+orders[g.order]
  }
  if(touch){
    if(g.lab){
      const {p}=g,drain=$('drain')
      drain.textContent=p.glitched?'失智':p.link?Math.floor(100*p.link.elapsed/p.link.duration)+'%':p.readyAt>g.t?Math.ceil(p.readyAt-g.t)+'s':'蒸馏'
      drain.classList.toggle('busy',!!p.link)
    }
    const extra=$('special')
    extra.hidden=!g.signature
    if(g.signature){
      const {special, specialCD}=g.p
      extra.textContent=special?skillTime(special):specialCD?Math.ceil(specialCD)+'s':g.signature.short
      extra.setAttribute('aria-label',g.signature.name)
      extra.classList.toggle('casting',special>0)
      extra.style.setProperty('--power',g.signature.color)
      extra.style.setProperty('--left',(special/g.signature.duration*100)+'%')
    }
    $('bomb').textContent=g.pulse.aiming?'松手':'投弹 '+g.p.bombs
    $('bomb').classList.toggle('empty',!g.p.bombs)
    const button=$('cast')
    button.textContent=g.p.active>0?skillTime(g.p.active):g.p.cd>0?Math.ceil(g.p.cd)+'s':'技能'
    button.classList.toggle('casting',g.p.active>0)
    if(g.p.active>0){
      button.style.setProperty('--power',g.agent.color)
      button.style.setProperty('--left',(100*g.p.active/g.agent.duration).toFixed(1)+'%')
    }
    $('scope').style.color=input.aim?'#b2fc39':'white'
  }
}
function frame(now){
  if(mode==='play'||mode==='pause'&&coop){
    const dt=clamp((now-last)/1000,0,.095)
    const n=Math.max(1,Math.ceil(dt*60))
    if(edgeTurn&&!locked())turn(edgeTurn*dt*1000,0)
    if(coop?.guest)coop.frame(dt,input)
    else for(let i=0;i<n;i++){
      // A complete click can arrive between frames. Keep a single tap
      // through the end of the current shot's cooldown, never a reload.
      if(shotUntil>g.t&&!g.p.reload)input.tap=true
      if(g.p.delay<=dt/n||g.p.reload)shotUntil=0
      if(coop)coop.step(dt/n,input)
      else g.tick(dt/n,input)
    }
    if(coop&&!coop.guest)coop.publish(dt)
    if(mode==='play')render(dt)
    if(g.result){
      if(mode==='pause'){manual.close();mode='play'}
      panel(g.result)
    }
  }
  last=now
  requestAnimationFrame(frame)
}
function clear(){
  g?.pulse.cancel()
  if(g?.lab&&g.p)releaseLink(g)
  nextBoard=0;$('teams').hidden=true;input.keys.clear();input.stick.x=input.stick.y=0
  crouchToggle=input.crouch=false
  input.fire=input.tap=input.aim=input.take=false
  shotUntil=0
  resetMouse()
  $('stick').firstElementChild.style.transform=''
}
function resetMouse(){
  mouseX=mouseY=undefined
  edgeTurn=0
}
function locked(){return document.pointerLockElement===view}
function lockFailure(){
  locking=false
  lockBlocked=true
}
function lock(){
  if(touch||locking||lockBlocked||!view.requestPointerLock||document.pointerLockElement)return
  locking=true
  try{view.requestPointerLock()?.catch(lockFailure)}catch{lockFailure()}
}
function leave(){
  clear()
  if(locked())document.exitPointerLock()
}
function enter(reset=true,match=null){
  if(manual.open||mode==='play')return
  try{
    if(!g){
      g=new Game(view);floor=plan(g.hq.boxes);draw=createHud(hud,floor);size()
    }
    g.gear.unlock();g.gear.mute(muted)
    if(reset){
      radio.pause()
      g.coopRoster=match?match.players.filter(p=>p.id!==match.id).map(p=>agents[p.role].name):null
      g.reset(agents[selected],lab,match?match.players.length:Number(squadPicker.value))
      coop=match?createCoop(g,match,lobby.send):null
      g.sound('click')
    }
    mode='play';clear();lockBlocked=false
    home.hidden=overlay.hidden=$('tools').hidden=true;world.hidden=false
    $('order').hidden=!!coop||!g.allies.length
    $('order').classList.toggle('touch',touch)
    $('pad').hidden=!touch
    document.activeElement?.blur()
    lock();render(0)
    last=performance.now()
  }catch(err){
    if(match){lobby.leave();coop?.dispose();coop=null}
    console.error(err)
    mode='home';leave();world.hidden=overlay.hidden=true;home.hidden=$('tools').hidden=false
    $('error').textContent='启动失败，请用启用了 WebGL 2 的新版 Chrome 或 Safari 打开。'
  }
}
function panel(next){
  if(mode!=='play')return
  mode=next;leave()
  if(next==='pause')g.gear.quiet()
  const paused=next==='pause',win=next==='win'
  $('event').textContent=paused?'PAUSED  /  任务暂停':win?'SUCCESS  /  撤离成功':'SIGNAL LOST  /  行动失败'
  $('status').textContent=paused?'暂停行动':win?'显卡到手！':g.squadSize===1?'行动失败':'小队失联'
  const wound=g.lastWound
  const cause=wound?.kind==='beam'?'被黑夹克重炮击倒。横移离开红线，或在蓄力时用脉冲炸弹打断。':
    wound?.head?'被 '+wound.from+' 爆头击倒。短点射后换位，别让守卫持续瞄准。':
    (wound?.from||'守卫')+' 切断了你的信号。试着利用掩体躲开弹道。'
  $('report').textContent=agents[selected].name+'  ·  '+(paused?g.zone+'  /  '+g.task:win?'带着三张显卡安全撤离。':cause)
  $('stats').replaceChildren()
  for(const [key,value] of [['用时',timeText(g.elapsed)],['显卡',g.count+' / 3'],['个人击毁',g.kills],['爆头',g.headshots]]){
    const item=document.createElement('div'),b=document.createElement('b')
    b.textContent=value;item.append(key,b);$('stats').append(item)
  }
  $('resume').textContent=paused?'继续行动':'再来一局'
  $('coachToggle').hidden=!paused
  $('resume').disabled=false
  $('menu').textContent=coop?'离开房间':'返回选角'
  if(coop){
    $('event').textContent='CO-OP  /  '+coop.code
    if(paused){
      $('status').textContent='对局仍在进行'
      $('report').textContent=coop.guest?'队友仍在行动，离开后本局无法重新加入。':'你是房主，离开后所有队员将返回选角页。'
    }else{
      if(!win){$('status').textContent='小队全员倒地';$('report').textContent='下一局试试轮流掩护。存活 6 秒，就能等到队友重生。'}
      $('resume').textContent=coop.guest?'等待房主返回房间':'返回房间'
      $('resume').disabled=coop.guest
    }
  }
  overlay.hidden=$('tools').hidden=false
}
function pause(){panel('pause')}
$('start').onclick=()=>enter()
$('resume').onclick=()=>coop&&mode!=='pause'?lobby.finish():enter(mode!=='pause')
$('menu').onclick=()=>{if(coop)lobby.leave();backHome()}
function backHome(message=''){
  if(manual.open)manual.close()
  coop?.dispose();coop=null
  if(g)g.coopRoster=null
  $('error').textContent=message
  $('tools').hidden=false
  mode='home';leave();g?.gear.quiet();radio.pause()
  home.hidden=false;world.hidden=overlay.hidden=true
}
$('pause').onclick=pause
$('guide').onclick=$('instructions').onclick=()=>manual.showModal()
$('close').onclick=$('ok').onclick=()=>manual.close()
manual.addEventListener('click',e=>{
  const box=manual.getBoundingClientRect()
  if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)manual.close()
})
$('sound').onclick=()=>{
  muted=!muted;radio.mute(muted)
  $('sound').querySelector('use').setAttribute('href',muted?'#quiet':'#audio')
  $('sound').title=muted?'开启音效':'关闭音效'
  $('sound').setAttribute('aria-pressed',muted)
  g?.gear.mute(muted)
}
if(!document.fullscreenEnabled&&!document.webkitFullscreenEnabled)$('full').hidden=true
$('full').onclick=async()=>{
  const doc=document,el=doc.documentElement
  try{
    if(doc.fullscreenElement||doc.webkitFullscreenElement)await (doc.exitFullscreen||doc.webkitExitFullscreen).call(doc)
    else await (el.requestFullscreen||el.webkitRequestFullscreen).call(el)
  }catch{$('full').hidden=true}
}
function turn(dx,dy,touchLook=false){
  const sens=(touchLook?3.35/Math.max(w,h):.0023)*(1-.49*g.p.ads)
  const pitch=g.p.pitch
  g.p.yaw-=dx*sens;g.p.pitch=clamp(pitch-dy*sens,-1.41,1.41)
  g.gear.sway(dx*sens,pitch-g.p.pitch)
}
document.addEventListener('pointerlockerror',lockFailure)
document.addEventListener('pointerlockchange',()=>{
  locking=false
  resetMouse()
  if(locked()&&mode!=='play')leave()
  if(!locked())input.fire=input.aim=false
})
function prepareBomb(){
  if(!g.p.hp||!g.aimBomb())return
  input.aim=input.tap=input.fire=false
  shotUntil=0
}
function pressFire(){
  if(g.pulse.aiming||!g.p.hp)return
  if(coop?.guest){input.fire=input.tap=true;return}
  input.fire=true
  // Resolve a ready shot at the pointer event, before the next physics
  // step can strafe, turn or move a target out of the reticle.
  if(g.p.delay<=0&&!g.p.reload){
    input.tap=false;shotUntil=0
    g.camera();g.shoot(touch)
  }else{
    input.tap=true
    shotUntil=g.t+.1
  }
}
view.oncontextmenu=e=>e.preventDefault()
view.addEventListener('mousedown',e=>{
  if(touch||mode!=='play')return
  if(e.button===0)pressFire()
  if(e.button===2){
    if(g.pulse.aiming)g.pulse.cancel()
    else input.aim=true
  }
  if(!locked()){
    mouseX=e.clientX;mouseY=e.clientY
    lock()
  }
})
window.addEventListener('mouseup',e=>{
  if(touch)return
  if(e.button===0)input.fire=false
  if(e.button===2)input.aim=false
})
document.documentElement.addEventListener('mouseleave',()=>{
  if(touch||locked())return
  resetMouse()
  input.fire=input.aim=false
})
window.addEventListener('mousemove',e=>{
  if(mode!=='play'||touch)return
  const x=e.clientX,y=e.clientY
  const relative=locked(),first=mouseX===undefined
  // A locked cursor has fixed client coordinates. In a sandboxed iframe
  // or after unlocking, client coordinates give reliable CSS pixel deltas.
  const dx=relative||first?e.movementX:x-mouseX
  const dy=relative||first?e.movementY:y-mouseY
  mouseX=x;mouseY=y
  edgeTurn=0
  if(!relative&&e.target.closest?.('#pause'))return
  // Suppress the OS cursor warp on acquiring/releasing the lock.
  if(first&&Math.hypot(dx,dy)>100&&(!relative||Math.hypot(x-w/2,y-h/2)<8))return
  if(!relative&&e.target===view&&x>=0&&x<w){
    const edge=clamp(w*.01,5,15)
    edgeTurn=clamp((x-w+edge)/edge)-clamp((edge-x)/edge)
  }
  if(dx||dy)turn(dx,dy)
})
window.addEventListener('wheel',e=>{
  if(mode==='play'&&Math.abs(e.deltaY)>0)act('swap',(g.p.slot+(e.deltaY>0?1:2))%3)
})
window.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||e.metaKey||e.ctrlKey&&mode!=='play'||e.altKey||e.target===squadPicker)return
  const key=e.code
  if(mode!=='play'){
    if(e.repeat)return
    if(mode==='home'&&['ArrowLeft','ArrowRight'].includes(key)){e.preventDefault();select((selected+(key==='ArrowRight'?1:9))%10);document.activeElement?.blur()}
    if(key==='Enter'&&(document.activeElement?.tagName!=='BUTTON'||document.activeElement.classList.contains('agent'))){
      e.preventDefault()
      if(mode==='home')$('start').click()
      else $('resume').click()
    }
    return
  }
  if(e.ctrlKey||['Space','Tab','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(key))e.preventDefault()
  if(e.repeat)return
  input.keys.add(key)
  if(key==='KeyZ')crouchToggle=!crouchToggle
  crouch()
  if(key==='KeyH'&&coaching)tutorial.skip(g,input)
  if(key==='Escape'||key==='KeyP'){pause();return}
  if(key==='KeyT'&&g.lab)e.preventDefault()
  if(key==='KeyG'){e.preventDefault();prepareBomb()}
  if(key==='KeyJ'&&g.p.hp&&!g.p.reload)input.tap=true
  if(key==='KeyR')act('reload')
  if(key==='KeyE')input.take=true
  if(key==='KeyF')act('cast')
  if(key==='KeyC')act('castSpecial')
  if(key==='KeyQ'&&!coop)command(g)
  if(key==='Space')act('jump')
  if(/^Digit[123]$/.test(key))act('swap',Number(key.at(-1))-1)
})
window.addEventListener('keyup',e=>{
  if(input.keys.delete(e.code)&&e.code==='KeyG'&&mode==='play')act('throwBomb')
  crouch()
})
window.addEventListener('resize',size)
window.addEventListener('blur',()=>{if(coop)clear();else pause()})
// Browsers suspend animation frames in a background tab. Keep an
// unattended host alive for teammates while the browser allows timers.
let backgroundTimer
document.addEventListener('visibilitychange',()=>{
  clearInterval(backgroundTimer)
  if(!document.hidden)return
  if(!coop){pause();return}
  clear()
  if(coop.guest)return
  backgroundTimer=setInterval(()=>{
    if(!coop||coop.guest||!document.hidden||g.result){clearInterval(backgroundTimer);return}
    const now=performance.now(),elapsed=Math.min(1.1,(now-last)/1000)
    if(elapsed<.03)return
    const n=Math.ceil(elapsed*60)
    for(let i=0;i<n&&!g.result;i++)coop.step(elapsed/n,input)
    coop.publish(elapsed);last=now
  },50)
})
if(touch){
  function gesture(el,down,move,end){
    let id=null,x,y
    el.onpointerdown=e=>{
      if(id!==null||mode!=='play')return
      el.setPointerCapture(id=e.pointerId);x=e.clientX;y=e.clientY;down?.(e)
    }
    el.onpointermove=e=>{
      if(e.pointerId!==id||mode!=='play')return
      move?.(e,e.clientX-x,e.clientY-y);x=e.clientX;y=e.clientY
    }
    el.onlostpointercapture=el.onpointerup=el.onpointercancel=e=>{
      if(id===e.pointerId){id=null;end?.(e)}
    }
  }
  const look=(e,x,y)=>turn(x,y,true)
  gesture(view,e=>{
    if(e.clientX<w*.18&&e.clientY<Math.min(150,h*.32)){
      if(input.keys.has('Tab'))input.keys.delete('Tab')
      else input.keys.add('Tab')
    }else input.keys.delete('Tab')
  },look)
  gesture($('drain'),()=>input.keys.add('KeyT'),look,()=>input.keys.delete('KeyT'))
  gesture($('bomb'),prepareBomb,look,e=>{
    if(e.type==='pointerup'&&mode==='play')act('throwBomb')
    else g.pulse.cancel()
  })
  gesture($('shoot'),pressFire,look,()=>input.fire=false)
  gesture($('fill'),()=>act('reload'))
  gesture($('order'),()=>command(g))
  gesture($('cast'),()=>act('cast'))
  gesture($('special'),()=>act('castSpecial'))
  gesture($('swap'),()=>act('swap',(g.p.slot+1)%3))
  gesture($('scope'),()=>input.aim=!input.aim)
  gesture($('crouch'),()=>{crouchToggle=!crouchToggle;crouch()})
  gesture($('jump'),()=>act('jump'))
  const stick=$('stick')
  function joystick(e){
    const r=stick.getBoundingClientRect(),a=r.width*.34
    const x=(e.clientX-r.x-r.width/2)/a,y=(e.clientY-r.y-r.height/2)/a
    const l=Math.max(1,Math.hypot(x,y))
    input.stick={x:x/l,y:y/l}
    stick.firstElementChild.style.transform='translate('+x/l*a+'px,'+y/l*a+'px)'
  }
  gesture(stick,joystick,joystick,()=>{input.stick={x:0,y:0};stick.firstElementChild.style.transform=''})
}
if(__QA__)window.testGame={get coop(){return coop},radio,get g(){return g},get mode(){return mode},input,render,pause,enter}
loadImages().then(menuInit).catch(e=>{$('error').textContent='头像读取失败。';console.error(e)})
requestAnimationFrame(frame)
