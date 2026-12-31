// Exercise the actual HTTP server and independent WebSocket clients on loopback.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {statSync} from 'node:fs'
import {WebSocket} from 'ws'
import {createRelay} from '../server.mjs'
import {world} from '../src/catalog.js'
import {createBattle} from '../src/netbattle.js'

// Only this local fixture can pick an opening. A client-supplied seat must
// have no effect, and the real engine still deals all cards and identities.
let nextOpening=null,requestedFirst
function deal(mode,heroes,loadout,firstSeat){
 requestedFirst=firstSeat
 const requested=nextOpening
 nextOpening=null
 if(requested==='botLord'){
  for(let n=0;n<64;n++){
   const g=createBattle(mode,heroes,loadout)
   if(g.lord.i>=heroes.length)return g
  }
  assert.fail('No bot was dealt the lord role')
 }
 return createBattle(mode,heroes,loadout,firstSeat??requested)
}
const relay=createRelay({heartbeatMs:300,graceMs:260,botMs:25,createGame:deal})
relay.server.listen(0,'127.0.0.1')
await once(relay.server,'listening')
const home='http://127.0.0.1:'+relay.server.address().port
const endpoint=home.replace('http:', 'ws:')+'/ws'
const protocol='ai-sha-v1'
const timeout=()=>({signal:AbortSignal.timeout(3000)})

async function connect(options={},version=''){
 const socket=new WebSocket(endpoint,version?[version]:[],{origin:home,...options})
 const queue=[]
 socket.on('message',data=>queue.push(JSON.parse(data)))
 const closed=once(socket,'close')
 await once(socket,'open',timeout())
 assert.equal(socket.protocol,version)
 async function next(type='state'){
  if(!queue.length)await once(socket,'message',timeout())
  const msg=queue.shift()
  assert.equal(msg.type,type,msg.message||'Expected '+type)
  if(type==='state'){
   assert.equal(msg.host,msg.peers[msg.seat].host)
   assert.equal(msg.peers.filter(p=>p.host).length,1)
   assert.ok(msg.peers[msg.seat].online)
   for(const peer of msg.peers)assert.deepEqual(Object.keys(peer).sort(),['hero','host','online'])
   assert.equal(msg.invite,home+'/?room='+msg.code)
   assert.equal(typeof msg.token,'string')
   if(msg.phase==='room')assert.equal(msg.game,null)
   else{
    const [me,...others]=msg.game.players
    assert.equal(me.id,msg.peers[msg.seat].hero)
    assert.ok(me.hand.every(Number.isInteger))
    assert.ok(others.every(p=>p.hand.every(id=>id===null)))
    assert.ok(Number.isInteger(msg.game.deck))
   }
  }else assert.ok(msg.message)
  return msg
 }
 function send(type,fields={}){socket.send(JSON.stringify({type,...fields}))}
 async function reject(type,fields){send(type,fields);await next('error')}
 return {socket,send,next,reject,closed}
}
async function states(...clients){
 const views=await Promise.all(clients.map(c=>c.next()))
 const base=views[0]
 if(base.game){
  const n=base.game.players.length
  for(const {game,seat,rev} of views){
   assert.equal(rev,base.rev)
   for(const key of ['turn','firstSeat']){
    assert.ok(Number.isInteger(game[key])&&game[key]>=0&&game[key]<n)
    assert.equal((game[key]+seat)%n,(base.game[key]+base.seat)%n)
   }
   if(game.mode==='identity')assert.ok(game.players[game.firstSeat].lord)
  }
 }
 return views
}
function opening(views){
 for(const {game} of views)assert.equal(game.firstSeat,game.turn)
 return views[0].game.firstSeat
}
async function create(host,mode,hero=4,loadout=null){
 host.send('create',{mode,hero,loadout})
 const state=await host.next()
 assert.match(state.code,/^[A-Z]{6}$/)
 assert.equal(state.host,true)
 assert.equal(state.rev,0)
 assert.equal(state.phase,'room')
 return state
}
const end=({players:[p]})=>{
 const limit=Math.min(5,Math.max(3,p.hp+1))+p.bonus+2*Number(p.storage===29)
 return {kind:'end',drops:Array.from({length:Math.max(0,p.hand.length-limit)},(_,i)=>i)}
}

