import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';

// Exercise the same world used by the renderer and LAN host, including pickup collisions.
const source=['heroes','maps','world','ai','matches'].map(name=>
  readFileSync(new URL('./src/'+name+'.js',import.meta.url),'utf8')).join('\n');
const script=new Script(source+`
  newWorld(opts);
  game.map.fill(0);game.items.clear();crateLoot.clear();
  ({
    g:game,p:game.players[0],actors,talents,crateLoot,coord,pos,ammo,forecast,remainingFuse,
    makeBomb,nextBubble,plant,repeatPlant,setLaying,detonate,useTool,equip,interact,
    speed,walkable,hitPlayer,settleBubbles,
    take(p,item){game.items.set(pos(p),item);interact(p)},
    move(p,d,n){keys[p.id]=[d];while(n-->0)stepHuman(p,1/120);keys[p.id]=[]}
  })
`);
function setup(hero,rule='rescue',random=.99){
  const MathShim=Object.create(Math);
  MathShim.random=()=>random;
  return script.runInNewContext({Math:MathShim,round:Math.round,floor:Math.floor,abs:Math.abs,
    opts:{rule,humans:2,heroes:[hero,...[0,1,10,11].filter(n=>n!==hero).slice(0,3)]},
    sound(){},finishGame(){}})
}
const held=p=>[p.tool,...p.bag].filter(Boolean);
function checkBlast({g,forecast,detonate},at){
  const danger=forecast();
  const expected=[];
  for(let k=0;k<danger.length;k++)if(danger[k]<=at)expected.push(k);
  g.time=at;detonate();
  assert.deepEqual([...g.fires.keys()].sort((a,b)=>a-b),expected);
  return danger
}

test('20 talents have one starting bomb each, including the boss. Power uses actual slots',()=>{
  const {actors,talents}=setup(0);
  assert.equal(actors.length,20);
  assert.equal(talents.length,actors.length);
  assert.equal(new Set(Array.from(talents,t=>t.name)).size,20);
  for(const {id,name} of actors){
    const {g,p,plant,coord,take,ammo,makeBomb}=setup(id,'boss');
    for(const q of g.players)assert.equal(q.bomb,1,name);
    makeBomb(10,p.id,3,2,true); // an airdrop does not spend a player's slot
    assert.equal(ammo(p),1,name);
    assert(plant(p),name);coord(p,1);
    assert.equal(ammo(p),0,name);assert.equal(plant(p),false,name);
    for(const item of ['fire','boot','dart','guard','mount'])take(p,item);
    assert.equal(p.bomb,1,name);assert.equal(ammo(p),0,name);
    take(p,'bomb');assert.equal(ammo(p),1,name);assert(plant(p),name);
    assert.equal(p.built,2,name);assert.equal(ammo(p),0,name);
    for(let n=0;n<7;n++)take(p,'bomb');
    assert.equal(p.bomb,6,name);assert.equal(ammo(p),4,name)
  }
});

test('Holding plant never repeats on the same tile and only uses available capacity',()=>{
  const {g,p,plant,coord,take,setLaying,repeatPlant,ammo,detonate}=setup(19);
  setLaying(p,true);assert(plant(p));repeatPlant(p);
  assert(g.bombs.has(0)); // holding must not trigger the glove
  coord(p,1);repeatPlant(p);assert.equal(g.bombs.size,1);
  coord(p,2);take(p,'bomb');repeatPlant(p);assert.equal(g.bombs.size,2);
  coord(p,3);repeatPlant(p);assert.equal(ammo(p),0);
  g.time=2.18;detonate();assert.equal(ammo(p),2);
  repeatPlant(p);assert.equal(g.bombs.size,0);
  setLaying(p,false);coord(p,6);repeatPlant(p);assert.equal(g.bombs.size,0)
});

