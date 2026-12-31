import test from 'node:test'
import assert from 'node:assert/strict'
import {Race,tracks} from '../src/race.js'
import {KICK} from '../src/combat.js'
import {point,height,heading,curvature,corners} from '../src/routes.js'

const dt=1/120
const run=(r,n,input={})=>{for(let i=0;i<n;i++)r.tick(dt,input)}
const events=(r,type)=>r.events.filter(e=>e.type===type)
function solo(id=0){
  const r=new Race(id)
  r.bots=[];r.cars=[];r.items=[]
  return r
}
function approach(r,zone,v=62,x=zone.x){
  Object.assign(r.p,{x,s:zone.s-.2,v,boost:0})
  r.tick(dt,{gas:true})
}
function land(r){
  for(let n=0;n<300&&!r.p.land;n++)r.tick(dt,{gas:true})
  assert.ok(r.p.land>0)
  assert.equal(r.p.air,false)
  assert.equal(r.p.y,0)
  assert.equal(r.p.vy,0)
  assert.equal(events(r,'land').length,1)
  return events(r,'land')[0]
}

for(const [id,track] of tracks.entries()){
  test(track.name+' · 路面等距连续，转角、方向和路宽与设计一致',()=>{
    const bends=corners[id]
    assert.ok(bends[0].start>=300)
    assert.ok(bends.some(c=>c.angle>=130))
    assert.ok(bends.some((c,i)=>i&&c.dir!==bends[i-1].dir))
    for(const [i,c] of bends.entries()){
      assert.ok(c.start>=(bends[i-1]?.end??0)&&c.end>c.start&&c.end<=track.len)
      assert.equal(curvature(c.start,id),0)
      assert.equal(curvature(c.end,id),0)
      assert.ok(curvature((c.start+c.end)/2,id)*c.dir>0)
      const angle=(heading(c.end,id)-heading(c.start,id))*180/Math.PI
      assert.ok(Math.abs(angle-c.dir*c.angle)<.01,'弯道 '+i+' 实际转角 '+angle)
    }
    for(let s=0;s<track.len;s++){
      const a=point(s,id),b=point(s+1,id)
      const dx=b.x-a.x,dz=b.z-a.z,dy=height(s+1,id)-height(s,id)
      assert.ok(Math.abs(Math.hypot(dx,dy,dz)-1)<1e-4,'路面不连续 '+s)
      const l=point(s+.5,id,-8),r=point(s+.5,id,8)
      assert.ok(Math.abs(Math.hypot(r.x-l.x,r.z-l.z)-16)<1e-6,'路面宽度 '+s)
      assert.ok(Math.abs(dx*(r.x-l.x)+dz*(r.z-l.z))<1e-4,'横向偏移不垂直 '+s)
    }
  })
  test(track.name+' · 每座跳台可穿环、越过香蕉和车辆，预按特技落地加速',()=>{
    const count=solo(id).ramps.length
    assert.ok(count>=5)
    for(let i=0;i<count;i++){
      const r=solo(id),ramp=r.ramps[i],ring=r.rings[i]
      r.cars.push({s:ring.s,x:ring.x,v:0})
      approach(r,ramp)
      assert.equal(r.p.ramp,ramp)
      r.tick(dt,{gas:true,action:true})
      const result=land(r)
      assert.ok(result.trick&&result.meters>ring.s-ramp.s-ramp.length)
      assert.equal(ring.taken,true)
      assert.equal(r.stats.jumps,1)
      assert.equal(r.stats.rings,1)
      assert.equal(r.stats.tricks,1)
      assert.ok(r.p.surge>0&&r.p.boost>=22)
      assert.equal(r.p.hp,r.bike.hp)
      assert.equal(r.power,'banana')
      assert.equal(events(r,'slip').length,0)
      for(const name of ['takeoff','ring','trick'])assert.equal(events(r,name).length,1)
    }
  })
}