async function routes(){
 const page=await fetch(home+'/?room=ABCDEF')
 assert.equal(page.status,200)
 assert.match(page.headers.get('content-type'),/^text\/html/)
 assert.equal((await page.arrayBuffer()).byteLength,statSync(new URL('../dist/index.html',import.meta.url)).size)
 assert.deepEqual(await (await fetch(home+'/health')).json(),{ok:true,protocol})
 assert.equal((await fetch(home,{method:'HEAD'})).status,200)
 assert.equal((await fetch(home,{method:'POST'})).status,405)
 for(const path of ['/src/catalog.js','/.seed/','/voices/lines.json','/server.mjs','/health/','/dist/index.html','/ws'])
  assert.equal((await fetch(home+path)).status,404)
 for(const [path,origin,version,status] of [[endpoint+'/bad',home,protocol,404],[endpoint,'https://example.invalid',protocol,403],[endpoint,home,'bad-version',400]]){
  const ws=new WebSocket(path,version,{origin})
  const [error]=await once(ws,'error',timeout())
  assert.match(error.message,new RegExp('response: '+status))
 }
 const idle=await connect({autoPong:false})
 const flood=await connect()
 for(let i=0;i<48;i++)flood.send('unknown')
 assert.equal((await flood.closed)[0],1008)
 const binary=await connect()
 binary.socket.send(Buffer.from('not JSON text'))
 assert.equal((await binary.closed)[0],1003)
 assert.equal((await idle.closed)[0],1006)
}

async function identity(){
 const players=await Promise.all(Array.from({length:5},()=>connect()))
 const [host,second]=players,outsider=await connect({},protocol)
 host.socket.send('{')
 await host.next('error')
 await host.reject('create',{mode:'trial',hero:0})
 await host.reject('create',{mode:'duel',hero:0,loadout:25})
 await host.reject('create',{mode:'identity',hero:world.heroes.length})
 const {code,token}=await create(host,'identity',4,'random')
 await host.reject('start')
 await outsider.reject('join',{code:'ABC',hero:0})
 for(let i=1;i<5;i++){
  players[i].send('join',{code:code.toLowerCase(),hero:[4,4,1,3,world.heroes.length-1][i]})
  const views=await states(...players.slice(0,i+1))
  const taken=views[0].peers.map(p=>p.hero)
  assert.equal(new Set(taken).size,i+1)
  assert.equal(new Set(views.map(v=>v.token)).size,i+1)
  assert.ok(!JSON.stringify(views.at(-1)).includes(token))
 }
 await second.reject('pick',{hero:4})
 second.send('pick',{hero:2})
 await states(...players)
 await outsider.reject('join',{code,hero:7})
 await second.reject('start')
 host.send('start')
 let views=await states(...players)
 for(const view of views){
  assert.equal(view.rev,1)
  assert.equal(view.phase,'battle')
  assert.equal(view.game.players.length,5)
  const [me,...others]=view.game.players
  assert.ok(Number.isInteger(me.camp))
  assert.ok(others.every(p=>p.lord?p.camp===0:p.camp===null))
  assert.ok(view.game.players.every(p=>Number.isInteger(p.loadout)))
 }
 await host.reject('pick',{hero:3})
 await host.reject('back')
 await host.reject('state',{phase:'over'})
 const lead=opening(views)
 await players[(lead+1)%5].reject('act',{rev:1,cmd:{kind:'end'}})
 await players[lead].reject('act',{rev:1,cmd:{kind:'play',index:-1,target:22}})
 await players[lead].reject('act',{rev:1,cmd:{kind:'end',drops:[0,0]}})
 // The host is Kimi and the following seat is DeepSeek. Wait until their
 // actual turns rather than assuming either of them received the lord role.
 for(let i=lead;i!==0;i=(i+1)%5){
  assert.equal(views[i].game.turn,0)
  players[i].send('act',{rev:views[i].rev,cmd:end(views[i].game)})
  views=await states(...players)
 }
 assert.equal(views[0].game.turn,0)
 const play={rev:views[0].rev,cmd:{kind:'play',index:-1,target:0}}
 host.send('act',play)
 views=await states(...players)
 assert.equal(views[0].rev,play.rev+1)
 const me=views[0].game.players[0]
 assert.equal(me.hand.length,8+Number(me.link===31))
 await host.reject('act',play)
 host.send('act',{rev:views[0].rev,cmd:end(views[0].game)})
 views=await states(...players)
 assert.equal(views[1].game.turn,0)
 const target=views[1].game.players.findIndex(p=>p.camp===null)
 assert.ok(target>0)
 second.send('act',{rev:views[1].rev,cmd:{kind:'play',index:-1,target}})
 const next=await states(...players)
 assert.equal(next[1].game.recent.target,target)
 assert.ok(Number.isInteger(next[1].game.players[target].camp))
 const witness=(target+2)%5
 assert.equal(next[witness].game.players[4].camp,null)
 await outsider.reject('join',{code,hero:7})
 for(const p of players)p.socket.close()
 outsider.socket.close()
}

