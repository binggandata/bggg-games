// Exercise orders through the same key handlers as a player, including
// movement away from the hold point and a fresh game after a recall.
export function squadChecks(){
  const {g}=testGame,agent=g.agent
  const input={keys:new Set(),stick:{x:0,y:0},touch:false,aim:false}
  const tick=n=>{for(let i=0;i<n;i++)g.tick(1/60,input)}
  const order=()=>{
    for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{code:'KeyQ'}))
  }
  const check=(ok,note)=>{if(!ok)throw Error('Squad: '+note)}
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
  try{
    g.reset(agent)
    const scouts=g.allies.filter(a=>a.role==='先锋')
    check(scouts.length===2&&g.allies.filter(a=>a.role==='救护').length===1,'incomplete roles')
    g.p.z=23
    tick(600)
    check(!g.staging&&scouts[0].x < -7&&scouts[1].x>7,'scouts did not split in lobby')
    check(g.bots.every(b=>!b.aggro&&b.hp===b.max)&&g.team.every(u=>u.hp===u.max),'scouts pulled both wings into spawn')
    const positions=scouts.map(({x,z})=>({x,z}))
    g.p.yaw=Math.PI
    tick(120)
    check(scouts.every((a,i)=>distance(a,positions[i])<1),'camera rotation pulled scouts off post')

    // Isolate movement orders from combat and check the stationary guard radius.
    g.bots.length=0
    order()
    check(g.order===1&&g.post.z===23,'failed to hold')
    Object.assign(g.p,{x:14,z:6})
    tick(300)
    check(g.allies.every(a=>a.task==='固守'&&distance(a,g.post)<9),'abandoned post')
    order()
    tick(480)
    check(g.order===2&&!g.post&&g.allies.every(a=>distance(a,g.p)<8),'recall failed')
    order()
    check(g.order===0,'failed to resume autonomous orders')
    // A real heal consumes the medic's cooldown. No instant remote heal.
    const medic=g.allies.find(a=>a.role==='救护')
    g.p.hp=48
    tick(18)
    check(g.p.hp===48&&medic.patient===g.p,'triage did not take time')
    tick(240)
    check(g.p.hp===73&&g.aidAt>g.t,'medic did not reach the player')
    g.p.hp=40
    tick(120)
    check(g.p.hp===40,'cooldown bypassed')
    g.p.hp=g.p.max
    Object.assign(g.p,{x:g.cards[0].x,z:g.cards[0].z+1.7})
    tick(36)
    check(g.allies.every(a=>a.task==='警戒'),'no protection at the pedestal')

    // A visible threat gives the flankers a different job from the guards.
    g.reset(agent)
    g.p.z=23
    Object.assign(g.bots[0],{x:0,z:17})
    tick(2)
    check(g.allies.some(a=>a.task==='包抄')&&g.allies.some(a=>a.task==='压制'),'no flanking assignments')
    check(g.bots[0].spot&&g.allies.some(a=>a.target===g.bots[0]),'sighting not shared')
    const injured=g.allies.find(a=>a.role==='先锋')
    injured.hp=17;tick(32)
    check(injured.task==='避险','wounded unit kept rushing')
    g.reset(agent)
    check(g.order===0&&!g.post&&!g.aidAt&&g.bots.every(b=>!b.spot),'state leaked across rounds')
    return 'Scouts, contact, flanking, hold, recall, first aid, retreat and pedestal watch OK'
  }finally{g.reset(agent)}
}