test('豆包 extends its shield, shields both players on rescue and cannot refresh an active shield',()=>{
  const {g,p,take,equip,useTool,hitPlayer,coord,settleBubbles}=setup(1);
  take(p,'guard');take(p,'jump');assert(useTool(p));assert.equal(p.shield,3);
  take(p,'guard');assert(equip(p,'guard'));assert(!useTool(p));assert.equal(p.tool,'guard');
  const mate=g.players[1];hitPlayer(mate,2);coord(p,mate.home);settleBubbles(.3);
  assert.equal(mate.trapped,0);assert.equal(mate.shield,2.4);assert.equal(p.shield,3);
  assert.equal(p.saves,1);assert.equal(p.bomb,1)
});

test('Kimi can physically double back through her own bomb but still collides with enemy bombs',()=>{
  const {g,p,coord,plant,makeBomb,walkable,move,ammo}=setup(2);
  coord(p,1);assert(plant(p));coord(p,0);makeBomb(2,2,1);
  assert(walkable(p,1));assert(!walkable(g.players[1],1));assert(!walkable(p,2));
  move(p,1,55);assert.equal(p.x,1);assert.equal(ammo(p),0);
  move(p,3,55);assert.equal(p.x,0);assert.equal(g.bombs.size,2)
});

test('Qwen penetrates exactly one crate in each direction. Stone and the second crate stop the wave',()=>{
  const env=setup(3),{g,p,coord,plant,forecast,nextBubble}=env;
  coord(p,82);
  for(const k of [81,80,83,67,97,112])g.map[k]=1;
  g.map[68]=2;g.map[52]=2;
  const preview=forecast(nextBubble(p,82));
  assert.equal(g.bombs.size,0);assert.equal(g.map[80],1);assert.equal(p.built,0);
  assert(plant(p));assert.deepEqual(forecast(),preview);
  const danger=checkBlast(env,2.18);
  for(const k of [81,80,83,84,85,67,97,112]){
    assert.equal(danger[k],2.18);assert.equal(g.map[k],0)
  }
  for(const k of [79,52,37,127,86])assert.equal(danger[k],Infinity);
  assert.equal(g.map[52],2)
});

test('Qwen can reach 星火 through a box. The boosted secondary wave ignites a third bomb only once',()=>{
  const env=setup(3),{g,p,plant,coord,forecast,makeBomb,remainingFuse}=env;
  const fire=g.players[1];fire.hero=8;fire.fire=3;
  g.map[1]=1;assert(plant(p));
  g.time=.5;coord(fire,2);assert(plant(fire));
  const end=makeBomb(7,3,1,6);
  assert.equal(forecast()[7],2.18);assert.equal(forecast()[8],2.18);
  assert.equal(forecast()[9],Infinity);assert.equal(remainingFuse(end),2.18-.5);
  assert.equal(g.map[1],1);assert.equal(g.bombs.size,3);
  checkBlast(env,2.18);assert.equal(g.bombs.size,0);
  assert.equal(g.fires.get(5).owner,fire.id);assert.equal(g.fires.get(8).owner,3);
  assert.equal(p.bomb,1);assert.equal(fire.bomb,1)
});

test('星火 gains no bonus from coincident timers or a manually triggered dart',()=>{
  for(const dart of [false,true]){
    const env=setup(8),{g,p,plant,coord,makeBomb,take,equip,useTool}=env;
    coord(p,2);assert(plant(p));
    if(dart){
      coord(p,0);p.dir=1;take(p,'dart');equip(p,'dart');assert(useTool(p))
    }else makeBomb(0,1,2,2.18);
    const danger=checkBlast(env,dart?0:2.18);
    assert.equal(danger[5],dart?0:2.18);assert.equal(danger[6],Infinity);
    assert.equal(g.bombs.size,0)
  }
});

test('MiniMax shortens the fuse for its own placements. 百川 accelerates only on a successful placement',()=>{
  const fast=setup(4);assert(fast.plant(fast.p));
  assert.equal(fast.forecast()[0],1.65);checkBlast(fast,1.65);
  const {g,p,plant,speed,coord}=setup(9);
  const pace=speed(p);assert(plant(p));assert.equal(speed(p),pace*1.28);
  g.time=1;coord(p,1);assert(!plant(p));g.time=1.41;assert.equal(speed(p),pace)
});

