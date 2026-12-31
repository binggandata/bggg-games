import assert from 'node:assert/strict'
import {createPhysics} from '../src/physics.js'

const wall=(x,z,w,d,h=6,y=0)=>({x,z,w,d,h,y})
const obstacles=[
  wall(0,-8,1,92),wall(63,8,1,92),
  wall(-78,-43,3,2,.88),wall(80,44,2,4,1,3)
]
// Require both detours outside the original arena, including cells whose
// indices exceed 16 bits. A path search must not alter the shared flow field.
const phys=createPhysics(obstacles)
const start={x:-87,z:-50},end={x:87,z:50}
phys.flow(start)
const route=phys.route(end)
const path=[start,...phys.path(start,end)]
assert.deepEqual(phys.route(end),route)
for(const points of [path,route.slice().reverse()]){
  assert.deepEqual(points[0],start)
  assert.deepEqual(points.at(-1),end)
  assert.ok(points.some(p=>p.x<63&&p.z>38))
  assert.ok(points.some(p=>p.x>0&&p.z<-38))
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],p={...a}
    assert.ok(phys.walkable(b.x,b.z))
    assert.ok(phys.clear(a.x,a.z,b.x,b.z))
    phys.move(p,b.x-a.x,b.z-a.z,.42)
    assert.ok(Math.hypot(p.x-b.x,p.z-b.z)<1e-5)
  }
}
for(const x of [-89,89])for(const z of [-53,53]){
  assert.ok(phys.walkable(x,z))
  assert.ok(!phys.walkable(x*1.02,z))
  assert.ok(!phys.walkable(x,z*1.02))
}
assert.equal(phys.floor({x:-78,z:-43},.35,2),.88)
assert.equal(phys.ray({x:-87,y:1,z:-50},{x:1,y:0,z:0}),86.5)
assert.equal(phys.ray({x:-87,y:1,z:50},{x:1,y:0,z:0}),149.5)
assert.equal(phys.ray({x:80,y:1,z:50},{x:0,y:0,z:-1},10),10)
assert.equal(phys.ray({x:80,y:3,z:50},{x:0,y:0,z:-1},10),4)
const closed=createPhysics([wall(0,0,1,108)])
const halt=closed.path(start,end).at(-1)
assert.ok(halt.x<0&&closed.walkable(halt.x,halt.z))
console.log('180 × 108 m routes, obstacles, long sightlines and wall separation OK')
