import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createRelay} from './server.mjs';
import {WebSocket} from './vendor/ws/wrapper.mjs';

test('局域网房间与双人同步', {timeout:12000}, async t => {
  const {server,close} = createRelay();
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(close);
  const base = 'http://127.0.0.1:' + server.address().port;
  const endpoint = base.replace('http:','ws:') + '/ws';
  const info = await (await fetch(base + '/info')).json();
  assert.equal(info.game,'gold-miner');
  assert.equal(info.url,base + '/');
  const game = await (await fetch(base + '/?room=ABCDEF')).text();
  assert.match(game,/黄金矿工/);
  assert.equal(await (await fetch(base + '/index.html')).text(),game);
  assert.equal((await fetch(base + '/server.mjs')).status,404);
  assert.equal((await fetch(base + '/info',{method:'POST'})).status,405);
  const denied = new WebSocket(endpoint,{origin:'https://example.org'});
  const [req, res] = await once(denied,'unexpected-response');
  assert.equal(res.statusCode,403);
  denied.on('error',()=>{});
  req.destroy();
  res.resume();
  async function connect() {
    const ws = new WebSocket(endpoint,{origin:base});
    const inbox = [], readers = [];
    ws.on('message',bytes=>{
      const data = JSON.parse(bytes);
      if (readers.length) readers.shift()(data);
      else inbox.push(data);
    });
    await once(ws,'open');
    return {
      ws,
      send: msg => ws.send(JSON.stringify(msg)),
      next: () => inbox.length ? Promise.resolve(inbox.shift()) : new Promise(r=>readers.push(r)),
    };
  }
  const [host, guest, extra] = await Promise.all([connect(),connect(),connect()]);
  host.send({type:'create'});
  const created = await host.next();
  const {code,url} = created;
  assert.match(code,/^[A-Z]{6}$/);
  assert.deepEqual(created,{type:'room',code,url:base+'/?room='+code,count:1,slot:0});
  guest.send({type:'join',code:code.toLowerCase()});
  assert.deepEqual(await guest.next(),{type:'room',code,url,count:2,slot:1});
  assert.deepEqual(await host.next(),{type:'room',code,url,count:2,slot:0});
  extra.send({type:'join',code});
  assert.equal((await extra.next()).type,'error');
  guest.send({type:'state',data:{score:10}});
  assert.equal((await guest.next()).type,'error');
  host.send({type:'input',action:'cast'});
  assert.equal((await host.next()).type,'error');
  guest.send({type:'pick',id:5});
  assert.equal((await guest.next()).type,'error');
  for (const action of ['ready','ping','cast','drop','pause']) {
    guest.send({type:'input',action});
    assert.deepEqual(await host.next(),{type:'input',action});
  }
  guest.send({type:'pick',id:16});
  assert.deepEqual(await host.next(),{type:'pick',id:16});
  for (let i=0;i<40;i++) host.send({type:'state',data:{frame:i,snapshot:'x'.repeat(10240)}});
  for (let i=0;i<40;i++) {
    const msg = await guest.next();
    assert.equal(msg.type,'state');
    assert.equal(msg.data.frame,i);
    assert.equal(msg.data.snapshot.length,10240);
  }
  guest.ws.close();
  assert.deepEqual(await host.next(),{type:'room',slot:0,code,url,count:1});
  extra.send({type:'join',code});
  assert.equal((await extra.next()).slot,1);
  assert.equal((await host.next()).count,2);
  const ended = once(extra.ws,'close');
  host.ws.close();
  assert.match((await extra.next()).message,/房主/);
  assert.equal((await ended)[0],1000);
  const next = await connect();
  next.send({type:'join',code});
  assert.equal((await next.next()).type,'error');
  next.ws.close();
});