test('GLM counts unique personal crate breaks. An airdrop cannot trigger its shield',()=>{
  const env=setup(5),{g,p,plant,makeBomb}=env;
  g.map[1]=g.map[15]=g.map[9]=1;
  assert(plant(p));makeBomb(2,3,1,2.18);makeBomb(8,p.id,1,2.18,true);
  checkBlast(env,2.18);assert.equal(p.shattered,2);assert.equal(p.shield,0);
  g.fires.clear();g.map[1]=1;assert(plant(p));checkBlast(env,4.36);
  assert.equal(p.shattered,0);assert.equal(p.shield,2);assert.equal(p.bomb,1)
});

test('文心 shares new tools with allies only. Free-for-all gives a different extra tool if space remains',()=>{
  const {g,p,take}=setup(6);
  take(p,'guard');take(p,'jump');take(p,'dart');take(p,'dart');
  assert.deepEqual(held(p),['guard','jump','dart']);
  assert.deepEqual(held(g.players[1]),held(p));
  assert.deepEqual(held(g.players[2]),[]);
  assert.equal(g.items.get(0),'dart');
  const solo=setup(6,'free');solo.take(solo.p,'dart');
  assert.deepEqual(held(solo.p).sort(),['dart','guard']);
  assert.deepEqual(held(solo.g.players[1]),[])
});

test('混元 shields active teammates and counters reverse controls only during that window',()=>{
  const {g,p,take,useTool}=setup(7),mate=g.players[1];
  take(p,'guard');take(mate,'curse');assert.equal(mate.curse,4);assert(useTool(p));
  assert.equal(mate.shield,1.5);assert.equal(mate.curse,0);
  assert.equal(g.players[2].shield,0);take(mate,'curse');assert.equal(mate.curse,0);
  g.time=1.51;take(mate,'curse');assert.equal(mate.curse,4);
  const solo=setup(7,'free');solo.take(solo.p,'guard');solo.useTool(solo.p);solo.take(solo.p,'curse');
  assert.equal(solo.p.curse,0);assert.equal(solo.g.players[1].shield,0)
});

test('Claude caches each successful consumable once and does not spend charges on failed attempts',()=>{
  const {g,p,useTool,equip,take,makeBomb}=setup(10);
  take(p,'guard');take(p,'jump');take(p,'dart');equip(p,'dart');p.dir=1;
  assert(!useTool(p));assert.equal(p.cached.length,0);
  makeBomb(4,2,1);assert(useTool(p));assert.equal(p.tool,'dart');
  g.bombs.clear();makeBomb(4,2,1);assert(useTool(p));assert(!held(p).includes('dart'));
  g.bombs.clear();assert(equip(p,'guard'));assert(useTool(p));assert.equal(p.tool,'guard');
  assert(!useTool(p));assert.equal(p.tool,'guard');
  p.shield=0;assert(useTool(p));assert.equal(p.tool,'jump');
  g.map[2]=1;assert(!useTool(p));assert.equal(p.cached.length,2);
  g.map[2]=0;assert(useTool(p));assert.equal(p.tool,'jump');
  assert(useTool(p));assert.deepEqual(held(p),[]);
  take(p,'jump');assert(useTool(p));assert.deepEqual(held(p),[]);
  assert.deepEqual(Array.from(p.cached),['dart','guard','jump']);assert.equal(p.bomb,1)
});

