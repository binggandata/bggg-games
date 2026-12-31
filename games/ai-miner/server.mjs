// The host browser owns game state. This LAN relay only pairs two peers.
import {createServer} from 'node:http';
import {randomInt} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {networkInterfaces} from 'node:os';
import {pathToFileURL} from 'node:url';
import {WebSocket, WebSocketServer} from './vendor/ws/wrapper.mjs';

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const actions = new Set(['cast', 'drop', 'pause', 'ready', 'ping']);
const maxRooms = 32, maxPeers = 80, maxFrame = 64 * 1024;
const loopback = '127.0.0.1';
const packaged = new URL('./index.html', import.meta.url);
const local = new URL('../黄金矿工/index.html', import.meta.url);
const privateIP = ip => /^(?:192\.168\.|10\.|172\.(?:1[6-9]|2[0-9]|3[01])\.|169\.254\.)/.test(ip);
const addresses = () => Object.entries(networkInterfaces())
  .sort(([a],[b]) => Number(!/^en\d+$/.test(a)) - Number(!/^en\d+$/.test(b)))
  .flatMap(([,list]) => list.filter(n => n.family === 'IPv4' && !n.internal && privateIP(n.address)).map(n => n.address));

function endpointInfo(server, usedAddress) {
  const {address, port} = server.address();
  const preferred = privateIP(usedAddress) ? [usedAddress] : [];
  const lan = address === '0.0.0.0' ? addresses() : [address];
  const ips = new Set([...preferred, ...lan]);
  if (address === '0.0.0.0' || !ips.size) ips.add(loopback);
  const urls = [...ips].map(ip => 'http://' + ip + ':' + port + '/');
  return {game:'gold-miner', protocol:'gold-miner-v1', url:urls[0], urls, port};
}

function trustedHost(req) {
  const {localAddress, localPort, remoteAddress} = req.socket;
  if (![localAddress,remoteAddress].every(ip => ip === loopback || privateIP(ip))) return false;
  const host = req.headers.host?.toLowerCase();
  const allowed = localAddress === loopback ? [loopback, 'localhost'] : [localAddress];
  return allowed.some(ip => host === ip + ':' + localPort || (localPort === 80 && host === ip));
}

function trustedOrigin(req) {
  const origin = req.headers.origin;
  // Browsers supply Origin. Local Node clients may omit it.
  if (origin === undefined) return true;
  if (typeof origin !== 'string') return false;
  return origin === new URL('http://' + req.headers.host).origin;
}

function roomCode(rooms) {
  let code;
  do code = Array.from({length:6}, () => alphabet[randomInt(alphabet.length)]).join('');
  while (rooms.has(code));
  return code;
}

async function gamePage() {
  // Neither the request path nor its query can influence the file we read.
  try { return await readFile(packaged); }
  catch (err) { if (err.code !== 'ENOENT') throw err; }
  return readFile(local);
}

