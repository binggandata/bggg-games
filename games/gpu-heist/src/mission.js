import {initVault} from './vault.js'
import * as T from 'three'
import {dist} from './data.js'
import {createGPU} from './machines.js'
const lift={x:0,z:24}
function terminal(scene,x,id){
  const root=new T.Group()
  root.position.set(x,1.5,4)
  scene.add(root)
  const part=(y,w,h,d,color)=>{
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshLambertMaterial({color}))
    mesh.position.y=y;root.add(mesh)
  }
  part(-.6,.81,.16,.5,0x364355);part(-.46,.24,.31,.16,0x50616b);part(.04,1.31,.84,.18,0x20252e)
  function display(ok){
    const c=document.createElement('canvas');c.width=512;c.height=288
    const ctx=c.getContext('2d')
    const color=ok?'#adff31':id==='A'?'#ffc450':'#7ffaff'
    ctx.fillStyle='#101923';ctx.fillRect(0,0,512,288)
    ctx.strokeStyle=color;ctx.lineWidth=6;ctx.strokeRect(4,4,504,280)
    ctx.fillStyle=color;ctx.font='bold 164px Arial';ctx.fillText(id,38,197)
    ctx.font='900 31px Arial';ctx.fillText(ok?'AUTHORIZED':'ACCESS KEY',195,103)
    ctx.font='bold 54px sans-serif';ctx.fillStyle='#fff';ctx.fillText(ok?'已授权':'请求授权',194,181)
    ctx.fillStyle=color
    for(let i=0;i<26;i++)ctx.fillRect(41+i*16.82,222,10,18)
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
    return new T.MeshBasicMaterial({map:tex})
  }
  const screens=[],materials=[display(false),display(true)]
  const plane=new T.PlaneGeometry(1.23,.738)
  for(const s of [-1,1]){
    const panel=new T.Mesh(plane,materials[0])
    panel.position.set(0,.04,s*.094)
    if(s<0)panel.rotation.y=Math.PI
    screens.push(panel);root.add(panel)
  }
  return {x,z:4,done:false,set(value){this.done=value;for(const screen of screens)screen.material=materials[+value]}}
}

export function stations(scene){
  return [[-80,-40],[80,-40],[0,-23]].map(([x,z],i)=>{
    const model=createGPU(),id='ABC'[i]
    scene.add(model.root)
    const auth=i<2?terminal(scene,Math.sign(x)*14,id):null
    return {x,z,id,model,auth}
  })
}
export function resetMission(g){
  for(const c of g.cards){
    c.taken=false;c.model.root.visible=true
    c.auth?.set(false)
  }
  g.routeGoal=null;g.trail=[];g.progress=0;g.reading=null
  g.nextRoute=0;g.nextFlow=0
  mission(g,0,false,false)
}
// Each browser computes its own route. Only the host performs interactions.
export function guide(g){
  g.zone=g.hq.zones(g.p.x,g.p.z)
  for(const [i,c] of g.cards.entries()){
    c.model.root.visible=!c.taken
    if(c.taken)continue
    c.model.root.position.set(c.x,1.56+Math.sin(g.t*2.45+i)*.096,c.z)
    c.model.root.rotation.y=g.t*.71+i*.32
    c.model.update(g.t)
  }
  for(const m of g.meds){
    m.root.visible=!m.taken
    if(!m.taken)m.root.rotation.y=g.t*1.3
  }
  const targets=g.cards.slice(0,2).filter(c=>!c.taken)
  let goal,task
  if(!targets.length){
    if(g.count===3){goal=lift;task='返回电梯撤离'}
    // Route to the vault, never to the moving mech behind cover.
    else if(g.boss?.hp){goal=g.cards[2];task='击毁黑夹克'}
    else{goal=g.cards[2];task='读取 C 区显卡'}
  }else{
    // An authorized station takes priority, but either route is playable first.
    const cost=c=>dist(g.p,c.auth.done?c:c.auth)+(c.auth.done?0:50)
    const next=targets.sort((a,b)=>cost(a)-cost(b))[0]
    goal=next.auth.done?next:next.auth
    task=next.auth.done?'深入 '+next.id+' 区取卡':targets.length===2?'激活 A 或 B 终端':'激活 '+next.id+' 区终端'
  }
  if(g.lab&&g.p.glitched){
    goal=g.homes[0];task=g.p.training?'集群训练中':'失智 · 返回我方集群'
  }
  g.task=task
  // Share the pursuit field with the radar. The route begins at the player.
  if(g.routeGoal!==goal||g.nextRoute<=g.t){
    g.phys.flow(g.p)
    g.nextFlow=g.nextRoute=g.t+.25
    g.routeGoal=goal
    g.trail=g.phys.route(goal).reverse()
  }
  if(g.trail.length)g.trail[0]={x:g.p.x,z:g.p.z}
}