test('Gemini needs two boxes in the same blast. Perplexity retrieves missing equipment only on empty rolls',()=>{
  for(const two of [false,true]){
    const env=setup(12),{g,p,plant}=env;
    g.map[1]=1;if(two)g.map[15]=1;assert(plant(p));checkBlast(env,2.18);
    assert.equal(g.items.size,two?2:0);assert.equal(p.bomb,1)
  }
  for(const empty of [true,false]){
    const env=setup(18),{g,p,take,plant,crateLoot}=env;
    take(p,'guard');take(p,'jump');g.map[1]=1;
    if(!empty)crateLoot.set(1,'bomb');
    assert(plant(p));checkBlast(env,2.18);
    assert.equal(g.items.get(1),empty?'dart':'bomb');
    assert.deepEqual(held(p),['guard','jump']);assert.equal(p.bomb,1)
  }
});

test('Grok starts with a kick and converts a curse to a temporary speed boost. Llama caps shoes at 5',()=>{
  const {p,g,take,speed}=setup(13);
  assert(p.kick);const base=speed(p);take(p,'curse');
  assert.equal(p.curse,0);assert.equal(speed(p),base*1.28);g.time=4;assert.equal(speed(p),base);
  const llama=setup(14);
  for(const level of [3,5,5]){llama.take(llama.p,'boot');assert.equal(llama.p.boot,level)}
  llama.p.boot=4;llama.take(llama.p,'boot');assert.equal(llama.p.boot,5)
});

test('Copilot honors the aimed lane first and retargets only visible bombs on a perpendicular lane',()=>{
  const {g,p,coord,makeBomb,take,equip,useTool}=setup(15);
  coord(p,82);p.dir=2;take(p,'guard');take(p,'dart');assert(equip(p,'dart'));
  g.map[81]=1;const hidden=makeBomb(80,2,1);assert(!useTool(p));
  const far=makeBomb(142,3,1),near=makeBomb(85,1,1);
  assert(useTool(p));assert.equal(near.end,0);assert.equal(p.dir,1);
  assert.equal(far.end,2.18);assert.equal(hidden.end,2.18);
  take(p,'dart');equip(p,'dart');p.dir=0;assert(useTool(p));assert.equal(far.end,0)
});

test('Nova charges only real placements. Failed attempts do not advance the third-bomb bonus',()=>{
  const {g,p,plant,coord,forecast,detonate,nextBubble}=setup(16);
  p.fire=6;
  for(let i=1;i<=6;i++){
    const preview=forecast(nextBubble(p,0));
    assert(plant(p));assert.deepEqual(forecast(),preview);
    const b=g.bombs.get(0);assert.equal(b.range,i%3?6:8);
    coord(p,1);assert(!plant(p));assert.equal(p.built,i);assert.equal(p.bomb,1);
    g.time=b.end;detonate();g.fires.clear();coord(p,0)
  }
});

test('Phi checks the landing three tiles away, falls back to two, and retains the spring if both are blocked',()=>{
  for(const [two,three,expected] of [[2,0,3],[0,2,2],[1,2,0]]){
    const {g,p,pos,take,equip,useTool}=setup(17);p.dir=1;take(p,'guard');take(p,'jump');
    g.map[1]=2;g.map[2]=two;g.map[3]=three;
    assert(equip(p,'jump'));assert.equal(useTool(p),expected>0);
    assert.equal(pos(p),expected);assert.equal(held(p).includes('jump'),!expected)
  }
});

test('DALL·E redraws duplicates only into missing tools. Its glove moves a bomb without creating another',()=>{
  const {g,p,take,plant,ammo}=setup(19);
  assert(p.glove);take(p,'guard');take(p,'jump');take(p,'jump');assert.deepEqual(held(p),['guard','jump','dart']);
  take(p,'jump');assert.equal(g.items.get(0),'jump');
  p.dir=1;assert(plant(p));const bomb=g.bombs.get(0);
  assert(plant(p));assert.equal(g.bombs.get(3),bomb);assert.equal(g.bombs.size,1);
  assert.equal(p.built,1);assert.equal(p.bomb,1);assert.equal(ammo(p),0)
});

