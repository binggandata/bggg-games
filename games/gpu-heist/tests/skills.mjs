// Run inside the QA build once per selection. Sample the left edge of the
// transparent HUD, away from the radar, weapon and skill text.
export function checkSkills(){
  const {g,render}=testGame
  const {agent:a}=g
  const input={keys:new Set(),stick:{x:0,y:0},touch:false,fire:false,aim:false}
  const layer=g.scene.getObjectByName('Squad skills')
  const canvas=document.querySelector('#hud')
  const edge=()=>{
    const pixels=canvas.getContext('2d').getImageData(0,canvas.height/2-18,6,36).data
    let alpha=0
    for(let i=3;i<pixels.length;i+=4)alpha+=pixels[i]
    return alpha/(pixels.length/4)
  }
  const step=n=>{for(let i=0;i<n;i++)g.tick(1/60,input)}
  const check=(ok,label)=>{if(!ok)throw Error(a.name+' '+label)}
  try{
    g.reset(a)
    render(0)
    const base=edge()
    if(a.id===3)Object.assign(g.bots[0],{x:0,z:18})
    if([5,6,9].includes(a.id))g.p.hp-=40
    if(a.id===6)g.allies[0].hp-=19
    g.cast()
    if(a.id===1){
      const V=g.cam.position.constructor
      g.fx.bolt(new V(0,1.3,21),new V(0,0,1),'#ff7722',18,14,8,g.bots[0])
    }
    step(24)
    render(.05)
    const visible=edge()
    check(visible-base>12,'missing aura '+base+' -> '+visible)
    const effect=({3:'Stun',6:'Recovery',7:'Shield',8:'Ignition'})[a.id]
    if(effect){
      const mesh=layer.getObjectByName(effect)
      check(layer.visible&&mesh.visible&&mesh.count>0,effect)
    }else check(!layer.visible,'stale team effect')
    const s=g.skillStats
    if(a.id===1){
      check(s.blocks===1&&s.impact?.angle===0&&g.p.hp===g.p.max,'projectile not blocked')
      g.cast()
      check(g.skillStats===s,'double activation')
    }
    if(a.id===3)check(s.hits===1,'pulse count')
    if(a.id===5)check(s.healed===40,'self heal')
    if(a.id===6)check(s.healed===54,'squad heal')
    if(a.id===9)check(s.healed===2,'regeneration')
    g.bots.length=0
    step(a.duration*60-24)
    render(.05)
    check(!g.p.active&&!g.skillStats&&!layer.visible,'stale status')
    check(Math.abs(edge()-base)<1,'aura after expiry')
    if(a.id===1){
      g.hurt(14)
      check(g.p.hp===g.p.max-14,'immune after expiry')
    }
    g.reset(a)
    g.cast()
    g.reset(a)
    check(g.skillStats===null&&!layer.visible,'restart during ability')
  }finally{
    g.reset(a)
  }
}