export function createRelay({heartbeatMs = 15000} = {}) {
  const rooms = new Map();
  const peers = new Set();
  const sockets = new WebSocketServer({noServer:true, maxPayload:maxFrame, perMessageDeflate:false});
  const server = createServer(async (req,res) => {
    function reply(status, type, body) {
      res.writeHead(status, {
        'Content-Type':type + '; charset=utf-8', 'Content-Length':Buffer.byteLength(body),
        'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff',
        'X-Frame-Options':'DENY', 'Referrer-Policy':'no-referrer',
        'Cross-Origin-Resource-Policy':'same-origin',
      });
      res.end(req.method === 'HEAD' ? undefined : body);
    }
    if (!trustedHost(req) || !trustedOrigin(req)) return reply(403,'text/plain','禁止跨站访问');
    if (!['GET','HEAD'].includes(req.method)) return reply(405,'text/plain','不支持该请求方式');
    const path = req.url.split('?',1)[0];
    if (path === '/info') return reply(200,'application/json',JSON.stringify(endpointInfo(server,req.socket.localAddress)));
    if (path !== '/' && path !== '/index.html') return reply(404,'text/plain','页面不存在');
    try { reply(200,'text/html',await gamePage()); }
    catch { reply(503,'text/plain','找不到游戏成品，请检查 index.html。'); }
  });
  server.maxConnections = 160;
  server.headersTimeout = 10000;
  server.requestTimeout = 15000;
  server.on('upgrade',(req,socket,head) => {
    function reject(reason) { socket.end('HTTP/1.1 ' + reason + '\r\nConnection: close\r\nContent-Length: 0\r\n\r\n'); }
    if (req.url !== '/ws') return reject('404 Not Found');
    if (!trustedHost(req) || !trustedOrigin(req)) return reject('403 Forbidden');
    if (peers.size >= maxPeers) return reject('503 Service Unavailable');
    sockets.handleUpgrade(req,socket,head,ws => sockets.emit('connection',ws,req));
  });

  function send(peer, message) {
    if (!peer || peer.ws.readyState !== WebSocket.OPEN) return;
    if (peer.ws.bufferedAmount > 1024 * 1024) return peer.ws.terminate();
    peer.ws.send(JSON.stringify(message));
  }
  const fail = (peer, message) => send(peer,{type:'error',message});
  function announce(room) {
    const {host, guest, code} = room;
    const count = guest ? 2 : 1;
    const url = host.base + '?room=' + code;
    send(host,{type:'room',code,slot:0,count,url});
    send(guest,{type:'room',code,slot:1,count,url});
  }
  function exit(peer) {
    if (!peers.delete(peer) || !peer.room) return;
    const room = peer.room;
    peer.room = null;
    if (room.host === peer) {
      rooms.delete(room.code);
      if (room.guest) {
        room.guest.room = null;
        fail(room.guest,'房主已离线，房间已解散。');
        room.guest.ws.close(1000);
      }
    } else if (room.guest === peer) {
      room.guest = null;
      announce(room);
    }
  }

  function route(peer,msg) {
    const {type, data, id, action} = msg;
    const room = peer.room;
    if (type === 'create' || type === 'join') {
      if (room) return fail(peer,'你已在房间中，请先退出。');
      if (type === 'create') {
        if (rooms.size >= maxRooms) return fail(peer,'房间数已达上限，请稍后重试。');
        const code = roomCode(rooms);
        peer.room = {code, host:peer, guest:null};
        rooms.set(code,peer.room);
      } else {
        const code = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
        const target = rooms.get(code);
        if (!target || target.host.ws.readyState !== WebSocket.OPEN) return fail(peer,'找不到房间，请核对房间码和服务器地址。');
        if (target.guest) return fail(peer,'该房间已满，最多两人。');
        target.guest = peer;
        peer.room = target;
      }
      return announce(peer.room);
    }
    if (!room) return fail(peer,'请先创建或加入房间。');
    if (peer === room.host && type === 'state') {
      if (!data || typeof data !== 'object' || Array.isArray(data)) return fail(peer,'同步数据格式有误。');
      return send(room.guest,{type,data});
    }
    if (peer === room.guest) {
      if (type === 'input' && actions.has(action)) return send(room.host,{type,action});
      if (type === 'pick' && Number.isInteger(id) && id >= 6 && id <= 16) return send(room.host,{type,id});
    }
    fail(peer,'无效的操作或消息类型。');
  }

  sockets.on('connection',(ws,req) => {
    const peer = {ws, room:null, alive:true, since:Date.now(), base:endpointInfo(server,req.socket.localAddress).url};
    peers.add(peer);
    ws.on('pong',()=>{ peer.alive = true; });
    ws.on('close',()=>exit(peer));
    ws.on('error',()=>{ exit(peer); ws.terminate(); });
    // Separate token buckets allow short input bursts without permitting room spam.
    let budget = 80, controls = 12, last = performance.now();
    ws.on('message',(bytes,binary) => {
      if (ws.readyState !== WebSocket.OPEN) return;
      const now = performance.now(), seconds = (now - last) / 1000;
      last = now;
      budget = Math.min(80,budget + seconds * 40) - 1;
      controls = Math.min(12,controls + seconds * 3);
      if (budget < 0) return ws.close(1008,'Rate limit');
      if (binary) return ws.close(1003,'JSON text only');
      if ((!peer.room || peer.room.guest === peer) && bytes.length > 1024) return ws.close(1009,'Input too large');
      try {
        const msg = JSON.parse(bytes.toString());
        if (typeof msg?.type !== 'string') return fail(peer,'消息格式不正确。');
        if (msg.type !== 'state' && msg.type !== 'input' && --controls < 0) return ws.close(1008,'Rate limit');
        route(peer,msg);
      } catch { fail(peer,'消息格式不正确。'); }
    });
  });
  const timer = setInterval(() => {
    for (const peer of peers) {
      if (!peer.alive || (!peer.room && Date.now() - peer.since > 60000)) peer.ws.terminate();
      else if (peer.ws.readyState === WebSocket.OPEN) {
        peer.alive = false;
        peer.ws.ping();
      }
    }
  },heartbeatMs);
  timer.unref();
  function close() {
    clearInterval(timer);
    for (const socket of sockets.clients) socket.terminate();
    sockets.close();
    return new Promise(resolve => { server.close(resolve); server.closeAllConnections(); });
  }
  return {server,close};
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const port = Number(process.env.PORT || 8426);
  const bind = process.env.HOST || '0.0.0.0';
  if (!Number.isInteger(port) || port < 0 || port > 65535 || !['0.0.0.0',loopback].includes(bind)) {
    console.error('请使用有效的端口和 IPv4 监听地址。');
    process.exitCode = 1;
  } else {
    const {server,close} = createRelay();
    server.once('error',err=>{
      console.error(err.code === 'EADDRINUSE' ? '端口已占用，请修改 PORT 或关闭旧服务。' : err.message);
      process.exitCode = 1;
    });
    server.listen(port,bind,()=>{
      console.log('黄金矿工 · 双人局域网联机');
      for (const url of endpointInfo(server).urls) console.log(url);
      console.log('结束游戏后，按 Ctrl+C 关闭联机服务。');
    });
    process.once('SIGINT',close);
    process.once('SIGTERM',close);
  }
}
