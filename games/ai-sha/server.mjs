// One in-memory service for the self-contained game page and LAN matches.
// A socket may change on reconnect. Physical seats stay fixed during a game.
import {createServer} from 'node:http'
import {open} from 'node:fs/promises'
import {randomBytes,randomInt} from 'node:crypto'
import {networkInterfaces} from 'node:os'
import {pathToFileURL} from 'node:url'
import {WebSocket,WebSocketServer} from 'ws'
import {world} from './src/catalog.js'
import {createBattle,actor,act,stepBot,snapshot} from './src/netbattle.js'

const protocol='ai-sha-v1'
const index=new URL('./dist/index.html',import.meta.url)
const capacity={identity:5,duo:4,duel:2}
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ'
const validHero=n=>Number.isInteger(n)&&n>=0&&n<world.heroes.length
const address=ip=>ip?.replace(/^::ffff:/,'')
const local=ip=>ip==='::1'||ip?.startsWith('127.')
const privateIP=ip=>local(ip)||/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|f[cd][0-9a-f]{2}:|fe[89ab][0-9a-f]:)/i.test(ip)
const hostOf=(ip,port)=>new URL('http://'+(ip.includes(':')?'['+ip+']':ip)+':'+port).host

function lanAddresses(){
 const cards=Object.entries(networkInterfaces()).sort(([a],[b])=>Number(!/^en\d+$/.test(a))-Number(!/^en\d+$/.test(b)))
 return cards.flatMap(([,list])=>list.filter(i=>!i.internal&&i.family==='IPv4'&&privateIP(i.address)).map(i=>i.address))
}
function newCode(rooms){
 let code
 do code=Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join('')
 while(rooms.has(code))
 return code
}
function allowed(req){
 const {localAddress,localPort,remoteAddress}=req.socket
 if(!privateIP(address(remoteAddress)))return false
 // Accept a server address or localhost, never an arbitrary DNS alias.
 const host=req.headers.host?.toLowerCase(),ip=address(localAddress)
 if(host!==hostOf(ip,localPort)&&!(local(ip)&&host===hostOf('localhost',localPort)))return false
 const origin=req.headers.origin
 return origin===undefined||origin==='http://'+host
}
async function serve(req,res){
 const reply=(status,text,type='text/plain')=>{
  res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Content-Length':Buffer.byteLength(text)})
  res.end(req.method==='HEAD'?undefined:text)
 }
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Content-Security-Policy',"frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Cross-Origin-Resource-Policy','same-origin')
 if(!allowed(req))return reply(403,'Forbidden')
 if(req.method!=='GET'&&req.method!=='HEAD')return reply(405,'Method not allowed')
 const path=req.url.split('?',1)[0]
 if(path==='/health')return reply(200,JSON.stringify({ok:true,protocol}),'application/json')
 if(path!=='/')return reply(404,'Not found')
 // Use a fixed file handle for both stat and streaming. URL text is never a path.
 let file
 try{
  file=await open(index,'r')
  const {size}=await file.stat()
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':size})
  if(req.method==='HEAD'){res.end();return}
  const stream=file.createReadStream()
  file=null
  res.once('close',()=>stream.destroy())
  stream.on('error',()=>res.destroy()).pipe(res)
 }catch{
  if(!res.headersSent)reply(503,'未找到联机页面，请先执行 node build.mjs。')
  else res.destroy()
 }finally{await file?.close()}
}

