import {world} from './catalog.js'
import {hydrate} from './netbattle.js'

const games=['identity','duo','duel']
const sizes=[5,4,2],titles=['五人身份','双人联阵','单挑擂台']
const notes=['随机分配身份，主帅亮明身份并先出牌。','四席随机抽先手，与对座联手迎敌。','首局随机先手，原班再战交换先后手。']
const named=h=>h.name==='Midjourney'?'Mid<wbr>journey':h.name==='HappyWan'?'Happy<wbr>Wan':h.name
const safe=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const codeOf=s=>(s||'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,6)
const lanHost=location.protocol==='http:'||location.protocol==='https:'
const key='ai-sha/lan-v1'
const $=s=>document.querySelector(s)
export function createLan({show,button,portrait,icon,current,reset,update,notify,preview}){
 let state=null,sock=null,timeout,retry,flight=false,joining=false,attempts=0
 let index=0,random=true,code=codeOf(new URL(location.href).searchParams.get('room'))
 function message(t){
  const warn=$('dialog[open] .net-message')
  if(warn)warn.textContent=t
  else notify(t)
 }
 function entry(){
  index=Math.max(0,games.indexOf(current().mode))
  if(!lanHost){
   show('netInfo','局域网联机','<article class="net-help"><h3>和朋友同桌出牌</h3><p>在联机包里双击「启动联机.command」，浏览器会自动打开。只需一台电脑启动服务。</p><p>同一局域网的朋友用手机或电脑打开房主分享的邀请链接，即可选将加入。</p><p>本机已启动服务？<a href="http://127.0.0.1:8426/" target="_blank" rel="noopener noreferrer">打开本机联机版 ↗</a></p></article><div class="choices">'+button('close','返回点将台','back','gold')+'</div>')
   return
  }
  openEntry()
 }
 function openEntry(){
  show('netEntry','多人联机',`<div class="net-entry">
   <div class="net-modes">${games.map((_,i)=>button('netMode',titles[i],['crown','people','fight'][i],i===index?'chosen':'','data-id="'+i+'" aria-pressed="'+(i===index)+'"')).join('')}</div>
   <p class="net-rule">${notes[index]}</p>
   <div class="net-muster"><div class="net-portrait">${portrait(current().hero)}</div>
    <div><small>出战武将</small><h3>${world.heroes[current().hero].name}</h3><span>${world.heroes[current().hero].skill}</span></div>
    <div class="net-side"><strong>${index===2?'2':'2 – '+sizes[index]} 人</strong><small>${index===2?'真人对决':'空席由电脑补齐'}</small>
    ${button('netLoad',random?'随机装配':'不带装备','switch','net-link')}</div></div>
   <div class="net-bar">${button('netCreate','创建房间','people','gold')}</div>
   <div class="net-divider">已有房间码</div>
   <div class="net-bar"><input id="netCode" maxlength="6" autocomplete="off" placeholder="六位字母" autocapitalize="characters" aria-label="六位房间码" value="${code}">${button('netJoin','加入房间','next',code?'gold':'dark')}</div>
   <p role="status" class="net-message">${code?'已收到邀请，点击加入房间':'同一局域网内，一台设备开房即可'}</p>
  </div>`)
  const input=$('#netCode')
  input.oninput=()=>{code=input.value=codeOf(input.value)}
  input.onkeydown=e=>{if(e.key==='Enter')action('netJoin')}
 }
 function hall(){
  const {peers,mode,host,seat,invite,loadout}=state,m=games.indexOf(mode)
  const chosen=peers[seat].hero,n=sizes[m],h=world.heroes[chosen]
  const ready=peers.length>=2&&peers.every(p=>p.online)
  const slots=Array.from({length:n},(_,i)=>{
   const p=peers[i],hero=p&&world.heroes[p.hero]
   return `<section class="net-seat ${seat===i?'is-me':''} ${!p?'free':''}">
    ${p?portrait(p.hero):icon('people')}
    <small>${m===1?(i%2?'朱雀':'青龙'):(i+1)+' 席'}</small>
    <strong>${p?named(hero):'空席'}</strong><span>${!p?'等待加入':!p.online?'重连中':(p.host?'房主':'已入座')+(seat===i?' · 我':'')}</span></section>`
  }).join('')
  const picks=world.heroes.map(a=>{
   const mine=chosen===a.id,disabled=!mine&&peers.some(p=>p.hero===a.id)
   return `<button data-act="netPick" data-id="${a.id}" aria-label="${a.name} · ${a.skill}" aria-pressed="${mine}" ${disabled?'disabled':''} title="${a.skill} · ${a.desc}">${portrait(a.id)}<span>${named(a)}</span></button>`
  }).join('')
  const old=$('#netRoster')?.scrollTop
  show('netRoom','联机军帐',`<div id="netRoom">
   <div class="net-top"><div>${titles[m]} <small>· ${m===0?'主帅先手':m===1?'随机先手':'首局抽签'} · ${loadout?'随机装配':'不带装备'}</small></div>
    <div>房间码 <b>${state.code}</b></div></div>
   <div class="net-invite"><input id="netInvite" readonly aria-label="邀请链接" value="${safe(invite)}">${button('netCopy','复制邀请链接','deck','dark')}</div>
   <div class="net-seats" data-size="${n}">${slots}</div>
   <div class="net-selection"><b>更换武将</b><span><strong>${h.skill}</strong>　${m===0?h.desc:({seek:'查最高费手牌，摸 2 张牌',enrich:'查最高费手牌，按其手牌补攻防',cite:'查最高费手牌，封一次技能，摸 1 张'}[h.effect]||h.desc)}</span></div>
   <div id="netRoster">${picks}</div>
   <div class="net-bottom">${button('netLeave','离开房间','back','dark')}<small role="status" class="net-message">${!ready?'至少两名玩家在线即可开局':n>peers.length?'剩余 '+(n-peers.length)+' 席由电脑补齐':'全员到齐'}</small>
   ${host?button('netStart','开始对局','fight','gold',ready?'':'disabled'):'<b>等待房主开局</b>'}</div></div>`,true)
  if(old)$('#netRoster').scrollTop=old
  $('#netInvite').onclick=e=>e.target.select()
 }
 function stop(){
  clearTimeout(timeout);clearTimeout(retry)
  const old=sock
  sock=null
  old?.close()
  joining=flight=false
 }
 function forget(){
  stop()
  try{sessionStorage.removeItem(key)}catch{}
  state=null;code='';attempts=0
  if(lanHost&&location.search)history.replaceState(null,'',location.pathname)
 }
 function leave(t){
  if(sock?.readyState===1&&state)sock.send(JSON.stringify({type:'leave'}))
  forget();reset()
  if(t)notify(t)
 }
 function send(data){
  if(sock?.readyState!==1){message('连接恢复中，请稍候');return false}
  sock.send(JSON.stringify(data));return true
 }
 function connect(data){
  stop()
  joining=true
  const resuming=data.type==='resume'
  const ws=sock=new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/ws','ai-sha-v1')
  timeout=setTimeout(()=>{if(sock===ws&&joining)ws.close()},8000)
  ws.onopen=()=>{if(ws===sock)send(data)}
  ws.onmessage=e=>{
   if(ws!==sock)return
   clearTimeout(timeout)
   const r=JSON.parse(e.data)
   flight=false
   if(r.type==='left')return leave(r.message)
   if(r.type==='error'){
    if(joining&&resuming)return leave(r.message)
    if(joining)stop()
    message(r.message);return
   }
   if(r.type!=='state')return
   const old=state
   const reconnecting=joining&&resuming
   attempts=0;joining=false;state=r;code=r.code
   try{sessionStorage.setItem(key,JSON.stringify({code,token:r.token}))}catch{}
   if(location.search!=='?room='+code)history.replaceState(null,'','?room='+code)
   if(r.phase==='room'){
    if(old?.game)reset()
    hall()
    if(old&&!old.game&&old.peers[old.seat]?.hero!==r.peers[r.seat].hero)preview(r.peers[r.seat].hero)
   }else {
    update(hydrate(r.game),!old?.game,!!old?.game&&old.rev===r.rev,old?.host!==r.host)
    if(reconnecting)notify('已恢复联机对局')
   }
  }
  ws.onclose=()=>{
   if(sock!==ws)return
   stop()
   const resume=state?{type:'resume',code:state.code,token:state.token}:resuming?data:null
   if(!resume){message('未连接到开房服务，请运行启动联机脚本');return}
   if(++attempts>12){leave('未能恢复连接，请重新加入');return}
   message('连接中断，正在重连…')
   retry=setTimeout(()=>connect(resume),Math.min(3000,attempts*500))
  }
 }
 function init(){
  if(!lanHost)return
  let prior
  try{prior=JSON.parse(sessionStorage.getItem(key))}catch{}
  if(prior?.token&&(!code||code===prior.code)){
   notify('正在恢复房间…')
   connect({type:'resume',code:prior.code,token:prior.token})
  }else if(code)entry()
 }
 async function copy(){
  const input=$('#netInvite')
  try{await navigator.clipboard.writeText(input.value)}
  catch{
   input.focus();input.select();input.setSelectionRange(0,input.value.length)
   try{if(!document.execCommand('copy'))throw Error()}catch{return message('链接已选中，请手动复制')}
  }
  message('邀请链接已复制')
 }
 function action(a,i){
  if(a==='lan')entry()
  else if(a==='netMode'){index=i;openEntry()}
  else if(a==='netLoad'){random=!random;openEntry()}
  else if(a==='netCreate'||a==='netJoin'){
   if(joining)return true
   const join=a==='netJoin'
   if(join&&code.length!==6){message('请输入六位字母房间码');$('#netCode').focus();return true}
   message('正在连接…')
   connect(join?{type:'join',hero:current().hero,code}:{type:'create',hero:current().hero,mode:games[index],loadout:random?'random':null})
  }else if(a==='netCopy')copy()
  else if(a==='netPick')send({type:'pick',hero:i})
  else if(a==='netStart')send({type:'start'})
  else if(a==='netBack')send({type:'back'})
  else if(a==='netLeave')leave()
  else return false
  return true
 }
 function submit(cmd){
  if(!state||flight)return
  flight=send({type:'act',rev:state.rev,cmd})
 }
 return {init,action,submit,leave,stop,get room(){return state}}
}
