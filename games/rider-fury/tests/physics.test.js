import {KICK,FIST,windUp,moves} from '../src/combat.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {Race,tracks,weapons,bikes,timeString} from '../src/race.js'
import {dress,skins} from '../src/outfit.js'
const dt=1/120
const run=(r,n,input={})=>{for(let i=0;i<n;i++)r.tick(dt,input)}
function duel(w){
  const r=new Race(0,0,w)
  r.bots.splice(2)
  for(const [i,b] of r.bots.entries()){b.x=i?-1:1;b.s=2}
  return r
}
test('八种武器切换共用冷却，防止重复伤害',()=>{
  assert.equal(weapons.length,8)
  for(const [i,w] of weapons.entries()){
    const r=duel(i)
    r.attack();r.switchTo(i+1);r.attack()
    assert.equal(r.cd,w.cd);assert.equal(r.events.filter(e=>e.type==='swing').length,1)
    assert.equal(r.weapon,(i+1)%8)
  }
})
function line(w=0){
  const r=duel(w)
  for(const [i,b] of r.bots.entries()){
    b.x=1.25+i*1.2;b.s=.24;b.stun=.5;b.cd=1
  }
  return r
}
test('锁链同侧横扫，音爆全向，球棒与重锤单体，近战在接触帧结算',()=>{
  for(const w of [0,1,3,7]){
    const r=line(w)
    r.attack()
    if(moves[w]){
      assert.equal(r.hits,0)
      run(r,Math.ceil(moves[w].wind/dt)+1)
    }
    assert.equal(r.hits,[0,7].includes(w)?2:1)
    assert.equal(r.kos,w===3?1:0)
  }
  const r=line()
  r.bots[1].x=-1.55
  r.attack();run(r,28)
  assert.equal(r.hits,1)
})
test('预警时电棍反制打断蓄力并产生额外麻痹',()=>{
  const r=line(2),b=r.bots[0]
  b.target=r.p;windUp(b,1,-1,.32)
  r.attack();run(r,21)
  assert.equal(b.warn,0);assert.equal(b.hp,90-Math.round(weapons[2].damage*1.5))
  assert.ok(b.stun>=1)
})
test('指定左右侧踹与武器独立冷却，出脚前躲开会落空',()=>{
  for(const dir of [-1,1]){
    const r=line(3)
    r.bots[1].x=-1.25;r.cd=1.6
    r.attack(KICK,dir)
    run(r,16);assert.equal(r.hits,0)
    run(r,7);assert.equal(r.hits,1)
    assert.ok(r.bots[dir<0?1:0].push*dir>18)
    assert.ok(r.kickCD>0&&r.cd>1)
  }
  const r=line()
  r.attack(KICK);r.bots[0].s=3
  run(r,24);assert.equal(r.hits,0)
})
test('直拳在最后 0.3 秒夺械，错过时机只造成伤害',()=>{
  for(const wind of [.32,.49]){
    const r=line(6),b=r.bots[0]
    b.target=r.p;windUp(b,1,-1,wind)
    r.attack(FIST);run(r,12)
    assert.equal(r.weapon,wind<.4?1:6)
    assert.equal(r.steals,wind<.4?1:0)
    assert.equal(b.equip,wind<.4?FIST:1)
    assert.ok(b.hp<90)
  }
})
test('踢飞撞到旁车和护栏，连锁击倒只记给发起者',()=>{
  const r=line()
  r.bots[1].hp=23
  r.attack(KICK);run(r,39)
  assert.equal(r.kos,1)
  assert.ok(r.events.some(e=>e.chain&&e.reason==='连环碰撞'&&e.ko))
  const rr=line()
  rr.bots.pop();rr.p.x=3.5;rr.bots[0].x=4.8
  rr.attack(KICK);run(rr,65)
  assert.ok(rr.events.some(e=>e.chain&&e.reason==='擦撞护栏'&&e.ko))
})
test('正常起跑时对手主动侧踹、互殴，并能击中按住锁链的玩家',()=>{
  const r=new Race()
  run(r,410,{gas:true})
  assert.ok(r.events.some(e=>e.type==='warning'&&e.w===KICK))
  assert.ok(r.events.some(e=>e.type==='damage'&&e.attacker&&e.w===KICK))
  assert.ok(r.events.some(e=>e.type==='clash'&&e.a&&e.a!==r.p))
  const hold=new Race()
  run(hold,120*30,{gas:true,fire:true})
  assert.ok(hold.taken>=1&&hold.hits>0)
})
test('命中引来巡警，追缉不计名次，拉开 60 米即可摆脱',()=>{
  const r=new Race()
  r.time=10;r.heat=5;r.p.s=500;r.p.v=69
  run(r,1)
  assert.ok(r.patrol&&r.events.some(e=>e.type==='chase'))
  r.patrol.s=r.p.s+.8;r.patrol.x=4
  run(r,1);assert.equal(r.rank,1)
  r.patrol.s=r.p.s-62
  run(r,1)
  assert.equal(r.bots.length,7);assert.equal(r.patrol,null)
  assert.ok(r.events.some(e=>e.type==='escape'))
})
test('迎面来车会撞倒对手，玩家未参与就不计分',()=>{
  const r=line(),b=r.bots[0]
  b.hp=25;r.cars=[{v:-25,x:b.x,s:1}]
  r.p.x=-4;run(r,1)
  assert.ok(b.out);assert.equal(r.kos,0)
  assert.ok(r.events.some(e=>e.reason==='迎面相撞'))
})
test('飞刃往返，脉冲手炮远程单发，弹道具有延迟',()=>{
  for(const i of [4,5]){
    const r=duel(i)
    r.bots.forEach(b=>b.s=18);r.attack();assert.equal(r.hits,0)
    run(r,65);assert.equal(r.hits,i===4?4:1)
  }
})
test('地雷由后车触发，击倒的车手可以重返比赛',()=>{
  const r=duel(6);r.bots[0].s=-1.8
  r.attack();assert.equal(r.mines.length,1)
  run(r,1);assert.equal(r.mines.length,0);assert.ok(r.bots[0].out>0)
  run(r,326);assert.equal(r.bots[0].hp,90)
})
test('氮气冲刺会受击，耐久或平衡耗尽摔车后恢复',()=>{
  const r=new Race()
  run(r,12,{nitro:true})
  r.strike(r.p,1,r.bots[0]);assert.ok(r.p.hp<r.bike.hp)
  const r2=line()
  r2.p.grip=23;r2.strike(r2.p,KICK,r2.bots[0])
  assert.ok(r2.p.hp>0&&r2.p.out)
  run(r2,320);assert.equal(r2.p.grip,100);assert.ok(r2.p.hp<r2.bike.hp)
  r.hurt(200,1,'撞车');assert.ok(r.p.out)
  run(r,320);assert.equal(r.p.hp,r.bike.hp);assert.ok(r.p.inv)
})
test('四车和四套皮肤自由组合，换装不改变性能',()=>{
  assert.equal(bikes.length,4);assert.equal(skins.length,4)
  for(const b of bikes)for(const [i,skin] of skins.entries()){
    const result=dress(b,i)
    assert.equal(result.skin.name,skin.name);assert.equal(result.top,b.top)
  }
  const ev=new Race(0,3),rr=new Race(0,0)
  run(ev,120,{gas:true});run(rr,120,{gas:true})
  assert.ok(ev.p.v>rr.p.v&&ev.p.boost>rr.p.boost)
})
test('四站单圈长度和回合胜利数，所有车型能完赛，结算仅一次',()=>{
  assert.deepEqual(tracks.map(t=>t.len),[4592,4075,4212,4226])
  assert.equal(tracks.reduce((n,t)=>n+t.wins,0),6)
  for(const [i] of tracks.entries())for(const [j] of bikes.entries()){
    const r=new Race(i,j,j)
    run(r,120*110,{gas:true,nitro:true,fire:true})
    assert.equal(r.done,true)
    assert.equal(r.p.s,r.track.len)
    assert.ok(r.rank>=1&&r.rank<=8)
    assert.equal(r.events.filter(e=>e.type==='finish').length,1)
    const end=r.time;r.tick(dt);assert.equal(r.time,end)
  }
  assert.equal(timeString(59.999),'1:00.00')
})
