// Only the host advances a connected match. A guest never simulates hits locally.
let roundToken=0,remoteKeys=[],lastInput=0,lastSend=0,guestPaused=false,localBackup=null;
function relaySound(kind,id){
  if(online.role==='host'&&online.paired&&kind!=='click')online.send({type:'sfx',kind,id})
}
function roomMenu(){
  if(online.role){
    modal('room','房间 '+online.code,'<p>'+(online.paired?'已连接 · 你是 P'+(mySeat()+1):'等待好友输入房间码')+'</p><p>两台设备需打开同一台电脑提供的游戏页面。由房主选择玩法和开始游戏。</p>',
      [['退出房间',()=>online.leave()],['返回',hideDialog]]);return
  }
  if(phase!=='ready'){
    modal('room','好友联机','<p>建房前请先返回大厅。</p>',[['继续对战',hideDialog],['返回大厅',lobby]]);return
  }
  if(location.protocol==='file:'){
    modal('room','好友联机','<div class="rules"><p>在游戏目录中双击「启动局域网.command」，或在该目录运行 <code>node server.mjs</code>。</p><p>两人连接相同 Wi-Fi，在浏览器打开终端显示的游戏地址。房主建房后，好友输入 6 位房间码加入。</p><p>同一台设备可直接选「双人同屏」。</p></div>',
      [['双人同屏',()=>{prefs.humans=2;lobby()}],['知道了',hideDialog]]);return
  }
  const connect=async create=>{
    const input=$('#roomCode'),msg=$('#roomMsg');
    if(!input)return;
    msg.textContent='正在连接…';
    $$('#options button').forEach(b=>b.disabled=true);
    try{
      if(create)await online.create();else await online.join(input.value)
    }catch(e){
      msg.textContent=e.message;$$('#options button').forEach(b=>b.disabled=false)
    }
  };
  modal('room','好友联机','<p>两人打开同一个局域网游戏地址。</p><input id="roomCode" aria-label="六位房间码" placeholder="6 位房间码" maxlength="6" inputmode="numeric" autocomplete="off"><p id="roomMsg">已有房间码可直接加入。</p>',
    [['加入房间',()=>connect(false)],['创建房间',()=>connect(true)]]);
  $('#roomCode').onkeydown=e=>{if(e.code==='Enter')connect(false)}
}
function sendSnapshot(){
  if(online.role!=='host'||!online.paired)return;
  const g=game;
  online.send({type:'state',token:roundToken,phase,paused:!!dialog&&phase==='play',
    g:{...g,bombs:[...g.bombs],fires:[...g.fires],items:[...g.items],fx:g.fx.slice(-55)}})
}
function syncGuest(tap=null){
  if(online.role==='guest'&&online.paired&&phase==='play')online.send({type:'keys',dirs:dialog?[]:keys[1],tap,holding:!dialog&&plantingKeys.size>0})
}
// Validate the fields used in the HUD, results and hazard prediction before accepting a frame.
function validFrame(g,phase){
  const pair=a=>Array.isArray(a)&&a.length===2&&a.every(Number.isInteger);
  const cell=k=>Number.isInteger(k)&&k>=0&&k<N;
  const entries=(arr,valid)=>Array.isArray(arr)&&arr.length<=N&&arr.every(e=>Array.isArray(e)&&cell(e[0])&&valid(e[1],e[0]));
  return g&&ruleIDs.includes(g.rule)&&Number.isInteger(g.arena)&&arenas[g.arena]&&
    [0,1,2].includes(g.difficulty)&&Number.isFinite(g.time)&&g.limit===ruleBook[g.rule][1]&&
    Array.isArray(g.map)&&g.map.length===N&&g.map.every(v=>[0,1,2].includes(v))&&
    pair(g.score)&&pair(g.series?.wins)&&Number.isInteger(g.series.round)&&Number.isInteger(g.wave)&&
    (phase!=='end'||Number.isInteger(g.result?.win)&&Number.isInteger(g.result.final))&&
    Array.isArray(g.players)&&g.players.length===4&&g.players.every((p,i)=>p?.id===i&&
      [p.team,p.hero,p.kills,p.saves,p.hp,p.fire,p.bomb,p.boot,p.dir].every(Number.isInteger)&&
      actors[p.hero]&&[0,1].includes(p.skin)&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&
      (!p.tool||activeTools.includes(p.tool))&&Array.isArray(p.bag)&&p.bag.length<=2&&p.bag.every(kind=>activeTools.includes(kind))&&
      [0,1,2,3].includes(p.dir))&&
    entries(g.bombs,(b,k)=>b?.k===k&&Number.isFinite(b.end)&&Number.isInteger(b.range)&&b.range<=8)&&
    entries(g.fires,f=>Number.isFinite(f?.end))&&entries(g.items,item=>loot.includes(item))&&
    Array.isArray(g.drops)&&Array.isArray(g.notes)&&Array.isArray(g.fx)
}
function onNetEvent(type,m){
  if(type==='close'){
    if(localBackup)Object.assign(prefs,localBackup);
    localBackup=null;guestPaused=false;lobby();
    modal('offline','已离开房间','<p id="netReason"></p>',[['返回大厅',hideDialog]]);
    $('#netReason').textContent=m;return
  }
  if(type==='open'){
    localBackup=JSON.parse(JSON.stringify(prefs));
    prefs.humans=2;lobby();roomMenu();return
  }
  if(type==='pair'){
    if(online.role==='host'){lobby();announce('好友已加入 · 房主可开始游戏');sendSnapshot()}
    else{hideDialog();roundToken=-1}
    return
  }
  if(type!=='message'||!m||typeof m!=='object')return;
  if(online.role==='host'){
    if(m.type==='hero'&&phase==='ready'&&Number.isInteger(m.hero)&&m.hero!==prefs.heroes[0]&&actors[m.hero]&&[0,1].includes(m.skin)){
      swapHero(1,m.hero,m.skin);newWorld(prefs);buildHUD();sendSnapshot()
    }
    if(phase!=='play')return;
    if(m.type==='pause'){if(!dialog)pause();else if(dialog==='pause')hideDialog();sendSnapshot();return}
    if(dialog)return;
    if(m.type==='action'&&legalActions.has(m.action)){lastInput=performance.now();perform(1,m.action)}
    if(m.type==='keys'&&Array.isArray(m.dirs)){
      const p=game.players[1];remoteKeys=m.dirs.slice(0,4).filter(v=>Number.isInteger(v)&&v>=0&&v<4);
      lastInput=performance.now();keys[1]=remoteKeys;if(!m.holding)setLaying(p,false);
      if(remoteKeys.length)p.tap=null;
      if(!remoteKeys.length&&Number.isInteger(m.tap)&&m.tap>=0&&m.tap<4&&live(p)){
        p.tap={d:m.tap,from:pos(p),until:game.time+.4}
      }
    }
    return
  }
  if(online.role!=='guest')return;
  if(m.type==='sfx'&&typeof m.kind==='string'){
    islandAudio.effect(m.kind,m.id===1?0:m.id===0?1:m.id);return
  }
  if(m.type!=='state'||!['play','ready','end'].includes(m.phase)||!validFrame(m.g,m.phase))return;
  const {rule,arena,difficulty,players}=m.g;
  const heroes=players.map(p=>p.hero),skins=players.map(p=>p.skin);
  const changed=roundToken!==m.token||phase!==m.phase||prefs.heroes.join()!==heroes.join()||prefs.skins.join()!==skins.join();
  Object.assign(prefs,{rule,arena,difficulty,humans:2,heroes,skins});mode=2;
  game={...m.g,bombs:new Map(m.g.bombs),fires:new Map(m.g.fires),items:new Map(m.g.items)};
  planCache=null;guestPaused=m.paused;
  if(changed){
    roundToken=m.token;setPhase(m.phase);hideDialog();resetInput();buildHUD();
    if(phase==='end')endMenu()
  }
  if(guestPaused&&phase==='play'&&!dialog)modal('remote','对战暂停','<p>双方已暂停</p>',[['继续游戏',()=>online.send({type:'pause'})]],true);
  if(!guestPaused&&dialog==='remote')hideDialog()
}
function netFrame(now){
  if(!online.paired)return;
  if(online.role==='host'){
    if(now-lastInput>460){remoteKeys=[];keys[1]=[];setLaying(game.players[1],false)}
    if(now-lastSend>(phase==='play'&&!dialog?40:160)){sendSnapshot();lastSend=now}
  }else if(now-lastSend>65){syncGuest();lastSend=now}
}
