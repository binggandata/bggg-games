// Run synchronously inside the QA scene so requestAnimationFrame cannot
// advance combat or consume live input between simulation steps.
export async function deployment(page){
  const result=await page.evaluate(()=>{
    const {g}=window.testGame
    const agent=g.agent,V=g.cam.position.constructor
    const input={keys:new Set(),stick:{x:0,y:0},touch:false,fire:false,aim:false,take:false}
    const tick=()=>g.tick(1/60,input)
    const check=(ok,msg)=>{if(!ok)throw Error('Deployment: '+msg)}

    function checkRoster(){
      check(g.team.length===10&&g.allies.length===9&&g.team.includes(g.p),'expected player and nine allies')
      check(g.bots.length===26&&g.bots.every(b=>!b.boss),'expected 26 guards without the boss')
      check(g.bots.filter(b=>b.security).length===16,'security roster')
      for(const b of g.bots)check(g.phys.walkable(b.x,b.z),'unwalkable spawn '+b.name)
      for(const side of [-1,1]){
        const count=g.bots.filter(b=>b.security&&b.x*side>0).length
        check(count===8,'unbalanced posts')
        for(const [x,z] of [[80,-38.5],[26,36],[40,-38.5],[80,-17.6],[34,38]]){
          const end=g.phys.path(g.p,{x:side*x,z}).at(-1)
          check(end&&Math.hypot(end.x-side*x,end.z-z)<1,'unreachable sector '+side*x+' / '+z)
        }
      }
      const units=[...g.team,...g.bots]
      check(new Set(units.map(u=>u.name)).size===36,'duplicate soldier in opening roster')
      check(units.every(u=>g.phys.floor(u,.42,2)===0),'spawn inside a solid')
      const closest=Math.min(...g.bots.flatMap(b=>g.team.map(u=>Math.hypot(b.x-u.x,b.z-u.z))))
      check(closest>=25,'spawns too close: '+closest)
      check(units.every(u=>u.hp===u.max&&u.hp>0),'opening roster is not at full health')
    }

    // Match combat.js eye and target heights. Check both directions against
    // actual geometry, even if staging has temporarily disabled target scans.
    function checkSight(a,b){
      const eye=new V(a.x,1.56,a.z)
      const delta=new V(b.x,(b.y||0)+1.44,b.z).sub(eye)
      const range=delta.length()
      check(g.phys.ray(eye,delta.normalize(),range)<range-.03,
        a.name+' has a clear initial sightline to '+b.name)
    }

    function checkStaging(){
      check(g.staging,'squad did not start in staging')
      for(const mate of g.team)for(const guard of g.bots){
        checkSight(mate,guard)
        checkSight(guard,mate)
      }
      const start={x:g.p.x,z:g.p.z}
      const units=[...g.team,...g.bots]
      const bolt=g.fx.bolt
      let shots=0
      g.fx.bolt=function(...args){shots++;return bolt.apply(this,args)}
      try{
        for(let i=0;i<3600;i++){
          g.p.yaw=i*Math.PI/120
          tick()
          check(g.staging&&!g.result,'rotation ended staging at frame '+i)
          check(!shots&&!g.feed.length&&!g.damage,'combat during staging at frame '+i)
          check(units.every(u=>g.phys.floor(u,.42,2)===0),'spawn inside a solid')
      const closest=Math.min(...g.bots.flatMap(b=>g.team.map(u=>Math.hypot(b.x-u.x,b.z-u.z))))
      check(closest>=25,'spawns too close: '+closest)
      check(units.every(u=>u.hp===u.max),'damage during staging at frame '+i)
        }
      }finally{
        g.fx.bolt=bolt
      }
      check(Math.abs(g.t-60)<1e-6,'idle simulation did not reach 60 seconds')
      check(g.elapsed===0,'mission timer advanced while waiting for deployment')
      check(Math.hypot(g.p.x-start.x,g.p.z-start.z)<1e-5,'stationary player drifted')
    }

    // Test both the sight ray and a swept player cylinder through the breach.
    function checkGate(side,open){
      const gate=g.hq.gates.find(o=>o.x===side*33&&o.z===6)
      check(gate&&gate.open===open,'wrong door state on side '+side)
      const start=new V(side*27,1.56,6),probe={x:start.x,z:start.z}
      const length=g.phys.ray(start,new V(side,0,0),8)
      const stop=open?8:6-gate.w/2
      check(Math.abs(length-stop)<1e-5,gate.id+' ray stopped at '+length+' m')
      g.phys.move(probe,side*8,0,.35)
      const travel=(probe.x-start.x)*side
      check(Math.abs(travel-(open?8:stop-.35))<1e-5,gate.id+' player travelled '+travel+' m')
    }

    function checkBreaches(){
      check(g.hq.gates.length===2,'expected a door in each wing')
      check(g.p.bombs===2&&!g.pulse.aiming,'wrong initial bomb inventory or aiming state')
      checkGate(-1,false)
      checkGate(1,false)
      // Move the guards away from the two throwing lanes. Use the real
      // trajectory, contact and physics rebuild instead of opening doors here.
      for(const b of g.bots){
        if(Math.abs(Math.abs(b.x)-30)<12&&Math.abs(b.z-6)<12)b.z=-19
      }
      for(const side of [-1,1]){
        Object.assign(g.p,{x:side*27,y:0,z:6,yaw:-side*Math.PI/2,pitch:0})
        g.camera()
        const length=()=>{
          g.phys.flow(g.p)
          const path=g.phys.route(g.cards[+(side>0)])
          return path.reduce((l,p,i)=>i?l+Math.hypot(p.x-path[i-1].x,p.z-path[i-1].z):0,0)
        }
        const stock=g.p.bombs,detour=length()
        check(g.aimBomb()&&g.pulse.aiming&&g.p.bombs===stock,'preview failed or consumed a bomb')
        check(g.throwBomb()&&!g.pulse.aiming,'release failed or left the preview active')
        for(let i=0;i<120;i++)tick()
        check(g.p.bombs===stock-1,'throw did not consume exactly one bomb')
        checkGate(side,true)
        check(length()<detour-5,'breaching did not shorten the route to the card')
        checkGate(-side,side===1)
      }
      check(g.p.bombs===0&&!g.aimBomb()&&!g.pulse.aiming,'empty inventory allowed another throw')
      g.reset(agent)
      check(g.p.bombs===2&&!g.pulse.aiming&&g.staging,'restart did not restore deployment state')
      checkGate(-1,false)
      checkGate(1,false)
    }

    function checkBlast(){
      const enemy=g.bots[0],ally=g.allies[0],p=g.p
      const centre=new V(p.x,1,p.z-1)
      // The outer blast radius leaves a healthy guard alive to test the stun.
      Object.assign(enemy,{x:centre.x+4,z:centre.z,target:p,burst:2})
      Object.assign(ally,{x:centre.x-1,z:centre.z})
      const health=g.team.map(u=>u.hp)
      check(!enemy.stun,'stale stun after restart')
      g.detonate(centre)
      check(enemy.hp>0&&enemy.hp<enemy.max,'nearby enemy did not take nonlethal damage')
      check(enemy.stun>0&&!enemy.target&&!enemy.burst,'stun did not interrupt enemy fire')
      check(g.team.every((u,i)=>u.hp===health[i]),'pulse damaged the player or a teammate')
    }

    try{
      g.reset(agent)
      checkRoster()
      checkStaging()
      g.reset(agent)
      checkBreaches()
      checkBlast()
      return '10v26 deployment, 60 s safe staging, both breaches, restart and pulse damage OK'
    }finally{
      g.reset(agent)
    }
  })
  console.log(result)
}
