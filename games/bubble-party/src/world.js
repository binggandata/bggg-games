// Positions are in tiles. Integer coordinates denote centres. One fixed simulation step is 1/120 s.
const W=15,H=11,N=W*H,LIMIT=180,FUSE=2.18,BURN=.46,MIDDLE=82;
const dirs=[[0,1],[1,0],[0,-1],[-1,0]];
const spawns=[0,W-1,(H-1)*W,N-1];
const idx=(x,y)=>x<0||y<0||x>=W||y>=H?-1:y*W+x;
const cx=k=>k%W, cy=k=>floor(k/W), pos=p=>idx(round(p.x),round(p.y));
const neighbor=(k,d)=>idx(cx(k)+dirs[d][0],cy(k)+dirs[d][1]);
const distance=(a,b)=>abs(cx(a)-cx(b))+abs(cy(a)-cy(b));
const maxLv={bomb:6,fire:6,boot:5,heart:3};
const coord=(p,k)=>{p.x=cx(k);p.y=cy(k)};
const ruleBook={
  rescue:['救援对决',90,'同队救人，碰破对方水球。先赢两局获胜。'],
  free:['三心乱斗',180,'四人混战。最后存活，或时间到时爱心最多者胜。'],
  pearl:['珍珠争夺',120,'抢中央珍珠，送到己方任意角旗。先拿 3 分。'],
  soccer:['炸弹足球',120,'碰球或按放弹键射门，攻入对方球门 3 次获胜。'],
  boss:['首领挑战',150,'击败戴王冠的首领，留意脚边的空投炸弹。'],
  endless:['无限生存',0,'与搭档坚持到最后。每 20 秒一波，敌人会不断复活。']
};
const activeTools=['guard','jump','dart'];
const gearNames={bomb:'弹量',fire:'威力',boot:'移速',heart:'爱心',kick:'踢鞋',glove:'拳套',dart:'飞镖',needle:'自救针',guard:'护盾',jump:'弹簧',mount:'坐骑',curse:'反向'};
const gearInfo={bomb:'同时放弹上限 +1，最多 6 颗',fire:'水柱范围 +1',boot:'移动速度 +1',heart:'恢复一颗心',kick:'朝炸弹移动踢出',glove:'放弹后再按一次投出',dart:'引爆面前的炸弹',guard:'免伤 2 秒',jump:'向前跳过一格',mount:'加速并挡一次伤害',curse:'方向反转 4 秒',needle:'困住时放弹自救'};
let game,mode=1,phase='ready',keys=[[],[]],planCache,crateLoot;
function setPhase(p){phase=p;$('#app').dataset.state=p}
function newWorld(opts={},series=null){
  const rule=opts.rule||'free',rescue=rule==='rescue',free=rule==='free',arena=opts.arena||0;
  mode=opts.humans||1;
  const g=game={rule,arena,difficulty:opts.difficulty??1,limit:ruleBook[rule][1],time:0,
    map:arenaLayout(arena),drops:[],items:new Map(),bombs:new Map(),fires:new Map(),fx:[],shake:0,notes:[],
    series:series||{wins:[0,0],round:1},score:[0,0],wave:1,nextRain:7,objective:null,result:null,players:[]};
  const homes=free?spawns:[0,N-W,W-1,N-1];
  for(let id=0;id<4;id++){
    let hero=opts.heroes?.[id]??[0,1,10,11][id],actor=actors[hero],boss=rule==='boss'&&id===2;
    const hp=boss?7:rescue?1:3;
    const p={id,hero,skin:opts.skins?.[id]||0,home:homes[id],team:free?id:floor(id/2),boss,
      x:cx(homes[id]),y:cy(homes[id]),hp,max:hp,kills:0,saves:0,bomb:actor.bomb,fire:boss?3:actor.fire,boot:actor.boot,
      dir:0,walk:0,shield:0,revive:0,wait:0,decide:.35+Math.random()*.68,target:null,trail:[],reacted:-1,
      trapped:0,needle:false,spent:false,kick:rule==='soccer'||hero===13,glove:hero===19,tool:'',bag:[],rushUntil:0,talentUntil:0,teamWard:0,built:0,shattered:0,cached:[],laying:false,laidAt:-1,mount:false,curse:0,kicking:0,
      slide:null,ride:0,jumping:0,cheer:0,notice:'',noticeEnd:0,tap:null,trapBy:-1,tag:''};
    g.players.push(p);
  }
  if(rule==='soccer'){
    for(let x=0;x<W;x++)g.map[idx(x,5)]=0;
    for(let y=4;y<=6;y++)for(const x of [0,1,13,14])g.map[idx(x,y)]=0;
  }
  if(rule==='soccer'||rule==='pearl')g.objective={k:MIDDLE,carrier:-1,reset:0,dir:-1,steps:0,next:0,expire:9,last:-1};
  // Only the simulation knows the sealed crates. AI and LAN clients see g.items.
  crateLoot=hideLoot(g.map,g.rule);
  planCache=null;return g
}
function ground(k){return k<0?null:arenaEffect(game.arena,k,game.time,game.limit||180,game.rule)}
function pass(k){return k>=0&&!game.map[k]&&!game.bombs.has(k)&&!ground(k)?.block}
function walkable(p,k){
  return pass(k)||(p.hero===2&&game.bombs.get(k)?.owner===p.id&&!ground(k)?.block)
}
function talent(p){
  p.talentUntil=game.time+.85;
  notice(p,talents[p.hero].name)
}
function live(p){return p.hp>0&&p.revive<=0}
function speed(p){
  if(p.trapped>0)return 1.42;
  const base=p.id<mode?3.85+.47*(p.boot-1):2.64+game.difficulty*.34+.32*(p.boot-1);
  return (p.rushUntil>game.time?1.28:1)*(base+(p.mount?.76:0))*(game.objective?.carrier===p.id?.7:1)*(ground(pos(p))?.rail?1.8:1);
}
function announce(message,ttl=1.6){
  game.notes=[{message,until:game.time+ttl}]
}
function notice(p,text){
  p.notice=text;p.noticeEnd=game.time+1.16
}
function stepHuman(p,dt){
  const x=round(p.x),y=round(p.y),cell=idx(x,y),env=ground(cell);
  let motions=keys[p.id]||[];
  p.walk=0;
  if(!motions.length){
    if(p.tap&&cell!==p.tap.from)p.tap=null;
    if(p.tap&&game.time<=p.tap.until)motions=[p.tap.d];else p.tap=null;
  }
  if(p.curse>0)motions=motions.map(d=>(d+2)%4);
  if(!p.trapped&&env?.ice&&p.slide!==null&&walkable(p,neighbor(cell,p.slide)))motions=[p.slide];
  if(!env?.ice)p.slide=null;
  if(env?.dir!=null&&pass(neighbor(cell,env.dir))&&!motions.length)motions=[env.dir];
  if(!motions.length){
    const dx=x-p.x,dy=y-p.y,v=speed(p)*dt;
    p.x+=Math.sign(dx)*Math.min(abs(dx),v);p.y+=Math.sign(dy)*Math.min(abs(dy),v);
    p.walk=abs(dx)+abs(dy)>v?1:0;return;
  }
  for(const d of motions){
    const [dx,dy]=dirs[d],next=neighbor(cell,d);
    const across=dx?p.y-y:p.x-x,along=(p.x-x)*dx+(p.y-y)*dy;
    const v=speed(p)*dt*(env?.dir===d?1.5:env?.dir===(d+2)%4?.55:1);
    if(along>=0&&!walkable(p,next)){
      if(!p.trapped&&p.kick&&game.bombs.has(next)&&abs(across)<.16&&kickBomb(p,next,d,false))p.dir=d;
      else{if(motions.length===1)p.dir=d;continue}
    }
    if(abs(across)>.001){
      const snap=Math.sign(across)*Math.min(abs(across),v*1.28);
      if(dx)p.y-=snap;else p.x-=snap;
      if(abs(across)>v*1.28){p.walk=1;break}
    }
    let dist=along<0&&!walkable(p,next)?Math.min(-along,v):v;
    if(dx){p.y=y;p.x+=dx*dist}else{p.x=x;p.y+=dy*dist}
    p.dir=d;p.slide=d;p.walk=1;break
  }
}
function cast(k,range,map=game.map,pierce=false){
  const tiles=[k];
  for(let d=0;d<4;d++){
    let t=k,through=pierce;
    for(let j=0;j<range;j++){
      t=neighbor(t,d);
      if(t<0||map[t]===2)break;
      tiles.push(t);if(map[t]===1){if(!through)break;through=false}
    }
  }
  return tiles
}
// Resolve simultaneous hits against the same walls, then remove the broken crates.
// The predictor and the authoritative simulation use exactly the same chain resolver.
function cascade(bombs,map,at,visit){
  const queue=Array.from(bombs.values()).filter(b=>b.end<=at+1e-7),broken=new Set();
  for(const b of queue){
    if(!bombs.delete(b.k))continue;
    const extra=b.chainBoost&&(b.waterTriggered||b.end>at+1e-7)?2:0;
    const tiles=cast(b.k,b.range+extra,map,b.pierce);
    for(const k of tiles){
      if(map[k]===1)broken.add(k);
      if(bombs.has(k))queue.push(bombs.get(k))
    }
    visit(b,tiles,extra)
  }
  for(const k of broken)map[k]=0;
  return broken
}
function forecast(test=null){
  if(!test&&planCache)return planCache;
  const danger=Array(N).fill(Infinity),bombs=new Map(game.bombs),map=game.map.slice();
  if(test)bombs.set(test.k,test);
  for(const k of game.fires.keys())danger[k]=game.time;
  while(bombs.size){
    let at=Infinity;for(const b of bombs.values())at=Math.min(at,b.end);
    cascade(bombs,map,at,(_,tiles)=>{for(const k of tiles)danger[k]=Math.min(danger[k],at)})
  }
  if(!test)planCache=danger;
  return danger
}
function remainingFuse(b){return Math.max(0,forecast()[b.k]-game.time)}
function makeBomb(k,owner,range,fuse=FUSE,sky=false){
  const b={k,owner,range,end:game.time+fuse,born:game.time,sky,from:-1,travel:0,warn:0};
  game.bombs.set(k,b);planCache=null;return b
}
function nextBubble(p,k){
  return {k,owner:p.id,range:p.fire+(p.hero===16&&(p.built+1)%3===0?2:0),
    end:game.time+(p.hero===4?1.65:FUSE),pierce:p.hero===3,chainBoost:p.hero===8}
}
function kickBomb(p,k,d,toss){
  const g=game,b=g.bombs.get(k);if(!b||p.trapped||p.kicking>0)return false;
  let dest=k,t=k;
  for(let i=0;i<(toss?3:5);i++){
    t=neighbor(t,d);if(t<0)break;
    if(pass(t))dest=t;else if(!toss)break;
    if(!toss&&g.fires.has(t))break;
  }
  if(dest===k)return false;
  g.bombs.delete(k);b.from=k;b.k=dest;b.travel=g.time+.16;b.toss=toss;
  if(g.fires.has(dest)){b.waterTriggered=b.end>g.time;b.end=g.time}
  g.bombs.set(dest,b);planCache=null;p.kicking=.22;p.dir=d;
  sound('kick',p.id);return true
}
function ammo(p){
  let left=p.bomb;
  for(const b of game.bombs.values())if(b.owner===p.id&&!b.sky)left--;
  return Math.max(0,left)
}
function setLaying(p,down){
  p.laying=down;p.laidAt=down?pos(p):-1
}
function repeatPlant(p){
  if(!p.laying||p.trapped||p.revive||!p.hp)return;
  const k=pos(p);
  if(k===p.laidAt||abs(cx(k)-p.x)+abs(cy(k)-p.y)>.21)return;
  p.laidAt=k;
  plant(p,true)
}
function plant(p,auto=false){
  const k=pos(p),g=game;
  if(!live(p))return false;
  if(p.trapped)return useTool(p);
  if(g.rule==='soccer'&&kickBall(p,true))return true;
  const under=g.bombs.get(k);
  if(!auto&&p.glove&&under?.owner===p.id&&g.time-under.born<.75)return kickBomb(p,k,p.dir,true);
  if(!pass(k)||g.fires.has(k)||!ammo(p)){
    if(!auto&&p.id<mode){
      const empty=p.bomb===1?'捡绿色＋可连放':'等待引爆';
      notice(p,under?'换一格放弹':ammo(p)?'这里不能放弹':empty)
    }
    return false
  }
  if(p.id>=mode&&p.wait>0)return false;
  const spec=nextBubble(p,k);
  Object.assign(makeBomb(k,p.id,spec.range),spec);
  p.built++;
  if(p.hero===9)p.rushUntil=g.time+1.4;
  if(spec.range>p.fire||p.hero===4||p.hero===9)talent(p);
  p.wait=.12;sound('place',p.id);return true;
}
function carries(p,kind){return p.tool===kind||p.bag.includes(kind)}
function missingTool(p){return activeTools.find(kind=>!carries(p,kind))}
function storeTool(p,kind){
  if(!kind||carries(p,kind))return false;
  if(p.tool)p.bag.push(kind);else p.tool=kind;
  return true
}
function dartTarget(p,d){
  let k=pos(p);
  while((k=neighbor(k,d))>=0&&!game.map[k])if(game.bombs.has(k))return k;
  return -1
}
function equip(p,kind,quiet=false){
  if(!live(p)||p.trapped)return false;
  const index=p.bag.indexOf(kind);
  if(index<0){
    if(!quiet)notice(p,p.tool?'没有其他道具':'先拾取道具');
    return false
  }
  p.bag.splice(index,1);if(p.tool)p.bag.push(p.tool);p.tool=kind;
  if(!quiet){sound('click',p.id);notice(p,'已选 · '+gearNames[kind])}
  return true
}
function useTool(p){
  if(!live(p))return false;
  if(p.trapped){
    if(!p.needle){notice(p,'等待救援');return false}
    p.needle=false;p.spent=true;rescuePlayer(p,p);return true
  }
  if(p.tool==='guard'){
    if(p.shield>0){notice(p,'已有保护');return false}
    p.shield=p.hero===1?3:2;sound('rescue',p.id);notice(p,'护盾 · '+p.shield+' 秒');
    if(p.hero===7){
      for(const q of game.players)if(live(q)&&q.team===p.team){
        q.shield=Math.max(q.shield,1.5);q.teamWard=game.time+q.shield;q.curse=0
      }
      talent(p)
    }
  }
  else if(p.tool==='jump'){
    const near=neighbor(pos(p),p.dir);
    let dest=near<0?-1:neighbor(near,p.dir);
    if(p.hero===17&&dest>=0&&pass(neighbor(dest,p.dir))){
      dest=neighbor(dest,p.dir);talent(p)
    }
    if(!pass(dest)){notice(p,'落点被挡');return false}
    p.jumping=.25;p.jumpFrom=pos(p);coord(p,dest);p.target=null;p.tap=null;sound('kick',p.id);
  }else if(p.tool==='dart'){
    let t=dartTarget(p,p.dir);
    if(t<0&&p.hero===15){
      const from=pos(p),targets=dirs.map((_,d)=>dartTarget(p,d));
      t=targets.filter(k=>k>=0).sort((a,b)=>distance(from,a)-distance(from,b))[0]??-1;
      if(t>=0){p.dir=targets.indexOf(t);talent(p)}
    }
    if(t<0){notice(p,'请对准炸弹');return false}
    game.bombs.get(t).end=game.time;planCache=null;
    p.dartEnd=t;p.dartTime=.16;sound('kick',p.id)
  }else{notice(p,p.needle?'困泡时自救':'未携带道具');return false}
  if(p.hero===10&&!p.cached.includes(p.tool)){p.cached.push(p.tool);talent(p)}
  else p.tool=p.bag.shift()||'';
  return true
}
function debris(k,type){
  const n=type==='burst'?11:13;
  for(let j=0;j<n;j++){
    const a=Math.random()*6.28,s=Math.random()*23+10;
    game.fx.push({x:cx(k)*24+24,y:cy(k)*24+24,dx:Math.cos(a)*s,dy:Math.sin(a)*s-18,
      t:0,life:.27+Math.random()*.36,type,n:j%3})
  }
}
function shuffled(values){
  const a=values.slice();
  for(let i=a.length-1;i>0;i--){
    const j=floor(Math.random()*(i+1));
    [a[i],a[j]]=[a[j],a[i]]
  }
  return a
}
function bonusGear(rule){
  const extras=['glove','mount','curse'];
  if(rule!=='soccer')extras.push('kick');
  if(rule==='rescue')extras.push('needle','needle');
  else if(rule!=='pearl'&&rule!=='soccer')extras.push('heart');
  return extras
}
function hideLoot(map,rule){
  const boxes=map.flatMap((v,k)=>v===1?[k]:[]),sealed=new Map();
  const tools=shuffled([...activeTools,activeTools[floor(Math.random()*activeTools.length)]]);
  // Give each corner equal access to a stat, a capacity upgrade and an active tool.
  // Randomise the order of the two stats and break ties between equidistant boxes.
  for(const home of spawns){
    const corner=shuffled(boxes.filter(k=>spawns.every(other=>other===home||distance(k,home)<distance(k,other))));
    const near=corner.filter(k=>distance(home,k)<=4);
    const deeper=corner.filter(k=>distance(home,k)>4).sort((a,b)=>distance(a,home)-distance(b,home));
    const stats=shuffled(['bomb',Math.random()<.5?'fire':'boot']);
    if(near.length)sealed.set(near[0],stats[0]);
    if(deeper.length)sealed.set(deeper.splice(floor(Math.random()*Math.min(3,deeper.length)),1)[0],stats[1]);
    if(deeper.length)sealed.set(shuffled(deeper)[0],tools.pop())
  }
  // Remaining rewards favour contested lanes. Never add extra loot in opening boxes.
  const remaining=shuffled(boxes.filter(k=>!sealed.has(k)&&spawns.every(home=>distance(home,k)>4)));
  const extras=shuffled(bonusGear(rule)),target=round(boxes.length*.42);
  while(sealed.size<target&&remaining.length){
    const k=remaining.pop();
    sealed.set(k,extras.pop()||'bomb')
  }
  return sealed
}
// Bonus drops from Gemini and later survival waves are separate from sealed crates.
function dropLoot(k,guaranteed=false){
  if(!guaranteed&&Math.random()>=.42)return;
  const pool=['bomb','bomb','fire','boot',...activeTools,...bonusGear(game.rule)];
  game.items.set(k,pool[floor(Math.random()*pool.length)])
}
function detonate(){
  const g=game;
  if(!g.bombs.size)return;
  let imminent=false,local=false;
  for(const b of g.bombs.values()){
    if(b.end<=g.time+1e-7)imminent=true;
    const life=remainingFuse(b),warn=life<.21?2:life<.54?1:0;
    if(warn>b.warn&&life>.03){b.warn=warn;sound('fuse',b.owner)}
  }
  if(!imminent)return;
  const owners=new Map();
  const broken=cascade(g.bombs,g.map,g.time,(b,tiles,extra)=>{
    const pilot=g.players[b.owner];
    if(pilot&&!b.sky){
      const boxes=tiles.filter(k=>g.map[k]===1&&!owners.has(k));
      const twin=pilot.hero===12&&boxes.length>=2;
      for(const k of boxes)owners.set(k,{pilot,twin});
      pilot.shattered+=boxes.length;
      if(pilot.hero===5&&pilot.shattered>=3&&live(pilot)&&!pilot.trapped){
        pilot.shattered%=3;pilot.shield=Math.max(pilot.shield,2);talent(pilot)
      }
      if(twin||extra||b.pierce&&boxes.length)talent(pilot)
    }
    if(b.owner>=0&&b.owner<mode)local=true;
    debris(b.k,'burst');
    for(const k of tiles)g.fires.set(k,{owner:b.owner,end:g.time+BURN,origin:b.k});
  });
  for(const k of broken){
    const {pilot,twin}=owners.get(k)||{};
    debris(k,'wood');
    if(crateLoot.has(k)){
      g.items.set(k,crateLoot.get(k));crateLoot.delete(k)
    }else if(twin)dropLoot(k,true);
    if(!g.items.has(k)&&pilot?.hero===18&&missingTool(pilot)){
      g.items.set(k,missingTool(pilot));talent(pilot)
    }
  }
  if(broken.size)sound('wood',local?0:3);
  g.shake=.17;planCache=null;sound('explode',local?0:3)
}
// A popped bubble leaves one contested item. It still has to be picked up.
function distillDrop(p){
  const g=game,from=pos(p);
  const k=[from,...dirs.map((_,d)=>neighbor(from,d))].find(cell=>
    pass(cell)&&!g.items.has(cell)&&!ground(cell)?.hurt);
  if(k===undefined)return;
  const kind=p.lastUpgrade||'bomb';
  g.items.set(k,kind);g.drops.push({k,until:g.time+.55});
  announce('蒸馏掉落 · '+gearNames[kind]+' +1',1.35)
}
function pickup(p,k,item){
  const key=item==='heart'?'hp':item;
  let gained=1,special=false;
  if(maxLv[item]){
    if(p[key]>=(item==='heart'?p.max:maxLv[item]))return;
    if(item==='boot'&&p.hero===14&&p.boot<maxLv.boot-1){gained=2;special=true}
    p[key]+=gained;
    if(item!=='heart')p.lastUpgrade=item
  }else if(item==='curse'){
    if(p.hero===13){p.rushUntil=game.time+4;special=true}
    else if(p.teamWard<=game.time)p.curse=4
  }else if(['kick','glove','mount','needle'].includes(item)){
    if(p[item]||item==='needle'&&p.spent)return;
    p[item]=true
  }else{
    if(p.hero===19&&carries(p,item)&&missingTool(p)){item=missingTool(p);special=true}
    if(!storeTool(p,item))return;
    if(p.hero===6){
      if(game.rule==='free')special=storeTool(p,missingTool(p));
      else for(const q of game.players)if(q!==p&&q.team===p.team&&q.hp&&storeTool(q,item)){
        special=true;notice(q,'文心 · '+gearNames[item])
      }
    }
  }
  game.items.delete(k);
  if(game.drops.length)game.drops=game.drops.filter(drop=>drop.k!==k);
  debris(k,'star');sound('pickup',p.id);
  if(special)talent(p);
  if(!special||item!=='curse')notice(p,gearNames[item]+(maxLv[item]?' +'+gained:''))
}
function interact(p){
  const k=pos(p),g=game,f=g.fires.get(k);
  if(p.trapped>0)return;
  if(f||ground(k)?.hurt){
    if(p.shield<=0)hitPlayer(p,f?.owner??-1);
    return
  }
  const item=g.items.get(k);
  if(item&&!(g.drops.length&&g.drops.some(drop=>drop.k===k&&drop.until>g.time))&&abs(p.x-round(p.x))+abs(p.y-round(p.y))<=.4)pickup(p,k,item)
}