function announce(g,actor,personal,shared,seconds){
  actor.note(personal,seconds)
  if(actor!==g)g.note(shared,seconds)
  for(const ctx of g.remotePlayers||[])if(ctx!==actor)ctx.note(shared,seconds)
}

function collect(g,actor,c){
  const {p}=actor
  g.count++;c.taken=true;c.model.root.visible=false
  // A later player can finish a read ahead of one processed earlier in this
  // same tick. Clear only that card's stale progress before publishing.
  if(g.remotePlayers)for(const ctx of [g,...g.remotePlayers]){
    if(ctx.reading===c){ctx.reading=null;ctx.progress=0;ctx.prompt=''}
  }
  g.fx.burst(c.model.root.position,'#baff42',20)
  p.hp=Math.min(p.max,p.hp+25)
  const supply=c.auth&&p.bombs<3
  if(supply)p.bombs++
  actor.sound('gpu')
  const bonus=supply?'  ·  炸弹 +1':''
  if(g.count===2){
    const b=g.boss=g.pool.at(-1)
    initVault(b)
    g.bots.push(b);b.model.root.visible=true;g.sound('alarm')
    const msg='双卡到手  ·  核心展厅机甲启动'
    announce(g,actor,msg+bonus,msg,3)
  }else if(g.count===3){
    const msg='显卡已集齐  ·  返回蓝色电梯撤离'
    announce(g,actor,msg,msg,3)
    for(const b of g.bots)if(!b.boss&&!b.hacked&&!(g.amnesiaUntil>g.t))b.aggro=16
  }else announce(g,actor,'显卡 '+c.id+' 已到手  ·  生命补给'+bonus,p.name+' 取得了 '+c.id+' 区显卡',2)
}

// Terminal access and collected cards belong to the whole squad. Each
// player must hold for two uninterrupted seconds on their own controller.
function interact(g,actor,dt,press,held){
  const {p}=actor
  actor.prompt=''
  if(!p.hp){actor.progress=0;actor.reading=null;return}
  if(p.glitched||p.link)press=held=false
  let reading=null
  for(const c of g.cards){
    if(c.taken)continue
    const a=c.auth
    if(a&&!a.done&&dist(a,p)<=2.4){
      if(press||held){
        a.set(true);actor.sound('auth')
        const msg=c.id+' 区已授权  ·  前往'+(c.id==='B'?'液冷机房':'晶圆铸造厂')
        announce(g,actor,msg,msg,2.8)
      }else actor.prompt='激活 '+c.id+' 区终端'
    }
    if(dist(c,p)>2.4)continue
    if(a&&!a.done||!a&&(!g.boss||g.boss.hp>0)){
      if(!(actor.toastUntil>g.t))actor.note(a?'先激活 '+c.id+' 区授权终端':g.boss?'先击毁黑夹克机甲':'先取得 A、B 两张显卡',1)
      continue
    }
    actor.prompt='读取显卡 '+c.id
    if(!held)continue
    reading=c
    if(actor.reading!==c){actor.progress=0;actor.sound('read')}
    actor.progress+=dt/2
    if(actor.progress>=1-1e-8){
      collect(g,actor,c);actor.prompt='';reading=null
    }
  }
  if(!reading)actor.progress=0
  actor.reading=reading
  for(const m of g.meds){
    if(!m.taken&&p.hp<p.max&&dist(p,m)<1.45){
      m.taken=true;m.root.visible=false;p.hp=Math.min(p.max,p.hp+46)
      actor.sound('heal');actor.note('拾取急救箱  ·  恢复生命',1.2)
    }
  }
}

function extracted(actor){
  return actor.p.hp>0&&dist(actor.p,lift)<=2.16
}
export function mission(g,dt,press,held){
  interact(g,g,dt,press,held)
  for(const actor of g.remotePlayers||[]){
    const {p}=actor
    actor.zone=g.hq.zones(p.x,p.z)
    interact(g,actor,dt,p.take,p.hold)
    p.take=false
  }
  guide(g)
  if(g.count===3&&(extracted(g)||g.remotePlayers?.some(extracted)))g.end(true)
}
