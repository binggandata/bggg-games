import {makeFinale} from './finale'
import {createReplayBuffer} from './replayBuffer'
import {makeMentor, hideMentor} from './mentor'
import {initLobby,renderLobby,initHUD,paintHUD} from './lobby.js'
import {createResultStats} from './resultStats.js'
import {displayResults} from './results.js'
import {createGame} from './sbf/engine'
import {createCpuController} from './sbf/ai'
import {characters as chars} from './sbf/generated/openFighterRegistry'
import {arenas} from './sbf/generated/openStageRegistry'
import {render,startScene,preload} from './scene.js'
import {stopImpact,updateSound,mix,volumes,sfx,unlock,soundEnabled,toggleSound,musicEnabled,toggleMusic,audioMode} from './sound.js'

const $=id=>document.getElementById(id)
const show=(id,v)=>$(id).hidden=!v
const resize=()=>document.body.style.setProperty('--scale',Math.min(innerWidth/1600,innerHeight/900))
resize()
addEventListener('resize',resize)
document.body.style.setProperty('--portrait','url('+MEDIA.moor+')')
const config={beginner:false,duo:false,stage:0,level:2,count:4,chosen:[0,14,15,13],wide:false}
let roster=[],game,snap,stats,ai,mode='lobby',last,bank=0
let mentor,practice=null,tape,film
const calm=matchMedia('(prefers-reduced-motion: reduce)')
const idle={direction:{x:0,y:0},held:new Set(),pressed:new Set(),released:new Set()}
const ctx=$('field').getContext('2d',{alpha:false})
const keys=[['KeyA','KeyD','KeyS','KeyW','KeyJ','KeyK','KeyL','KeyU','KeyI'],['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Comma','Period','Slash','KeyM','KeyN']]
const acts=['left','right','down','jump','attack','special','shield','grab','rise']
const inputSources=new Map(),queue=[new Set(),new Set()],before=[new Set(),new Set()]
function resetInput(){
 inputSources.clear()
 for(const s of [...before,...queue])s.clear()
 document.querySelectorAll('.pad').forEach(b=>b.classList.remove('on'))
}
function down(src,p,act){
 if(inputSources.has(src))return
 inputSources.set(src,{p,act})
 queue[p].add(act)
}
function input(p){
 const held=new Set([...inputSources.values()].filter(a=>a.p===p).map(a=>a.act)),pressed=new Set(queue[p])
 queue[p].clear()
 for(const name of pressed)held.add(name)
 for(const set of [held,pressed]){
   if(set.has('jump'))set.add('up')
   if(set.delete('rise')){set.add('up');set.add('special')}
   if(set.has('special'))set.delete('jump')
 }
 const released=new Set([...before[p]].filter(a=>!held.has(a)))
 before[p]=held
 return {held,pressed,released,direction:{x:Number(held.has('right'))-Number(held.has('left')),y:Number(held.has('up'))-Number(held.has('down'))}}
}
const tag=i=>i===0?'1P':i===1&&config.duo?'2P':'电脑 '+(i+1)
function clearResults(){
 const el=$('results')
 if(!el.hidden){el.hidden=true;el.inert=false;el.replaceChildren()}
}
function resetOverlays(){
 hideMentor()
 show('finale',false)
 $('match').classList.remove('replaying')
 mentor=film=tape=null
}
function lobby(){
 resetOverlays()
 practice=null
 clearResults()
 mode='lobby';audioMode('menu');resetInput();show('lobby',true);show('match',false);show('shade',false)
 renderLobby()
}
function icon(){ $('music').style.opacity=musicEnabled()?'1':'.5';$('music').textContent=musicEnabled()?'♫':'×♫';$('music').ariaLabel=musicEnabled()?'关闭配乐':'开启配乐'; $('sound').innerHTML=`<svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3zM${soundEnabled()?'16 8q4 4 0 8M19 5q7 7 0 14':'16 9l6 6m0-6l-6 6'}"/></svg>`;$('sound').ariaLabel=soundEnabled()?'关闭音效':'开启音效'}
icon()
$('music').onclick=()=>{toggleMusic();icon()}
$('sound').onclick=()=>{toggleSound();icon();sfx('pick')}
document.addEventListener('pointerdown',unlock,{passive:true})
document.addEventListener('keydown',unlock,{once:true})
$('full').onclick=async()=>{
 try{
  if(document.fullscreenElement)await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
 }catch{ $('full').style.display='none' }
}
if(!document.fullscreenEnabled)$('full').hidden=true
function modal(title,body,actions){
 resetInput()
 show('shade',true)
 $('dialog').innerHTML=`<div class="title">${title}</div>${body}`+actions.map(([title],i)=>`<button class="${i?'alt':'action'}">${title}</button>`).join('')
 $('dialog').querySelectorAll(':scope > button').forEach((b,i)=>b.onclick=actions[i][1])
}
function help(back=lobby){
 mode='help'
 modal('招式与操作',`<p>每人两命，击出边界损失一命，最后留在场上者获胜。受击百分比越高，越容易被击飞。</p>
 <table><tr><th></th><th>左右</th><th>跳跃</th><th>下落</th><th>攻击</th><th>法术</th><th>回场</th><th>护盾</th><th>抓取</th></tr>
 <tr><th>1P</th><td>A / D</td><td>W</td><td>S</td><td>J</td><td>K</td><td>I</td><td>L</td><td>U</td></tr>
 <tr><th>2P</th><td>← / →</td><td>↑</td><td>↓</td><td>,</td><td>.</td><td>N</td><td>/</td><td>M</td></tr></table>
 <p class="note">◆ 单按法术发射法宝，左或右加法术突进，下加法术施展独门技。<br>
 ◆ 同时按方向和攻击可蓄力，松开击飞。护盾加方向可闪避，抓住后按方向投出。<br>
 ◆ 连跳两次后按回场键升空。按下穿过浮台。Esc 暂停，R 再战。<br>
 ◆ 主台两侧下方有接应台，朝场内跳可回到主台。按 V 切换全景和跟随镜头。<br>
 ◆ 限时 90 秒，剩余命数最多者胜。并列第一者进入一命、999% 的决胜局。<br>
 ◆ 手机横屏使用左侧方向和右侧招式键。两位玩家共用键盘，其余席位由电脑补齐。</p>`,[['返回',back]])
 $('dialog').dataset.back=back===lobby?'lobby':'pause'
}
$('guide').onclick=()=>help()
$('listen').onclick=()=>{
 unlock();mode='listening'
 const bars=[['music','配乐',musicEnabled()],['fx','音效',soundEnabled()]]
 const clips=[...chars.map(c=>[c.name,c.arts[0].label,'projectile',c]),['格挡','护盾受击','shield-hit'],['击飞','飞出战场','ko']]
 modal('音效试听',
  '<div class="sliders">'+bars.map(([key,label,on])=>'<label>'+label+' <input type="range" aria-label="'+label+'" min="0" max="100" data-volume="'+key+'" value="'+(on?volumes[key]:0)+'"><output>'+(on?volumes[key]:0)+'</output></label>').join('')+'</div>'+
  '<div class="audition">'+clips.map(([name,label])=>'<button><small>▷　'+name+'</small>'+label+'</button>').join('')+'</div>',[['返回',lobby]])
 $('dialog').querySelectorAll('input').forEach(el=>el.oninput=()=>{
  mix(el.dataset.volume,+el.value);el.nextElementSibling.textContent=el.value;icon()
 })
 $('dialog').querySelectorAll('.audition button').forEach((b,i)=>b.onclick=()=>{
   if(!soundEnabled()){
    toggleSound();icon()
    const vol=$('dialog').querySelector('[data-volume=fx]');vol.value=vol.nextElementSibling.textContent=volumes.fx
   }
   const [,,type,caster]=clips[i]
   sfx(type,{caster})
   b.animate([{backgroundColor:'#967342'},{backgroundColor:'#153442'}],{duration:650})
 })
}
function pause(){
 mode='paused';audioMode('paused')
 const details=practice!==null?'新手修炼　·　不限时':roster.length+' 人混战'
 const info=practice!==null?'可重练本课，或直接进入两命实战。':roster.map((h,i)=>tag(i)+" "+h.name+" "+(snap.fighters[i].stocks?snap.fighters[i].stocks+" 命":"出局")).join("　")
 modal('暂停斗法',`<p>${arenas[config.stage].name}　·　${details}</p><p>${info}</p>`,[['继续斗法',resume],['操作',()=>help(pause)],...(practice!==null?[['重练本课',()=>beginRound(practice)],['直接实战',()=>beginRound(null)]]:[['重新开局',()=>beginRound(null)]]),['返回选人',lobby],[musicEnabled()?'关闭配乐':'开启配乐',()=>{toggleMusic();icon();pause()}],[soundEnabled()?'关闭音效':'开启音效',()=>{toggleSound();icon();pause()}]])
}
function resume(){resetInput();show('shade',false);mode='match';audioMode('match',roster);last=performance.now();bank=0;unlock()}
$('pause').onclick=pause
function switchCamera(){
 if(mode!=='match')return
 config.wide=!config.wide
 const el=$('camera')
 el.setAttribute('aria-pressed',String(config.wide))
 el.textContent=config.wide?'跟随':'全景'
 el.title=el.ariaLabel='切换'+el.textContent+'镜头 · V'
}
$('camera').onclick=switchCamera
function conclude(time){
 const clip=calm.matches?null:tape.clip()
 if(!clip){finish();return}
 mode='film';last=time;bank=0;resetInput()
 hideMentor()
 audioMode('paused')
 film=makeFinale(ctx,clip,config.stage,roster,config.duo,tag)
 film(0)
}
function finish(){
 if(mode!=='film'&&mode!=='match')return
 resetOverlays()
 mode='result';audioMode('end');resetInput()
 const end=snap.events.find(e=>e.type==='match-end')
 if(end)sfx('match-end',end)
 show('match',false)
 displayResults($('results'),{
  standings:stats.standings(snap),roster,tag,arena:arenas[config.stage],
  durationMs:snap.result.durationMs,suddenDeath:snap.suddenDeath,
  replay:()=>beginRound(null),back:lobby
 })
}
$('skip-film').onclick=()=>{stopImpact();finish()}
async function start(){
 if(mode==='starting')return
 mode='starting';unlock();show('shade',false);resetInput()
 if(!$('results').hidden)$('results').inert=true
 $('fight').textContent='入 场 中'
 const {count,stage,chosen}=config
 roster=chosen.slice(0,count).map(id=>chars[id])
 $('lobby').inert=true
 try{await preload(roster,stage)}
 catch(err){console.error(err);lobby();modal('素材加载失败','<p>请重新打开完整的游戏文件。</p>',[['返回',lobby]]);return}
 finally{$('lobby').inert=false;$('fight').textContent=config.beginner?'开始修炼':'开 始 斗 法'}
 beginRound(config.beginner?0:null)
}
function beginRound(lesson){
 clearResults();resetOverlays();resetInput()
 practice=lesson
 const {duo,level,stage,beginner}=config
 const seed=(Math.random()*0xffffffff)>>>0
 const training=practice!==null
 if(beginner){
   mentor=makeMentor(roster[0],arenas[stage],practice,{
     lesson:i=>beginRound(i),duel:()=>beginRound(null),partner:roster[1]
   })
 }
 const players=roster.map((h,slot)=>({fighter:h.id,skin:'00',name:h.name,slot,cpu:slot>Number(duo),cpuLevel:level}))
 game=createGame({players,stocks:2,timeLimitSeconds:training?0:90,items:false,itemFrequency:'low',stage:arenas[stage].id},{seed,countdownFrames:training?0:135,spawnPositions:mentor?.spawn??undefined})
 ai=players.map(p=>p.cpu?(training?{next:()=>idle}:createCpuController(p.slot,level,(seed+Math.imul(p.slot,0x9e3779b9))>>>0)):null)
 // Settle the two training positions before accepting the very first key.
 snap=training?game.step([idle,idle]):game.getSnapshot()
 stats=training?null:createResultStats(snap)
 if(!training){tape=createReplayBuffer();tape.push(snap)}
 show('lobby',false);show('match',true)
 initHUD()
 $('tips').textContent=duo?'1P　AD 移动　W 跳　J 攻　K 术　I 回场　　　2P　← → 移动　↑ 跳　, 攻　. 术　N 回场':'A D 移动　 W 二段跳　 J 攻击　 K 法术　 I 回场　 L 护盾　 U 抓取　 S 穿台　 V 镜头　 Esc 暂停'
 for(const el of [$('tips'),$('touch')])el.classList.toggle('duo',duo)
 startScene(stage,roster,duo)
 resume();paint()
}
function paint(){
 render(ctx,snap,config.wide)
 paintHUD(snap,practice!==null)
}
function run(time){
 requestAnimationFrame(run)
 if(mode==='film'){
   if(!document.hidden&&film(time-last))finish()
   last=time;return
 }
 if(mode!=='match')return
 bank+=Math.max(0,Math.min(100,time-last));last=time
 let changed=false
 while(bank>=1000/60){
  bank-=1000/60
  const inputs=ai.map((cpu,i)=>cpu?cpu.next(snap):input(i))
  snap=game.step(inputs)
  const next=mentor?.tick(snap,inputs[0])
  if(next!=null){beginRound(next);return}
  tape?.push(snap)
  stats?.step(snap)
  updateSound(snap,config.stage)
  changed=true
  for(const e of snap.events)if(e.type!=='match-end'&&!(e.type==='ko'&&snap.phase==='finished'))sfx(e.type,e)
  render.events(snap)
  if(snap.phase==='finished')break
 }
 if(snap.phase==='finished'){paintHUD(snap);conclude(time)}
 else if(changed)paint()
}
function escape(){
 if(mode==='match')pause()
 else if(mode==='paused')resume()
 else if(mode==='help'&&$('dialog').dataset.back==='pause')pause()
 else if(mode!=='starting')lobby()
}
addEventListener('keydown',e=>{
 if(e.metaKey||e.altKey||e.ctrlKey)return
 if(mode==='film'){
  if(['Space','Escape','Enter'].includes(e.code)&&!e.repeat){e.preventDefault();$('skip-film').click()}
  return
 }
 if(e.code==='Escape'){if(!e.repeat)escape();return}
 if(mode!=='match'){
  if(e.repeat)return
  if(e.code==='Enter'&&mode==='lobby'&&document.activeElement===document.body)start()
  if(e.code==='KeyR'&&mode==='result')beginRound(null)
  return
 }
 if(e.code==='Enter'&&practice!==null&&$('mentor').dataset.lesson==='ready'&&document.activeElement===document.body){beginRound(null);return}
 if(e.code==='KeyV'){if(!e.repeat)switchCamera();return}
 for(let p=0;p<1+Number(config.duo);p++){
  const n=keys[p].indexOf(e.code)
  if(n<0)continue
  e.preventDefault()
  if(!e.repeat)down(e.code,p,acts[n])
 }
})
addEventListener('keyup',e=>inputSources.delete(e.code))
addEventListener('blur',()=>{if(mode==='match')pause()})
matchMedia('(orientation:portrait) and (max-aspect-ratio:4/5)').addEventListener?.('change',e=>{if(e.matches&&mode==='match')pause()})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='match')pause()})
for(const [act,sign,x,y] of [['left','←',34,68],['right','→',298,68],['down','↓',166,20],['jump','跃',166,151],['attack','攻',1207,44],['special','术',1342,72],['shield','防',1214,164],['grab','投',1086,144],['rise','遁',1462,155]]){
 const b=document.createElement('button')
 b.className='pad';b.style.left=x+'px';b.style.bottom=y+'px';b.textContent=sign;b.dataset.act=act
 $('touch').append(b)
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);down(e.pointerId,0,act);b.classList.add('on')}
 b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>{inputSources.delete(e.pointerId);b.classList.remove('on')}
}
initLobby({config,play:start})
lobby();requestAnimationFrame(run)
