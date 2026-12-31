import assert from 'node:assert/strict'
import {createPhysics} from '../src/physics.js'
import {evasion} from '../src/evasion.js'
import {profiles,dist} from '../src/data.js'

// Use the production collision solver and fixed frame intervals without
// rendering. Give evasion no target at all once cover breaks sight.
const wall=(x,z,w,d)=>({x,z,w,d,h:2.2})
function arena({boxes=[],fps=60,i=0,z=12,hit=true}={}){
  const p={x:0,z:0}
  const b={i,x:0,z,speed:profiles[i%4][1],hp:100,lastImpactAt:hit?0:-Infinity,lastAttacker:p}
  const phys=createPhysics(boxes)
  const g={t:0,p,bots:[b],phys,active:()=>false}
  const dt=1/fps
  function advance(seconds){
    for(let j=0;j<Math.round(seconds*fps);j++){
      const d=dist(b,p)
      const ray={x:b.x/d,y:0,z:b.z/d}
      b.visible=phys.ray({x:0,y:1.56,z:0},ray,d)>=d-.03
      const dir=evasion(g,b,b.visible?p:null,dt)
      const prev={x:b.x,z:b.z}
      if(dir)phys.move(b,b.speed*dt*dir.x,b.speed*dt*dir.z,.42)
      assert.ok(dist(prev,b)<=dt*b.speed*2.13,'finite movement speed')
      assert.ok(phys.walkable(b.x,b.z),'inside a wall')
      g.t+=dt
    }
  }
  return {p,b,g,advance}
}

for(const fps of [30,60,120]){
  for(let i=0;i<10;i++){
    const {g,b,advance}=arena({fps,i})
    advance(.067)
    assert.equal(b.x,0,'reacted before the delay')
    b.lastImpactAt=g.t
    advance(.233)
    assert.ok(Math.abs(b.x)>.6,'follow-up hit cancelled the dodge')
    advance(.3)
    const x=b.x
    assert.ok(Math.abs(x)>1.8,'no displacement')
    b.lastImpactAt=g.t
    advance(.1)
    assert.ok(Math.abs(x-b.x)<.07,'no pause to return fire')
  }
}

for(const side of [-1,1]){
  const {b,advance}=arena({boxes:[wall(side,12,1,2)]})
  advance(.5)
  assert.ok(side*b.x<-1.8,'chose the blocked direction')
}
{
  const {b,advance}=arena({boxes:[wall(1.2,11,1,1)]})
  advance(.5)
  assert.equal(b.visible,false,'ignored available cover')
  advance(.4)
  assert.ok(b.visible&&b.x>0,'failed to peek from cover')
}
{
  const {b,advance}=arena({hit:false,z:21})
  advance(.8)
  assert.ok(Math.abs(b.x)>.8&&b.z<20,'long-range approach')
}
{
  const {b,p,advance}=arena()
  p.link={target:b}
  advance(.6)
  assert.equal(b.x,0,'broke distillation with a dodge')
}
console.log('Guard reaction, cooldown, lateral movement, cover, re-engagement and distillation OK')
