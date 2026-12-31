// Run with node --test test.mjs test-modes.mjs. No browser or packages are required.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = ['heroes', 'maps', 'world', 'ai', 'matches']
  .map(file => readFileSync(new URL('./src/'+file+'.js', import.meta.url), 'utf8'))
  .join('\n');

function setup(rule='free', extra={}, series=null) {
  let seed=218;
  const math=Object.create(Math);
  math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const sounds=[];
  const opts={rule,humans:2,heroes:[0,1,10,11],skins:[0,1,0,1],difficulty:1,...extra};
  return runInNewContext(source+`
    let finishes=0;
    function finishGame(){finishes++}
    newWorld(opts,series);
    ({
      g:game,p:game.players,actors,keys,arenas,arenaEffect,pos,coord,idx,pass,ground,
      plant,detonate,makeBomb,forecast,remainingFuse,interact,hitPlayer,settleBubbles,
      useTool,speed,respawn,specialHazards,matchResult,objectives,goalFor,kickBall,
      stepBot,botIntent,think,route,sounds,allBots(){mode=0},finishCount:()=>finishes,
      advance(steps){for(let n=0;n<steps&&!game.result;n++)tick(1/120)},
      obtain(p,item){game.items.set(pos(p),item);interact(p)},
      move(p,d,steps){keys[p.id]=[d];for(let i=0;i<steps;i++)stepHuman(p,1/120);keys[p.id]=[]}
    })
  `,{Math:math,opts,series,round:Math.round,abs:Math.abs,floor:Math.floor,sounds,
     sound(type){sounds.push(type)},refreshHUD(){}});
}

test('All twenty pilots have unique names, balanced starts, and the chosen skin',()=>{
  const {actors,p}=setup('rescue',{heroes:[0,2,10,13],skins:[1,0,0,1]});
  assert.equal(actors.length,20);
  assert.equal(new Set(actors.map(actor=>actor.name)).size,20);
  for(const a of actors){
    assert.equal(a.bomb,1);
    assert(a.bomb===1&&a.fire>=2&&a.boot>=1);
  }
  assert.deepEqual(Array.from(p,x=>actors[x.hero].name),['DeepSeek','Kimi','Claude','Grok']);
  assert.deepEqual(Array.from(p,x=>x.skin),[1,0,0,1]);
  for(const x of p)for(const key of ['bomb','fire','boot'])assert.equal(x[key],actors[x.hero][key])
});

test('All six arenas keep starts and the centre open, and have distinct layouts',()=>{
  const layouts=new Set();
  for(let i=0;i<6;i++){
    const {g,p,pass,idx}=setup('pearl',{arena:i});
    layouts.add(g.map.join(''));
    assert.equal(g.map.length,165);
    assert(pass(g.objective.k));
    for(const q of p){
      assert(pass(q.home));
      assert(pass(idx(q.x===0?1:13,q.y)));
      assert(pass(idx(q.x,q.y===0?1:9)));
    }
  }
  assert.equal(layouts.size,6)
});

test('Environmental changes warn before blocking or causing damage, and affect walking',()=>{
  const port=setup('free',{arena:1}),k=port.idx(5,2);
  assert(port.pass(k));port.g.time=7;assert(port.ground(k).warning);
  port.g.time=9;assert(!port.pass(k));port.g.time=16;assert(port.pass(k));
  const ice=setup('free',{arena:2}),skater=ice.p[0];
  ice.g.map.fill(0);ice.coord(skater,ice.idx(3,2));ice.move(skater,1,20);
  const before=skater.x;ice.advance(20);assert(skater.x>before);
  const belt=setup('free',{arena:3});
  belt.coord(belt.p[0],belt.idx(3,2));belt.advance(12);assert(belt.p[0].x>3);
  const rail=setup('free',{arena:4}),rider=rail.p[0],base=rail.speed(rider);
  rail.coord(rider,rail.idx(3,2));assert(rail.speed(rider)>base);
  const lava=setup('free',{arena:5});lava.g.time=58;assert(lava.ground(0).warning);
  lava.g.time=65;lava.interact(lava.p[0]);assert.equal(lava.p[0].hp,2)
});

