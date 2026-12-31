const statusEl=$('#app'),action=$('#action'),shade=$('#shade');
let dialog=null,lastFocus,shownTime=-1,displayDirty='',headDirty='';
const ruleIDs=Object.keys(ruleBook),levels=['轻松','标准','困难'];
const prefs={rule:'rescue',arena:0,difficulty:1,heroes:[0,1,10,11],skins:[0,0,0,0],humans:1};
function mySeat(){return online.role==='guest'?1:0}
function localDouble(){return mode===2&&!online.role}
function canvasFor(sprite){
  const el=document.createElement('canvas');paint(el,sprite,sprite.width>36?1:3);return el
}
const mapShots=new Map();
function mapShot(i){
  if(!mapShots.has(i)){
    const layout=arenaLayout(i);
    const base=arenaBase(i);
    mapShots.set(i,surface(384,288,()=>{
      blit(base,0,0);drawHazards(i,0,180);
      layout.forEach((v,k)=>{if(v)blit(arenaBlock(i,k,v),tileX(k)-12,tileY(k)-13)})
    }))
  }
  return mapShots.get(i)
}
function fillControls(){
  const guide=$('#guide');
  const cmd=(key,label)=>'<div class="command">'+key+'<span>'+label+'</span></div>';
  const letters=[...'WASD'].map(l=>'<kbd>'+l+'</kbd>').join('');
  const arrows=[0,1,2,3].map(i=>'<kbd class="arrowKey"></kbd>').join('');
  const sep='<i></i>';
  if(!localDouble()){
    guide.innerHTML=[cmd(letters+'<em>/</em>'+arrows,'移动'),cmd('<kbd>空格</kbd>','按住连放'),
      cmd('<kbd>Q</kbd>','切换'),cmd('<kbd>E</kbd>','使用'),cmd('<kbd>P</kbd>','暂停')].join(sep)
  }else{
    guide.innerHTML=[cmd('<div class="tag p1">P1</div>'+letters+'<kbd>空格</kbd> 放 <kbd>Q</kbd> 换 <kbd>E</kbd>','用'),
      cmd('<div class="tag p2">P2</div>'+arrows+'<kbd>回车</kbd> 放 <kbd>.</kbd> 换 <kbd>/</kbd>','用')].join(sep)
  }
  $$('.arrowKey').forEach((el,i)=>{
    const icon=canvasFor(surface(9,9,()=>{path([1,4,7,4],ink,2);path([4,1,7,4,4,7],ink,2)}));
    icon.style.transform='rotate('+[180,-90,90,0][i]+'deg)';el.append(icon)
  })
}
function buildHUD(){
  const g=game,ready=phase==='ready',guest=online.role==='guest';
  statusEl.dataset.duo=String(localDouble());
  statusEl.dataset.net=online.role;
  statusEl.dataset.teams=String(g.rule!=='free');
  $('#modeName').textContent=ruleBook[g.rule][0];
  $('#modeName').disabled=guest||!ready;
  $('#lineup').textContent=ready?'点击换人':'对战阵容';
  $('#room span').textContent=online.code||'好友联机';
  $('#room').classList.toggle('paired',online.paired);
  $('#room').title=online.code?'房间 '+online.code:'好友联机';
  $('#chooseMap span').textContent=arenas[g.arena].name;
  paint($('#chooseMap canvas'),mapShot(g.arena),1);
  $('#humans').textContent=online.role?'联机 · P'+(mySeat()+1):mode===2?'双人同屏':'单人游戏';
  $('#humans').title=online.role?'查看房间':mode===2?'切换到单人游戏':'切换到双人同屏';
  $('#level').textContent=levels[g.difficulty]+'难度';
  $('#level').disabled=$('#chooseMap').disabled=guest;
  action.querySelector('span').textContent=guest?(ready?'等待房主':'退出房间'):ready?'开始游戏':'重新开始';
  action.disabled=ready&&guest;
  paint(action.querySelector('canvas'),ready?icons.play:icons.reset);
  $('#players').replaceChildren();
  for(const p of g.players){
    const a=actors[p.hero],id=p.id,can=ready&&(!online.role||(guest?id===1:id!==1||!online.paired));
    const row=document.createElement('button');
    row.className='player';row.dataset.seat=id;row.disabled=!can;
    row.title=(can?'更换角色 · ':'')+a.name+' · '+talents[p.hero].name+' · '+talents[p.hero].desc;
    row.innerHTML='<canvas class="face"></canvas><div class="info"><div class="name"><span>'+a.name+
      '</span><div class="tag"></div></div><div class="life"></div></div>';
    row.querySelector('.life').dataset.nick=a.name.length>6?a.nick:a.name;
    row.style.setProperty('--team',teams[p.team]);
    paint(row.querySelector('.face'),heroPortrait(p.hero,p.skin),1);
    const label=id<mode?'P'+(id+1):p.boss?'BOSS':'CPU';
    const tag=row.querySelector('.tag');
    tag.textContent=label;
    if(id>=mode&&!p.boss&&g.rule==='free')tag.style.background='#a87b61';
    row.onclick=()=>{unlock();sound('click');pickHero(id)};
    $('#players').append(row)
  }
  fillControls();displayDirty='';headDirty='';shownTime=-1;refreshHUD();showTime();
}
function refreshHUD(){
  const g=game,ready=phase==='ready',duo=localDouble();
  const key=(g.objective?.carrier??-1)+'|'+g.players.map(p=>[p.hp,p.needle,p.kick,p.glove,p.mount,p.tool,p.bag.join('-'),ammo(p),p.bomb,p.fire,p.boot,p.talentUntil>g.time,Math.ceil(p.trapped),!!p.revive,p.curse>0].join()).join('|');
  const change=[g.wave,g.score.join(),g.series.round,g.series.wins.join(),g.players[2].hp].join();
  if(!ready&&headDirty!==change){
    headDirty=change;
    const title=g.rule==='rescue'?'第 '+g.series.round+' 局　'+g.series.wins.join(' ∶ '):
      g.objective?g.score.join(' ∶ '):g.rule==='endless'?'第 '+g.wave+' 波':g.rule==='boss'?'首领 ♥ '+g.players[2].hp:levels[g.difficulty]+'难度';
    const name=document.createElement('span'),score=document.createElement('b');
    name.textContent=ruleBook[g.rule][0];score.textContent=title;$('#modeName').replaceChildren(name,score);
  }
  if(key===displayDirty)return;
  displayDirty=key;
  g.players.forEach((p,id)=>{
    const row=$$('.player')[id],hp=row.querySelector('.life');
    row.classList.toggle('out',!p.hp);
    hp.replaceChildren();
    if(g.rule!=='free'){
      let flag=document.createElement('span');flag.className='teamTag';flag.textContent=p.team?'◆ 红':'■ 蓝';
      hp.append(flag)
    }
    if(ready&&!p.boss){
      const skill=document.createElement('span');skill.className='roleLabel';skill.textContent=talents[p.hero].name;hp.append(skill)
    }else if(!p.hp||p.trapped||p.revive>0){
      const lab=document.createElement('span');lab.className='critical';lab.textContent=!p.hp?'出局':p.trapped?'困泡 '+Math.ceil(p.trapped):'复活中';
      hp.append(lab);
    }else if(g.rule==='free'||g.rule==='boss'||g.rule==='endless'){
      if(p.boss){hp.append('♥ '+p.hp)}
      else if(p.team===1&&g.rule!=='free')hp.append('守卫');
      else hp.append(canvasFor(surface(37,10,()=>{for(let i=0;i<3;i++)blit(i<p.hp?icons.heart:icons.empty,i*13,0)})))
    }else{
      const text=document.createElement('span');text.className='roleLabel';
      text.textContent=g.objective?.carrier===id?'持珠':p.talentUntil>g.time?'发动':'在场';hp.append(text)
    }
    row.classList.toggle('liveTalent',!ready&&p.talentUntil>g.time);
    if(!ready)for(const item of ['kick','glove','mount','needle','curse'])if(p[item])hp.append(canvasFor(icons[item]));
    hp.classList.toggle('idle',!ready&&!!hp.querySelector('.roleLabel')&&hp.children.length===2)
  });
  if(ready)return;
  const el=$('#items');el.replaceChildren();el.classList.toggle('duo',duo);
  for(const id of duo?[0,1]:[mySeat()]){
    const p=g.players[id],row=document.createElement('div');row.className='itemRow';
    const summary=document.createElement('div');summary.className='summary';
    if(duo)summary.innerHTML='<div class="tag p'+(id+1)+'">P'+(id+1)+'</div>';
    for(const kind of ['bomb','fire','boot']){
      const part=document.createElement('div');part.className='stat';
      const value=kind==='bomb'?ammo(p)+'/'+p.bomb:''+p[kind];
      part.title=kind==='bomb'?'可放 / 上限。捡弹量 +1 可扩容':gearNames[kind]+' '+value;
      part.setAttribute('aria-label',part.title);
      if(kind==='bomb'&&!ammo(p))part.classList.add('depleted');
      part.append(canvasFor(icons[kind]),value);summary.append(part)
    }
    const belt=document.createElement('div');belt.className='belt';
    for(const kind of p.trapped?['needle']:activeTools){
      const b=document.createElement('button'),isNeedle=kind==='needle';
      const owned=isNeedle?p.needle:carries(p,kind),selected=owned&&(isNeedle||p.tool===kind);
      b.className='use'+(selected?' selected':'')+(owned?'':' missing');
      const name=isNeedle?(owned?'自救针 · 点击自救':'靠近队友等待救援'):gearNames[kind];
      const action=isNeedle?'use':'tap-'+kind;
      b.title=(selected?'点击使用':owned?'点击选择':'未拾取')+' · '+gearNames[kind]+' · '+gearInfo[kind];
      b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(selected));
      b.disabled=!live(p)||isNeedle&&!owned;
      if(!isNeedle||owned)b.append(canvasFor(icons[kind]));
      b.append(name);
      b.onpointerdown=e=>{if(e.button===0){e.preventDefault();perform(id,action)}};
      b.onclick=e=>{if(!e.detail)perform(id,action)};
      belt.append(b)
    }
    row.append(summary,belt);el.append(row)
  }
}
function showTime(){
  const g=game;
  const sec=Math.min(5999,g.limit?Math.max(0,Math.ceil(g.limit-g.time)):floor(g.time));
  if(sec!==shownTime){
    shownTime=sec;
    const str=String(floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');
    paint($('#digits'),pixelText(str,g.limit&&sec<=20?'#ff8564':'#fff5cc',2));
    $('#digits').setAttribute('aria-label',(g.limit?'剩余时间 ':'生存时间 ')+str)
  }
  const note=g.notes[0],toast=$('#toast');
  toast.hidden=!note||note.until<g.time;
  if(!toast.hidden&&toast.textContent!==note.message)toast.textContent=note.message
}
function resetInput(){
  heldDirs.clear();plantingKeys.clear();keys=[[],[]];remoteKeys=[];
  if(game)for(const p of game.players){p.tap=null;setLaying(p,false)}
  $$('.held').forEach(b=>b.classList.remove('held'));$$('.pad').forEach(el=>el.dataset.move='');
  fingers.clear()
}
function launch(playing,series=null){
  hideDialog();resetInput();newWorld(prefs,series);setPhase(playing?'play':'ready');
  roundToken++;buildHUD();
  if(playing){
    unlock();sound('start');
    announce(game.rule==='rescue'&&game.series.round===1?'炸开木箱找道具，捡到绿色＋可连放':ruleBook[game.rule][2],2.3)
  }
  sendSnapshot()
}
function lobby(){launch(false)}
function start(){if(online.role!=='guest'){if(online.role&&!online.paired)return roomMenu();launch(true)}}
function finishGame(){
  setPhase('end');resetInput();refreshHUD();endMenu();sendSnapshot()
}
function bindClick(selector,fn){
  $(selector).onclick=e=>{e.currentTarget.blur();unlock();sound('click');fn()}
}
