// Run after node build.mjs --qa. Three isolated pages use the real relay.
// Position the actors with QA state. All abilities, links and room actions
// run via the game controls, without intercepting the WebSocket stream.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {createRelay} from '../server.mjs'

const html=await readFile(new URL('./qa.html',import.meta.url))
const relay=createRelay()
relay.server.removeAllListeners('request')
relay.server.on('request',(_,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html)})
const errors=[]
let browser,url,pages=[],stage='launch'
async function open(role){
  const page=await browser.newPage({viewport:{width:900,height:560}})
  page.setDefaultTimeout(30000)
  page.on('pageerror',err=>errors.push(err.stack||err.message))
  await page.addInitScript(()=>{
    HTMLCanvasElement.prototype.requestPointerLock=()=>Promise.reject(new DOMException('test sandbox'))
  })
  await page.goto(url)
  await page.waitForSelector('#start:enabled')
  await page.click('#sound')
  await page.locator('#roster .agent').nth(role).click()
  await page.click('#online')
  return page
}
const each=fn=>Promise.all(pages.map(fn))
const waitAll=(fn,arg)=>each(page=>page.waitForFunction(fn,arg))
const ratings=()=>each(page=>page.evaluate(()=>{
  const {team}=testGame.g
  return Object.fromEntries(team.map(u=>[u.name,[u.stats.power,u.stats.speed,u.stats.mind]]))
}))
async function start(host){
  await host.click('#lobbyStart')
  await waitAll(n=>testGame.mode==='play'&&testGame.g?.team.length===n&&testGame.g.lab,pages.length)
  const names=await each(page=>page.evaluate(()=>testGame.g.p.name))
  assert.deepEqual(names,['DeepSeek','Kimi','MiniMax'].slice(0,pages.length))
  for(const roster of await each(page=>page.evaluate(()=>testGame.g.team.map(u=>u.name).sort()))){
    assert.deepEqual(roster,[...names].sort())
  }
}
try{
  await new Promise((resolve,reject)=>{
    relay.server.once('error',reject)
    relay.server.listen(0,'127.0.0.1',resolve)
  })
  url='http://127.0.0.1:'+relay.server.address().port+'/'
  browser=await chromium.launch({channel:'chrome',headless:true,args:[
    '--enable-unsafe-swiftshader','--disable-background-timer-throttling',
    '--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows'
  ]})
  pages=await Promise.all([0,2,4].map(open))
  const [host,kimi,mini]=pages
  stage='three-player lobby'
  await host.click('#lobbyCreate')
  await host.waitForSelector('#lobbyRoomCode:visible')
  const code=await host.innerText('#lobbyRoomCode')
  for(const page of [kimi,mini]){
    await page.fill('#lobbyCode',code)
    await page.click('#lobbyJoin')
    await page.waitForSelector('#lobbyRoom:visible')
  }
  await start(host)
  const [base,...others]=await ratings()
  for(const row of others)assert.deepEqual(row,base)
  console.log('Trio: three unique agents in the shared lab')

  stage='Kimi distils MiniMax'
  await host.evaluate(()=>{
    const {g}=testGame
    for(const b of g.bots)b.stun=120
    Object.assign(g.team[1],{x:0,z:7})
    Object.assign(g.team[2],{x:0,z:3})
  })
  await kimi.evaluate(()=>{Object.assign(testGame.g.p,{yaw:0,pitch:-.068})})
  await kimi.waitForFunction(()=>testGame.g.drainAim?.name==='MiniMax')
  await kimi.keyboard.down('t')
  try{
    await waitAll(()=>testGame.g.team.find(a=>a.name==='Kimi').link?.target.name==='MiniMax')
    await waitAll(()=>{
      const {team}=testGame.g
      return team.find(a=>a.name==='Kimi').stacks===1&&team.find(a=>a.name==='MiniMax').glitched
    })
  }finally{await kimi.keyboard.up('t')}
  const gain=[10,6,12]
  const shifted={
    DeepSeek:base.DeepSeek,
    Kimi:base.Kimi.map((v,i)=>v+gain[i]),
    MiniMax:base.MiniMax.map((v,i)=>v-gain[i])
  }
  for(const row of await ratings())assert.deepEqual(row,shifted)
  stage='cluster healing and permanent rating changes'
  await host.evaluate(()=>{
    const {g}=testGame,target=g.team[2]
    g.hurt(55,target,g.bots[0])
    Object.assign(target,{x:g.homes[0].x,z:g.homes[0].z+1.5})
  })
  await mini.waitForFunction(()=>testGame.g.p.training&&testGame.g.p.hp<testGame.g.p.max)
  await waitAll(()=>{
    const target=testGame.g.team.find(a=>a.name==='MiniMax')
    return !target.glitched&&!target.training&&target.hp===target.max&&target.stacks===-1
  })
  for(const row of await ratings())assert.deepEqual(row,shifted)
  console.log('Trio: guest-to-guest distillation, HP, cleanse and conserved ratings OK')

  stage='MiniMax quantization'
  await mini.keyboard.press('c')
  await waitAll(()=>{
    const u=testGame.g.team.find(a=>a.name==='MiniMax')
    return u.special>0&&Math.abs(u.scale-.6)<.01
  })
  assert.ok(await mini.evaluate(()=>testGame.g.quantized&&testGame.g.cam.position.y<1.1))
  stage='Kimi cloak and context compression'
  await host.evaluate(()=>{
    const {g}=testGame,b=g.bots[0]
    Object.assign(b,{x:0,z:1,stun:0,cd:100,speed:.01})
    g.nextDrain=[Infinity,Infinity]
    g.scanAt=0
  })
  await host.waitForFunction(()=>testGame.g.bots[0].target===testGame.g.team[1])
  await kimi.keyboard.press('f')
  await waitAll(()=>testGame.g.team.find(a=>a.name==='Kimi').active>0)
  const before=await host.evaluate(()=>{
    const {g}=testGame,k=g.team[1],guard=g.bots[0],V=g.cam.position.constructor
    if(guard.target===k)throw Error('Kimi remained locked while invisible')
    g.fx.bolt(new V(k.x,1.2,k.z-2),new V(0,0,1),'#ff774f',20,10,4,guard)
    Object.assign(g.team[2],{x:1,z:4})
    g.scanAt=0
    return {hp:k.hp,t:g.t}
  })
  await host.waitForFunction(t=>{
    const {g}=testGame
    return g.t>t+.3&&g.bots[0].target===g.team[2]
  },before.t)
  assert.equal(await host.evaluate(()=>testGame.g.team[1].hp),before.hp)
  await kimi.keyboard.press('c')
  await waitAll(()=>testGame.g.amnesiaUntil>testGame.g.t)
  await host.waitForFunction(()=>{
    const {g}=testGame
    return g.amnesiaUntil>g.t&&g.bots.every(b=>!b.target&&!b.burst&&!b.aggro)
  })
  await host.waitForFunction(()=>{
    const {g}=testGame
    return !(g.amnesiaUntil>g.t)&&g.bots[0].target===g.team[2]
  })
  console.log('Trio: quantization, invisibility, bullet immunity, threat reset and reacquisition OK')

  stage='guest disconnect and host respawn'
  await host.evaluate(()=>{testGame.g.bots[0].stun=120})
  await mini.close()
  pages=[host,kimi]
  await waitAll(()=>testGame.g.team.some(u=>u.name==='MiniMax'&&u.disconnected&&!u.hp))
  const downAt=await host.evaluate(()=>{
    const {g}=testGame
    g.hurt(999,g.p,g.bots[0])
    return g.t
  })
  await host.waitForSelector('#revive:visible')
  await waitAll(()=>testGame.mode==='play'&&testGame.g.team.some(u=>u.name==='DeepSeek'&&!u.hp))
  await waitAll(()=>{
    const u=testGame.g.team.find(u=>u.name==='DeepSeek')
    return u.hp===u.max&&u.z>12&&Math.abs(u.x)<10
  })
  assert.ok(await host.evaluate(t=>testGame.g.t>=t+5.95,downAt))
  assert.ok(await host.evaluate(()=>testGame.g.team[2].disconnected&&!testGame.g.team[2].hp))
  console.log('Trio: disconnected player stayed out while host respawned after 6 s')

  stage='wipe, replay, room closure'
  await host.waitForFunction(()=>!testGame.g.p.inv&&!testGame.g.team[1].active)
  await host.evaluate(()=>{
    const {g}=testGame
    for(const u of g.team)if(u.hp)g.hurt(999,u,g.bots[0])
  })
  await waitAll(()=>testGame.mode==='lose'&&testGame.g.team.every(u=>!u.hp))
  assert.ok(await kimi.isDisabled('#resume'))
  await host.click('#resume')
  await each(page=>page.waitForSelector('#lobbyRoom:visible'))
  await start(host)
  for(const row of await ratings())assert.deepEqual(row,{DeepSeek:base.DeepSeek,Kimi:base.Kimi})
  await host.click('#pause')
  await host.click('#menu')
  await kimi.waitForSelector('#lobbyStatus.warning')
  assert.match(await kimi.innerText('#lobbyStatus'),/房主.*解散/)
  await kimi.fill('#lobbyCode',code)
  await kimi.click('#lobbyJoin')
  await kimi.waitForFunction(()=>document.getElementById('lobbyStatus').textContent.includes('房间不存在'))
  assert.deepEqual(errors,[])
  console.log('Trio: wipe, replay with two players, host exit and room removal OK')
}catch(error){
  console.error('Trio failure during '+stage,errors.slice(0,2))
  for(const page of pages)if(!page.isClosed()){
    console.error(await page.evaluate(()=>{
      const {g,mode}=testGame
      return {mode,t:g?.t,aim:g?.drainAim?.name,guard:g?.bots[0].target?.name,amnesia:g?.amnesiaUntil,
        team:g?.team.map(({name,x,z,hp,active,special,glitched,stacks,disconnected})=>({name,x,z,hp,active,special,glitched,stacks,disconnected}))}
    }).catch(e=>e.message))
  }
  throw error
}finally{
  await browser?.close()
  await relay.close()
}