test('Forecast for a three-bomb cascade drives both the fuse and audio warnings',()=>{
  const {g,makeBomb,remainingFuse,detonate,sounds}=setup();
  g.map.fill(0);makeBomb(0,0,2,1);makeBomb(2,1,2,2.75);const far=makeBomb(4,2,1,5);
  g.time=.65;
  assert(Math.abs(remainingFuse(far)-.35)<1e-6);
  detonate();const first=sounds.length;assert(sounds.includes('fuse'));
  detonate();assert.equal(sounds.length,first);
  g.time=1;detonate();assert.equal(g.bombs.size,0);assert(g.fires.has(5))
});

test('Later chains can cross a crate broken earlier but never cross a permanent wall',()=>{
  const {g,makeBomb,remainingFuse,detonate}=setup();
  g.map.fill(0);g.map[3]=1;g.map[6]=2;
  makeBomb(18,0,1,1);makeBomb(0,1,6,2);
  const exposed=makeBomb(5,2,3,4),safe=makeBomb(7,3,1,5);
  assert.equal(remainingFuse(exposed),2);assert.equal(remainingFuse(safe),5);
  assert.equal(g.map[3],1);assert.equal(g.bombs.size,4);
  g.time=1;detonate();assert.equal(g.map[3],0);assert.equal(g.bombs.size,3);
  g.time=2;detonate();assert.equal(g.bombs.size,1);assert(g.bombs.has(7))
});

test('Kicks stop at obstacles and retain the fuse. Gloves toss over obstacles.',()=>{
  const {g,p,makeBomb,move,obtain,plant}=setup();
  const me=p[0];obtain(me,'kick');assert(me.kick);
  const b=makeBomb(1,1,1,1.3);move(me,1,1);
  assert.equal(b.k,2);assert.equal(b.end,1.3);assert.equal(g.bombs.get(2),b);
  const other=p[1];other.dir=3;obtain(other,'bomb');obtain(other,'glove');
  assert(plant(other));const original=g.bombs.get(14);
  g.map[13]=2;g.map[12]=1;g.map[11]=0;
  assert(plant(other));assert.equal(g.bombs.get(11),original);assert.equal(original.end,2.18)
});

test('Darts respect line of sight, and a spring requires a walkable landing',()=>{
  const {g,p,makeBomb,useTool,obtain,detonate,pos}=setup(),me=p[0];
  obtain(me,'dart');me.dir=1;g.map[1]=2;makeBomb(2,2,1,2);
  assert.equal(useTool(me),false);assert.equal(me.tool,'dart');
  g.map[1]=0;assert(useTool(me));detonate();assert(g.fires.has(2));assert.equal(me.tool,'');
  obtain(me,'jump');g.map[1]=2;g.map[2]=1;
  assert.equal(useTool(me),false);assert.equal(me.tool,'jump');
  g.map[2]=0;assert(useTool(me));assert.equal(pos(me),2);assert.equal(me.tool,'')
});

test('Guard protects for two seconds, mount absorbs one hit, curse reverses movement',()=>{
  const {p,useTool,obtain,hitPlayer,speed,coord,move,advance}=setup(),me=p[0];
  obtain(me,'guard');assert(useTool(me));hitPlayer(me,2);assert.equal(me.hp,3);
  advance(241);assert(me.shield<=0);
  const pace=speed(me);obtain(me,'mount');assert(speed(me)>pace);
  hitPlayer(me,2);assert.equal(me.hp,3);assert(!me.mount);assert.equal(speed(me),pace);
  coord(me,1);obtain(me,'curse');assert.equal(me.curse,4);
  move(me,1,10);assert(me.x<1)
});

