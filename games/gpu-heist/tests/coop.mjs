// Run after node build.mjs --qa. Two browser contexts use the production lobby
// and WebSocket relay. Only the HTML document comes from the QA build.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {createRelay} from '../server.mjs'

const html=await readFile(new URL('./qa.html',import.meta.url))
const relay=createRelay()
// Serve the instrumented build on the test-only listener. Network interception
// can alter WebSocket upgrade headers in Chromium.
relay.server.removeAllListeners('request')
relay.server.on('request',(_,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html)})
const errors=[]
let browser,url,host,guest,stage='startup'
async function player(){
  const page=await browser.newPage({viewport:{width:960,height:600}})
  page.setDefaultTimeout(20000)
  page.on('pageerror',err=>errors.push(err.stack||err.message))
  page.on('console',msg=>{if(msg.type()==='error')console.error(msg.text().slice(0,180))})
  await page.addInitScript(()=>{
    HTMLCanvasElement.prototype.requestPointerLock=()=>Promise.reject(new DOMException('test sandbox'))
  })
  await page.goto(url)
  await page.waitForSelector('#start:enabled')
  await page.click('#sound')
  return page
}
const both=fn=>Promise.all([host,guest].map(fn))
async function hold(pages,key,until){
  await Promise.all(pages.map(p=>p.keyboard.down(key)))
  try{await until()}
  finally{await Promise.all(pages.map(p=>p.keyboard.up(key)))}
}
async function start(){
  await host.click('#lobbyStart')
  await both(page=>page.waitForFunction(()=>testGame.mode==='play'&&testGame.g?.coopRoster?.length===1))
  const lineups=await both(page=>page.evaluate(()=>{
    const {g}=testGame
    return [g.agent.name,...g.coopRoster,g.lab,g.count,Boolean(g.boss),g.p.hp===g.p.max]
  }))
  assert.deepEqual(lineups,[
    ['DeepSeek','百川',true,0,false,true],
    ['百川','DeepSeek',true,0,false,true]
  ])
}
async function positionBoth(target){
  // Skip long walks, but keep movement, reading, damage, revive timers
  // and victory detection under the actual host simulation.
  await host.evaluate(target=>{
    const {g}=testGame
    for(const [i,player] of g.team.entries()){
      const card=g.cards[i],point=target==='auth'?card.auth:card
      Object.assign(player,{x:point.x,y:0,z:point.z+1.5,vy:0,vx:0,vz:0})
    }
  },target)
  await guest.waitForFunction(target=>{
    const {g}=testGame,b=g.cards[1],spot=target==='auth'?b.auth:b
    return Math.hypot(spot.x-g.p.x,spot.z-g.p.z)<2.4
  },target)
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
  const players=await Promise.all([player(),player()])
  host=players[0];guest=players[1]
  stage='room and exclusive roles'
  await guest.click('#classic')
  await both(page=>page.click('#online'))
  await host.click('#lobbyCreate')
  await host.waitForSelector('#lobbyRoomCode:visible')
  const code=await host.innerText('#lobbyRoomCode')
  assert.match(code,/^[A-HJ-NP-Z]{6}$/)
  assert.ok(await host.isDisabled('#lobbyStart'))
  await guest.fill('#lobbyCode',code.toLowerCase())
  await guest.press('#lobbyCode','Enter')
  await guest.waitForSelector('#lobbyRoles [data-role="0"]:disabled')
  assert.ok(await guest.isDisabled('#lobbyStart'))
  await guest.click('#lobbyRoles [data-role="9"]')
  await host.waitForSelector('#lobbyRoles [data-role="9"]:disabled')
  await start()
  console.log('Co-op: connected, unique roles and shared mode OK')

  stage='guest movement'
  const z=await host.evaluate(()=>{
    const {g}=testGame
    for(const b of g.bots)b.stun=120
    return g.team[1].z
  })
  await hold([guest],'w',()=>Promise.all([
    host.waitForFunction(z=>testGame.g.team[1].z<z-.25,z),
    guest.waitForFunction(z=>testGame.g.p.z<z-.25,z)
  ]))
  stage='guest fire'
  await guest.evaluate(()=>{Object.assign(testGame.g.p,{yaw:0,pitch:0})})
  await host.evaluate(()=>{
    const {g}=testGame,partner=g.team[1],guard=g.bots[0]
    Object.assign(partner,{x:0,z:7,y:0,vy:0})
    Object.assign(guard,{x:0,z:3,stun:120})
    guard.model.root.position.set(guard.x,0,guard.z)
  })
  await guest.waitForFunction(()=>testGame.g.aimTarget===testGame.g.bots[0])
  await hold([guest],'j',()=>host.waitForFunction(()=>{
    const b=testGame.g.bots[0]
    return b.hp<b.max
  }))
  await guest.waitForFunction(()=>{
    const {p,bots}=testGame.g
    return bots[0].hp<bots[0].max&&p.ammo[0]<30
  })
  // Allow the release packet to reach the host before comparing the two
  // health values, including on low frame rate software WebGL.
  const released=await host.evaluate(()=>testGame.g.t)
  await host.waitForFunction(t=>testGame.g.t>t+.4,released)
  const hp=await host.evaluate(()=>testGame.g.bots[0].hp)
  await guest.waitForFunction(hp=>Math.abs(testGame.g.bots[0].hp-hp)<.1,hp)
  assert.equal(await host.evaluate(()=>testGame.g.p.ammo[0]),30)
  stage='guest skills'
  await guest.keyboard.press('f')
  await guest.keyboard.press('c')
  await host.waitForFunction(()=>{
    const u=testGame.g.team[1]
    return u.active>0&&u.special>0
  })
  await guest.waitForFunction(()=>testGame.g.p.active>0&&testGame.g.p.special>0)
  assert.ok(await host.evaluate(()=>!testGame.g.p.active&&!testGame.g.p.special))
  console.log('Co-op: guest movement, weapon damage and independent F/C OK')

  stage='knockdown and six-second respawn'
  const downAt=await host.evaluate(()=>{
    const {g}=testGame
    g.hurt(999,g.team[1],g.bots[0])
    return g.t
  })
  await both(page=>page.waitForFunction(()=>testGame.g.team.some(u=>u.name==='百川'&&u.hp===0)))
  await host.waitForFunction(t=>testGame.g.t>=t+5,downAt,{timeout:60000})
  assert.ok(await guest.evaluate(()=>testGame.mode==='play'&&!testGame.g.p.hp))
  await host.waitForFunction(()=>testGame.g.team[1].hp>0,null,{timeout:60000})
  assert.ok(await host.evaluate(t=>testGame.g.t>=t+5.95,downAt),'guest revived too early')
  await guest.waitForFunction(()=>{
    const {p}=testGame.g
    return p.hp===p.max&&Math.abs(p.x)<10&&p.z>12
  })
  console.log('Co-op: downed guest respawned at base OK')

  stage='simultaneous A/B authorization'
  await positionBoth('auth')
  await hold([host,guest],'e',()=>both(page=>page.waitForFunction(()=>{
    const [a,b]=testGame.g.cards
    return a.auth.done&&b.auth.done
  })))
  stage='simultaneous A/B card pickup'
  await positionBoth('card')
  await hold([host,guest],'e',()=>both(page=>page.waitForFunction(()=>{
    const {count,cards,boss}=testGame.g
    return count===2&&cards[0].taken&&cards[1].taken&&boss?.hp>0
  },null,{timeout:40000})))
  console.log('Co-op: simultaneous A and B terminals, card reads and vault unlock OK')

  stage='boss and C'
  await host.evaluate(()=>{
    const {g}=testGame,mech=g.boss
    // One remaining HP, but the last hit must still be a real rifle shot.
    Object.assign(mech,{hp:1,x:0,z:-13,stun:30})
    mech.model.root.position.set(0,0,-13)
    Object.assign(g.p,{x:0,z:-7,y:0,yaw:0,pitch:0})
    Object.assign(g.team[1],{x:0,z:g.cards[2].z+1.5,y:0})
  })
  await guest.waitForFunction(()=>testGame.g.p.z< -20&&testGame.g.boss?.hp===1)
  await host.waitForFunction(()=>testGame.g.aimTarget===testGame.g.boss)
  await hold([host],'j',()=>both(page=>page.waitForFunction(()=>testGame.g.boss?.hp===0)))
  await hold([guest],'e',()=>both(page=>page.waitForFunction(()=>{
    const {count,cards}=testGame.g
    return count===3&&cards.every(c=>c.taken)
  },null,{timeout:40000})))
  stage='guest extraction and replay'
  await host.evaluate(()=>{Object.assign(testGame.g.team[1],{x:0,z:24,y:0})})
  await both(page=>page.waitForFunction(()=>testGame.mode==='win'))
  await host.click('#resume')
  await both(page=>page.waitForSelector('#lobbyRoom:visible'))
  assert.equal(await guest.innerText('#lobbyRoomCode'),code)
  await start()
  assert.deepEqual(errors,[])
  console.log('Co-op: boss kill, guest C pickup, extraction, lobby return and rematch OK')
}catch(error){
  console.error('Co-op failure during '+stage,errors)
  for(const page of [host,guest]){
    if(!page||page.isClosed())continue
    console.error(await page.evaluate(()=>{
      const {mode,g}=testGame
      return {mode,clock:g?.t,task:g?.task,count:g?.count,boss:g?.boss?.hp,
        team:g?.team?.map(({name,hp,x,z,active,special,respawnAt})=>({name,hp,x,z,active,special,respawnAt})),
        aim:g?.aimTarget?.name,notice:document.querySelector('#lobbyStatus')?.textContent}
    }).catch(e=>e.message))
  }
  throw error
}finally{
  await browser?.close()
  await relay.close()
}
