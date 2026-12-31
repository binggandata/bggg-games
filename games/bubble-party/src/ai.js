// Goal selection and movement use the same bomb and terrain data as human players.
function botIntent(p){
  const g=game,mates=g.players.filter(q=>q!==p&&live(q)&&q.team===p.team);
  const foes=g.players.filter(q=>live(q)&&q.team!==p.team);
  const nearest=ps=>ps.sort((a,b)=>distance(pos(a),pos(p))-distance(pos(b),pos(p)))[0];
  const ally=nearest(mates.filter(q=>q.trapped>0)),prey=nearest(foes.filter(q=>q.trapped>0));
  const o=g.objective;
  let priority=0,goal=-1;
  if(p.trapped){const q=nearest(mates.filter(q=>!q.trapped));if(q){goal=pos(q);priority=20}}
  else if(ally||prey){
    goal=pos(ally||prey);priority=24
  }else if(o){
    priority=16;goal=o.k;
    if(g.rule==='soccer'){
      // Intercept where a moving ball will stop. When both players are available the
      // second runs behind the ball, so one explosion cannot take out the entire team.
      for(let step=0;step<o.steps;step++){
        const next=neighbor(goal,o.dir);
        if(!pass(next))break;
        goal=next
      }
      if(mates.length&&distance(pos(mates[0]),goal)<distance(pos(p),goal)-1){
        const coverage=idx(Math.max(0,Math.min(14,cx(goal)+(p.team?2:-2))),cy(goal));
        if(pass(coverage)&&distance(pos(p),coverage)>1)goal=coverage
      }
    }else if(o.carrier===p.id){
      goal=g.players.filter(q=>q.team===p.team).map(q=>q.home)
        .sort((a,b)=>distance(pos(p),a)-distance(pos(p),b))[0];
    }else if(o.carrier>=0&&g.players[o.carrier].team===p.team){
      priority=6;goal=pos(nearest(foes)||p)
    }
  }else if(g.rule==='boss'&&!p.team){
    priority=7;goal=pos(g.players[2])
  }
  return {foes:foes.filter(q=>!q.trapped).map(pos),friends:mates.map(pos),goal,priority}
}
function opportunities(k,p,aim){
  let score=0;
  for(const t of cast(k,p.fire)){
    if(game.map[t]===1)score+=1;
    if(aim.foes.includes(t))score+=2.6;
    if(aim.friends.includes(t))score-=2;
    if(game.rule==='boss'&&!p.team&&t===aim.goal)score+=3;
    if(game.difficulty===2&&aim.foes.some(f=>distance(t,f)===1))score+=.46
  }
  return score
}
// A skating path can turn only at a stop. Distinguish approaches from different
// directions on ice, but keep the ordinary one-visit search on all other tiles.
function slideDirection(p,k,dir){
  return !p.trapped&&dir!=null&&ground(k)?.ice&&pass(neighbor(k,dir))?dir:-1
}
function route(p,danger,flee,aim,onlyGoal=false){
  const start=pos(p),seen=new Set([start]),queue=[{k:start,first:-1,len:0,slide:slideDirection(p,start,p.slide)}];
  let best=-Infinity,choice=-1;
  const turn=floor(Math.random()*4);
  for(const {k,first,len,slide} of queue){
    const env=ground(k);
    if(len&&danger[k]===Infinity&&!env?.hurt){
      if(flee&&!env?.warning&&slide<0)return first;
      if(!flee&&k===aim.goal&&aim.priority>=12)return first;
      if(!onlyGoal&&!flee){
        const item=game.items.get(k);
        let worth=opportunities(k,p,aim)*1.5-len*.76+Math.random()*(1.78-game.difficulty*.45);
        if(item==='curse')worth-=4;
        else if(item&&(maxLv[item]?p[item==='heart'?'hp':item]<maxLv[item]:activeTools.includes(item)?!carries(p,item):!p[item]))
          worth+=item==='heart'||item==='needle'?7:3.5;
        if(aim.foes.length)worth-=Math.min(...aim.foes.map(x=>distance(x,k)))*.82;
        if(aim.goal>=0)worth-=distance(k,aim.goal)*aim.priority*.14;
        if(p.trail.includes(k))worth-=1.4;
        if(env?.warning)worth-=9;
        if(worth>best){choice=first;best=worth}
      }
    }
    for(let n=0;n<4;n++){
      const d=(turn+n)%4,t=neighbor(k,d);
      if((slide>=0&&slide!==d)||t===start||!walkable(p,t)||game.fires.has(t))continue;
      const nextSlide=slideDirection(p,t,d),state=t+(nextSlide+1)*N;
      if(seen.has(state))continue;
      if(ground(t)?.hurt&&!env?.hurt)continue;
      if(danger[t]<game.time+(len+1.32)/speed(p))continue;
      if(!flee&&danger[t]!==Infinity)continue;
      seen.add(state);queue.push({k:t,first:len?first:d,len:len+1,slide:nextSlide})
    }
  }
  return choice
}
function botDart(p,aim){
  const k=pos(p);
  for(let d=0;d<4;d++){
    let t=k;
    while((t=neighbor(t,d))>=0&&!game.map[t]){
      const b=game.bombs.get(t);
      if(!b)continue;
      const tiles=cast(t,b.range);
      if(!tiles.includes(k)&&tiles.some(v=>aim.foes.includes(v))&&!tiles.some(v=>aim.friends.includes(v))){
        p.dir=d;return useTool(p)
      }
      break
    }
  }
  return false
}
function think(p){
  const k=pos(p),g=game,danger=forecast(),risk=danger[k]!==Infinity||ground(k)?.hurt;
  const aim=botIntent(p),difficulty=p.id===1&&p.team===0?1:g.difficulty;
  const hunter=g.rule==='boss'&&!p.team;
  if(!p.trapped&&risk){
    if(p.bag.includes('guard'))equip(p,'guard',true);
    if(p.tool==='guard')useTool(p);
  }
  if(risk&&danger[k]!==p.reacted&&danger[k]!==Infinity&&danger[k]>g.time+.34&&!p.trapped){
    // Air-dropped bombs fall directly at a player's feet. Do not use up half
    // their fuse waiting to react before taking the first step to safety.
    const air=g.bombs.get(k)?.sky;
    p.reacted=danger[k];
    if(air||p.hero===0)p.decide=.08;
    else if(hunter)p.decide=.19;
    else if(p.boss)p.decide=[1.1,.93,.49][difficulty];
    else p.decide=.13+(.58+Math.random()*.83)*[1,.61,.22][difficulty];
    return
  }
  if(!p.trapped&&p.kick&&!p.kicking&&difficulty>0){
    for(let d=0;d<4;d++){
      const t=neighbor(k,d);
      if(!g.bombs.has(t))continue;
      if((risk||aim.foes.some(f=>distance(f,t)<distance(f,k)))&&kickBomb(p,t,d,false)){
        p.decide=.09;return
      }
    }
  }
  if(!risk&&!p.trapped&&p.bag.includes('dart'))equip(p,'dart',true);
  if(!risk&&!p.trapped&&p.tool==='dart'&&botDart(p,aim)){p.decide=.08;return}
  if(!risk&&g.rule==='soccer'&&g.objective.reset<=0&&distance(k,g.objective.k)===1){
    const o=g.objective,forward=cy(o.k)===5?(p.team?3:1):cy(o.k)>5?2:0;
    if(neighbor(k,forward)===o.k){p.dir=forward;if(kickBall(p,true)){p.decide=.12;return}}
  }
  let d=-1;
  const targeted=!risk&&aim.priority>=12;
  if(targeted)d=route(p,danger,false,aim,true);
  // Near a walled-in goal the only route may be to blast a crate first.
  const needPath=targeted&&d<0&&cast(k,p.fire).some(t=>g.map[t]===1);
  const urgent=targeted&&(distance(k,aim.goal)<=4||g.objective?.carrier===p.id);
  if(!p.trapped&&!risk&&(!urgent||needPath)&&p.wait<=0&&
    (needPath||opportunities(k,p,aim)>=1&&Math.random()<[.57,.8,.95][difficulty])){
    const future=forecast(nextBubble(p,k));
    const exit=route(p,future,true,aim);
    if(exit>=0&&plant(p)){d=exit;p.wait=1.55-difficulty*.38+Math.random()*.83;p.reacted=forecast()[k]}
  }
  if(d<0)d=route(p,forecast(),risk,aim);
  if(d<0&&risk){
    let best=danger[k];
    for(let i=0;i<4;i++){
      let j=neighbor(k,i);
      if(pass(j)&&danger[j]>best){d=i;best=danger[j]}
    }
    if(d<0&&p.bag.includes('jump'))equip(p,'jump',true);
    if(d<0&&p.tool==='jump'&&!p.trapped){
      for(let i=0;i<4;i++){
        const via=neighbor(k,i),to=via<0?-1:neighbor(via,i);
        if(pass(to)&&danger[to]===Infinity){p.dir=i;useTool(p);break}
      }
    }
  }
  if(d<0){p.decide=.13;return}
  const slide=slideDirection(p,k,p.slide);
  if(slide>=0)d=slide;
  else if(p.curse>0&&Math.random()<.55&&pass(neighbor(k,(d+2)%4)))d=(d+2)%4;
  p.dir=d;p.slide=d;p.target=neighbor(k,d);p.trail.push(k);if(p.trail.length>4)p.trail.shift()
}
function stepBot(p,dt){
  p.walk=0;p.decide-=dt;
  if(p.target===null&&p.decide<=0)think(p);
  if(p.target===null)return;
  if(!walkable(p,p.target)&&pos(p)!==p.target){coord(p,pos(p));p.target=null;return}
  const env=ground(pos(p)),dx=cx(p.target)-p.x,dy=cy(p.target)-p.y;
  const v=speed(p)*dt*(env?.dir===p.dir?1.5:env?.dir===(p.dir+2)%4?.55:1);
  p.walk=1;
  if(abs(dx)+abs(dy)<=v){
    coord(p,p.target);p.target=null;p.decide=.025+Math.random()*(.165-game.difficulty*.06)
  }else{p.x+=Math.sign(dx)*v;p.y+=Math.sign(dy)*v}
}
