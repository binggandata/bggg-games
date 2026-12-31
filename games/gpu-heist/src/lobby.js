import {agents} from './data.js'
import {portraits} from './portraits.js'

const modeName=lab=>lab?'蒸馏行动':'经典夺卡'
const protocol='gpu-heist-v1'
const offline=!/^https?:$/.test(location.protocol)

export function createLobby({getRole,getLab,onStart,onInput,onState,onLeft,onExit}){
  const panel=document.createElement('dialog')
  panel.id='lobby'
  panel.setAttribute('aria-labelledby','lobbyTitle')
  panel.innerHTML=`
    <div class="lobbyHeader">
      <div class="lobbyMark" aria-hidden="true"><i></i><i></i><i></i></div>
      <h2 id="lobbyTitle">小队联机</h2>
      <span id="lobbyMode">2–3 人合作</span>
      <button id="lobbyClose" aria-label="关闭联机大厅"><svg><use href="#x"/></svg></button>
    </div>
    <div id="lobbyOffline" hidden>
      <p>一台电脑开服，其他玩家连接同一局域网即可加入。</p>
      <ol>
        <li>Mac 可双击「启动联机.command」。手动开服时，在项目目录打开终端，首次运行 <code>npm install</code> 安装依赖。</li>
        <li>运行 <code>npm start</code>，对局中保持终端开启。</li>
        <li>房主打开下方地址，队友访问终端显示的局域网地址，再输入房间码。</li>
      </ol>
      <a href="http://localhost:8416/">打开 localhost:8416 <span>↗</span></a>
    </div>
    <div id="lobbyConnect" hidden>
      <div class="lobbyCreateRow">
        <div id="lobbyPortrait"></div>
        <div><strong id="lobbyAgent"></strong><span id="lobbyRules"></span></div>
        <button class="primary" id="lobbyCreate">创建房间</button>
      </div>
      <form id="lobbyJoinForm">
        <label for="lobbyCode">已有房间码</label>
        <div>
          <input id="lobbyCode" type="text" autocomplete="off" placeholder="6 位字母" aria-label="六位字母房间码" spellcheck="false" autocapitalize="characters" enterkeyhint="go">
          <button class="ghost" id="lobbyJoin">加入房间</button>
        </div>
      </form>
    </div>
    <div id="lobbyRoom" hidden>
      <div class="lobbyCodeRow">
        <span>房间码</span><strong id="lobbyRoomCode"></strong>
        <button id="lobbyCopy" aria-label="复制房间码"><svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="13" rx="1"/><path d="M5 16H3V3h12v2"/></svg>复制</button>
        <button id="lobbyInvite">复制邀请链接</button><span id="lobbyCount"></span>
      </div>
      <div id="lobbyPlayers" aria-label="当前队伍"></div>
      <div class="lobbyRoleTitle">更换特工<span id="lobbySkill"></span></div>
      <div id="lobbyRoles" role="group" aria-label="更换特工"></div>
      <div class="lobbyActions">
        <button class="ghost" id="lobbyLeave">退出房间</button>
        <button class="primary" id="lobbyStart">开始行动</button>
      </div>
    </div>
    <p id="lobbyStatus" role="status" aria-live="polite"></p>`
  document.body.append(panel)
  const el=s=>panel.querySelector('#lobby'+s)
  const code=el('Code'),create=el('Create'),join=el('Join'),start=el('Start')
  const status=el('Status'),room=el('Room'),slots=el('Players'),roles=el('Roles')
  let inviteOrigin=location.origin
  let socket=null,id=null,host=null,playing=false,requested=null,timer
  const portrait=agent=>{
    const img=portraits[agent.name]?.cloneNode()||new Image()
    img.alt=''
    return img
  }
  function notice(message,error=false){
    status.hidden=!message
    status.textContent=message
    status.classList.toggle('warning',error)
  }
  function busy(value){
    create.disabled=join.disabled=code.disabled=value
    if(!value)clearTimeout(timer)
  }
  function show(){
    if(!panel.open)panel.showModal()
    panel.scrollTop=0
  }
  function disconnect(){
    const old=socket
    socket=null
    id=host=requested=null
    playing=false
    busy(false)
    old?.close()
  }
  function leave(){
    disconnect()
    code.value=''
    panel.close()
  }
  function open(){
    if(playing)return
    if(!id){
      room.hidden=true
      el('Connect').hidden=offline
      el('Offline').hidden=!offline
      el('Mode').textContent='2–3 人合作'
      el('Title').textContent='小队联机'
      if(!offline){
        const agent=agents[getRole()]
        el('Portrait').replaceChildren(portrait(agent))
        el('Agent').textContent=agent.name
        el('Rules').textContent=modeName(getLab())
      }
      notice(offline?'':'和队友打开同一台服务器的游戏网址，再创建或加入房间。')
    }
    show()
  }
  function lost(message){
    const joined=!!id
    disconnect()
    if(joined)onExit(message)
    open()
    notice(message,true)
  }
  function write(msg){
    if(socket?.readyState!==WebSocket.OPEN)return false
    // State is replaced by the next frame. Avoid queueing old positions on
    // a slow link, while allowing input releases and room actions through.
    if(msg.t==='state'&&!msg.data?.final&&socket.bufferedAmount>256*1024)return false
    socket.send(JSON.stringify(msg))
    return true
  }
  function drawRoom({players,code,lab}){
    const me=players.find(p=>p.id===id)
    const mine=id===host
    el('Title').textContent='组队大厅'
    el('Mode').textContent=modeName(lab)
    el('Connect').hidden=true
    room.hidden=false
    el('RoomCode').textContent=code
    el('Count').textContent=players.length+' / 3 人'
    el('Leave').textContent=mine?'解散房间':'退出房间'
    slots.replaceChildren()
    for(let i=0;i<3;i++){
      const slot=document.createElement('div'),player=players[i]
      if(player){
        const agent=agents[player.role]
        const label=document.createElement('div'),name=document.createElement('strong'),tag=document.createElement('span')
        name.textContent=agent.name
        tag.textContent=(player.id===host?'房主':'队员')+(player.id===id?' · 你':'')
        label.append(name,tag)
        slot.append(portrait(agent),label)
        slot.classList.toggle('me',player.id===id)
      }else{
        slot.className='vacant'
        slot.textContent='＋ 等待加入'
      }
      slots.append(slot)
    }
    if(!roles.childElementCount)for(const agent of agents){
      const choice=document.createElement('button')
      choice.dataset.role=agent.id
      choice.append(portrait(agent),agent.name)
      choice.onclick=()=>{
        if(choice.getAttribute('aria-pressed')==='true')return
        requested=agent.id
        write({t:'role',role:agent.id})
      }
      roles.append(choice)
    }
    for(const choice of roles.children){
      const role=Number(choice.dataset.role),selected=role===me.role
      choice.setAttribute('aria-pressed',String(selected))
      choice.disabled=!selected&&players.some(p=>p.role===role)
      choice.title=choice.disabled?'已被队友选用':agents[role].desc
    }
    el('Skill').textContent=agents[me.role].skill+' · '+agents[me.role].desc
    start.disabled=!mine||players.length<2
    start.textContent=!mine?'等待房主开局':players.length<2?'等待队友加入':'开始行动'
    if(requested!==null&&requested!==me.role){
      notice(agents[requested].name+' 已被选用，已为你切换到 '+agents[me.role].name+'。')
    }else{
      notice(mine?'同网队友可打开邀请链接  '+invite():'房主开局后会自动进入战斗。你可以在上方更换特工。')
    }
    requested=null
  }
  function receive(msg){
    switch(msg.t){
      case 'welcome':{
        id=msg.id
        const addr=new URL(location.origin)
        if(['localhost','127.0.0.1'].includes(addr.hostname)&&/^\d+(\.\d+){3}$/.test(msg.lan))addr.hostname=msg.lan
        inviteOrigin=addr.origin
        break
      }
      case 'room':{
        const finished=playing
        playing=false
        busy(false)
        host=msg.host
        if(finished)onExit('')
        // A callback may have deliberately left the room.
        if(!socket)return
        drawRoom(msg)
        if(!panel.open)show()
        break
      }
      case 'start':
        host=msg.host
        playing=true
        panel.close()
        onStart({id,host,players:msg.players,lab:msg.lab,code:msg.code})
        break
      case 'input':if(playing&&id===host)onInput(msg.id,msg.data);break
      case 'state':if(playing&&id!==host)onState(msg.data);break
      case 'left':if(playing)onLeft(msg.id);break
      case 'closed':lost(msg.message);break
      case 'error':
        if(!id)disconnect()
        else if(id===host&&!playing)start.disabled=slots.querySelectorAll('div:not(.vacant) > img').length<2
        notice(msg.message,true)
        break
    }
  }
  function connect(action){
    if(socket||offline)return
    busy(true)
    notice('正在连接服务器…')
    requested=getRole()
    const failed='无法连接联机服务器。请确认已运行 npm start，并打开终端显示的游戏地址。'
    let ws
    try{
      ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws',protocol)
    }catch{lost(failed);return}
    socket=ws
    timer=setTimeout(()=>{if(socket===ws)lost(failed)},8000)
    ws.onopen=()=>{if(socket===ws)write({...action,role:requested})}
    ws.onmessage=e=>{
      if(socket!==ws)return
      let msg
      try{msg=JSON.parse(e.data)}catch{lost('联机消息无法读取，请确认游戏版本一致。');return}
      receive(msg)
    }
    ws.onclose=()=>{if(socket===ws)lost(id?'与服务器断开连接，请重新加入房间。':failed)}
  }
  create.onclick=()=>connect({t:'create',lab:getLab()})
  code.oninput=()=>{code.value=code.value.toUpperCase().replace(/\s/g,'').slice(0,6)}
  el('JoinForm').onsubmit=e=>{
    e.preventDefault()
    if(!/^[A-HJ-NP-Z]{6}$/.test(code.value)){
      notice('请输入房主提供的 6 位字母房间码。',true)
      code.focus()
      return
    }
    connect({t:'join',code:code.value})
  }
  function invite(){return inviteOrigin+'/#join='+el('RoomCode').textContent}
  el('Invite').onclick=async()=>{
    const link=invite()
    try{
      await navigator.clipboard.writeText(link)
      notice('邀请链接已复制，队友打开后会自动填入房间码。')
    }catch{
      notice(link)
      const range=document.createRange()
      range.selectNodeContents(status)
      const selection=window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
    }
  }
  el('Copy').onclick=async()=>{
    const target=el('RoomCode')
    try{
      await navigator.clipboard.writeText(target.textContent)
      notice('房间码已复制。')
    }catch{
      // Clipboard access is often unavailable on a LAN HTTP origin.
      const range=document.createRange()
      range.selectNodeContents(target)
      const selection=window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      notice('房间码已选中，请使用设备的复制功能。')
    }
  }
  start.onclick=()=>{if(write({t:'start'}))start.disabled=true}
  el('Leave').onclick=el('Close').onclick=leave
  panel.oncancel=e=>{e.preventDefault();leave()}
  panel.onkeydown=e=>e.stopPropagation()
  window.addEventListener('pagehide',leave)
  return {
    open,leave,
    checkInvite(){
      const match=/^#join=([A-HJ-NP-Z]{6})$/i.exec(location.hash)
      if(match&&!offline&&!socket){
        open()
        code.value=match[1].toUpperCase()
        notice('已填入邀请房间码，点击「加入房间」组队。')
        join.focus()
      }
    },
    send:(t,data)=>playing&&write({t,data}),
    finish:()=>playing&&id===host&&write({t:'finish'})
  }
}