test('A trapped player can struggle slowly but cannot plant. A teammate can rescue.',()=>{
  const {p,hitPlayer,plant,settleBubbles,coord,pos,move,speed,botIntent}=setup('rescue');
  const [me,mate]=p,pace=speed(me);hitPlayer(me,2);
  assert.equal(me.trapped,4);assert(speed(me)<pace);assert.equal(plant(me),false);
  move(me,1,12);assert(me.x>0);
  assert.equal(botIntent(mate).goal,pos(me));
  coord(mate,pos(me));settleBubbles(.25);
  assert.equal(me.trapped,0);assert.equal(mate.saves,1);assert(me.shield>0);
  hitPlayer(me,2);assert.equal(me.trapped,0)
});

test('An opponent can pop a bubble, or it expires in four seconds',()=>{
  const {p,hitPlayer,settleBubbles,coord,pos}=setup('rescue');
  const [me,mate,rival]=p;
  hitPlayer(me,3);coord(rival,pos(me));settleBubbles(.3);
  assert.equal(me.hp,0);assert.equal(rival.kills,1);
  hitPlayer(mate,2);settleBubbles(3.98);assert.equal(mate.hp,1);
  settleBubbles(.03);assert.equal(mate.hp,0);assert.equal(rival.kills,2)
});

test('Only one needle per round can be used, and it keeps the trapped side alive',()=>{
  const {g,p,hitPlayer,obtain,plant,matchResult}=setup('rescue');
  obtain(p[0],'needle');hitPlayer(p[0],2);hitPlayer(p[1],3);matchResult();
  assert.equal(g.result,null);assert(plant(p[0]));
  assert.equal(p[0].trapped,0);assert.equal(p[0].saves,0);assert.equal(p[0].needle,false);
  obtain(p[0],'needle');assert.equal(p[0].needle,false);
  p[0].shield=0;hitPlayer(p[0],3);matchResult();assert.equal(g.result.win,1)
});

test('Rescue timeout uses remaining players and then free players. Draws award no wins.',()=>{
  const {g,advance,finishCount}=setup('rescue');g.time=89.999;advance(2);
  assert.equal(g.result.win,-1);assert.deepEqual(Array.from(g.series.wins),[0,0]);
  assert.equal(finishCount(),1);advance(10);assert.equal(finishCount(),1);
  const other=setup('rescue');other.hitPlayer(other.p[3],0);
  other.g.time=90;other.matchResult();assert.equal(other.g.result.win,0)
});

test('A split rescue series needs a third game. Two wins end the series.',()=>{
  const series={wins:[0,0],round:1};
  for(const winner of [0,1,1]){
    const {p,g,hitPlayer,matchResult}=setup('rescue',{},series);
    for(const q of p.filter(q=>q.team!==winner))hitPlayer(q,winner*2);
    matchResult();assert.equal(g.result.win,winner);
    if(series.round<3)assert(g.result.more);
    else{assert.equal(g.result.more,false);assert.equal(g.result.final,1)}
    series.round++
  }
  assert.deepEqual(series.wins,[1,2])
});

test('The pearl slows its carrier, drops on hit and can be relayed to the other home',()=>{
  const {p,g,hitPlayer,coord,objectives,matchResult,speed}=setup('pearl');
  const o=g.objective,me=p[0],mate=p[1],base=speed(me);
  coord(me,o.k);objectives(1/120);assert.equal(o.carrier,0);assert(speed(me)<base);
  hitPlayer(me,2);assert.equal(o.carrier,-1);assert.equal(me.hp,3);assert(me.revive>0);
  coord(mate,o.k);objectives(1/120);assert.equal(o.carrier,1);
  g.score[0]=2;coord(mate,me.home);objectives(1/120);matchResult();
  assert.equal(g.score[0],3);assert(o.reset>0);assert.equal(g.result.win,0)
});

test('The football can score at either goal and detonates if left alone',()=>{
  for(const team of [0,1]){
    const {p,g,coord,objectives,plant,matchResult}=setup('soccer');
    const q=p[team*2];q.dir=team?3:1;coord(q,g.objective.k);
    g.score[team]=2;assert(plant(q));assert.equal(g.bombs.size,0);
    for(let i=0;i<7;i++){g.time+=.1;objectives(.1)}
    matchResult();assert.equal(g.result.win,team);assert.equal(g.score[team],3)
  }
  const {g,objectives,detonate}=setup('soccer'),k=g.objective.k;
  g.time=9.1;objectives(.1);detonate();assert(g.fires.has(k));assert(g.objective.reset>0)
});

