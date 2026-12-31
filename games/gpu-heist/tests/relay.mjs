import assert from 'node:assert/strict'
import {once} from 'node:events'
import {WebSocket} from 'ws'
import {createRelay} from '../server.mjs'

const relay=createRelay({heartbeatMs:250})
relay.server.listen(0,'127.0.0.1')
await once(relay.server,'listening')
const http='http://127.0.0.1:'+relay.server.address().port,wsURL=http.replace('http:','ws:')+'/ws'
const protocol='gpu-heist-v1'
async function reject(path=wsURL,version=protocol,origin=http){
  const ws=new WebSocket(path,version,{origin})
  const [err]=await once(ws,'error')
  assert.match(err.message,/Unexpected server response: (400|403|404)/)
}
async function connect(options={},version=''){
  const ws=new WebSocket(wsURL,version?[version]:[],{origin:http,...options})
  const queue=[]
  ws.on('message',bytes=>queue.push(JSON.parse(bytes)))
  const closed=once(ws,'close')
  await once(ws,'open')
  assert.equal(ws.protocol,version)
  async function receive(t){
    if(!queue.length)await once(ws,'message',{signal:AbortSignal.timeout(2000)})
    const msg=queue.shift()
    assert.equal(msg.t,t,JSON.stringify(msg).slice(0,180))
    if(t==='error'||t==='closed')assert.ok(msg.message.length>0)
    return msg
  }
  function send(t,fields={}){ws.send(JSON.stringify({t,...fields}))}
  return {send,receive,queue,ws,closed}
}
try{
  const home=await fetch(http+'/')
  assert.equal(home.status,200)
  assert.match(home.headers.get('content-type'),/^text\/html/)
  assert.match(await home.text(),/显卡大劫案/)
  assert.deepEqual(await (await fetch(http+'/health')).json(),{ok:true,protocol})
  for(const path of ['/.sound/','/src/main.js','/package.json','/vendor/','/server.mjs','/tests/','/%2e%2e%2f.env','/ws']){
    assert.equal((await fetch(http+path)).status,404,path)
  }
  assert.equal((await fetch(http+'/',{method:'POST'})).status,405)
  await reject(wsURL+'/private')
  await reject(wsURL,'gpu-heist-v2')
  await reject(wsURL,protocol,'https://elsewhere.invalid')
  const [a,b,c,d]=await Promise.all([connect(),connect(),connect(),connect({},protocol)])
  a.ws.send('invalid')
  await a.receive('error')
  a.send('create',{role:10,lab:true})
  await a.receive('error')
  a.send('create',{role:0,lab:true})
  const {code,id:host}=await a.receive('welcome')
  assert.match(code,/^[A-Z]{6}$/)
  assert.equal(typeof host,'string')
  const players=[{id:host,role:0}]
  async function checkRoom(peers,t='room'){
    for(const p of peers)assert.deepEqual(await p.receive(t),{t,code,host,lab:true,players})
  }
  await checkRoom([a])
  a.send('start')
  await a.receive('error')
  b.send('join',{code:'XXXX',role:1})
  await b.receive('error')
  b.send('join',{code:code.toLowerCase(),role:0})
  const {id:bId}=await b.receive('welcome')
  players.push({id:bId,role:1})
  await checkRoom([a,b])
  b.send('role',{role:7})
  players[1].role=7
  await checkRoom([a,b])
  c.send('join',{code,role:7})
  const {id:cId}=await c.receive('welcome')
  players.push({id:cId,role:1})
  await checkRoom([a,b,c])
  d.send('join',{code,role:2})
  await d.receive('error')
  c.ws.close()
  for(const p of [a,b])assert.deepEqual(await p.receive('left'),{t:'left',id:cId})
  players.pop()
  await checkRoom([a,b])
  d.send('join',{code,role:5})
  const {id:dId}=await d.receive('welcome')
  players.push({id:dId,role:5})
  await checkRoom([a,b,d])
  b.send('start')
  await b.receive('error')
  a.send('start')
  await checkRoom([a,b,d],'start')
  for(const [p,t] of [[d,'role'],[b,'finish'],[a,'start'],[a,'input'],[b,'state']]){
    p.send(t,{role:2,data:{}})
    await p.receive('error')
  }
  const input={fire:true,keys:['a',0,false],yaw:.4,pitch:-.2}
  b.send('input',{id:host,data:input})
  assert.deepEqual(await a.receive('input'),{t:'input',id:bId,data:input})
  d.send('input',{data:null})
  assert.deepEqual(await a.receive('input'),{t:'input',id:dId,data:null})
  const data={entities:'w'.repeat(20*1024),players:[0,null,'战场']}
  for(let seq=0;seq<25;seq++)a.send('state',{data:{...data,seq}})
  for(let seq=0;seq<25;seq++){
    for(const p of [b,d])assert.deepEqual(await p.receive('state'),{t:'state',data:{...data,seq}})
  }
  assert.deepEqual(a.queue,[])
  d.ws.close()
  for(const p of [a,b])assert.deepEqual(await p.receive('left'),{t:'left',id:dId})
  players.pop()
  const e=await connect()
  e.send('join',{code,role:2})
  await e.receive('error')
  a.send('finish')
  await checkRoom([a,b])
  a.send('start')
  await checkRoom([a,b],'start')
  a.ws.close()
  await b.receive('closed')
  assert.equal((await b.closed)[0],1000)
  e.send('join',{code,role:2})
  await e.receive('error')
  e.send('create',{role:4,lab:false})
  await e.receive('welcome')
  assert.equal((await e.receive('room')).lab,false)
  const stale=await connect({autoPong:false}),other=await connect()
  stale.send('create',{lab:true,role:1})
  const {code:otherCode}=await stale.receive('welcome')
  other.send('join',{code:otherCode,role:2})
  await other.receive('welcome')
  await other.receive('room')
  await other.receive('closed') // no heartbeat from the host frees both seats
  await stale.closed
  assert.deepEqual(e.queue,[],'a second room must not see the first room close')
  const huge=await connect()
  huge.send('input',{data:'x'.repeat(129*1024)})
  assert.equal((await huge.closed)[0],1009)
  for(let i=0;i<45;i++)e.send('role',{role:3})
  assert.equal((await e.closed)[0],1008)
  console.log('Relay OK: private paths, version, 2/3 players, roles, authority, state, reconnect, finish, heartbeat and limits')
}finally{await relay.close()}
