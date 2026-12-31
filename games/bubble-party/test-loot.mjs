import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=['heroes','maps','world','ai','matches'].map(f=>readFileSync(new URL('./src/'+f+'.js',import.meta.url),'utf8')).join('\n');
function setup(seed){
  const math=Object.create(Math);
  math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  return new Function('Math',`
    'use strict';
    const {round,abs,floor}=Math;
    function sound(){}
    ${source}
    return {newWorld,ruleBook,arenas,distance,spawns,activeTools,makeBomb,detonate,interact,coord,
      equip,useTool,plant,ammo,hidden:()=>new Map(crateLoot)}
  `)(math)
}

test('Six maps and all modes start without loose loot or consumables, keeping special equipment',()=>{
  const {newWorld,ruleBook,arenas}=setup(14);
  for(const rule of Object.keys(ruleBook))for(const arena of arenas.keys()){
    const g=newWorld({arena,rule,heroes:[0,13,19,11]});
    assert.equal(g.items.size,0);
    assert.equal(g.drops.length,0);
    for(const p of g.players){
      assert.equal(p.bomb,1);assert.equal(p.tool,'');assert.deepEqual(p.bag,[]);
      assert.equal(p.kick,rule==='soccer'||p.hero===13);
      assert.equal(p.glove,p.hero===19)
    }
    assert.equal(g.objective?.k,['soccer','pearl'].includes(rule)?82:undefined)
  }
});

test('Crates change between rounds with one nearby upgrade, capacity and tool access in all quadrants',()=>{
  const {newWorld,ruleBook,arenas,spawns,distance,activeTools,hidden}=setup(8291);
  for(const rule of Object.keys(ruleBook))for(const arena of arenas.keys()){
    const rolls=new Set(),firstCells=spawns.map(()=>new Set());
    for(let n=0;n<24;n++){
      const g=newWorld({arena,rule}),loot=hidden();
      rolls.add([...loot.keys()].sort((a,b)=>a-b).join());
      const crates=g.map.filter(v=>v===1).length;
      assert.equal(loot.size,Math.round(crates*.42));
      for(const [k,item] of loot){
        assert.equal(g.map[k],1);
        if(rule!=='rescue')assert.notEqual(item,'needle');
        if(g.objective||rule==='rescue')assert.notEqual(item,'heart');
        if(rule==='soccer')assert.notEqual(item,'kick')
      }
      for(const [i,home] of spawns.entries()){
        const closest=[...loot].filter(([k])=>distance(home,k)<=4);
        assert.equal(closest.length,1);
        assert(['bomb','boot','fire'].includes(closest[0][1]));
        firstCells[i].add(closest[0][0]);
        const own=[...loot].filter(([k])=>spawns.every(s=>s===home||distance(home,k)<distance(s,k)));
        assert(own.some(([,kind])=>kind==='bomb'));
        assert(own.some(([,kind])=>activeTools.includes(kind)))
      }
    }
    assert(rolls.size>20);
    for(const cells of firstCells)assert(cells.size>=3)
  }
});

test('Ordinary explosions expose only the sealed items, flames block pickups, capacity requires contact',()=>{
  const {newWorld,hidden,makeBomb,detonate,coord,interact,plant,ammo}=setup(392);
  const g=newWorld({rule:'rescue'}),p=g.players[0],loot=hidden();
  for(let k=0;k<g.map.length;k++)if(g.map[k]===1)makeBomb(k,-1,1,0);
  detonate();
  assert.deepEqual(g.items,loot);
  assert.equal(hidden().size,0);assert.equal(p.bomb,1);
  const [k]=[...loot].find(([,kind])=>kind==='bomb');
  coord(p,k);p.shield=1;interact(p);assert.equal(p.bomb,1);
  g.fires.clear();interact(p);assert.equal(p.bomb,2);assert(!g.items.has(k));
  coord(p,0);assert(plant(p));coord(p,1);assert(plant(p));assert.equal(ammo(p),0)
});

test('Opening empty slots do not spend items. Loot collected in play enables switching and using',()=>{
  const {newWorld,hidden,makeBomb,detonate,interact,coord,useTool,equip}=setup(817);
  const g=newWorld({rule:'free'}),p=g.players[0];
  assert(!useTool(p));assert(!equip(p,'jump'));
  for(const kind of ['guard','jump','dart']){
    const [k]=[...hidden()].find(([,value])=>value===kind);
    makeBomb(k,-1,0,0);detonate();g.fires.clear();coord(p,k);interact(p)
  }
  assert.equal(p.tool,'guard');assert.deepEqual(p.bag,['jump','dart']);
  assert(equip(p,'jump'));assert(equip(p,'guard'));assert(useTool(p));
  assert.equal(p.shield,2);assert.equal(p.tool,'dart')
});