export function createRelay({heartbeatMs=10000,graceMs=20000,botMs=850,openingMs=botMs,createGame=createBattle}={}){
 const server=createServer(serve)
 const sockets=new WebSocketServer({noServer:true,maxPayload:4096,perMessageDeflate:false})
 const rooms=new Map(),clients=new Set()
 const phase=r=>!r.game?'room':r.game.over?'over':'battle'
 let stopping=false

 server.on('upgrade',(req,socket,head)=>{
  const reject=status=>socket.end('HTTP/1.1 '+status+'\r\nConnection: close\r\nContent-Length: 0\r\n\r\n')
  if(req.url!=='/ws')return reject('404 Not Found')
  if(!allowed(req))return reject('403 Forbidden')
  const offered=req.headers['sec-websocket-protocol']
  if(offered!==undefined&&offered!==protocol)return reject('400 Bad Request')
  if(stopping||clients.size>=96)return reject('503 Service Unavailable')
  sockets.handleUpgrade(req,socket,head,ws=>sockets.emit('connection',ws,req))
 })
 function send(peer,message){
  const ws=peer.ws
  if(ws.readyState!==WebSocket.OPEN)return
  if(ws.bufferedAmount>1024*1024)return ws.terminate()
  ws.send(JSON.stringify(message))
 }
 function sendState(room){
  const peers=room.seats.map(p=>({hero:p.hero,online:!!p.peer,host:p===room.host}))
  const {code,mode,loadout,rev}=room
  room.seats.forEach((p,seat)=>{
   if(!p.peer)return
   send(p.peer,{type:'state',code,mode,loadout,peers,rev,phase:phase(room),seat,host:p===room.host,
    token:p.token,invite:p.peer.url+'?room='+code,game:room.game?snapshot(room.game,seat):null})
  })
  pace(room)
 }
 function reset(room){
  clearTimeout(room.timer)
  room.timer=null
  room.seats=room.seats.filter(p=>!p.expired)
  // Only two returning duelists alternate the lead. A replacement player
  // starts a new pairing, while reconnecting or changing heroes preserves it.
  room.nextFirst=room.mode==='duel'&&room.game.over&&room.seats.length===2?1-room.game.firstSeat:null
  room.game=null
  sendState(room)
 }
 function shouldPlay(room){
  if(phase(room)!=='battle'||!room.seats.some(p=>p.peer))return false
  const i=actor(room.game)
  // Empty bot seats and expired humans may move. A human reconnecting
  // within the grace period keeps full control, including responses.
  return i>=0&&(!room.seats[i]||room.seats[i].expired)
 }
 function pace(room){
  if(!shouldPlay(room)){
   clearTimeout(room.timer)
   room.timer=null
   return
  }
  if(room.timer)return
  room.timer=setTimeout(()=>{
   room.timer=null
   if(stopping||!shouldPlay(room))return
   if(!stepBot(room.game)){
    for(const p of room.seats)if(p.peer)send(p.peer,{type:'error',message:'电脑行动失败，本局中止，请重新开局。'})
    return reset(room)
   }
   room.rev++
   sendState(room)
  },room.game.round===1&&room.game.turn===room.game.firstSeat&&!room.game.moves?openingMs:botMs)
 }
 function retire(p){
  const {room}=p
  clearTimeout(p.timeout)
  p.expired=true
  if(!room.game)room.seats.splice(room.seats.indexOf(p),1)
  const active=room.seats.filter(s=>!s.expired)
  if(!active.length){
   clearTimeout(room.timer)
   rooms.delete(room.code)
   return
  }
  if(room.host===p)room.host=active.find(s=>s.peer)||active[0]
  sendState(room)
 }
 function detach(peer,permanent){
  const p=peer.seat
  if(!p||stopping)return
  peer.seat=p.peer=null
  if(permanent){
   p.token=null
   retire(p)
   send(peer,{type:'left',message:'已退出房间。'})
  }else{
   p.timeout=setTimeout(()=>retire(p),graceMs)
   sendState(p.room)
  }
 }
 function attach(peer,p){
  // A refresh can open the replacement before the old TCP connection closes.
  if(p.peer){
   p.peer.seat=null
   send(p.peer,{type:'left',message:'该座位已在另一页面恢复。'})
   p.peer.ws.close(1000)
  }
  clearTimeout(p.timeout)
  p.expired=false
  peer.seat=p
  p.peer=peer
  sendState(p.room)
 }

 function handle(peer,msg){
  const fail=message=>send(peer,{type:'error',message})
  const {type,hero}=msg
  const p=peer.seat
  if(['join','create','pick'].includes(type)&&!validHero(hero))return fail('请选择有效的武将。')
  if(['join','create','resume'].includes(type)){
   if(p)return fail('你已在房间中，请先退出。')
   const code=typeof msg.code==='string'?msg.code.trim().toUpperCase():''
   let room=rooms.get(code)
   if(type==='resume'){
    const seat=typeof msg.token==='string'&&room?.seats.find(s=>s.token===msg.token)
    if(!seat)return fail('座位已失效，请重新加入房间。')
    return attach(peer,seat)
   }
   if(type==='create'){
    const {mode,loadout=null}=msg
    if(typeof mode!=='string'||!Object.hasOwn(capacity,mode))return fail('请选择联机模式。')
    if(loadout!==null&&loadout!=='random')return fail('起始装备仅可选无装备或随机装备。')
    if(rooms.size>=96)return fail('房间已满，请稍后重试。')
    room={code:newCode(rooms),mode,loadout,rev:0,seats:[],host:null,game:null,timer:null,nextFirst:null}
    rooms.set(room.code,room)
   }
   if(!room)return fail('房间不存在，请核对房间码与游戏网址。')
   if(room.game)return fail('房间已开局，请等房主返回房间后再加入。')
   if(room.seats.length>=capacity[room.mode])return fail('房间已满，最多 '+capacity[room.mode]+' 人。')
   const taken=room.seats.map(s=>s.hero)
   const chosen=taken.includes(hero)?world.heroes.find(h=>!taken.includes(h.id)).id:hero
   const seat={room,hero:chosen,token:randomBytes(24).toString('base64url')}
   room.nextFirst=null
   room.seats.push(seat)
   room.host??=seat
   return attach(peer,seat)
  }
  if(!p)return fail('请先创建或加入房间。')
  const {room}=p
  if(type==='leave')return detach(peer,true)
  if(type==='pick'){
   if(room.game)return fail('开局后无法更换武将。')
   if(room.seats.some(s=>s!==p&&s.hero===hero))return fail('这位武将已被选走。')
   p.hero=hero
   return sendState(room)
  }
  if(type==='start'||type==='back'){
   if(room.host!==p)return fail('仅房主可以执行此操作。')
   if(type==='back'){
    if(phase(room)!=='over')return fail('请在本局结束后返回房间。')
    return reset(room)
   }
   if(room.game)return fail('房间已开局。')
   if(room.seats.length<2)return fail('至少需要 2 名真人才能开局。')
   if(room.seats.some(s=>!s.peer))return fail('还有玩家正在重连，请稍候。')
   room.game=createGame(room.mode,room.seats.map(s=>s.hero),room.loadout,room.nextFirst)
   room.rev++
   return sendState(room)
  }
  if(type==='act'){
   if(phase(room)!=='battle')return fail('当前没有进行中的对局。')
   if(msg.rev!==room.rev)return fail('局面已更新，请重新选择。')
   const seat=room.seats.indexOf(p)
   if(actor(room.game)!==seat)return fail('请等待你的行动或响应。')
   const {cmd}=msg
   if(!cmd||!['play','end','react'].includes(cmd.kind)||!act(room.game,seat,cmd))return fail('当前无法执行此操作。')
   room.rev++
   return sendState(room)
  }
  fail('不支持的消息类型。')
 }

 sockets.on('connection',(ws,req)=>{
  const {localAddress,localPort}=req.socket
  let ip=address(localAddress)
  if(local(ip)&&['0.0.0.0','::'].includes(server.address().address))ip=lanAddresses()[0]||ip
  const peer={ws,url:'http://'+hostOf(ip,localPort)+'/',seat:null,alive:true,since:Date.now()}
  clients.add(peer)
  ws.on('pong',()=>{peer.alive=true})
  ws.on('close',()=>{clients.delete(peer);detach(peer,false)})
  ws.on('error',()=>ws.terminate())
  let budget=40,then=performance.now()
  ws.on('message',(bytes,binary)=>{
   if(ws.readyState!==WebSocket.OPEN||stopping)return
   const now=performance.now()
   budget=Math.min(40,budget+(now-then)/1000*12)-1
   then=now
   if(budget<0)return ws.close(1008,'Rate limit')
   if(binary)return ws.close(1003,'JSON text only')
   let message
   try{message=JSON.parse(bytes.toString())}catch{}
   if(typeof message?.type!=='string')return send(peer,{type:'error',message:'消息格式错误，请使用同版本游戏。'})
   handle(peer,message)
  })
 })

 const heartbeat=setInterval(()=>{
  for(const p of clients){
   if(!p.alive||(!p.seat&&Date.now()-p.since>90000)){p.ws.terminate();continue}
   if(p.ws.readyState===WebSocket.OPEN){p.alive=false;p.ws.ping()}
  }
 },heartbeatMs)
 heartbeat.unref()
 function close(){
  stopping=true
  clearInterval(heartbeat)
  for(const room of rooms.values()){
   clearTimeout(room.timer)
   for(const seat of room.seats)clearTimeout(seat.timeout)
  }
  rooms.clear()
  for(const {ws} of clients)ws.terminate()
  sockets.close()
  return new Promise(resolve=>server.close(resolve))
 }
 return {server,close}
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const host=process.env.HOST||'0.0.0.0',port=Number(process.env.PORT||8426)
 const {server,close}=createRelay({openingMs:1900})
 server.on('error',err=>{
  console.error(err.code==='EADDRINUSE'?'端口已占用，请更改 PORT。':err.message)
  process.exitCode=1
 })
 server.listen(port,host,()=>{
  const ips=host==='0.0.0.0'?['127.0.0.1',...lanAddresses()]:[host]
  console.log('AI杀 · 局域网联机')
  for(const ip of ips)console.log('http://'+hostOf(ip,server.address().port)+'/')
 })
 process.once('SIGINT',close)
 process.once('SIGTERM',close)
}
