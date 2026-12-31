// This runs in the game window with the clock advanced explicitly.
export function checkSignature(){
  const {g,render}=testGame
  const {agent:a,lab,squadSize}=g
  const input={keys:new Set(),stick:{x:0,y:0},touch:false,aim:false,fire:false,take:false}
  const tick=n=>{for(let i=0;i<n;i++)g.tick(1/60,input)}
  const ok=(cond,msg)=>{if(!cond)throw Error(a.name+' / '+msg)}
  const near=(v,w)=>Math.abs(v-w)<.0001
  const V=g.cam.position.constructor
  function shot(y){
    g.fx.bolt(new V(g.p.x,y,g.p.z-1),new V(0,0,1),'#ffffff',12,5,3,g.bots[0])
    tick(7)
  }
  function stage(){
    const [b,c]=g.bots
    Object.assign(g.p,{x:-19.75,z:6.15,yaw:Math.PI/2,pitch:-.047})
    Object.assign(b,{x:-24.95,z:6.15})
    Object.assign(c,{x:-27,z:3.55})
    for(const u of [b,c])u.model.root.position.set(u.x,0,u.z)
    g.camera()
    ok(g.trace(false).bot===b,'guard in sight')
    return [b,c]
  }
  try{
    // Every model works alone and with the default squad in both modes.
    for(const mode of [true,false])for(const count of [1,3]){
      g.reset(a,mode,count)
      const {p,signature:s}=g
      ok(s?.name&&!p.special&&!p.specialCD,'initial state')
      if(a.id===3)stage()
      g.castSpecial()
      ok(p.special===s.duration&&p.specialCD===s.cool&&!g.staging,'C activation')
      g.cast()
      tick(1)
      ok(p.active&&p.special&&p.cd&&p.specialCD,'independent F and C')
      if(count===1)render(.01)
      p.special=1/60
      tick(1)
      ok(!p.special&&p.specialCD>0&&!g.controlled&&!g.anchor,'expiry')
      g.castSpecial()
      ok(!p.special,'cooldown')
    }
    g.reset(a,false,squadSize)
    const p=g.p
    if(a.id===0){
      const [b,c]=stage()
      const [d,e]=g.bots.slice(2,4)
      Object.assign(d,{x:-24,z:7.3})
      Object.assign(e,{x:-21,z:6.8})
      g.castSpecial()
      g.shoot(false)
      ok(g.splits===2&&near(b.max-b.hp,24),'two chains')
      ok(near(d.max-d.hp,10.8)&&near(c.max-c.hp,10.8)&&e.hp===e.max,'nearest two')
      render(.01)
      ok(g.arcs.length===2,'beam FX')
      tick(18)
      ok(!g.arcs.length,'beam expiry')
      // The destructible A gate must block the secondary beam only until
      // a real breach has opened a line of sight across the doorway.
      g.reset(a)
      const [main,behind]=stage()
      Object.assign(g.p,{x:-26,z:6})
      Object.assign(main,{x:-31,z:6})
      Object.assign(behind,{x:-35,z:6})
      g.camera()
      g.castSpecial()
      g.shoot(false)
      ok(main.hp<main.max&&behind.hp===behind.max&&!g.splits,'chain blocked')
      g.hq.gates[0].set(true)
      g.rebuildRoutes()
      g.shoot(false)
      ok(behind.hp<behind.max&&g.splits===1,'chain after breach')
    }
    if(a.id===1){
      const [b]=stage()
      g.castSpecial()
      b.target=p;b.cd=0;b.burst=2
      b.model.root.rotation.y=Math.PI/2
      tick(1)
      ok(b.jammed&&b.cd>0&&!b.burst&&!b.flash,'silenced burst')
      tick(50)
      ok(b.jammed&&p.hp===p.max&&!b.flash,'no enemy fire')
      p.z=24
      tick(1)
      ok(!b.jammed,'out of range')
    }
    if(a.id===2){
      const [b,c]=stage()
      for(const ally of g.allies)ally.cd=10
      Object.assign(b,{target:p,aggro:8,burst:3,link:{target:p}})
      Object.assign(c,{target:g.allies[0],aggro:5,burst:1})
      g.castSpecial()
      ok(p.special===4&&p.specialCD===20,'compression')
      ok(!b.target&&!c.target&&!b.burst&&!c.burst&&!b.link,'lost locks')
      g.hitBot(b,1,false)
      tick(230)
      ok(p.special>0&&g.bots.every(u=>!u.aggro&&!u.target&&!u.burst),'squad forgotten')
      tick(20)
      ok(!p.special&&!g.amnesiaUntil&&g.team.includes(b.target),'target reacquired')
      g.reset(a)
      g.fx.bolt(new V(0,1.46,23),new V(0,0,1),'#ffffff',12,5,3,g.bots[0])
      g.castSpecial()
      tick(7)
      ok(g.p.hp===a.hp-5,'in-flight shot remains dangerous')
    }
    if(a.id===3){
      g.castSpecial()
      ok(g.staging&&!p.specialCD&&!g.controlled,'empty cast')
      const [b,c]=stage()
      b.glitched=true
      g.castSpecial()
      ok(!p.specialCD,'invalid target')
      b.glitched=false
      g.allies[0].target=b
      g.castSpecial()
      ok(!g.allies[0].target&&b.hacked&&g.controlled===b&&p.special===8&&p.specialCD===24,'conversion')
      ok(g.trace(false).bot!==b,'ignore temporary ally')
      tick(28)
      render(.05)
      const beacon=g.scene.getObjectByName('Prompt injection')
      ok(beacon.visible&&beacon.count>0,'conversion beacon')
      ok(b.target===c&&c.target===b&&g.allies.every(u=>u.target!==b),'mutual hostility')
      const before=b.hp
      g.cast()
      ok(b.hp===before&&!b.stun&&c.hp<c.max,'F respects conversion')
      for(const u of [...g.allies,...g.bots])if(u!==b)u.hp=0
      tick(451)
      ok(b.hacked,'full duration')
      tick(2)
      render(.05)
      ok(!beacon.visible&&!b.hacked&&!g.controlled&&!p.special&&p.specialCD>0,'restore allegiance')
      g.reset(a,true)
      const [guard]=stage()
      g.castSpecial()
      ok(guard.hacked,'lab conversion')
      g.hitBot(guard,guard.hp+1,false,g.bots[1])
      tick(1)
      ok(!g.controlled&&!guard.hacked&&!g.p.special,'death clears control')
    }
    if(a.id===4){
      g.castSpecial()
      ok(p.special===7&&p.specialCD===20,'quantization')
      tick(20)
      ok(near(p.scale,.6)&&near(g.cam.position.y,1.58*.6),'lower eye height')
      shot(1.5)
      ok(p.hp===p.max,'high shot misses')
      shot(.75)
      ok(p.hp===p.max-5,'low shot hits')
      const z=p.z
      input.keys.add('KeyW')
      tick(30)
      input.keys.clear()
      ok(near(z-p.z,4.85*.5*1.4),'faster movement')
      const [b]=stage()
      g.shoot(false)
      ok(near(b.max-b.hp,g.weapons[0].damage*.7),'gun damage')
      g.cast()
      ok(g.active(4)&&p.special&&p.cd&&p.ammo[0]===30,'independent F')
      g.reset(a,true)
      g.castSpecial()
      tick(30)
      Object.assign(g.p,{x:0,z:15.58})
      tick(390)
      ok(g.p.scale===1&&!g.p.special&&g.p.z>=15.705&&g.phys.floor(g.p,.35,2)===0,'clear cover at expiry')
      g.castSpecial()
      ok(!g.p.special,'no early recast')
      tick(780)
      g.castSpecial()
      ok(g.p.special===7,'recast')
    }
    if(a.id===5){
      g.castSpecial()
      g.shoot(false)
      ok(p.ammo[0]===29&&!p.kick&&!g.refunds,'miss costs token')
      stage()
      g.shoot(false)
      ok(p.ammo[0]===29&&!p.kick&&g.refunds===1,'hit refund')
      g.swap(1)
      g.shoot(false)
      ok(p.ammo[1]===8&&g.refunds===2,'one refund per shell')
    }
    if(a.id===6){
      p.hp=75
      g.castSpecial()
      p.x=2;p.hp=40;p.ammo[0]=19
      g.castSpecial()
      ok(!p.special&&!g.anchor&&p.x===0&&p.hp===75&&p.ammo[0]===19,'manual rewind')
      g.reset(a,true)
      g.castSpecial()
      g.p.z=20;g.p.stacks=1
      g.hurt(300)
      ok(!g.result&&g.p.hp===g.p.max&&g.p.z===24&&g.p.stacks===1&&!g.feed.length,'lethal rewind')
      g.reset(a)
      g.castSpecial()
      g.p.z=21;g.p.special=.01;tick(1)
      ok(!g.anchor&&near(g.p.z,21),'unused marker vanishes')
    }
    if(a.id===7){
      g.castSpecial()
      input.keys.add('KeyW')
      tick(30)
      input.keys.clear()
      ok(near(24-p.z,4.85*1.3*.5),'mobility expert')
      const [b]=stage()
      p.ads=1
      g.shoot(false)
      ok(near(b.max-b.hp,24*1.35),'scoped expert')
    }
    if(a.id===8){
      const [b]=stage()
      b.stun=9
      for(const u of g.allies)u.cd=10
      g.castSpecial()
      g.shoot(false)
      tick(15)
      p.kick=0;g.camera()
      g.shoot(false)
      const before=b.hp
      tick(15)
      ok(near(before-b.hp,8),'refreshed burn without duplicate damage')
      tick(105)
      ok(!b.burn&&near(before-b.hp,32),'four burn ticks and expiry')
      g.reset(a,true,1)
      const [burning]=stage()
      g.castSpecial()
      g.shoot(false)
      ok(burning.burn,'lab ignition')
      Object.assign(burning,{x:g.homes[1].x,z:g.homes[1].z})
      tick(73)
      ok(!burning.burn,'training cleanses burn')
    }
    if(a.id===9){
      g.castSpecial()
      g.fx.bolt(new V(0,1.26,23),new V(0,0,1),'#ffffff',12,5,3,g.bots[0])
      tick(5)
      ok(p.hp===p.max,'slowed projectile')
      tick(5)
      ok(p.hp===p.max-5,'slowed projectile reaches target')
      const [b]=stage()
      tick(1)
      ok(b.slowed,'nearby guard slowed')
      p.z=24
      tick(1)
      ok(!b.slowed,'distant guard normal speed')
    }
  }finally{
    g.reset(a,lab,squadSize)
  }
}
