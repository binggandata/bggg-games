import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=['heroes','maps','world','ai','reason']
  .map(f=>readFileSync(new URL('./src/'+f+'.js',import.meta.url),'utf8')).join('\n');
function setup(arena=0,seat=1,duo=false){
  const marks=[];
  return runInNewContext(source+`
    newWorld({arena,humans:2,rule:'rescue'});
    game.map.fill(0);phase='play';
    const player=game.players[0];
    ({g:game,p:player,coord,idx,makeBomb,forecast,route:()=>reasonRoute(player),
      drawReason,promptTargets,marks})
  `,{arena,round:Math.round,abs:Math.abs,floor:Math.floor,sound(){},marks,
    localDouble:()=>duo,mySeat:()=>seat,spark(x,y){marks.push([x,y])},
    tileX:k=>24+(k%15)*24,tileY:k=>24+Math.floor(k/15)*24,
    path(){},rect(){},box(){},white:'#fff'})
}
test('Reasoning shows the nearest reachable exit and skips a wall, live water and a bomb',()=>{
  const {g,p,makeBomb,route}=setup();
  assert.equal(route().length,0);
  g.map[15]=1;makeBomb(0,0,1,2.1);
  assert.deepEqual(Array.from(route()),[0,1,16]);
  g.fires.set(16,{end:.8});
  assert.deepEqual(Array.from(route()),[0,1,2]);
  makeBomb(2,1,1,1.9);
  assert.equal(route().length,0);
  g.map[15]=0;p.trapped=1;
  assert.equal(route().length,0)
});
test('A chain changes the deadline for the whole route, even at the starting tile',()=>{
  const {makeBomb,route,forecast}=setup();
  makeBomb(0,0,2,2.1);
  assert(route().length>0);
  makeBomb(2,1,2,.14);
  assert.equal(forecast()[0],.14);
  assert.equal(route().length,0)
});
test('An ice slide is followed to the next stop, with no impossible side turn',()=>{
  const {p,idx,coord,makeBomb,route}=setup(2);
  coord(p,idx(2,2));p.slide=1;
  makeBomb(idx(2,1),1,1,2);
  assert.deepEqual(Array.from(route()),[2,3,4,5].map(x=>idx(x,2)))
});
test('A moving belt and a closing bridge are not represented as safe stops',()=>{
  const belt=setup(3),{idx}=belt;
  belt.coord(belt.p,idx(3,2));belt.p.dir=1;
  belt.makeBomb(idx(3,1),0,1,2);
  assert.equal(belt.route().at(-1),idx(2,2));
  const bridge=setup(1);
  bridge.g.time=5.9;bridge.coord(bridge.p,idx(4,2));bridge.p.dir=1;
  bridge.makeBomb(idx(4,1),0,1,2);
  assert.equal(bridge.route().at(-1),idx(3,2))
});
test('Only a threatened local DeepSeek sees the overlay, and it disappears on escape',()=>{
  const {g,p,coord,makeBomb,drawReason,marks}=setup();
  const guest=g.players[1];
  makeBomb(1,2,1,1.9);drawReason(0);
  assert.equal(marks.length,0);
  p.hero=1;guest.hero=0;drawReason(0);
  assert.equal(marks.length,0);
  coord(guest,0);drawReason(0);
  assert(marks.length>0);
  marks.length=0;coord(guest,15);drawReason(0);
  assert.equal(marks.length,0)
});
test('GPT marks the first crate and visible bombs, but not bombs behind walls or crates',()=>{
  const {g,p,makeBomb,promptTargets}=setup(0,0);
  p.hero=11;p.fire=5;
  g.map[1]=g.map[2]=1;g.map[30]=2;
  makeBomb(3,1,2);makeBomb(15,1,2);makeBomb(45,1,2);
  assert.deepEqual(Array.from(promptTargets(p)),[15,1]);
  p.trapped=2;assert.equal(promptTargets(p).length,0);
  p.trapped=0;p.bomb=1;makeBomb(100,0,2);assert.equal(promptTargets(p).length,0);
  p.bomb=2;g.fires.set(0,{end:.4});assert.equal(promptTargets(p).length,0);
  g.fires.clear();makeBomb(0,2,1);assert.equal(promptTargets(p).length,0)
});
test('GPT reticles stay local in a connected game and remain visible in split controls',()=>{
  for(const [seat,duo,expected] of [[0,false,0],[1,false,1],[0,true,1]]){
    const {g,marks,drawReason}=setup(0,seat,duo);
    g.players[1].hero=11;g.map[151]=1;drawReason(0);
    assert.equal(marks.length>0,!!expected)
  }
});
