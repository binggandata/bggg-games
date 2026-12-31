// Read the live HUD and map draw calls, not just a visibility flag. Each
// frame intentionally carries stale AI sighting flags and a teammate report.
export function checkVisibility(){
  const {g,input,render}=window.testGame
  const {agent,lab,squadSize}=g
  const check=(ok,msg)=>{if(!ok)throw Error('Visibility: '+msg)}
  check(agent.id===0,'select DeepSeek')
  const hud=document.getElementById('hud').getContext('2d')
  const map=document.getElementById('tactics').getContext('2d')
  const texts=[],pins=[]
  let dots=0,ghosts=0
  const {fillText,fill}=hud,{arc,strokeRect}=map
  const held=input.keys.has('Tab')
  g.reset(agent,true,1)
  const {p}=g,b=g.bots[0],root=b.model.root
  g.bots=[b]
  function place(px,pz,x,z,offset=0){
    Object.assign(p,{x:px,z:pz,yaw:Math.atan2(px-x,pz-z)+offset,pitch:0,ads:0,kick:0})
    Object.assign(b,{x,z,visible:true,seen:true,spot:{x,z,at:g.t}})
    root.position.set(x,0,z)
    root.rotation.y=-Math.PI/2
    b.model.update(0)
    g.camera()
  }
  function draw(){
    texts.length=pins.length=dots=ghosts=0
    g.t+=.18
    render(0)
  }
  const named=()=>texts.some(s=>s.includes(b.name))
  const hp=()=>texts.includes(Math.ceil(b.hp)+' HP')
  const hidden=label=>{
    check(!named()&&!hp(),label+' identity or live HP')
    check(!dots&&!pins.length,label+' radar or tactical map')
  }
  try{
    hud.fillText=function(s,...args){texts.push(String(s));return fillText.call(this,s,...args)}
    hud.fill=function(...args){if(this.fillStyle==='#ff5b42')dots++;return fill.apply(this,args)}
    map.arc=function(x,z,r,...args){
      if(r===1.37||r===1.3||r===2.2)pins.push([x,z])
      return arc.call(this,x,z,r,...args)
    }
    map.strokeRect=function(x,z,w,h){if(w===3.8&&h===3.8)ghosts++;return strokeRect.call(this,x,z,w,h)}
    input.keys.add('Tab')
    place(0,15,0,6)
    g.drainAim=b
    draw()
    check(g.staging&&!g.aimTarget,'start behind the reception wall')
    hidden('staging')
    g.drainAim=null
    g.staging=false
    place(-4,-5.5,4,-5.5,.19)
    draw()
    check(!g.aimTarget&&named()&&dots&&pins.length===1,'close, in view, off crosshair')
    place(-4,-5.5,4,-5.5,Math.PI)
    draw()
    hidden('behind camera')
    // Lower only the current view behind a real 1.3m supply crate. The
    // combat visibility cache deliberately continues claiming clear LOS.
    place(3.4,18,9,18)
    draw()
    check(g.aimTarget===b&&named()&&hp(),'standing above crate')
    g.cam.position.y=.96;g.cam.updateMatrixWorld()
    draw()
    hidden('crouched behind crate')
    place(-30,-5.5,30,-5.5,.09)
    draw()
    hidden('distant passive contact')
    place(-30,-5.5,30,-5.5)
    draw()
    check(g.aimTarget===b&&!named()&&hp()&&texts.includes('60 m'),'distant anonymous aim')
    g.shoot(false)
    const damage='−'+Math.round(g.lastHit.damage)
    draw()
    check(!named()&&hp()&&texts.includes(damage),'distant shot feedback')
    place(-30,-5.5,30,-5.5,.09)
    draw()
    hidden('distant shot lost focus')
    check(texts.includes(damage),'damage number disappeared with aim')
    place(0,15,0,6)
    g.lastCritical=g.lastWound={at:g.t,head:true,damage:14,from:b.name,angle:0}
    draw()
    hidden('previous hit moved into cover')
    check(texts.includes('头部中弹')&&texts.includes('−14'),'incoming damage feedback')
    g.lastWound=g.lastCritical=null
    g.cast()
    draw()
    check(g.active(0)&&named()&&texts.some(s=>s.includes('遮挡'))&&dots&&pins.length===1,'scan through cover')
    p.active=0
    g.echoes=[{x:b.x+2,z:b.z,until:g.t+.25}]
    draw()
    hidden('scan expired')
    check(ghosts>0,'distillation snapshot missing')
    draw()
    check(!ghosts,'distillation snapshot remained after expiry')
    place(-7,-5.5,7,-5.5,.2)
    draw()
    check(!named()&&!hp()&&dots&&pins.length===1,'mid-range anonymous contact')
    // Both guards and sighting flags stay unchanged across a real gate breach.
    place(-29,6,-35,6)
    draw()
    hidden('closed gate')
    g.hq.gates[0].set(true)
    g.rebuildRoutes()
    draw()
    check(g.aimTarget===b&&named()&&hp()&&dots&&pins.length===1,'breached gate did not restore visibility')
    // The vault objective may guide the player to C, but it must not
    // continuously redirect the route and marker to a moving boss.
    const [aCard,bCard,cCard]=g.cards
    b.hp=0
    g.count=1;aCard.taken=true;bCard.auth.set(true)
    g.reading=bCard;g.progress=.999
    Object.assign(p,{x:bCard.x,z:bCard.z+1.5})
    g.tick(1/60,{keys:new Set(['KeyE']),stick:{x:0,y:0},touch:false})
    check(g.boss?.hp&&g.routeGoal===cCard,'vault navigation follows boss')
    Object.assign(g.boss,{seen:true,visible:true})
    draw()
    check(!pins.length&&texts.includes('金库')&&!texts.includes('机甲'),'vault marker exposed a hidden mech')
    return 'Visibility: sight, cover, staging, maps, distance, impact, scan, distillation, breach and vault OK'
  }finally{
    hud.fillText=fillText;hud.fill=fill;map.arc=arc;map.strokeRect=strokeRect
    if(!held)input.keys.delete('Tab')
    g.reset(agent,lab,squadSize)
    render(0)
  }
}
