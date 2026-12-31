function modal(kind,title,content,actions,locked=false){
  resetInput();dialog=kind;
  if(shade.hidden)lastFocus=document.activeElement;
  $('#modalTitle').textContent=title;$('#content').innerHTML=content;shade.dataset.kind=kind;
  const opts=$('#options');opts.innerHTML='';
  actions.forEach(([text,fn],i)=>{
    const button=document.createElement('button');
    button.className=i===actions.length-1?'gold':'panel';button.textContent=text;
    button.onclick=()=>{unlock();sound('click');fn()};opts.append(button)
  });
  $('#close').hidden=locked;shade.hidden=false;statusEl.inert=true;
  $('.dialog').scrollTop=0;opts.lastChild?.focus({preventScroll:true})
}
function hideDialog(){
  dialog=null;shade.hidden=true;statusEl.inert=false;
  if(lastFocus&&lastFocus.isConnected)lastFocus.focus({preventScroll:true})
}
function pause(){
  if(dialog)return;
  if(phase==='ready'){if(online.role==='guest')roomMenu();else settings();return}
  if(online.role==='guest'){online.send({type:'pause'});return}
  modal('pause','游戏暂停','<p>按 P 或 Esc 继续对战</p>',[['返回大厅',lobby],['继续游戏',hideDialog]])
}
function restart(){
  if(phase==='ready'){start();return}
  if(online.role==='guest'){roomMenu();return}
  modal('restart','重新开始？','<p>本场进度将重置，所有玩家回到起点。</p>',[['继续游戏',hideDialog],['重新开始',start]])
}
function settings(){
  if(phase!=='ready'||online.role==='guest')return;
  const choose={...prefs};
  modal('settings','对战设置','<div class="selectors"></div><p class="explain"></p><div class="choices maps"></div><p class="geography"></p><div class="selectors lower"></div>',
    [['取消',hideDialog],['确定',()=>{Object.assign(prefs,choose);lobby()}]]);
  function redraw(){
    const bar=$('.selectors'),maps=$('.maps'),lower=$('.lower');bar.replaceChildren();maps.replaceChildren();lower.replaceChildren();
    function add(el,name,k,v){
      const b=document.createElement('button');b.textContent=name;b.classList.toggle('picked',choose[k]===v);
      b.onclick=()=>{sound('click');choose[k]=v;redraw()};el.append(b);return b
    }
    ruleIDs.forEach(r=>add(bar,ruleBook[r][0],'rule',r));
    arenas.forEach((a,i)=>{const b=add(maps,a.name,'arena',i);b.prepend(canvasFor(mapShot(i)))});
    $('.explain').textContent=ruleBook[choose.rule][2];
    $('.geography').textContent=arenas[choose.arena].desc;
    levels.forEach((l,i)=>add(lower,l+'难度','difficulty',i))
  }
  redraw()
}
function pickHero(id){
  let hero=prefs.heroes[id],skin=prefs.skins[id];
  modal('heroes','选择角色 · '+(id<mode?'P'+(id+1):'CPU '+(id+1)),
    '<div class="look"><canvas></canvas><div><b></b><p></p><div class="costumes"></div></div></div><div class="special"><b></b><span></span></div><div class="choices cast"></div>',
    [['取消',hideDialog],['确认出战',()=>{
      if(online.role==='guest'){
        online.send({type:'hero',hero,skin});hideDialog();return
      }
      swapHero(id,hero,skin);lobby()
    }]]);
  const costumes=$('.costumes');
  ['原色','星夜'].forEach((s,i)=>{
    const b=document.createElement('button');b.textContent=s;
    b.onclick=()=>{skin=i;sound('click');redraw()};costumes.append(b)
  });
  function redraw(){
    const a=actors[hero];paint($('.look canvas'),heroPortrait(hero,skin),2);
    $('.look b').textContent=a.name+(a.name===a.nick?'':' · '+(hero===0?'大肥鲸鱼娘':a.nick));
    $('.look p').textContent='炸弹 ×'+a.bomb+'　威力 ×'+a.fire+'　移速 ×'+a.boot;
    $('.special b').textContent=talents[hero].name+' · 自动';
    $('.special span').textContent=talents[hero].desc;
    $$('.costumes button').forEach((b,i)=>b.classList.toggle('picked',i===skin));
    $$('.cast button').forEach((b,i)=>{b.classList.toggle('picked',i===hero);paint(b.querySelector('canvas'),heroPortrait(i,skin),1)})
  }
  actors.forEach((a,i)=>{
    const b=document.createElement('button');b.textContent=a.name;b.prepend(document.createElement('canvas'));
    if(online.paired&&prefs.heroes[1-mySeat()]===i){b.disabled=true;b.title='好友已选择'}
    b.onclick=()=>{hero=i;sound('click');redraw()};$('.cast').append(b)
  });
  redraw()
}
function swapHero(id,hero,skin){
  const other=prefs.heroes.indexOf(hero);
  if(online.paired&&other===1-mySeat()&&id!==other)return;
  if(other!==-1&&other!==id){
    prefs.heroes[other]=prefs.heroes[id];prefs.skins[other]=prefs.skins[id]
  }
  prefs.heroes[id]=hero;prefs.skins[id]=skin
}
const helpDetails={
  rescue:'蓝队对红队，每场最多三局。被炸会困住 4 秒，缓慢移向队友。队友碰到可救出，对方碰到或超时出局。全队被困且无针时立即落败。主动戳破敌泡会蒸馏出一件强化，落地后双方都能抢。超时先比存活人数，再比自由人数。',
  free:'四人各自为战，每人 3 颗心。被炸后在安全点复活。时间到先比剩余爱心，再比命中，完全相同算平局。',
  pearl:'夺取中央的珍珠，带回自己队颜色的角旗。携带时会减速，受击时珍珠掉落。先得 3 分获胜，超时比较得分。',
  soccer:'碰球沿当前方向踢出，在球旁面向球按放弹键可大力射门。球会在 9 秒后引爆。蓝队射右门，红队射左门。先得 3 分获胜，超时比较得分。',
  boss:'和搭档集中攻击戴王冠的首领。守卫会复活，首领会投下空降炸弹，最后 3 颗心时加速攻击。时间耗尽即挑战失败。',
  endless:'每 20 秒进入新一波，敌方无限复活，空降炸弹越来越密集。蓝队全部出局后结算生存时间和击退数量。'
};
function help(){
  const g=game;
  const heroGuide=(localDouble()?g.players.slice(0,2):[g.players[mySeat()]]).map(p=>{
    const talent=talents[p.hero];
    return '<p><b>'+actors[p.hero].name+' · '+talent.name+'</b>　'+talent.desc+'</p>'
  }).join('');
  const keys=localDouble()?'P1 用 WASD 移动、空格放弹、Q 切换、E 使用。P2 用方向键移动、回车放弹、句号切换、斜杠使用。':'WASD 或方向键移动，空格放弹。Q 切换，E 使用，数字 1～3 选道具。';
  modal('help',ruleBook[g.rule][0]+' · 玩法',
    '<div class="rules"><p>'+helpDetails[g.rule]+'</p><p><b>'+arenas[g.arena].name+'</b>　'+arenas[g.arena].desc+'。黄框提示连爆，注意躲避。</p>'+heroGuide+
    '<p><b>先吃弹量＋</b>　开局只能放 1 颗。道具随机藏在木箱里，捡到绿色加号炸弹才能扩容。按住放弹键边走边放。数字为可用数 / 上限。</p>'+
    '<p>'+keys+'按 P 或 Esc 暂停。</p><p><b>炸箱收集道具</b>　金色已选，灰色未拾取。点图标切换，再点使用。踢鞋、拳套等自动生效，困泡时用放弹键或点针自救。</p></div>'+
    '<div class="unit">'+[...activeTools,...loot.filter(s=>!activeTools.includes(s))].map(s=>'<b><canvas data-sprite="'+s+'"></canvas><span>'+gearNames[s]+'<small>'+gearInfo[s]+'</small></span></b>').join('')+'</div>',
    [['知道了',hideDialog]]);
  $$('[data-sprite]').forEach(el=>paint(el,icons[el.dataset.sprite]))
}
function soundMenu(){
  modal('audio','声音设置','<div class="mix"><button></button><button></button></div>',[['完成',hideDialog]]);
  const [master,music]=$$('.mix button');
  function update(){
    master.textContent='全部声音　'+(muted?'关':'开');music.textContent='背景音乐　'+(musicOn?'开':'关');
    master.classList.toggle('picked',!muted);music.classList.toggle('picked',musicOn);
    paint($('#sound canvas'),muted?icons.mute:icons.sound);music.disabled=muted
  }
  master.onclick=()=>{muted=!muted;unlock();update();sound('click')};
  music.onclick=()=>{musicOn=!musicOn;update();sound('click')};update()
}
function endMenu(){
  const g=game,{win,more,final}=g.result,guest=online.role==='guest';
  const winId=more?win:final,free=g.rule==='free';
  const won=free?winId>=0&&winId<mode:winId===0;
  const subtitle=g.rule==='rescue'?('第 '+g.series.round+' 局　蓝队 '+g.series.wins.join(' ∶ ')+' 红队'):
    g.objective?('蓝队 '+g.score.join(' ∶ ')+' 红队'):g.rule==='endless'?('第 '+g.wave+' 波 · 击退 '+g.score[0]+' 次'):arenas[g.arena].name;
  const title=g.rule==='endless'?'坚持了 '+floor(g.time)+' 秒':winId===-1?'平局！':
    free?(won?'P'+(winId+1)+' 获胜！':'挑战失败'):more?(won?'蓝队拿下一局':'红队拿下一局'):won?'挑战成功！':'挑战失败';
  if(!guest)sound(won?'win':'lose');
  let html='<canvas class="podium"></canvas><p>'+subtitle+'</p><div class="results"><div class="label">玩家</div><div class="label">命中</div><div class="label">救援</div>';
  for(const p of g.players)html+='<div>'+actors[p.hero].name+' · '+(p.id<mode?'P'+(p.id+1):'CPU')+'</div><div>'+p.kills+'</div><div>'+p.saves+'</div>';
  const again=()=>more?launch(true,{round:g.series.round+1,wins:g.series.wins.slice()}):start();
  modal('end',title,html+'</div>'+(guest?'<p>等待房主继续</p>':''),guest?[['退出房间',()=>online.leave()]]:[['返回大厅',lobby],[more?'下一局':'再来一局',again]],true);
  const winners=free?g.players.filter(p=>p.id===(winId>=0?winId:0)):g.players.filter(p=>p.team===(winId>=0?winId:0));
  paint($('.podium'),surface(64,37,()=>{
    winners.forEach((p,i)=>{const x=winners.length===1?19:5+i*27;
      blit(heroSprite(p.hero,0,winId<0?3:6,p.skin),x,6);
      if(winId>=0)c.drawImage(icons.crown,x+6,0,14,11)
    })
  }))
}