test('Touching a trapped rival leaves a contested upgrade. The killer has to wait and pick it up',()=>{
  const {g,p,coord,take,hitPlayer,settleBubbles,interact}=setup(0);
  const rival=g.players[2];
  coord(rival,0);take(rival,'fire');take(rival,'dart');hitPlayer(rival,0);
  settleBubbles(.25);assert.equal(rival.hp,0);assert.equal(p.kills,1);
  assert.equal(g.drops.length,1);assert.equal(g.items.get(0),'fire');
  const until=g.drops[0].until;
  interact(p);assert.equal(p.fire,2);assert.equal(p.bomb,1);
  g.time=until;coord(p,1);interact(p);assert.equal(p.fire,2);
  coord(p,0);interact(p);assert.equal(p.fire,3);
  assert.equal(g.drops.length,0);assert.equal(g.items.size,0);
  interact(p);assert.equal(p.fire,3)
});

test('A rival can steal the default bomb drop. Existing loot stays put and passive expiry gives no drop',()=>{
  const {g,p,coord,hitPlayer,settleBubbles,interact}=setup(0);
  const victim=g.players[2],other=g.players[3];
  g.items.set(0,'guard');coord(victim,0);hitPlayer(victim,0);settleBubbles(.25);
  assert.equal(g.items.get(0),'guard');assert.equal(g.drops.length,1);
  const {k,until}=g.drops[0];assert.notEqual(k,0);assert.equal(g.items.get(k),'bomb');
  coord(other,k);g.time=until;interact(other);
  assert.equal(other.bomb,2);assert.equal(p.bomb,1);assert.equal(g.drops.length,0);
  hitPlayer(other,0);settleBubbles(4.01);assert.equal(g.drops.length,0);assert(!g.items.has(k))
});

test('Rotating equipment never spends a tool. A needle takes priority over the held item when trapped',()=>{
  const {g,p,take,hitPlayer,equip,plant,useTool}=setup(10);
  take(p,'guard');take(p,'jump');take(p,'dart');take(p,'needle');
  const items=held(p);
  for(let n=0;n<3;n++)assert(equip(p,p.bag[0]));
  assert.deepEqual(held(p),items);
  assert.equal(equip(p,'needle'),false);
  hitPlayer(p,2);assert.equal(equip(p,'dart'),false);
  assert(plant(p));assert.equal(p.trapped,0);assert.equal(p.spent,true);
  assert.equal(g.bombs.size,0);assert.deepEqual(held(p),items);assert.equal(p.cached.length,0);
  take(p,'needle');assert.equal(p.needle,false);
  p.shield=0;hitPlayer(p,2);assert.equal(useTool(p),false);assert.deepEqual(held(p),items);
  p.trapped=0;p.revive=1;assert(!equip(p,'jump'));assert(!useTool(p));assert(!plant(p))
});

test('An uncollectable distillation drop stays available to the next eligible player',()=>{
  const {g,p,coord,hitPlayer,settleBubbles,interact}=setup(0);
  p.bomb=6;const victim=g.players[2];
  coord(victim,0);hitPlayer(victim,0);settleBubbles(.25);
  g.time=g.drops[0].until;interact(p);assert.equal(g.drops.length,1);
  assert.equal(g.items.get(0),'bomb');assert.equal(p.bomb,6);
  const mate=g.players[1];coord(mate,0);interact(mate);
  assert.equal(mate.bomb,2);assert.equal(g.items.size,0);assert.equal(g.drops.length,0)
});

test('A kick into a still-active water column also triggers 星火 and updates the forecast',()=>{
  const env=setup(8),{p,g,coord,plant,move,take,forecast}=env;
  coord(p,1);assert(plant(p));coord(p,0);take(p,'kick');
  g.time=.5;g.fires.set(3,{owner:2,origin:18,end:.84});
  assert.equal(forecast()[8],Infinity);
  move(p,1,1);assert(g.bombs.has(3));
  assert.equal(forecast()[8],.5);assert.equal(forecast()[9],Infinity);
  checkBlast(env,.5);assert.equal(g.fires.get(8).owner,p.id);assert.equal(p.bomb,1)
});
