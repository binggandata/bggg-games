import {PerspectiveCamera} from 'three'
import assert from 'node:assert/strict'
import {agents,weapons} from '../src/data.js'
import {signatures} from '../src/signature.js'
import {createTutorial} from '../src/tutorial.js'

const tutorial=createTutorial()
function match({touch=false,lab=true,id=0}={}){
  const p={hp:100,max:100,x:0,z:24,yaw:0,pitch:.04,slot:0,ammo:weapons.map(w=>w.mag),bombs:2,stacks:0,readyAt:0}
  const input={touch,keys:new Set(),crouch:false}
  const cards=['A','B','C'].map((id,i)=>({
    id,x:[-80,80,0][i],z:i===2?-23:-40,auth:i===2?null:{x:i?14:-14,z:4,done:false}
  }))
  const cam=new PerspectiveCamera(71,16/9,.01,180)
  const g={p,lab,cards,cam,phys:{ray:(o,d,r)=>r},t:0,count:0,staging:true,order:0,agent:agents[id],signature:signatures[id],
    pulse:{aiming:false},allies:[{hp:85}],bots:[],meds:[{taken:false}],hq:{gates:[{id:'A',x:-33,z:6}]},
    homes:[{x:0,z:15.9,r:2.5},{x:14.65,z:-20.65,r:2.5}]}
  function show(id,key,step,seconds=0){
    g.t+=seconds
    cam.position.set(p.x,1.58,p.z);cam.rotation.y=p.yaw;cam.updateMatrixWorld()
    const hint=tutorial.update(g,input)
    if(id)assert.equal(hint.id,id)
    if(key)assert.equal(hint.key,key)
    if(step)assert.equal(hint.step,step)
    assert.ok(hint.title&&hint.title.length<=14,hint.title)
    assert.ok(hint.body&&hint.body.length<=38,hint.body)
    assert.equal(hint.total,8)
    assert.equal(typeof hint.urgent,'boolean')
    return hint
  }
  function walk({x,z}){
    p.x=x;p.z=z;g.staging=false
  }
  function encounter(d=6){
    g.staging=false
    g.aimTarget={x:p.x,z:p.z-d,hp:100,visible:true}
    g.bots=[g.aimTarget]
  }
  return {g,p,input,cards,show,walk,encounter,skip:()=>tutorial.skip(g,input)}
}

// Completing actions ahead of a hint counts, skipping and replays are local.
for(const touch of [false,true]){
  const {p,input,show,walk}=match({touch})
  show('look',touch?'右侧滑动':'鼠标',1)
  p.yaw=.3
  show('move',touch?'左摇杆':'WASD',1)
  walk({x:0,z:23})
  show('map',touch?'雷达':'Tab',2)
  input.keys.add('Tab')
  show('crouch',touch?'蹲下':'Ctrl / Z')
  if(touch)input.crouch=true
  else p.crouch=.5
  show('terminal2')
}
{
  const {show,p,input,walk,skip}=match()
  show('look')
  input.keys.add('Tab')
  p.crouch=.9
  walk({x:2,z:24})
  show('look')
  assert.equal(skip().id,'terminal2')
  assert.equal(skip().id,'help')
  show('terminal2',null,2,4.1)
}
{
  const {show}=match()
  show('look')
  show('move',null,1,5.1)
  show('map',null,1,5.1)
}

// A nearby enemy cannot start a combat lesson through a wall or behind
// the player, even if the AI has an unobstructed reverse sightline.
{
  const {g,p,show,encounter}=match()
  encounter()
  g.aimTarget=null
  g.phys.ray=()=>1
  show('look')
  g.phys.ray=(o,d,r)=>r
  p.yaw=Math.PI
  assert.notEqual(show().id,'aim')
  p.yaw=0
  show('aim')
}

