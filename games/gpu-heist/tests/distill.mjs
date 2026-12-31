// Run inside the real QA build. Simulate input on the fixed combat clock.
export function checkLab(){
  const {g,render}=testGame,a=g.agent
  const input={keys:new Set(),stick:{x:0,y:0},touch:false}
  const tick=n=>{for(let i=0;i<n;i++)g.tick(1/60,input)}
  const check=(ok,msg)=>{if(!ok)throw Error('Lab: '+msg)}
  const reset=()=>{input.keys.clear();g.reset(a,true)}
  const aim=u=>{
    g.p.yaw=Math.atan2(g.p.x-u.x,g.p.z-u.z)
    g.p.pitch=Math.atan2(-.24,Math.hypot(g.p.x-u.x,g.p.z-u.z))
    g.camera()
  }
  const counts=()=>['power','speed','mind'].map(k=>g.units.reduce((s,u)=>s+u.stats[k],0)).join()
  const hold=(code,n)=>{input.keys.add(code);tick(n)}
  const keyUp=()=>{input.keys.clear();tick(1)}
  function arena(){
    reset()
    for(const u of g.allies)u.hp=0
    Object.assign(g.p,{x:-19,z:6.15,yaw:Math.PI/2,pitch:-.032})
    g.staging=false
    g.camera()
  }
  g.gear.mute(true)
  try{
    check(g.lab&&g.units.length===36,'default mode')
    check(g.scene.getObjectByName('Ascend coolers').count===11,'floor heap')
    check(g.phys.floor({x:0,z:15},.35,2)>.8,'missing collision')
    for(const u of g.units){
      const h=g.homes[+(u!==g.p&&!u.ally)],last=g.phys.path(u,h).at(-1)
      check(last&&Math.hypot(h.x-last.x,h.z-last.z)<.2,'training access '+u.name)
    }
    reset()
    const sum=counts()
    const mate=g.allies[2],start={...mate.stats},base={...g.p.stats}
    aim(mate)
    hold('KeyT',24);render(.03)
    check(g.p.link?.target===mate&&g.scene.getObjectByName('Transfer').count===1,'beam')
    keyUp()
    check(!g.p.link&&!mate.glitched&&!g.p.stacks,'release')
    aim(mate)
    hold('KeyT',84);render(.04);keyUp()
    check(g.p.stacks===1&&mate.glitched&&mate.stacks===-1&&g.p.readyAt>g.t,'transfer')
    check(g.p.stats.power===base.power+10&&mate.stats.speed===start.speed-6&&mate.stats.mind===start.mind-12&&counts()===sum,'point conservation')
    const head=mate.model.root.getObjectByName('Dazed expression')
    check(head?.visible,'facial expression')
    tick(350);render(.04)
    check(!mate.glitched&&!head.visible&&mate.stats.mind===start.mind-12,'teammate return')
    reset()
    aim(g.allies[2])
    hold('KeyY',100);keyUp()
    check(g.staging&&g.units.every(u=>!u.link&&!u.glitched&&u.stacks===0),'Y has no gameplay action')
    arena()
    const [our,their]=g.homes
    const attacker=g.bots[0],initialPower=attacker.stats.power
    g.nextDrain[1]=0
    tick(138)
    check(g.p.glitched&&g.p.stacks===-1&&g.routeGoal===our,'enemy distills player')
    check(attacker.stacks===1&&attacker.stats.power===initialPower+10&&g.p.stats.power===base.power-10&&counts()===sum,'enemy transfer')
    const ammo=g.p.ammo[0]
    g.shoot(false);g.cast()
    check(!g.p.active&&g.p.ammo[0]===ammo&&!g.aimBomb(),'manual override')
    tick(42)
    check(g.p.ammo[0]<g.weapons[0].mag&&g.p.outburst,'outburst')
    const lost=g.p.stats.power
    const move=o=>Object.assign(g.p,{x:o.x,z:o.z})
    move(their);g.p.hp=42
    for(const b of g.bots)b.hp=0
    tick(90)
    check(g.p.glitched&&g.p.hp===42,'foreign base')
    move(our);tick(60)
    check(g.p.glitched&&g.p.training&&g.p.hp===82,'training healing')
    move({x:0,z:21});tick(1);move(our);tick(15)
    check(g.p.glitched,'interrupted cleanse')
    tick(60)
    check(!g.p.glitched&&g.p.hp===g.p.max&&g.p.stats.power===lost&&g.p.stacks===-1&&attacker.stacks===1&&counts()===sum,'persistent transfer')
    arena()
    const foe=g.bots[0]
    Object.assign(g.bots[1],{x:-31,z:6})
    hold('KeyT',84);keyUp()
    check(foe.glitched&&g.echoes.length>=1,'enemy transfer and echo')
    const spot=g.echoes[0].x
    g.bots[1].x=spot-1
    check(g.echoes[0].x===spot,'snapshot moved')
    for(const b of g.bots)if(b!==foe)b.hp=0
    move({x:0,z:24})
    tick(315)
    check(!g.echoes.length&&foe.glitched,'expired snapshot, persistent glitch')
    for(let i=0;i<4200&&foe.glitched;i++)tick(1)
    check(!foe.glitched&&foe.stacks===-1,'enemy path home')
    arena()
    g.nextDrain[1]=0
    tick(30)
    check(g.threat===g.bots[0]&&g.threat.link.target===g.p,'incoming telegraph')
    g.hitBot(g.threat,12,false)
    g.threat.hp=g.threat.max
    g.hitBot(g.threat,12,false)
    tick(1)
    check(!g.threat&&!g.bots[0].link,'healing must not cancel damage interrupt')
    reset()
    Object.assign(g.p,{x:-30,z:6,yaw:Math.PI/2,pitch:0})
    Object.assign(g.bots[0],{x:-36,z:6})
    hold('KeyT',2)
    check(!g.p.link,'through closed breach')
    reset()
    const source=g.allies[0],victim=g.allies[1],V=g.cam.position.constructor
    Object.assign(source,{x:-2,z:20})
    Object.assign(victim,{x:2,z:20})
    function bolt(wild){g.fx.bolt(new V(-2,1.4,20),new V(1,0,0),'#bc75ff',22,10,7,source,wild);tick(17)}
    bolt(false);check(victim.hp===victim.max,'ordinary friendly fire')
    bolt(true);check(victim.hp<victim.max&&source.hp===source.max,'glitch friendly fire')
    g.reset(a,false);render(.045)
    check(!g.scene.getObjectByName('GPU training').visible&&g.phys.floor({x:0,z:15},.35,2)===0,'classic geometry')
    check(g.units.every(u=>!u.glitched&&u.stacks===0&&u.stats.mind===100),'classic stats')
    return 'Lab gameplay, conserved points, beam, expression, friendly fire, AI, both clusters and reset OK'
  }finally{reset()}
}
