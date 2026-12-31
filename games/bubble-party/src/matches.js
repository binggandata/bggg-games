function hitPlayer(p,owner){
  if(!live(p)||p.shield>0||p.trapped>0)return;
  const g=game,attacker=g.players[owner];
  if(p.mount){p.mount=false;p.shield=1;notice(p,'坐骑抵挡');sound('rescue',p.id);return}
  setLaying(p,false);
  p.tap=null;p.target=null;p.walk=0;p.slide=null;p.trail=[];p.decide=.1;
  if(g.objective?.carrier===p.id){g.objective.k=pos(p);g.objective.carrier=-1;announce('珍珠掉落！')}
  if(g.rule==='rescue'){
    p.trapped=4;p.trapBy=owner;p.shield=0;p.noticeEnd=0;
    sound('trap',p.id);debris(pos(p),'bubble');return
  }
  if(attacker&&attacker.team!==p.team)attacker.kills++;
  if(g.objective||p.team===1&&(g.rule==='endless'||g.rule==='boss'&&!p.boss)){
    p.revive=g.objective?2.4:g.rule==='boss'?5:Math.max(1.25,4-g.wave*.3);
    if(g.rule==='endless')g.score[0]++
  }else{
    p.hp--;
    if(p.boss){p.shield=1.45;if(p.hp===3){announce('首领狂暴！小心连发');g.nextRain=g.time+.7}}
    else p.revive=1.32
  }
  debris(pos(p),'hurt');sound('hurt',p.id)
}
function rescuePlayer(p,savior){
  p.trapped=0;p.shield=1.4;p.target=null;p.decide=.08;p.cheer=.52;p.trapBy=-1;
  if(p!==savior){
    savior.saves++;notice(savior,'救援 +1');
    if(savior.hero===1){p.shield=2.4;savior.shield=Math.max(savior.shield,2.4);talent(savior)}
  }
  debris(pos(p),'bubble');notice(p,p===savior?'自救成功':'获救！');sound('rescue',p.id)
}
function popPlayer(p,killer,byTouch=false){
  p.hp=0;p.trapped=0;p.tap=null;
  if(killer&&p.team!==killer.team){killer.kills++;if(byTouch)distillDrop(p)}
  sound('pop',p.id);debris(pos(p),'bubble')
}
function settleBubbles(dt){
  const g=game;
  for(const p of g.players){
    if(!p.hp||p.trapped<=0)continue;
    p.trapped-=dt;
    if(p.trapped<=0){popPlayer(p,g.players[p.trapBy]);continue}
    if(p.trapped>3.8)continue;
    const close=g.players.filter(q=>q!==p&&live(q)&&q.trapped<=0&&Math.hypot(q.x-p.x,q.y-p.y)<.7);
    const mate=close.find(q=>q.team===p.team);
    if(mate)rescuePlayer(p,mate);
    else if(close.length)popPlayer(p,close[0],true);
    else if(p.id>=mode&&p.needle&&p.trapped<3.32)useTool(p)
  }
}
function respawn(p){
  const d=forecast();
  let best=-Infinity,choice=p.home;
  for(let k=0;k<N;k++){
    if(!pass(k))continue;
    const env=ground(k);
    let rate=-distance(k,p.home)-(d[k]<Infinity?100:0)-(env?.hurt||env?.warning?200:0);
    if(game.players.some(q=>q!==p&&live(q)&&pos(q)===k))rate-=10;
    if(rate>best){best=rate;choice=k}
  }
  coord(p,choice);p.shield=1.95;p.revive=0;p.trail=[];p.dir=0;p.decide=.28;p.curse=0;
  if(game.rule==='endless'&&p.team===1){p.fire=Math.min(6,2+floor(game.wave/2));p.boot=Math.min(5,1+floor(game.wave/3))}
  debris(choice,'star')
}
const goalFor=team=>idx(team===0?14:0,5);
function kickBall(p,force=false){
  const o=game.objective;
  if(!o||o.reset>0||o.steps||o.next>game.time||p.trapped||!live(p))return false;
  const gap=distance(pos(p),o.k);
  if(gap>0&&(!force||gap!==1||neighbor(pos(p),p.dir)!==o.k))return false;
  const d=p.dir;
  if(!pass(neighbor(o.k,d)))return false;
  o.dir=d;o.steps=force?7:3;o.last=p.id;o.next=game.time+.07;
  p.kicking=.24;sound('kick',p.id);return true
}
function resetBall(delay){
  Object.assign(game.objective,{k:MIDDLE,carrier:-1,reset:delay,dir:-1,steps:0,last:-1,next:game.time+delay+.2,expire:game.time+delay+9})
}
function scoreGoal(team){
  const g=game;g.score[team]++;sound('score');debris(g.objective.k,'star');
  announce((team?'红队':'蓝队')+'得分！  '+g.score.join(' ∶ '));resetBall(1.45)
}
function objectives(dt){
  const g=game,o=g.objective;
  if(o.reset>0){o.reset-=dt;return}
  if(o.carrier<0&&ground(o.k)?.hurt){resetBall(.75);return}
  if(g.rule==='pearl'){
    if(o.carrier<0){
      const q=g.players.find(p=>live(p)&&pos(p)===o.k);
      if(q){o.carrier=q.id;announce((q.team?'红队':'蓝队')+'拿到了珍珠');sound('pickup',q.id)}
    }
    if(o.carrier>=0){
      const p=g.players[o.carrier];o.k=pos(p);
      if(g.players.some(q=>q.team===p.team&&q.home===o.k))scoreGoal(p.team)
    }
    return
  }
  if(g.time>=o.expire){
    if(!g.bombs.has(o.k))makeBomb(o.k,o.last,3,0);
    resetBall(1);return
  }
  if(o.steps&&o.next<=g.time){
    const next=neighbor(o.k,o.dir);
    if(!pass(next)){o.steps=0;o.next=g.time+.1}
    else{
      o.k=next;o.steps--;o.next=g.time+.079;
      for(const team of [0,1])if(o.k===goalFor(team)){scoreGoal(team);return}
    }
  }
  if(!o.steps&&o.next<=g.time){
    const f=g.fires.get(o.k);
    if(f&&f.origin!==o.k){
      o.dir=cx(o.k)!==cx(f.origin)?(cx(o.k)>cx(f.origin)?1:3):(cy(o.k)>cy(f.origin)?0:2);
      o.steps=4;o.next=g.time+.07
    }else for(const q of g.players){
      if(!live(q)||pos(q)!==o.k)continue;
      if(q.id>=mode){
        q.dir=cy(o.k)===5?(q.team?3:1):cy(o.k)>5?2:0;
        if(!pass(neighbor(o.k,q.dir)))q.dir=pass(neighbor(o.k,1))?1:3;
        q.target=null;coord(q,o.k)
      }
      if(kickBall(q,q.id>=mode))break;
    }
  }
}
function specialHazards(){
  const g=game,boss=g.rule==='boss';
  if(!boss&&g.rule!=='endless')return;
  if(!boss){
    const wave=floor(g.time/20)+1;
    if(wave!==g.wave){
      g.wave=wave;announce('第 '+wave+' 波 · 空投加速',2);sound('score');
      // Replenish loot on long survival runs.
      for(let n=0;n<8;n++){
        const k=floor(Math.random()*N);if(pass(k)&&!g.items.has(k))dropLoot(k)
      }
    }
  }
  if(g.time<g.nextRain)return;
  const angry=boss&&g.players[2].hp<=3;
  g.nextRain=g.time+(boss?(angry?3.8:6.4):Math.max(1.9,7-g.wave*.56));
  const count=boss?(angry?4:2):Math.min(7,1+floor(g.wave/2));
  for(let j=0;j<count;j++){
    const target=g.players[j%2];
    const k=j<2&&live(target)?pos(target):floor(Math.random()*N);
    if(pass(k)&&!g.fires.has(k))makeBomb(k,boss?2:-1,boss?3:2,1.95+j*.19,true)
  }
}
function matchResult(){
  const g=game,alive=g.players.filter(p=>p.hp>0),timed=g.limit>0&&g.time>=g.limit;
  const winner=(a,b)=>a===b?-1:a>b?0:1;
  let win=null;
  if(g.rule==='free'){
    if(!timed&&alive.length>1&&alive.some(p=>p.id<mode))return;
    const ranked=alive.slice().sort((a,b)=>b.hp-a.hp||b.kills-a.kills);
    win=ranked.length===0?-1:ranked.length===1?ranked[0].id:!timed?-2:
      ranked[0].hp===ranked[1].hp&&ranked[0].kills===ranked[1].kills?-1:ranked[0].id;
  }else if(g.rule==='rescue'){
    const points=[0,1].map(team=>{
      const side=alive.filter(p=>p.team===team),free=side.filter(p=>!p.trapped).length;
      if(!free&&!side.some(p=>p.needle))return 0;
      return side.length*4+free
    });
    if(!timed&&points.every(Boolean))return;
    win=winner(...points);
    if(win>=0)g.series.wins[win]++;
  }else if(g.objective){
    if(!timed&&Math.max(...g.score)<3)return;
    win=winner(...g.score)
  }else{
    const up=alive.some(p=>p.team===0);
    if(g.rule==='endless'){if(up)return;win=1}
    else if(!g.players[2].hp)win=up?0:-1;
    else if(timed||!up)win=1;else return;
  }
  const more=g.rule==='rescue'&&Math.max(...g.series.wins)<2&&g.series.round<3;
  g.result={win,more,final:g.rule==='rescue'&&!more?winner(...g.series.wins):win};
  finishGame(alive)
}
function tick(dt){
  const g=game;if(g.result)return;
  g.time+=dt;g.shake=Math.max(0,g.shake-dt);
  for(const [k,f] of g.fires)if(f.end<=g.time){g.fires.delete(k);planCache=null}
  specialHazards();detonate();
  for(const p of g.players){
    if(!p.hp)continue;
    p.wait-=dt;p.shield-=dt;
    for(const key of ['curse','kicking','jumping','cheer','dartTime'])if(p[key]>0)p[key]=Math.max(0,p[key]-dt);
    if(p.revive>0){p.revive-=dt;if(p.revive<=0)respawn(p);continue}
    if(p.id<mode)stepHuman(p,dt);else stepBot(p,dt);
    interact(p);if(p.id<mode)repeatPlant(p)
  }
  if(g.rule==='rescue')settleBubbles(dt);
  if(g.objective)objectives(dt);
  g.fx=g.fx.filter(a=>{a.t+=dt;a.x+=a.dx*dt;a.y+=a.dy*dt;a.dy+=78*dt;return a.t<a.life});
  matchResult()
}
