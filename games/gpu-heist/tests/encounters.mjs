// Run in the QA page. Use the real motion, projectile and mission code with
// the test clock stopped between inputs.
export function encounters(){
  const {g,render}=testGame
  const {agent,lab}=g,V=g.cam.position.constructor
  const input={keys:new Set(),stick:{x:0,y:0},touch:false,fire:false,aim:false,take:false}
  const tick=n=>{for(let i=0;i<n;i++)g.tick(1/60,input)}
  const check=(ok,msg)=>{if(!ok)throw Error('Encounter / '+msg)}
  function clear(){
    g.reset(agent,false)
    for(const u of [...g.allies,...g.bots]){
      u.hp=0;u.model.root.visible=false
    }
    input.keys.clear()
  }
  function gate(rage=false){
    clear()
    const [a,b]=g.cards
    g.count=1;a.taken=true;b.auth.set(true)
    Object.assign(g.p,{x:b.x,z:b.z+1.5})
    input.keys.add('KeyE');tick(120);input.keys.clear()
    check(g.boss&&g.boss.vault,'second card starts the vault')
    Object.assign(g.p,{x:0,z:-6.5})
    const mech=g.boss
    mech.cd=50
    if(rage)g.hitBot(mech,mech.max*1.2,false)
    const v=mech.vault
    for(let i=0;i<160&&v.phase!=='charge';i++)tick(1)
    tick(3)
    check(v.phase==='charge'&&v.atRisk,'visible warning')
    check(v.lanes.length===(rage?3:1),'lanes at current HP')
    return v
  }
  try{
    clear()
    const p=g.p,b=g.bots[0]
    const fire=y=>{
      g.fx.bolt(new V(0,y,p.z-2),new V(0,0,1),'#ff9061',34,10,6,b)
      tick(14)
    }
    fire(1.19)
    check(!g.lastWound.head&&p.hp===p.max-10,'body hit')
    fire(1.64)
    check(g.lastWound.head&&p.hp===p.max-30,'head hit')
    p.hp=19;fire(1.64)
    check(g.result==='lose'&&g.feed.at(-1)?.head,'fatal head hit')
    clear()
    Object.assign(b,{x:0,z:16,hp:b.max,cd:.72})
    b.model.root.visible=true
    g.hitBot(b,24,false)
    tick(24)
    check(Math.abs(b.x)>1,'side step after a hit')
    tick(58)
    check(g.lastCritical?.head&&g.lastCritical.from===b.name,'stationary target punished')
    clear()
    Object.assign(b,{x:53,z:-38.5,hp:b.max})
    Object.assign(g.p,{x:-53,z:-38.5})
    g.hitBot(b,24,false)
    tick(25)
    check(Math.abs(b.z+38.5)>.9&&!b.target,'long-range dodge beyond firing range')
    const v=gate()
    const hp=g.boss.hp
    g.hitBot(g.boss,100,false)
    check(Math.abs(hp-g.boss.hp-8)<.001,'shield reduction')
    const paths=JSON.stringify(v.lanes)
    input.keys.add('KeyD');tick(19);input.keys.clear()
    check(!v.atRisk&&JSON.stringify(v.lanes)===paths,'dodge the locked line')
    tick(98)
    check(g.p.hp===g.p.max&&v.phase==='vent','dodge opens weak point')
    const before=g.boss.hp
    g.hitBot(g.boss,100,true)
    check(Math.abs(before-g.boss.hp-118)<.001,'vulnerable head')
    // Look through the centre opening, then duck behind its solid side.
    const blocked=gate()
    Object.assign(g.p,{x:8,z:-8})
    tick(100)
    check(!blocked.atRisk&&g.p.hp===g.p.max,'solid gate wall')
    const shield=gate()
    g.detonate(new V(g.boss.x,1.6,g.boss.z+1.1))
    check(shield.phase==='vent'&&g.boss.stun&&shield.lanes.length===0,'pulse interrupt')
    tick(103)
    check(g.p.hp===g.p.max,'interrupted cannon still fired')
    const overclock=gate(true)
    tick(98)
    check(g.p.hp===g.p.max-66&&overclock.follow&&overclock.lanes.length===1,'second warning')
    tick(68)
    check(g.result==='lose'&&g.lastWound?.kind==='beam','standing under both attacks')
    clear()
    render(.05)
    check(!g.boss&&!g.lastWound&&!g.lastCritical&&!g.scene.getObjectByName('Vault telegraphs').visible,'restarted fight')
    return 'Head / body damage, guard dodge and aim, shield, cover, sidestep, pulse interrupt, overclock and reset OK'
  }finally{g.reset(agent,lab)}
}