// Either wing can be first. The instruction follows the same destination
// as the radar, even if both terminals were activated before collecting.
for(const touch of [false,true]){
  const {g,p,cards,walk,show}=match({touch})
  const [first,other,c]=touch?[cards[1],cards[0],cards[2]]:cards
  walk(first.auth)
  show('access'+first.id,touch?'靠近':'E',2)
  first.auth.done=true
  g.routeGoal=first
  show('route'+first.id,null,3)
  g.routeGoal=other.auth
  show('optional'+other.id)
  g.routeGoal=first
  walk(first)
  show('collect'+first.id,touch?'靠近':'按住 E',3)
  g.reading=first
  show('reading',touch?'停留':'按住 E',3)
  g.reading=null
  show('collect'+first.id)
  first.taken=true;g.count=1;g.routeGoal=other.auth
  show('terminal4',null,4)
  walk(other.auth)
  show('access'+other.id)
  other.auth.done=true;g.routeGoal=other
  show('route'+other.id,null,5)
  walk(other)
  show('collect'+other.id)
  other.taken=true;g.count=2
  const b=g.boss={x:0,z:-20,boss:true,hp:1580,vault:{phase:'hunt'}}
  show('approach',null,6)
  walk({x:0,z:-8})
  g.phys.ray=()=>1
  show('approach')
  g.phys.ray=(o,d,r)=>r
  show('boss')
  b.rage=true
  assert.match(show('boss').title,/连续/)
  b.vault.phase='charge'
  show('charge')
  b.vault.atRisk=true
  assert.ok(show('dodge',touch?'左摇杆':'A / D').urgent)
  b.vault.follow=true
  assert.match(show('dodge').title,/再躲/)
  b.vault.phase='vent'
  show('vent',touch?'开火':'左键')
  b.hp=0
  show('vault',null,7)
  walk(c)
  show('collectC')
  c.taken=true;g.count=3
  show('extract',null,8)
  assert.equal(p.hp,100,'the guide never changes gameplay')
}
{
  const {g,cards,show,walk}=match()
  walk(cards[0])
  show('lockedA')
  cards[0].auth.done=cards[1].auth.done=true
  cards[0].taken=true;g.count=1;g.routeGoal=cards[1]
  show('routeB',null,5)
}

for(const touch of [false,true]){
  for(const {id,skill} of agents){
    const {g,p,show,encounter}=match({touch,id})
    encounter()
    show('aim',touch?'瞄准':'右键')
    p.ads=.5
    show('shoot',touch?'开火':'左键')
    p.ammo[0]--
    assert.equal(show('skill',touch?'技能':'F').title,skill)
    p.cd=10
    assert.equal(show('special',touch?g.signature.short:'C').title,g.signature.name)
    p.specialCD=12
    g.drainAim=g.aimTarget
    show('drain',touch?'蒸馏':'按住 T')
    p.link={}
    show('link')
    p.link=null;p.distills=1
    show('bomb',touch?'投弹':'按住 G')
    g.pulse.aiming=true
    show('throw',touch?'松手':'松开 G')
    g.pulse.aiming=false;g.aimTarget=null;g.bots=[]
    show('strafe',null,2,.25)
    show('reload',touch?'补充':'R',2,.5)
    p.ammo[0]=2
    show('low')
    p.reload=.4
    show('loading')
  }
}
{
  const {p,show,encounter,g}=match({id:3,lab:false})
  encounter(21)
  p.ads=.5;p.kick=.05
  show('bomb') // both Qwen skills are out of range
  g.aimTarget.z=p.z-7
  g.aimTarget.glitched=true;p.cd=5;p.bombs=0
  show('strafe')
  g.aimTarget.glitched=false
  show('strafe',null,2,.4) // short, still valid hints do not blink
  show('special','C',2,1.3)
  p.hp=25
  show('medkit')
}
{
  const {g,p,walk,show,skip}=match()
  walk(g.homes[0])
  show('home')
  p.hp=30;p.training=true
  show('healing')
  p.training=false;walk({x:0,z:22})
  show('return')
  g.threat={}
  assert.ok(show('threat').urgent)
  p.glitched=true;g.threat=null
  assert.ok(show('glitch').urgent)
  assert.equal(skip().id,'recover')
  p.training=true
  show('cleanse')
}
{
  const {g,p,encounter,show}=match({id:1})
  encounter(14)
  p.ads=1;p.kick=.02;p.cd=8;p.bombs=0
  g.drainAim=g.aimTarget
  show('strafe') // outside both the 12m silence and 10m distillation radii
  g.aimTarget.z=p.z-8
  g.aimTarget.shieldUntil=8
  show('special','C',2,1.7)
  p.specialCD=15
  show('strafe')
  g.aimTarget.shieldUntil=0
  show('drain',null,2,1.7)
  p.stacks=3
  show('strafe')
}
{
  const {g,p,encounter,show}=match({id:4})
  encounter()
  p.ammo[0]=3;p.active=4;p.cd=17
  show('aim') // no reload prompts during MiniMax's free fire
  p.active=0
  show('low')
  p.reload=.5
  show('loading')
  g.count=2
  g.boss={visible:true,hp:600,vault:{phase:'charge',atRisk:true}}
  assert.ok(show('dodge',null,6).urgent)
}
for(const solo of [true,false]){
  const {g,cards,p,show,walk}=match({lab:false})
  if(solo)g.allies=[]
  walk(g.homes[0])
  show('look')
  cards[0].auth.done=true
  show('routeA')
  show('sprint','Shift',3,3.6)
  p.sprint=1
  if(!solo){show('orders','Q');g.order=1}
  show('swap')
  p.slot=1
  show('jump')
  walk(g.hq.gates[0])
  show('breachA')
  g.hq.gates[0].open=true;p.vy=1
  show('routeA')
}
console.log('tutorial: desktop, touch, both modes, 10 agents and 8 mission stages passed')