async function duel(){
 const a=await connect(),b=await connect(),c=await connect()
 const {code,token}=await create(a,'duel')
 b.send('join',{hero:7,code})
 await states(a,b)
 await c.reject('join',{hero:8,code})
 a.send('start')
 let views=await states(a,b)
 const lead=opening(views)
 assert.equal(requestedFirst,null)
 a.socket.close()
 let view=await b.next()
 assert.equal(view.rev,1)
 assert.equal(view.peers[0].online,false)
 assert.equal(view.host,false)
 await c.reject('resume',{code,token:'bad'})
 c.send('resume',{code,token})
 views=await states(c,b)
 assert.ok(views[0].host)
 assert.deepEqual(views[1].game,view.game)
 // Refresh before the old socket has had time to close.
 const d=await connect()
 d.send('resume',{code,token})
 await c.next('left')
 views=await states(d,b)
 await c.closed
 const pair=[d,b]
 for(let n=0;n<10;n++){
  const i=(lead+n)%2,v=views[i]
  assert.equal(v.game.turn,0)
  pair[i].send('act',{rev:v.rev,cmd:end(v.game)})
  views=await states(...pair)
  assert.ok(views.every(s=>s.rev===v.rev+1))
 }
 assert.equal(views[0].phase,'over')
 assert.ok(views[1].game.over)
 await b.reject('back')
 d.send('back')
 views=await states(d,b)
 assert.ok(views.every(s=>s.phase==='room'&&s.code===code&&s.rev===11))
 d.send('pick',{hero:6})
 await states(d,b)
 d.send('start',{firstSeat:lead})
 views=await states(d,b)
 assert.equal(requestedFirst,1-lead)
 assert.equal(opening(views),1-lead)
 assert.equal(views[0].rev,12)
 await d.reject('act',{rev:1,cmd:{kind:'end'}})
 d.send('leave')
 await d.next('left')
 view=await b.next()
 assert.equal(view.host,true)
 assert.equal(view.seat,1)
 assert.equal(view.peers[0].online,false)
 await d.reject('resume',{code,token})
 // A permanently departed seat plays automatically, even when defending.
 for(let n=0;n<150&&view.phase!=='over';n++){
  const g=view.game
  if(g.pending||(!g.turn&&!g.waiting)){
   const cmd=g.pending?{kind:'react',block:false}:end(g)
   b.send('act',{rev:view.rev,cmd})
  }
  const after=await b.next()
  assert.equal(after.rev,view.rev+1)
  view=after
 }
 assert.equal(view.phase,'over')
 b.send('back')
 view=await b.next()
 assert.equal(view.seat,0)
 assert.equal(view.peers.length,1)
 // A new opponent is a fresh pairing. The server requests a random draw;
 // this fixture deals the non-host the lead, ignoring the host's preference.
 const replacement=await connect()
 replacement.send('join',{code,hero:6})
 await states(b,replacement)
 nextOpening=1
 b.send('start',{firstSeat:0})
 views=await states(b,replacement)
 assert.equal(requestedFirst,null)
 assert.equal(opening(views),1)
 await b.reject('act',{rev:views[0].rev,cmd:{kind:'end'}})
 b.send('leave')
 await b.next('left')
 assert.ok((await replacement.next()).host)
 replacement.send('leave')
 await replacement.next('left')
 replacement.socket.close()
 await d.reject('join',{code,hero:4})
 d.socket.close()
 b.socket.close()
}

