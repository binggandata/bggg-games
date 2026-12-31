// Run with node --test test.mjs. The game bundled into index.html uses this same simulation.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=['heroes','maps','world','ai','matches'].map(f=>readFileSync(new URL('./src/'+f+'.js',import.meta.url),'utf8')).join('\n');
function setup(seed=123456){
  const math=Object.create(Math);
  math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  return runInNewContext(source+`
    let result=null;
    newWorld();
    ({game,idx,pos,coord,pass,plant,forecast,cast,stepHuman,detonate,interact,respawn,keys,
      move(p,d,steps){
        keys[p.id]=[d];for(let i=0;i<steps;i++)stepHuman(p,1/120);
        keys[p.id]=[];
      },
      advance(steps){
        for(let i=0;i<steps&&!result;i++)tick(1/120);
        return result
      },
      setMode(n){mode=n}
    });
    function finishGame(alive){result=alive}
  `,{Math:math,round:Math.round,abs:Math.abs,floor:Math.floor,sound(){},refreshHUD(){}})
}
test('The four spawn points have clear exits. Movement stops at a wall and a crate.',()=>{
  const {game,idx,pass,move}=setup();
  for(const p of game.players){
    assert(pass(idx(p.x===0?1:13,p.y)));
    assert(pass(idx(p.x,p.y===0?1:9)));
  }
  const player=game.players[0];
  move(player,1,36);
  move(player,0,40);assert.equal(player.y,0);
  move(player,1,120);assert.equal(player.x,2);
  move(player,3,120);assert.equal(player.x,0);
});
test('Can walk off a bomb, cannot walk back in or exceed capacity',()=>{
  const {game,plant,move}=setup();
  const p=game.players[0];
  assert(plant(p));move(p,1,32);p.wait=0;
  assert(!plant(p));move(p,3,36);assert.equal(p.x,1);
  p.bomb++;assert(plant(p));assert.equal(game.bombs.size,2)
});
test('Chain prediction and simultaneous blasts both stop at a destructible wall',()=>{
  const {game,forecast,detonate,cast,idx}=setup();
  game.bombs.set(0,{k:0,end:1,range:2,owner:0});
  game.bombs.set(2,{k:2,end:2,range:6,owner:1});
  const at=forecast();
  assert.equal(at[3],1);assert.equal(at[4],Infinity);
  assert.equal(at[idx(1,1)],Infinity);
  assert(!cast(1,6).includes(idx(1,2)));
  game.time=1;detonate();
  assert.equal(game.bombs.size,0);assert(game.fires.has(3));assert(!game.fires.has(4));
  assert.equal(game.map[3],0);assert.equal(game.map[idx(1,1)],2)
});
test('Hits cost one heart, credit the attacker, and respawn away from danger with protection',()=>{
  const {game,advance,pos,interact}=setup();
  const p=game.players[0];
  game.bombs.set(0,{k:0,end:0,range:1,owner:1});
  advance(100);assert.equal(p.hp,2);assert.equal(game.players[1].kills,1);
  game.bombs.set(0,{k:0,end:2.5,range:1,owner:1});advance(70);
  assert(p.shield>0);assert.notEqual(pos(p),0);
  game.fires.set(pos(p),{owner:1,end:2});interact(p);assert.equal(p.hp,2)
});
test('All four items work and upgrades are capped',()=>{
  const {game,interact}=setup();
  const p=game.players[0];p.hp=2;
  for(const item of ['fire','boot','bomb','heart']){
    const prop=item==='heart'?'hp':item,old=p[prop];
    game.items.set(0,item);interact(p);assert.equal(p[prop],old+1);assert(!game.items.has(0))
  }
  p.boot=5;game.items.set(0,'boot');interact(p);assert.equal(p.boot,5)
});
test('A surviving second human keeps playing, and the round stops at 180 seconds',()=>{
  const {game,advance,setMode}=setup();
  setMode(2);game.players[0].hp=0;
  assert.equal(advance(2),null);game.time=179.99;
  assert.equal(advance(3).length,3)
});
test('In seeded matches the bots open lanes and can finish against an idle player',()=>{
  let wins=0;
  for(let seed=1;seed<=8;seed++){
    const {game,advance,pos}=setup(seed);
    let finished=null;
    for(let n=0;n<181&&!finished;n++){
      finished=advance(120);
      for(const p of game.players)assert.equal(game.map[pos(p)],0)
    }
    assert(finished);assert(game.map.filter(k=>k===1).length<36);
    if(!game.players[0].hp)wins++
  }
  assert(wins>=5)
});
