// Runs synchronously in the QA page. No synthetic keys, pointer events, time
// advancement by the battle AI, or changes to the player's control settings.
export function rangeChecks(){
  const {g}=window.testGame
  const check=(ok,msg)=>{if(!ok)throw Error('Range: '+msg)}
  check(g.agent.name==='DeepSeek','start with DeepSeek selected')
  const ranges=[12,35,60,80,105]
  g.reset(g.agent)
  try{
    const p=g.p,guard=g.bots[0],boss=g.pool.find(b=>b.boss)
    const point=g.cam.position.clone()
    const place=(bot,x,z)=>{
      g.bots=[bot]
      Object.assign(bot,{x,z,hp:bot.max,bump:0})
      const root=bot.model.root
      root.visible=true
      root.position.set(x,0,z)
      root.rotation.y=-Math.PI/2
      bot.model.update(0)
    }
    const align=(distance,height,ads,slot=0,bot=guard)=>{
      const z=distance>80?20.5:-5.5
      place(bot,distance/2,z)
      Object.assign(p,{x:-distance/2,y:0,z,slot,ads,walk:0,sprint:0,kick:0,
        yaw:-Math.PI/2,pitch:Math.atan2(height-1.58,distance),delay:0})
      g.camera()
      point.set(bot.x,height,bot.z).project(g.cam)
      check(Math.hypot(point.x,point.y)<1e-6&&Math.abs(point.z)<1,distance+'m target not centred in frustum')
    }
    const shoot=(bot,head,damage,label)=>{
      const sight=g.trace(false)
      check(sight.bot===bot&&sight.head===head,label+' centre ray')
      const hp=bot.hp,ammo=p.ammo[p.slot],previous=g.lastHit
      g.shoot(false)
      const hit=g.lastHit
      check(hit&&hit!==previous&&hit.bot===bot&&hit.head===head&&hit.at===g.t,label+' feedback')
      check(hp-bot.hp===damage&&hit.damage===damage,label+' reported vs actual HP loss')
      check(p.ammo[p.slot]===ammo-1,label+' ammunition')
    }

    // Shoot through the real reception wall with a fresh report slot.
    place(guard,0,5)
    Object.assign(p,{x:0,z:18,yaw:0,pitch:0,ads:1})
    g.camera()
    const wall=g.trace(false)
    check(!wall.bot&&wall.length>7&&wall.length<8,'reception wall did not stop the ray')
    g.shoot(false)
    check(guard.hp===guard.max&&!g.hit&&!g.lastHit,'damage through reception wall')

    const rifle=g.weapons[0]
    for(const metres of ranges){
      align(metres,1.18,0)
      const hipFov=g.cam.fov
      shoot(guard,false,rifle.damage,metres+'m torso')
      align(metres,1.635,1)
      check(g.cam.fov<hipFov,metres+'m sight not zoomed')
      shoot(guard,true,2*rifle.damage,metres+'m aimed head')
    }

    // Use an isolated movement step so the shot sees the updated camera,
    // without advancing the target or letting another teammate deal damage.
    align(35,1.18,1)
    const x=p.x
    g.move(1/60,{keys:new Set(['KeyW']),stick:{x:0,y:0},aim:true,touch:false})
    check(p.x>x&&g.cam.position.x===p.x,'stale camera after movement')
    shoot(guard,false,rifle.damage,'moving torso')

    // A point on the visible shoulder outside the former chest sphere.
    align(12,1.37,1)
    place(guard,guard.x,guard.z-.35)
    shoot(guard,false,rifle.damage,'outer shoulder mesh')

    // The whole spread fits on this armoured torso. The full-health boss
    // survives the volley, so a single-pellet damage report cannot pass.
    const shotgun=g.weapons[1]
    align(3,1.6,1,1,boss)
    const total=shotgun.damage*shotgun.pellets
    check(shotgun.pellets>1&&boss.hp>total,'invalid shotgun fixture')
    shoot(boss,false,total,'combined shotgun pellets')

    align(60,1.635,1)
    guard.hp=7
    shoot(guard,true,7,'overkill capped at remaining HP')
    check(!guard.hp&&!guard.model.root.visible&&g.frag&&g.kills===1&&g.headshots===1,'kill accounting')
    check(!g.trace(false).bot,'defeated target still intercepts the ray')
  }finally{
    g.reset(g.agent)
  }
  check(!g.lastHit&&!g.aimTarget&&!g.hit&&!g.kills&&!g.headshots&&g.staging,'stale hit state after reset')
  check(g.bots.length===26&&g.bots.every(b=>b.hp===b.max&&b.model.root.visible),'roster not restored')
  check(g.p.ammo.every((n,i)=>n===g.weapons[i].mag),'ammunition not restored')
  return 'Range '+ranges.join('/')+'m, ADS, cover, movement, shoulder, pellets, overkill and reset OK'
}
