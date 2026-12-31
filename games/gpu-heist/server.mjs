// One process hosts both the offline build and a small, in-memory LAN lobby.
// The host browser runs the game. The relay never interprets its world state.
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {randomInt,randomUUID} from 'node:crypto'
import {networkInterfaces} from 'node:os'
import {pathToFileURL} from 'node:url'
import {WebSocket,WebSocketServer} from 'ws'

const protocol='gpu-heist-v1',index=new URL('./index.html',import.meta.url)
const maxFrame=128*1024,maxClients=96
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ'
function lanAddresses(){
  const nics=Object.entries(networkInterfaces()).sort(([a],[b])=>Number(!/^en\d+$/.test(a))-Number(!/^en\d+$/.test(b)))
  return nics.flatMap(([,list])=>list.filter(i=>!i.internal&&i.family==='IPv4'&&
    /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(i.address)).map(i=>i.address))
}

function newCode(rooms){
  let code
  do code=Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join('')
  while(rooms.has(code))
  return code
}

async function serve(req,res){
  function respond(status,type,content){
    res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff','Content-Length':Buffer.byteLength(content)})
    res.end(req.method==='HEAD'?undefined:content)
  }
  if(req.method!=='GET'&&req.method!=='HEAD')return respond(405,'text/plain','Method not allowed')
  // Never turn URL input into a filesystem path, even after URL decoding.
  const path=req.url.split('?',1)[0]
  if(path==='/health')return respond(200,'application/json',JSON.stringify({ok:true,protocol}))
  if(path!=='/')return respond(404,'text/plain','Not found')
  try{respond(200,'text/html',await readFile(index))}
  catch{respond(503,'text/plain','游戏成品不可用，请先运行 npm run build。')}
}

function sameOrigin(req){
  const origin=req.headers.origin
  // Non-browser peers (including local tests) may omit Origin.
  if(origin===undefined)return true
  try{
    const u=new URL(origin)
    return (u.protocol==='http:'||u.protocol==='https:')&&u.origin===origin&&u.host===req.headers.host?.toLowerCase()
  }catch{return false}
}

