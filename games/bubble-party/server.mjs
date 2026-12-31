// A two-player LAN relay using Node core only. No auth tokens or game state are persisted.
import {createServer} from 'node:http';
import {createHash, randomInt} from 'node:crypto';
import {networkInterfaces} from 'node:os';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {spawn} from 'node:child_process';

const PAGE=new URL('./index.html',import.meta.url);
const MAX=256*1024;
const MAX_ROOMS=64;
const WS_GUID='258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const decoder=new TextDecoder('utf-8',{fatal:true});

// RFC 6455, uncompressed text only. Browser frames must be masked. Limit message
// length before receiving a body, and handle coalesced or fragmented TCP data.
function frame(payload,opcode=1){
  const body=Buffer.isBuffer(payload)?payload:Buffer.from(payload);
  const n=body.length;
  const h=Buffer.allocUnsafe(n<126?2:n<=65535?4:10);
  h[0]=0x80|opcode;
  if(n<126)h[1]=n;
  else if(n<=65535){h[1]=126;h.writeUInt16BE(n,2)}
  else{h[1]=127;h.writeBigUInt64BE(BigInt(n),2)}
  return Buffer.concat([h,body]);
}

function readFrames(peer,chunk,onText,disconnect){
  peer.buffer=peer.buffer.length?Buffer.concat([peer.buffer,chunk]):chunk;
  while(!peer.closed&&peer.buffer.length>=2){
    const data=peer.buffer, op=data[0]&15,fin=!!(data[0]&128),control=op>=8;
    let n=data[1]&127,i=2;
    if((data[0]&112)||!(data[1]&128)||![0,1,8,9,10].includes(op)||
       (control&&(!fin||n>125))||(!control&&((op===0)!==!!peer.parts.length))){
      disconnect(peer,'收到不兼容的网络消息');return
    }
    if(n===126){
      if(data.length<4)return;
      n=data.readUInt16BE(2);i=4;
    }else if(n===127){
      if(data.length<10)return;
      n=Number(data.readBigUInt64BE(2));i=10;
    }
    if(n+(control?0:peer.partial)>MAX||peer.parts.length>=256){
      disconnect(peer,'联机数据包过大');return
    }
    if(data.length<i+4+n)return;
    if(++peer.rate.frames>300||(peer.rate.bytes+=n)>6*1024*1024){
      disconnect(peer,'联机消息过于频繁');return
    }
    const payload=data.subarray(i+4,i+4+n);
    peer.buffer=data.subarray(i+4+n);
    for(let j=0;j<n;j++)payload[j]^=data[i+(j%4)];
    if(op===8){disconnect(peer,'已退出房间');return}
    if(op===9){peer.socket.write(frame(payload,10));continue}
    if(op===10)continue;
    if(!fin){peer.parts.push(Buffer.from(payload));peer.partial+=n;continue}
    const body=peer.parts.length?Buffer.concat([...peer.parts,payload]):payload;
    peer.parts=[];peer.partial=0;
    let packet;
    try{packet=JSON.parse(decoder.decode(body))}
    catch{disconnect(peer,'联机消息格式有误');return}
    onText(peer,packet,body);
  }
}

