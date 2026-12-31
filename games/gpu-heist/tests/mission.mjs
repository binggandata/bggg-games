// Run with page.evaluate(mission) after choosing DeepSeek on the QA build.
// The pilot uses ordinary movement / interaction inputs and the same weapon
// and skill actions as the UI. All timings use the game's simulation clock.
export function mission(breach=false){
  const {g}=window.testGame
  g.gear.mute(true)
  g.reset(g.agent)
  const p=g.p,dt=1/60
  const input={keys:new Set(),stick:{x:0,y:0},touch:false,fire:false,aim:false,take:false}
  // Each plant is entered from the access hall and left by its northern gate.
  const plant=(s,id)=>[
    [14,5.35,'access '+id],
    [19,6],...(breach?[[27,6,'gate '+id],[40,6]]:[[27,6],[27,15],[40,15]]),[40,3],[52,3],[52,-17.6],[80,-17.6],[80,-38.5,id],[80,-17.6],[52,-17.6],
    [41,-17.6],[41,-5.5],[27,-5.5],[17.1,-5.5],[17.1,6.35],[0,6.35]
  ].map(([u,z,action])=>[s*u,z,action])
  const route=[
    [-6.7,20.1],[-8.25,20.1],[-8.25,13.8],[-14,12.2],
    ...plant(-1,'A'),[12.5,6.35],...plant(1,'B'),
    [0,-10],[0,-15],[0,-21.7,'C'],
    [0,6.35],[8.1,6.35],[8.1,20.1],[6.7,20.1],[0,24]
  ]
  const turn=angle=>Math.atan2(Math.sin(angle),Math.cos(angle))
  const clamp=(x,n)=>Math.max(-n,Math.min(n,x))
  const time=()=>+g.t.toFixed(2)
  const cards=[],holds=[],rounds=[0,0,0]
  let step=0,travel=0,lastTarget=null,since=0,shots=0,reloads=0,bossShots=0
  let firstContact=null,thrown=0,lastLane=null,dodge=0,dodges=0
  let minHp=p.hp,bossAt=null,bossDown=null,held=0,swaps=0
  // A bounded loop leaves the current waypoint in the report on a regression.
  while(!g.result&&g.t<240&&step<route.length){
    const [x,z,action]=route[step]
    const gap=Math.hypot(x-p.x,z-p.z)
    const atPoint=gap<.17
    const terminal=action?.startsWith('access')
    const card=action&&g.cards.find(c=>c.id===action.at(-1))
    const door=action?.startsWith('gate')&&g.hq.gates.find(d=>d.id===card.id)
    if(atPoint&&(!action||(door?door.open:terminal?card.auth.done:card.taken))){
      if(action){
        holds.push({action,t:time(),seconds:+held.toFixed(2)})
      }
      held=0
      step++
      continue
    }
    if(held>5)break
    const px=p.x,pz=p.z
    let target=null,best=24
    for(const b of g.bots){
      if(!b.hp||!b.visible)continue
      const range=Math.hypot(b.x-p.x,b.z-p.z)
      const score=range*(b===lastTarget?.8:1)
      if(score<best){best=score;target=b}
    }
    if(target!==lastTarget){lastTarget=target;since=g.t}
    // Sidearm in the foundry, shotgun in the cooling plant, carbine for the vault.
    const slot=g.cards[0].auth.done&&!g.cards[0].taken?2:g.cards[1].auth.done&&!g.cards[1].taken?1:0
    if(p.slot!==slot){g.swap(slot);swaps++}
    const aim=target||(atPoint&&door)||{x,z}
    const tx=aim.x-p.x,tz=aim.z-p.z
    const yaw=turn(Math.atan2(-tx,-tz)-p.yaw)
    const pitch=target?Math.atan2((target.boss?3.02:1.635)-g.cam.position.y,Math.hypot(tx,tz)):0
    p.yaw+=clamp(yaw,dt*5)
    p.pitch+=clamp(pitch-p.kick-p.pitch,dt*3)
    input.keys.clear()
    input.aim=!!target
    input.fire=!!target&&Math.abs(yaw)<.025&&g.t-since>.16
    input.take=!!action&&atPoint&&!target&&!door
    if(door&&atPoint&&!target){
      if(Math.abs(yaw)<.02&&Math.abs(p.pitch)<.02&&!p.reload&&g.aimBomb()&&g.throwBomb())thrown++
      held+=dt
    }else if(input.take){
      input.keys.add('KeyE')
      held+=dt
    }else if(!target&&!atPoint&&Math.abs(yaw)<.055){
      input.keys.add('KeyW')
      if(gap>1)input.keys.add('ShiftLeft')
    }else if(target)held=0
    const v=g.boss?.vault
    if(target?.boss&&v?.phase==='charge'){
      // Save the magazine for the weak point. Use the same sidestep
      // a human can make after the warning appears, with a reaction delay.
      input.fire=false
      if(v.duration-v.left>.24&&v.atRisk){
        if(lastLane!==v.lanes[0]){
          dodge=p.x>0?-1:1
          lastLane=v.lanes[0]
          dodges++
        }
        input.keys.add(dodge>0?'KeyD':'KeyA')
      }
      if(!p.reload&&p.ammo[slot]<12&&v.left>1.08)g.reload()
    }
    if(target?.boss&&v?.phase==='vent'&&!p.cd&&input.fire&&!p.reload)g.cast()
    if(!target&&!p.reload&&p.ammo[slot]<g.weapons[slot].mag*.75)g.reload()
    const ammo=p.ammo[slot],loading=p.reload
    g.tick(dt,input)
    if(!firstContact&&[...g.bots,...g.allies].some(u=>u.flash))firstContact={t:time(),travel:+travel.toFixed(1)}
    travel+=Math.hypot(p.x-px,p.z-pz)
    if(ammo>p.ammo[slot]){rounds[slot]++;shots++;if(target?.boss)bossShots++}
    if(loading&&!p.reload)reloads++
    minHp=Math.min(minHp,p.hp)
    if(g.count>cards.length)cards.push({id:g.cards.find(c=>c.taken&&!cards.some(k=>k.id===c.id)).id,t:time()})
    if(g.boss&&bossAt===null)bossAt=time()
    if(g.boss?.hp===0&&bossDown===null)bossDown=time()
  }
  return {
    result:g.result||'timeout',agent:g.agent.name,time:time(),travel:+travel.toFixed(1),
    firstContact,thrown,dodges,bombs:p.bombs,breaches:g.hq.gates.filter(d=>d.open).length,
    hp:p.hp,minHp,count:g.count,cards,holds,bossAt,bossDown,bossShots,bossHp:g.boss?.hp,
    shots,rounds,swaps,reloads,kills:g.kills,headshots:g.headshots,allies:g.allies.filter(a=>a.hp>0).length,
    enemies:g.bots.filter(b=>b.hp>0).length,position:[+p.x.toFixed(2),+p.z.toFixed(2)],
    next:g.result==='win'?null:route[step]
  }
}