export function createRelay({heartbeatMs=15000}={}){
  const server=createServer(serve)
  const sockets=new WebSocketServer({noServer:true,maxPayload:maxFrame,perMessageDeflate:false})
  const peers=new Set(),rooms=new Map()
  server.on('upgrade',(req,socket,head)=>{
    const reject=status=>socket.end('HTTP/1.1 '+status+'\r\nConnection: close\r\nContent-Length: 0\r\n\r\n')
    if(req.url!=='/ws')return reject('404 Not Found')
    if(!sameOrigin(req))return reject('403 Forbidden')
    const offered=req.headers['sec-websocket-protocol']
    if(offered!==undefined&&offered!==protocol)return reject('400 Bad Request')
    if(peers.size>=maxClients)return reject('503 Service Unavailable')
    sockets.handleUpgrade(req,socket,head,ws=>sockets.emit('connection',ws,req))
  })

  function send(peer,msg){
    const {ws}=peer
    if(ws.readyState!==WebSocket.OPEN)return
    // A slow guest can miss intermediate snapshots, never reliable events.
    if(ws.bufferedAmount>2*1024*1024)return ws.terminate()
    if(msg.t==='state'&&!msg.data?.final&&ws.bufferedAmount>256*1024)return
    ws.send(JSON.stringify(msg))
  }
  function broadcast(room,msg,except=null){
    for(const peer of room.players)if(peer!==except)send(peer,msg)
  }
  function announce(room,t='room'){
    const players=room.players.map(({id,role})=>({id,role}))
    broadcast(room,{t,code:room.code,host:room.host.id,lab:room.lab,players})
  }
  function exit(peer){
    peers.delete(peer)
    const {room,id}=peer
    if(!room)return
    peer.room=null
    room.players=room.players.filter(p=>p!==peer)
    if(room.host===peer){
      rooms.delete(room.code)
      for(const guest of room.players){
        guest.room=null
        send(guest,{t:'closed',message:'房主已离线，房间已解散。'})
        guest.ws.close(1000)
      }
    }else{
      broadcast(room,{t:'left',id})
      if(!room.playing)announce(room)
    }
  }
  // Keep requested roles unique even when two clients click simultaneously.
  function pickRole(room,peer,role){
    const taken=new Set(room.players.filter(p=>p!==peer).map(p=>p.role))
    if(!taken.has(role))return role
    let free=0
    while(taken.has(free))free++
    return free
  }

  function route(peer,msg){
    const {t,role,data}=msg
    const fail=message=>send(peer,{t:'error',message})
    let {room}=peer
    if(t==='create'||t==='join'||t==='role'){
      if(!Number.isInteger(role)||role<0||role>9)return fail('请选择有效的角色。')
    }
    if(t==='create'||t==='join'){
      if(room)return fail('你已在房间中，请先退出。')
      if(t==='create'){
        if(typeof msg.lab!=='boolean')return fail('请选择对局模式。')
        room={host:peer,code:newCode(rooms),lab:msg.lab,playing:false,players:[]}
        rooms.set(room.code,room)
      }else{
        const code=typeof msg.code==='string'?msg.code.trim().toUpperCase():''
        room=rooms.get(code)
        if(!room)return fail('房间不存在，请核对房间码和服务器地址。')
        if(room.playing)return fail('该房间已开局，请等下一局。')
        if(room.players.length>=3)return fail('房间已满，最多 3 人。')
      }
      peer.room=room
      peer.role=pickRole(room,peer,role)
      room.players.push(peer)
      send(peer,{t:'welcome',id:peer.id,code:room.code,lan:peer.lan})
      return announce(room)
    }
    if(!room)return fail('请先创建或加入房间。')
    const host=room.host===peer
    if(t==='role'){
      if(room.playing)return fail('对局中无法更换角色。')
      peer.role=pickRole(room,peer,role)
      return announce(room)
    }
    if(t==='start'||t==='finish'){
      if(!host)return fail('仅房主可以开始或结束对局。')
      if(t==='start'&&room.players.length<2)return fail('至少需要 2 名玩家才能开局。')
      if(room.playing===(t==='start'))return fail(room.playing?'对局已开始。':'对局尚未开始。')
      room.playing=t==='start'
      return announce(room,room.playing?'start':'room')
    }
    if(t==='state'||t==='input'){
      if(!room.playing)return // An in-flight input can arrive after finish.
      if((t==='state')!==host)return fail('无权发送此类消息。')
      if(!Object.hasOwn(msg,'data'))return fail('缺少同步数据。')
      if(host)return broadcast(room,{t:'state',data},peer)
      return send(room.host,{t:'input',id:peer.id,data})
    }
    fail('不支持的消息类型。')
  }

  sockets.on('connection',(ws,req)=>{
    const peer={ws,id:randomUUID(),alive:true,room:null,since:Date.now()}
    // Only loopback clients need a LAN alternative to their own URL.
    if(server.address().address==='0.0.0.0'&&req.socket.remoteAddress==='127.0.0.1')
      peer.lan=lanAddresses()[0]
    peers.add(peer)
    ws.on('pong',()=>{peer.alive=true})
    ws.on('close',()=>exit(peer))
    ws.on('error',()=>exit(peer))
    // Independent token buckets for movement/snapshots and lobby actions.
    let budget=150,controls=20,then=performance.now()
    ws.on('message',(bytes,binary)=>{
      if(ws.readyState!==WebSocket.OPEN)return
      const now=performance.now(),dt=(now-then)/1000
      then=now
      budget=Math.min(150,budget+100*dt)-1
      controls=Math.min(20,controls+6*dt)
      if(budget<0)return ws.close(1008,'Rate limit')
      if(binary)return ws.close(1003,'JSON text only')
      try{
        const msg=JSON.parse(bytes.toString())
        if(typeof msg?.t!=='string')throw Error('Invalid message')
        if(msg.t!=='input'&&msg.t!=='state'){
          if(--controls<0)return ws.close(1008,'Rate limit')
          if(bytes.length>1024)return ws.close(1009,'Lobby message too large')
        }
        route(peer,msg)
      }catch{
        send(peer,{t:'error',message:'消息格式错误，请使用同版本游戏。'})
      }
    })
  })
  const timer=setInterval(()=>{
    for(const p of peers){
      if(!p.alive||(!p.room&&Date.now()-p.since>60000)){p.ws.terminate();continue}
      if(p.ws.readyState===WebSocket.OPEN){p.alive=false;p.ws.ping()}
    }
  },heartbeatMs)
  timer.unref()
  function close(){
    clearInterval(timer)
    for(const ws of sockets.clients)ws.terminate()
    sockets.close()
    return new Promise(resolve=>server.close(resolve))
  }
  return {server,close}
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const {server,close}=createRelay()
  const host=process.env.HOST||'0.0.0.0',port=Number(process.env.PORT||8416)
  server.on('error',err=>{
    console.error(err.code==='EADDRINUSE'?'端口已占用，请更改 PORT。':err.message)
    process.exitCode=1
  })
  server.listen(port,host,()=>{
    const addresses=host==='0.0.0.0'?['127.0.0.1',...lanAddresses()]:[host]
    console.log('显卡大劫案 · 局域网联机')
    for(const ip of addresses)console.log('http://'+(ip.includes(':')?'['+ip+']':ip)+':'+server.address().port+'/')
  })
  process.once('SIGINT',close)
  process.once('SIGTERM',close)
}