async function takeover(){
 const a=await connect(),b=await connect(),c=await connect()
 const {code,token}=await create(a,'duo')
 b.send('join',{code,hero:3})
 await states(a,b)
 nextOpening=0
 a.send('start')
 let [first,second]=await states(a,b)
 assert.equal(first.game.players.length,4)
 assert.equal(first.peers.length,2)
 a.socket.terminate()
 second=await b.next()
 assert.ok(!second.host&&!second.peers[0].online)
 second=await b.next()
 assert.ok(second.host)
 assert.equal(second.rev,1)
 second=await b.next()
 assert.equal(second.rev,2)
 // A timed-out human can reclaim a bot-controlled seat in a live game.
 c.send('resume',{code,token})
 first=await c.next()
 while(!second.peers[0].online)second=await b.next()
 assert.ok(!first.host&&second.host)
 assert.equal(first.rev,second.rev)
 assert.equal(first.seat,0)
 const humans=[c,b]
 let views=[first,second],botActed=false
 for(let i=0;i<20&&!botActed;i++){
  const seat=views.findIndex(({game:g})=>g.pending||(!g.turn&&!g.waiting))
  if(seat!==-1){
   const {game,rev}=views[seat]
   humans[seat].send('act',{rev,cmd:game.pending?{kind:'react',block:false}:end(game)})
  }
  const before=views[0].rev
  views=await states(...humans)
  assert.equal(views[0].rev,before+1)
  botActed=seat===-1
 }
 assert.ok(botActed)
 c.socket.close()
 b.socket.close()
}

async function botOpenings(){
 for(const [mode,first] of [['identity','botLord'],['duo',2],['duo',3]]){
  const a=await connect(),b=await connect()
  const {code}=await create(a,mode)
  b.send('join',{code,hero:6})
  await states(a,b)
  nextOpening=first
  a.send('start',{firstSeat:0})
  const before=await states(a,b)
  assert.equal(requestedFirst,null)
  const seat=opening(before)
  assert.ok(seat>=before[0].peers.length)
  if(mode==='duo')assert.equal(seat,first)
  // No browser sends a command. The initial server broadcast alone must
  // schedule the bot, even if the first action calls for a human response.
  const after=await states(a,b)
  assert.equal(after[0].rev,before[0].rev+1)
  assert.equal(after[0].game.firstSeat,seat)
  a.socket.close()
  b.socket.close()
 }
}

async function lobbyExpiry(){
 const a=await connect(),b=await connect(),c=await connect()
 const {code,token}=await create(a,'identity')
 b.send('join',{code,hero:6})
 await states(a,b)
 a.socket.terminate()
 const offline=await b.next()
 assert.ok(!offline.host&&!offline.peers[0].online)
 const transferred=await b.next()
 assert.ok(transferred.host)
 assert.equal(transferred.peers.length,1)
 await c.reject('resume',{code,token})
 await b.reject('start')
 b.socket.close()
 c.socket.close()
}

try{
 await routes()
 await identity()
 await duel()
 await takeover()
 await botOpenings()
 await lobbyExpiry()
 console.log('LAN relay passed: private views, commands, stale revisions, reconnects, takeover, bot openers, alternating rematches and HTTP/WS limits.')
}finally{await relay.close()}