export function createRelay(){
  const sockets=new Set(), rooms=new Map(), attempts=new Map();
  const server=createServer({maxHeaderSize:8192,requestTimeout:10000},async(req,res)=>{
    const path=req.url.split('?')[0];
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    if((path!=='/'&&path!=='/index.html')||!['GET','HEAD'].includes(req.method)){
      res.writeHead(404);res.end('Not found');return
    }
    try{
      const page=await readFile(PAGE);
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':page.length});
      res.end(req.method==='GET'?page:null)
    }catch{res.writeHead(503);res.end('Game file unavailable')}
  });
  server.maxConnections=MAX_ROOMS*6;
  function closeOne(peer,reason){
    if(!peer||peer.closed)return;
    peer.closed=true;sockets.delete(peer);
    if(peer.socket.writable){
      peer.socket.write(frame(JSON.stringify(['close',reason])));
      peer.socket.end(frame(Buffer.from([3,232]),8));
      setTimeout(()=>peer.socket.destroy(),500).unref();
    }else peer.socket.destroy();
  }
  function disconnect(peer,reason,reasonOther='对方已离开或断线，房间已关闭。'){
    if(peer.closed)return;
    const r=peer.room;
    if(r){
      rooms.delete(r.code);
      closeOne(r.host===peer?r.guest:r.host,reasonOther)
    }
    closeOne(peer,reason);
  }
  function write(peer,packet){peer.socket.write(frame(JSON.stringify(packet)))}
  function onText(peer,packet,raw){
    if(!Array.isArray(packet)){disconnect(peer,'联机消息格式有误');return}
    const [kind,value]=packet;
    const r=peer.room;
    if(!r){
      if(kind==='create'){
        if(rooms.size>=MAX_ROOMS){disconnect(peer,'房间已满，请稍后再建');return}
        let code;
        do{code=String(randomInt(100000,1000000))}while(rooms.has(code));
        peer.room={code,host:peer,guest:null};
        rooms.set(code,peer.room);
        write(peer,['open','host',code]);
      }else if(kind==='join'){
        const room=typeof value==='string'?rooms.get(value):null;
        if(!room||room.host.closed){disconnect(peer,'房间不存在或已关闭，请检查房间码。');return}
        if(room.guest){disconnect(peer,'这间房已有两名玩家');return}
        peer.room=room;room.guest=peer;
        write(peer,['open','guest',room.code]);
        write(peer,['pair']);write(room.host,['pair']);
      }else disconnect(peer,'请先创建或加入房间');
      return
    }
    if(kind==='pong'){peer.pong=Date.now();return}
    if(kind!=='msg'||packet.length!==2){disconnect(peer,'未知联机消息');return}
    const other=r.host===peer?r.guest:r.host;
    if(!other||other.closed)return;
    if(other.socket.writableLength>1024*1024){disconnect(other,'网络拥塞，请重新建房。');return}
    other.socket.write(frame(raw));
  }

  server.on('upgrade',(req,socket,head)=>{
    const deny=status=>socket.end('HTTP/1.1 '+status+'\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
    socket.on('error',()=>socket.destroy());
    const h=req.headers,key=h['sec-websocket-key'];
    if(req.method!=='GET'||req.url!=='/room'||h.upgrade?.toLowerCase()!=='websocket'||
       h['sec-websocket-version']!=='13'||!(/^[a-zA-Z0-9+/]{22}==$/.test(key)))return deny('400 Bad Request');
    if(h.origin&&h.origin!=='http://'+h.host&&h.origin!=='https://'+h.host)return deny('403 Forbidden');
    const ip=socket.remoteAddress,now=Date.now();
    let budget=attempts.get(ip);
    if(!budget||now-budget.t>=60000){budget={t:now,count:0};attempts.set(ip,budget)}
    if(++budget.count>60||sockets.size>=MAX_ROOMS*3)return deny('429 Too Many Requests');
    const accept=createHash('sha1').update(key+WS_GUID).digest('base64');
    socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+accept+'\r\n\r\n');
    socket.setNoDelay(true);
    const peer={socket,room:null,created:now,pong:now,closed:false,
      buffer:Buffer.alloc(0),parts:[],partial:0,rate:{frames:0,bytes:0}};
    sockets.add(peer);
    socket.on('data',data=>{if(!peer.closed)readFrames(peer,data,onText,disconnect)});
    socket.on('end',()=>disconnect(peer,'已断开'));
    socket.on('close',()=>disconnect(peer,'已断开'));
    if(head.length)readFrames(peer,head,onText,disconnect);
  });
  let seconds=0;
  const timer=setInterval(()=>{
    const now=Date.now();seconds++;
    for(const [ip,b] of attempts)if(now-b.t>=60000)attempts.delete(ip);
    for(const peer of sockets){
      peer.rate={frames:0,bytes:0};
      if(now-peer.pong>6500){disconnect(peer,'网络中断，请重新建房。');continue}
      if(!peer.room){if(now-peer.created>5000)disconnect(peer,'连接超时');continue}
      if(!peer.room.guest&&now-peer.created>600000){disconnect(peer,'房间等待超时，请重新建房。');continue}
      if(seconds%2===0)write(peer,['ping']);
    }
  },1000);
  timer.unref();
  server.on('close',()=>clearInterval(timer));
  server.closeRooms=()=>{for(const peer of sockets)disconnect(peer,'房间服务已停止','房间服务已停止')};
  return server
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const port=Number(process.env.PORT||8787),host=process.env.HOST||'0.0.0.0';
  const relay=createRelay();
  relay.on('error',error=>{
    console.error(error.code==='EADDRINUSE'?'端口 '+port+' 已被占用，检查已有窗口或指定其他 PORT。':error.message);
    process.exitCode=1;
  });
  relay.listen(port,host,()=>{
    const actual=relay.address().port;
    const here='http://'+(host==='0.0.0.0'?'127.0.0.1':host)+':'+actual+'/';
    console.log('\n炸弹萌岛  ·  好友联机\n\n本机打开  '+here);
    if(host==='0.0.0.0'){
      for(const row of Object.values(networkInterfaces()).flat()){
        if(row.family==='IPv4'&&!row.internal&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(row.address))
          console.log('同一局域网的好友打开  http://'+row.address+':'+actual+'/');
      }
    }
    console.log('\n建房后把 6 位房间码告诉好友。请保持本窗口开启，按 Control+C 关闭服务。\n');
    if(process.platform==='darwin'&&process.argv.includes('--open')){
      spawn('/usr/bin/open',[here],{stdio:'ignore'}).on('error',()=>console.log('请手动打开本机网址。'));
    }
  });
  for(const name of ['SIGINT','SIGTERM'])process.once(name,()=>{
    relay.closeRooms();relay.close();relay.closeAllConnections()
  });
}
