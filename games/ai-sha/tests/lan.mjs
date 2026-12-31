// Browser-only inputs. Observe actual private frames to separate server
// acknowledgement from animations, and verify each screen against its view.
import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {createRelay} from '../server.mjs'
import {world} from '../src/catalog.js'

mkdirSync('checks',{recursive:true})
const relay=createRelay({botMs:700})
relay.server.listen(0,'127.0.0.1')
await once(relay.server,'listening')
const origin='http://127.0.0.1:'+relay.server.address().port
const socketURL=origin.replace('http:', 'ws:')+'/ws'
let browser
const errors=[]
async function until(check,label){
 const deadline=Date.now()+9500
 while(Date.now()<deadline){
  if(errors.length)throw Error(errors.join('\n'))
  if(await check())return
  await delay(30)
 }
 throw Error('Timed out: '+label)
}
async function player(mobile,viewport=mobile?{width:390,height:844}:{width:1366,height:768}){
 const page=await browser.newPage({viewport,
  hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'})
 page.setDefaultTimeout(8500)
 const client={page,state:null,received:0,connections:0}
 page.on('pageerror',e=>errors.push(e.stack))
 page.on('websocket',socket=>{
  if(socket.url()!==socketURL)errors.push('Unexpected socket URL')
  client.connections++
  socket.on('framereceived',({payload})=>{
   const msg=JSON.parse(payload)
   if(msg.type==='error')errors.push(msg.message)
   if(msg.type==='state'){
    // Preserve the initial private projection even when a bot moves while
    // a different browser is still rendering the first frame.
    if(msg.phase==='battle'&&client.state?.phase==='room')client.opening=msg
    client.state=msg
    client.received++
   }
  })
 })
 // No outbound traffic, including requests from popups or embedded resources.
 await page.context().route('**/*',route=>{
  const url=new URL(route.request().url())
  if(url.origin===origin){
   if(url.pathname==='/favicon.ico')return route.fulfill({status:204})
   return route.continue()
  }
  errors.push('Unexpected request to '+url.origin)
  return route.abort()
 })
 await page.context().routeWebSocket(url=>url.href!==socketURL,socket=>{
  errors.push('Unexpected WebSocket destination')
  return socket.close()
 })
 const button=(act,id)=>page.locator('[data-act="'+act+'"]'+(id===undefined?'':'[data-id="'+id+'"]')).filter({visible:true}).last()
 const press=locator=>mobile?locator.tap():locator.click()
 async function visit(url){
  assert.equal(new URL(url).origin,origin)
  await page.goto(url)
  await page.evaluate(()=>document.fonts.ready)
 }
 async function shot(label){
  await page.screenshot({path:'checks/lan-'+label+'.jpg',type:'jpeg',quality:94,animations:'disabled'})
 }
 return Object.assign(client,{button,visit,press,shot,click:(...args)=>press(button(...args))})
}

function opening(clients){
 const lead=clients[0].opening.game.firstSeat
 for(const {opening:{seat,game}} of clients){
  assert.equal(game.firstSeat,game.turn)
  assert.equal((seat+game.firstSeat)%game.players.length,lead)
  if(game.mode==='identity')assert.ok(game.players[game.firstSeat].lord)
 }
 return lead
}

async function room(mode,changeHero=false){
 const [host,guest]=await Promise.all([player(false),player(true)])
 const pair=[host,guest]
 await host.visit(origin+'/')
 await host.click('lan')
 await host.click('netMode',mode)
 await host.click('netCreate')
 await until(()=>host.state?.phase==='room','host created a room')
 assert.equal(host.state.mode,['identity','duo','duel'][mode])
 assert.ok(host.state.host)
 await host.page.locator('#netRoom').waitFor()
 const invitation=await host.page.locator('input#netInvite,#netInvite input').inputValue()
 assert.equal(invitation,host.state.invite)
 assert.match(new URL(invitation).searchParams.get('room'),/^[A-Z]{6}$/)
 await guest.visit(invitation)
 await guest.click('netJoin')
 await until(()=>pair.every(c=>c.state?.peers.length===2),'both players joined')
 await guest.page.locator('#netRoom').waitFor()
 assert.equal(guest.state.code,host.state.code)
 assert.notEqual(guest.state.token,host.state.token)
 assert.equal(guest.state.host,false)
 if(changeHero){
  await guest.click('netPick',20)
  await until(()=>pair.every(c=>c.state.peers[1].hero===20),'guest switched hero')
  await host.shot('room')
  await guest.shot('room-mobile')
 }
 await host.click('netStart')
 await until(()=>pair.every(c=>c.state.phase==='battle'),'battle started')
 const lead=opening(pair)
 for(const [seat,client] of pair.entries()){
  assert.equal(client.state.seat,seat)
  const {game}=client.opening
  const fighters=client.page.locator('.fighter')
  await client.page.locator('.mine .fightertext strong').waitFor()
  assert.equal(await fighters.count(),game.players.length)
  assert.equal(game.players.length,[5,4,2][mode])
  assert.equal(game.players[0].id,host.state.peers[seat].hero)
  assert.equal(await client.page.locator('.mine .fightertext strong').textContent(),world.heroes[game.players[0].id].name)
  assert.deepEqual(await client.page.locator('.rival .fightertext strong').allTextContents(),game.players.slice(1).map(p=>p.name))
  await until(async()=>{
   const labels=await client.page.locator('.handcard').evaluateAll(nodes=>nodes.map(el=>+el.dataset.card))
   const current=client.state.game.players[0].hand
   return labels.length===current.length&&labels.every((id,i)=>id===current[i])
  },'hand matches the latest private view')
  assert.ok(game.players.slice(1).every(p=>p.hand.every(id=>id===null)))
  if(lead<pair.length)assert.equal(await client.button('end').isEnabled(),seat===lead)
 }
 return pair
}

async function acted(pair,rev){
 await until(()=>pair.every(c=>c.state.rev>rev),'server accepted the move at revision '+rev)
}
async function endTurn(pair,client){
 const {rev,game}=client.state
 assert.equal(game.turn,0)
 await client.click('end')
 const drop=client.button('drop')
 await until(async()=>client.state.rev>rev||await drop.isVisible(),'end turn or enter discard phase')
 let discarded=0
 if(client.state.rev===rev){
  while(await drop.isDisabled()){
   assert.ok(discarded<game.players[0].hand.length,'discard selection stalled')
   await client.press(client.page.locator('.handcard:not(.raised)').first())
   discarded++
  }
  await client.click('drop')
 }
 await acted(pair,rev)
 return discarded
}
async function respond(pair){
 const defender=pair.find(c=>c.state.game.pending)
 if(!defender)return false
 const rev=defender.state.rev
 await defender.click('pass')
 await acted(pair,rev)
 return true
}

async function duel(){
 const pair=await room(2,true)
 const [host,guest]=pair
 await host.shot('duel')
 await guest.shot('duel-mobile')
 const first=opening(pair),attacker=pair[first]
 const attack=attacker.page.locator('.handcard:not(.dim):is([data-card="0"],[data-card="5"],[data-card="9"])').first()
 const id=Number(await attack.getAttribute('data-card'))
 const {rev,code}=host.state
 await attacker.press(attack)
 await attacker.press(attacker.page.locator('.rival.target .fighter-hit'))
 await acted(pair,rev)
 for(const [seat,c] of pair.entries()){
  const {recent}=c.state.game
  assert.equal(recent.id,id)
  assert.equal(recent.source,seat===first?0:1)
  assert.equal(recent.target,seat===first?1:0)
 }
 // Reload a real guest page, even if the guest has a pending response.
 const {received,connections,state}=guest
 await guest.page.reload()
 await until(()=>guest.connections>connections&&guest.received>received&&guest.state.phase==='battle'&&host.state.peers[1].online,'mobile guest reclaimed the seat')
 assert.equal(guest.state.code,code)
 assert.equal(guest.state.rev,state.rev)
 assert.equal(guest.state.seat,1)
 assert.equal(guest.state.token,state.token)
 assert.deepEqual(guest.state.game,state.game)
 await guest.page.locator('.mine .fightertext strong').waitFor()
 await guest.shot('resume-mobile')
 let turns=0,drops=0
 for(let step=0;step<18&&host.state.phase==='battle';step++){
  if(await respond(pair))continue
  const active=pair.find(c=>c.state.game.turn===0)
  assert.ok(active)
  drops+=await endTurn(pair,active)
  turns++
 }
 assert.equal(turns,10)
 assert.ok(drops>0)
 assert.ok(pair.every(c=>c.state.phase==='over'&&c.state.game.over))
 await host.button('netBack').waitFor()
 await guest.page.locator('dialog[open] .standing').waitFor()
 await host.shot('result')
 await guest.shot('result-mobile')
 await host.click('netBack')
 await until(()=>pair.every(c=>c.state.phase==='room'&&c.state.code===code),'same room after settlement')
 for(const c of pair)await c.page.locator('#netRoom').waitFor()
 await host.click('netStart')
 await until(()=>pair.every(c=>c.state.phase==='battle'),'duel rematch')
 assert.equal(opening(pair),1-first)
 await pair[1-first].button('end').waitFor()
 assert.ok(await pair[1-first].button('end').isEnabled())
 await Promise.all(pair.map(c=>c.page.context().close()))
}

async function duo(){
 const pair=await room(1)
 const [host,guest]=pair
 for(const c of pair){
  assert.equal(c.state.peers.length,2)
  const p=c.state.game.players
  assert.equal(p[0].camp,p[2].camp)
  assert.notEqual(p[0].camp,p[1].camp)
  assert.equal(await c.page.locator('.rival.ally').count(),1)
 }
 await host.shot('duo')
 await guest.shot('duo-mobile')
 // At most two human turns precede the first bot. A bot opener receives
 // no browser command at all and may have already acted during the shots.
 let beforeBot=host.opening.rev
 for(let seat=opening(pair);seat<pair.length;seat++){
  await endTurn(pair,pair[seat])
  beforeBot++
 }
 await until(()=>pair.every(c=>c.state.rev>beforeBot),'computer took its turn')
 await Promise.all(pair.map(c=>c.page.context().close()))
}

async function identity(){
 const sizes=[[1366,768],[390,844],[320,568],[844,390],[780,780]]
 const group=await Promise.all(sizes.map(([width,height],i)=>player(i!==0,{width,height})))
 const [host,...guests]=group
 await host.visit(origin+'/')
 await host.click('lan')
 await host.click('netMode',0)
 await host.click('netLoad')
 await host.click('netCreate')
 await until(()=>host.state?.phase==='room','identity room')
 assert.equal(host.state.loadout,null)
 const heroes=[20,21,22,26]
 for(const [i,guest] of guests.entries()){
  await guest.visit(host.state.invite)
  await guest.click('netJoin')
  await until(()=>guest.state?.seat===i+1,'new seat '+(i+1))
  await guest.click('netPick',heroes[i])
  await until(()=>host.state.peers[i+1]?.hero===heroes[i],'identity hero '+heroes[i])
 }
 await until(()=>group.every(c=>c.state.peers[4]?.hero===heroes[3]),'all seats filled')
 await Promise.all(group.map((c,i)=>c.shot('seats-'+sizes[i][0])))
 await host.click('netStart')
 await until(()=>group.every(c=>c.state.phase==='battle'),'five-person game')
 const lead=opening(group)
 for(const [seat,c] of group.entries()){
  const players=c.state.game.players
  assert.equal(players.length,5)
  assert.equal(players[0].id,[2,...heroes][seat])
  await c.page.locator('.rival .identity').first().waitFor()
  const identities=await c.page.locator('.rival .identity').allTextContents()
  assert.deepEqual(identities,players.slice(1).map(p=>p.lord?'主帅':'身份未知'))
 }
 await Promise.all(group.map((c,i)=>c.shot('identity-'+sizes[i][0])))
 // The randomly dealt lord leads. Pass each preceding seat before testing
 // DeepSeek's private scan, avoiding any dependence on the host starting.
 for(let i=lead;i!==0;i=(i+1)%group.length)await endTurn(group,group[i])
 const {rev,game}=host.state
 assert.equal(game.turn,0)
 const target=game.players.findIndex(p=>p.camp===null)
 assert.ok(target>0)
 await host.click('skill')
 await host.press(host.page.locator('.rival.target[data-id="'+target+'"] .fighter-hit'))
 await acted(group,rev)
 for(const [seat,c] of group.entries()){
  if(seat===target)continue
  const relative=(target-seat+group.length)%group.length
  const revealed=c.state.game.players[relative].camp!==null
  assert.equal(revealed,seat===0)
  const label=c.page.locator('.rival[data-id="'+relative+'"] .identity')
  await until(async()=>(await label.textContent()!=='身份未知')===revealed,'private identity on screen')
 }
 const last=host.state.rev
 await host.click('back')
 await host.click('netLeave')
 await host.button('lan').waitFor()
 await until(()=>guests.every(c=>!c.state.peers[0].online)&&guests[0].state.host,'host left and authority transferred')
 await acted(guests,last)
 assert.equal(guests[0].state.seat,1)
 await Promise.all(group.map(c=>c.page.context().close()))
}

try{
 browser=await chromium.launch({channel:'chrome'})
 await duel()
 await duo()
 await identity()
 assert.deepEqual(errors,[])
 console.log('LAN UI passed: desktop + mobile, hero selection, private views, attack, refresh, discard, settlement, alternating duel lead, bot turns, five distinct identity views and host transfer.')
}finally{
 await browser?.close()
 await relay.close()
}