test('Survival escalates every 20 seconds. Enemy defeats score and the team must stay alive.',()=>{
  const {g,p,specialHazards,hitPlayer,respawn,matchResult}=setup('endless');
  g.time=61;specialHazards();assert.equal(g.wave,4);assert(g.bombs.size>0);
  hitPlayer(p[2],0);assert.equal(g.score[0],1);assert(p[2].revive>0);
  respawn(p[2]);assert.equal(p[2].fire,4);assert.equal(p[2].boot,2);
  g.time=190;matchResult();assert.equal(g.result,null);
  p[0].hp=p[1].hp=0;matchResult();assert.equal(g.result.win,1)
});

test('Boss minions return, the boss enrages at three hearts, and its fall gives victory',()=>{
  const {p,g,hitPlayer,specialHazards,matchResult}=setup('boss'),boss=p[2];
  assert(boss.boss);assert.equal(boss.hp,7);
  hitPlayer(p[3],0);assert(p[3].revive>0);
  for(let i=0;i<4;i++){boss.shield=0;hitPlayer(boss,0)}
  assert.equal(boss.hp,3);g.time=g.nextRain;specialHazards();
  assert(g.bombs.size>=2);assert(g.nextRain-g.time<4);
  for(let i=0;i<3;i++){boss.shield=0;hitPlayer(boss,0)}
  matchResult();assert.equal(g.result.win,0);
  const retry=setup('boss');retry.g.time=150;retry.matchResult();
  assert.equal(retry.g.result.win,1)
});

test('An urgent but unreachable pearl does not prevent a bot opening the only wall',()=>{
  const {g,p,coord,think}=setup('pearl');
  const bot=p[2];coord(bot,0);g.map.fill(2);g.items.clear();
  for(const k of [0,2,15,30,31])g.map[k]=0;
  g.map[1]=1;g.objective.k=2;
  think(bot);
  assert(g.bombs.has(0));assert.equal(bot.target,15)
});

test('Skating bots coast to the next turn instead of planning an impossible side step',()=>{
  const {g,p,idx,coord,route,forecast,botIntent}=setup('pearl',{arena:2});
  const bot=p[2];g.map.fill(0);g.items.clear();
  coord(bot,idx(3,2));bot.slide=1;
  g.objective.k=idx(3,3);
  assert.equal(route(bot,forecast(),false,botIntent(bot),true),1)
});

test('The ice rink allows bots to reach the pearl and score without human input',()=>{
  const {g,allBots,advance}=setup('pearl',{arena:2});
  allBots();advance(120*121);
  assert(g.result);assert(g.score[0]+g.score[1]>0)
});

test('An incoming football is intercepted at its predicted stop, and a clear shot is taken',()=>{
  const {g,p,coord,botIntent,think,idx}=setup('soccer');
  const red=p[2],o=g.objective;
  coord(red,idx(11,5));Object.assign(o,{steps:3,dir:1});
  assert.equal(botIntent(red).goal,idx(10,5));
  Object.assign(o,{steps:0,k:idx(10,5)});think(red);
  assert.equal(o.dir,3);assert.equal(o.last,red.id);assert.equal(o.steps,7)
});

test('The blue teammate reacts to an airdrop in time to turn out of its cross',()=>{
  const {p,g,makeBomb,pos,stepBot,forecast}=setup('boss',{humans:1});
  const mate=p[1];
  g.map.fill(0);g.items.clear();mate.decide=0;
  makeBomb(pos(mate),2,3,1.95,true);
  for(let i=0;i<220;i++){g.time+=1/120;stepBot(mate,1/120)}
  assert.equal(forecast()[pos(mate)],Infinity)
});
