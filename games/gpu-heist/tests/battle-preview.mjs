import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {mkdirSync,unlinkSync} from 'node:fs'
import {execFileSync} from 'node:child_process'

const qa='tests/qa.html'
execFileSync(process.execPath,['build.mjs','--qa'])
mkdirSync('preview',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1440,height:810},offline:true})
  page.on('pageerror',e=>{throw e})
  const shot=async name=>page.screenshot({path:'preview/'+name+'.jpg',quality:94})
  await page.goto(pathToFileURL(qa).href)
  await page.click('#start')
  await page.waitForSelector('#world')
  await page.evaluate(()=>{window.requestAnimationFrame=()=>0})
  await page.waitForTimeout(180)
  // Set up a real guard in the player's field of view, then score a kill.
  await page.evaluate(()=>{
    const {g,input,render}=testGame
    g.reset(g.agent);g.gear.mute(true);g.staging=false
    Object.assign(g.p,{x:-19.75,z:6.15,yaw:Math.PI/2,pitch:-.047})
    g.cards[0].auth.set(true)
    Object.assign(g.bots[0],{x:-24.95,z:6.15})
    for(let i=0;i<4;i++)g.tick(1/60,input)
    render(.03)
  })
  await page.waitForSelector('#radio[data-kind=greet]')
  await shot('遭遇喊话')
  await page.evaluate(()=>{
    const {g,render}=testGame
    g.hitBot(g.bots[0],500,false)
    render(.016)
  })
  await page.waitForSelector('#radio[data-kind=death]')
  await shot('阵亡台词')
  // Exterior views use the regular arena and security posts. Place the
  // camera at each entrance and let the squad acquire visible targets.
  for(const [name,x,z,turn] of [
    ['西区光刻车间',-62,-17.6,1],['东区超算中心',61,-17.6,-1],
    ['显卡保管区',80,-30,0],['北环快线',66,-38.5,1],['南区货运港',41,38,-1]
  ]){
    console.log(name,await page.evaluate(({x,z,turn})=>{
      const {g,input,render}=testGame
      g.reset(g.agent);g.gear.mute(true)
      Object.assign(g.p,{x,z,yaw:turn*Math.PI/2,pitch:.044})
      g.cards[0].auth.set(true);g.cards[1].auth.set(true)
      for(let n=0;n<18;n++)g.tick(1/60,input)
      for(let n=0;n<4;n++)render(.065)
      return [g.zone,g.p.y,g.bots.filter(b=>b.visible&&b.seen).length]
    },{x,z,turn}))
    await shot(name)
  }
  // Refresh the original mission views with the new map and HUD.
  for(const [name,x,z,yaw,pitch] of [
    ['授权终端',-14,6.2,0,-.12],['晶圆铸造厂',-18,6,Math.PI/2,.08],
    ['液冷机房',18,6,-Math.PI/2,.08],['显卡读取',80,-37.92,0,-.022],
    ['投弹破门',-27,6,Math.PI/2,0],['爆破突入',-27,6,Math.PI/2,0],
    ['远程命中',-16,-38.5,Math.PI/2,0],['爆头反馈',-19.75,6.15,Math.PI/2,0],
    ['小队协作',-8.25,13.8,-.17,.018]
  ]){
    await page.evaluate(({name,x,z,yaw,pitch})=>{
      const {g,input,render}=testGame
      g.reset(g.agent)
      input.keys.clear()
      Object.assign(g.p,{x,z,yaw,pitch})
      g.staging=false
      let frames=5
      if(name==='显卡读取'){
        g.cards[1].auth.set(true)
        input.keys.add('KeyE')
        frames=62
      }else if(name==='投弹破门'||name==='爆破突入'){
        g.cards[0].auth.set(true)
        for(const b of g.bots)if(Math.abs(b.x+30)<12&&Math.abs(b.z-6)<10)b.z=-19
        g.aimBomb()
        if(name==='爆破突入'){g.throwBomb();frames=42}
        else frames=17
      }else if(name==='远程命中'||name==='爆头反馈'){
        const b=g.bots[0]
        const d=name==='远程命中'?60:6
        Object.assign(b,{x:x-d,z})
        b.model.root.position.set(b.x,0,b.z)
        g.p.ads=1
        g.p.pitch=Math.atan2((d>10?1.18:1.635)-1.58,d)
        g.camera()
        g.shoot(false);frames=6
      }else if(name==='小队协作')frames=127
      for(let n=0;n<frames;n++)g.tick(1/60,input)
      input.keys.clear()
      for(let n=0;n<4;n++)render(.065)
      if(name==='显卡读取'&&!g.progress)throw Error('reading')
      if(name==='爆破突入'&&!g.hq.gates[0].open)throw Error('gate')
      if(name==='远程命中'&&!g.lastHit)throw Error('range')
      if(name==='爆头反馈'&&!g.lastHit?.head)throw Error('head')
    },{name,x,z,yaw,pitch})
    await shot(name)
  }
  for(const rage of [false,true]){
    await page.evaluate(rage=>{
      const {g,input,render}=testGame
      g.reset(g.agent)
      for(const b of [...g.bots,...g.allies]){b.hp=0;b.model.root.visible=false}
      const [a,b]=g.cards
      g.count=1;a.taken=true;a.model.root.visible=false;b.auth.set(true)
      Object.assign(g.p,{x:b.x,z:b.z+1.5})
      g.progress=2;g.reading=b
      input.keys.add('KeyE');g.tick(1/60,input);input.keys.clear()
      const mech=g.boss
      mech.rage=rage;mech.hp=rage?680:mech.max
      Object.assign(g.p,{x:0,z:-6.5,pitch:.058})
      g.staging=false;g.toast=''
      window.untilPhase=(phase,left)=>{
        const v=mech.vault
        for(let j=0;j<250&&(v.phase!==phase||v.left>left);j++){
          g.p.yaw=Math.atan2(g.p.x-mech.x,g.p.z-mech.z)
          g.tick(1/60,input)
        }
        if(v.phase!==phase)throw Error('missed phase '+phase)
        for(let j=0;j<4;j++)render(.05)
      }
      untilPhase('charge',.85)
    },rage)
    await shot(rage?'超频三路重炮':'重炮预警')
    if(!rage){
      await page.evaluate(()=>{
        testGame.input.keys.add('KeyD')
        for(let i=0;i<22;i++)testGame.g.tick(1/60,testGame.input)
        testGame.input.keys.clear()
        untilPhase('beam',.13)
      })
      await shot('闪避重炮')
      await page.evaluate(()=>untilPhase('vent',1.85))
      await shot('机甲散热')
    }
  }
  await page.evaluate(()=>{
    const {g,input,render}=testGame
    g.reset(g.agent)
    for(const u of [...g.bots,...g.allies]){u.hp=0;u.model.root.visible=false}
    const b=g.bots[0];Object.assign(b,{x:0,z:16,hp:b.max,cd:.72})
    b.model.root.visible=true;g.staging=false
    g.hitBot(b,24,false)
    for(let i=0;i<65;i++)g.tick(1/60,input)
    if(!g.lastCritical?.head)throw Error('expected a head hit')
    for(let i=0;i<4;i++)render(.04)
  })
  await shot('头部中弹')
}finally{
  await browser.close()
  unlinkSync(qa)
}
