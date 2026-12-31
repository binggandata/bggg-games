// node --test test-network.mjs (Node 22+). Exercise the production browser transport
// against a real loopback relay. The relay uses an ephemeral port only for this test.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {once} from 'node:events';
import {setTimeout as wait} from 'node:timers/promises';
import {createRelay} from './server.mjs';

const source=readFileSync(new URL('src/network.js',import.meta.url),'utf8');
const use=new Function('window','location','onNetEvent',source+'\nreturn online;');
async function until(fn){
  const deadline=Date.now()+3200;
  while(!fn()){
    if(Date.now()>deadline)throw new Error('Timed out waiting for relay event');
    await wait(8);
  }
}

test('两人房间、消息顺序、容量、断开和重连',async t=>{
  const relay=createRelay();
  relay.listen(0,'127.0.0.1');
  await once(relay,'listening');
  const base='http://127.0.0.1:'+relay.address().port;
  const clients=[];
  t.after(async()=>{
    for(const c of clients)c.api.leave();
    relay.closeRooms();relay.closeAllConnections();
    await new Promise(resolve=>relay.close(resolve));
  });
  const client=(url=base)=>{
    const history=[];
    const env={addEventListener(k,f){this[k]=f}};
    const api=use(env,new URL(url),(kind,data)=>history.push([kind,data]));
    const ref={env,api,history};
    clients.push(ref);
    return ref;
  };
  assert.equal((await fetch(base+'/')).status,200);
  for(const path of ['/src/network.js','/server.mjs','/README.md','/room']){
    assert.equal((await fetch(base+path)).status,404)
  }
  await assert.rejects(client('file:///game.html').api.create(),/启动局域网/);
  const a=client(),b=client(),c=client();
  await assert.rejects(c.api.join('000000'),/不存在/);
  await assert.rejects(c.api.join('123'),/6 位/);
  const code=await a.api.create();
  assert.match(code,/^\d{6}$/);
  assert.equal(a.api.role,'host');
  assert.equal(a.api.send({type:'no-peer'}),false);
  await b.api.join(code);
  await until(()=>a.api.paired&&b.api.paired);
  for(const side of [a,b])assert.deepEqual(side.history.map(e=>e[0]),['open','pair']);
  assert.equal(b.api.role,'guest');
  await assert.rejects(c.api.join(code),/两名/);
  for(const size of [15,200,5000,50000]){
    const packet={value:'鲸鱼娘'.repeat(~~(size/3)),id:size};
    assert(a.api.send(packet));
    await until(()=>b.history.at(-1)[1]?.id===size);
    assert.deepEqual(b.history.at(-1)[1],packet)
  }
  assert.equal(a.api.send('x'.repeat(270000)),false);
  for(let i=0;i<30;i++)assert(b.api.send({left:i%2,bomb:i===12,i}));
  await until(()=>a.history.at(-1)[1]?.i===29);
  assert.deepEqual(a.history.slice(-30).map(e=>e[1].i),Array.from({length:30},(_,i)=>i));
  b.env.pagehide();
  await until(()=>!a.api.paired);
  assert.equal(a.api.role,'');
  assert.equal(a.history.at(-1)[0],'close');
  await assert.rejects(b.api.join(code),/不存在/);
  await c.api.join(await a.api.create());
  await until(()=>a.api.paired&&c.api.paired);
  a.api.leave();await until(()=>c.api.role==='');
});

test('无响应的客机在 8 秒内断开，释放房间',async t=>{
  const relay=createRelay();
  relay.listen(0,'127.0.0.1');
  await once(relay,'listening');
  const base='http://127.0.0.1:'+relay.address().port;
  const host=use({addEventListener(){}},new URL(base),()=>{});
  const code=await host.create();
  const guest=new WebSocket(base.replace('http','ws')+'/room');
  t.after(()=>{host.leave();guest.close();relay.closeRooms();relay.close()});
  await once(guest,'open');
  guest.send(JSON.stringify(['join',code]));
  await until(()=>host.paired);
  await wait(8200);
  assert.equal(host.role,'');
  assert.equal(guest.readyState,3);
  await assert.rejects(host.join(code),/不存在/);
});
