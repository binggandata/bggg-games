// Transport only. The host runs the game; neither client sends executable code.
const online = (() => {
  const LIMIT=256*1024;
  let current=null;
  const report=(kind,data)=>{
    try { onNetEvent(kind,data) } catch(error) { console.error('联机事件处理失败',error) }
  };

  function stop(session,reason){
    if(!session || session!==current)return;
    current=null;
    clearInterval(session.watch);
    clearTimeout(session.deadline);
    const ws=session.ws;
    if(ws.readyState<=WebSocket.OPEN)ws.close(1000);
    if(session.role)report('close',reason);
    else session.reject(new Error(reason));
  }

  function connect(code){
    return new Promise((resolve,reject)=>{
      if(current)throw new Error('请先退出当前房间');
      if(!['http:','https:'].includes(location.protocol)){
        throw new Error('请在电脑上双击「启动局域网.command」，通过打开的网页联机。');
      }
      const url=new URL('/room',location.href);
      url.protocol=location.protocol==='https:'?'wss:':'ws:';
      const ws=new WebSocket(url);
      const failed='无法连接房间服务，请用启动局域网后显示的网址打开游戏。';
      const session=current={ws,role:'',paired:false,code:'',reject,last:Date.now()};
      session.deadline=setTimeout(()=>stop(session,failed),7500);
      ws.onopen=()=>{
        if(current===session)ws.send(JSON.stringify(code?['join',code]:['create']));
      };
      ws.onmessage=({data})=>{
        if(current!==session)return;
        let packet;
        try{ packet=JSON.parse(data) }catch{ stop(session,failed);return }
        if(!Array.isArray(packet)){stop(session,failed);return}
        const [kind,value,room]=packet;
        session.last=Date.now();
        if(kind==='ping'){
          if(ws.readyState===WebSocket.OPEN)ws.send('["pong"]');
        }else if(kind==='open'&&!session.role){
          if(!['host','guest'].includes(value)||!/^\d{6}$/.test(room)){stop(session,failed);return}
          clearTimeout(session.deadline);
          session.role=value;session.code=room;
          session.watch=setInterval(()=>{
            if(Date.now()-session.last>7500)stop(session,'与房间服务失去连接，请重新建房。');
          },1500);
          resolve(session.code);
          report('open');
        }else if(kind==='pair'&&session.role){
          session.paired=true;
          report('pair');
        }else if(kind==='msg'&&session.paired){
          report('message',value);
        }else if(kind==='close'){
          stop(session,typeof value==='string'?value:'房间已关闭');
        }
      };
      ws.onerror=ws.onclose=()=>stop(session,session.role?'连接中断，请重新建房。':failed);
    })
  }

  const api={
    get role(){return current?.role||''},
    get code(){return current?.code||''},
    get paired(){return !!current?.paired},
    create(){return connect('')},
    async join(code){
      code=String(code??'').trim();
      if(!/^\d{6}$/.test(code))throw new Error('请输入 6 位数字房间码');
      return connect(code)
    },
    leave(){stop(current,'已退出联机房间')},
    send(data){
      const s=current;
      if(!s?.paired||s.ws.readyState!==WebSocket.OPEN||data===undefined)return false;
      if(s.ws.bufferedAmount>1024*1024){stop(s,'网络拥塞，请重新建房。');return false}
      try{
        const packet=JSON.stringify(['msg',data]);
        if(packet.length>LIMIT||new TextEncoder().encode(packet).length>LIMIT)return false;
        s.ws.send(packet);
        return true
      }catch{return false}
    }
  };
  window.addEventListener('pagehide',()=>api.leave());
  return api;
})();