test('偏离光环且未做特技，普通落地不奖励',()=>{
  const r=solo()
  approach(r,r.ramps[0],62,2.8)
  assert.equal(land(r).trick,false)
  assert.equal(r.stats.jumps,1)
  assert.equal(r.stats.rings,0)
  assert.equal(r.stats.tricks,0)
  assert.equal(r.p.surge,0)
  assert.equal(r.rings[0].taken,false)
})
test('起跳后按道具键也能做特技，不消耗手持道具',()=>{
  const r=solo()
  approach(r,r.ramps[0])
  run(r,28,{gas:true})
  assert.equal(r.p.air,true)
  run(r,20,{gas:true,action:true})
  assert.equal(land(r).trick,true)
  assert.equal(events(r,'trick').length,1)
  assert.equal(r.power,'banana')
})
test('走加速带全程贴地，同一块加速带只触发一次',()=>{
  const r=solo()
  approach(r,r.pads[0],45)
  assert.ok(r.p.v>55&&r.p.surge>0)
  run(r,30,{gas:true})
  assert.ok(r.p.s>r.pads[0].s+r.pads[0].length)
  assert.equal(events(r,'pad').length,1)
  assert.equal(r.stats.jumps,0)
  assert.equal(r.p.y,0)
})
test('左右弯同向刹车蓄力，松开一次释放漂移加速',()=>{
  for(const id of [0,1]){
    const r=solo(id),c=r.turns[0]
    Object.assign(r.p,{s:c.start+10,v:c.speed+5})
    run(r,64,{brake:true,steer:c.dir})
    assert.ok(r.p.drift>=.45&&r.p.lean*c.dir>0)
    assert.equal(r.stats.drifts,0)
    const speed=r.p.v
    run(r,5,{gas:true})
    assert.ok(r.p.v>speed&&r.p.surge>0&&r.p.driftLock>0)
    assert.equal(r.p.drift,0)
    assert.equal(r.stats.drifts,1)
    assert.equal(events(r,'driftBoost').length,1)
  }
})
test('短刹、反向转弯或直道刹车均不给漂移奖励',()=>{
  for(const [frames,direction,offset] of [[20,1,10],[64,-1,10],[64,1,-90]]){
    const r=solo(),c=r.turns[0]
    Object.assign(r.p,{s:c.start+offset,v:c.speed})
    run(r,frames,{brake:true,steer:c.dir*direction})
    r.tick(dt,{gas:true})
    assert.equal(r.p.surge,0)
    assert.equal(r.stats.drifts,0)
  }
})
test('三条道具路线可获取三种道具，长按不会自动用掉新道具',()=>{
  const found=new Set()
  for(let i=0;i<3;i++){
    const r=solo(),box=r.boxes[i]
    Object.assign(r.p,{s:box.s-.4,x:box.x,v:45})
    run(r,8,{action:true})
    assert.equal(events(r,'power').length,1)
    assert.equal(events(r,'crate').length,1)
    assert.equal(box.taken,true)
    const kind=r.power
    found.add(kind)
    r.tick(dt)
    const speed=r.p.v
    r.tick(dt,{action:true})
    assert.equal(r.power,null)
    assert.equal(events(r,'power').length,2)
    if(kind==='dash')assert.ok(r.p.surge>1&&r.p.v>speed+10)
    if(kind==='shield')assert.ok(r.p.shield>0)
    if(kind==='banana')assert.equal(r.bananas.filter(b=>b.owner===r.p).length,2)
  }
  assert.deepEqual(found,new Set(['banana','dash','shield']))
})
test('香蕉丢在车后，车主免疫，追兵打滑并只结算一次奖励',()=>{
  const r=new Race(),b=r.bots[0]
  r.bots=[]
  Object.assign(r.p,{s:55,v:45,boost:10})
  r.tick(dt,{action:true})
  const peel=r.bananas.find(q=>q.owner===r.p)
  assert.ok(peel.s<55&&peel.ttl>0)
  r.p.s=peel.s-.2
  r.tick(dt)
  assert.equal(r.p.slip,0)
  assert.ok(r.bananas.includes(peel))
  r.p.s+=8
  const before=r.p.boost
  Object.assign(b,{x:peel.x,s:peel.s-.2,v:40})
  r.bots.push(b)
  run(r,3)
  assert.ok(b.slip>0&&b.v<30&&b.stun>0)
  assert.ok(!r.bananas.includes(peel))
  assert.ok(r.p.boost>=before+12)
  assert.equal(r.stats.traps,1)
  assert.equal(events(r,'trap').length,1)
})
test('玩家压到香蕉会甩尾、失速并中断加速，之后恢复',()=>{
  const r=solo(),peel=r.bananas[0]
  Object.assign(r.p,{s:peel.s-.2,x:peel.x,v:55,surge:1})
  r.tick(dt)
  assert.ok(r.p.v<35&&r.p.slip>0&&r.p.stun>0&&Math.abs(r.p.push)>0)
  assert.equal(r.p.surge,0)
  assert.equal(r.p.hp,r.bike.hp)
  assert.ok(!r.bananas.includes(peel))
  run(r,2,{action:true})
  assert.equal(r.power,'banana')
  run(r,95)
  assert.equal(r.p.slip,0)
  assert.equal(events(r,'slip').length,1)
})
test('护盾抵消一次脚踹、交通碰撞或香蕉，保护期过后可再次受击',()=>{
  for(const hazard of ['kick','car','banana']){
    const r=new Race(),b=r.bots[0]
    r.bots=[];r.cars=[];r.items=[]
    r.power='shield'
    r.p.v=35
    r.tick(dt,{action:true})
    assert.ok(r.p.shield>0)
    if(hazard==='kick')r.strike(r.p,KICK,b)
    if(hazard==='car')r.cars.push({x:r.p.x,s:r.p.s+1,v:0})
    if(hazard==='banana')r.bananas.push({x:r.p.x,s:r.p.s+.3})
    r.tick(dt)
    assert.equal(r.p.shield,0)
    assert.equal(r.p.slip,0)
    assert.equal(r.p.hp,r.bike.hp)
    assert.ok(r.p.inv>0)
    assert.equal(events(r,'blocked').length,1)
    run(r,90)
    r.strike(r.p,KICK,b)
    assert.ok(r.p.hp<r.bike.hp)
  }
})

test('连环碰撞被护盾拦住时，不把推力传给玩家',()=>{
  const r=new Race(),[flying,source]=r.bots
  r.p.shield=6
  Object.assign(flying,{x:-.75,s:0,push:14,launch:.6,source})
  r.collide([flying,r.p])
  assert.equal(r.p.push,0)
  assert.equal(r.p.shield,0)
  assert.equal(r.p.hp,r.bike.hp)
  assert.equal(events(r,'blocked').length,1)
})
